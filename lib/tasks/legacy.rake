# Importadores de datos desde la base legacy (docs_on_rails).
#
# Uso (en orden):
#   bin/rails legacy:import_companies   # TODAS las empresas (personas + vehículos)
#   bin/rails legacy:import_people      # las personas
#   bin/rails legacy:import_all         # ambas
#
# Lee de una conexión secundaria (solo lectura) y escribe en la base actual con
# insert_all (sin callbacks ni validaciones) preservando los IDs del legacy.
# Para preservar IDs hay que limpiar antes los datos de prueba dependientes.
namespace :legacy do
  class LegacyBase < ActiveRecord::Base
    self.abstract_class = true
  end

  def legacy_connection
    config = ActiveRecord::Base.connection_db_config.configuration_hash.dup
    config[:database] = ENV.fetch("LEGACY_DB", "docs_on_rails_development")
    LegacyBase.establish_connection(config)
    LegacyBase.connection
  end

  # Datos que sólo existen en el sistema nuevo (sin equivalente en el legacy) y
  # que bloquean la reimportación por clave foránea:
  #   activity_reason_documents -> activity_reasons, documents
  #   renovation_batches        -> documents
  #
  # Las pólizas y aseguradoras no bloquean el borrado, pero quedarían apuntando
  # a vehículos y documentos que se reemplazan, así que se limpian igual.
  #
  # Idempotente: sobre tablas vacías no hace nada.
  def purge_new_system_data
    # Renovaciones generadas por lotes y pólizas: son hijas, van primero.
    DocumentRenovation.where.not(renovation_batch_id: nil).delete_all
    DocumentRenovation.where.not(poliza_id: nil).delete_all

    # delete_all saltea callbacks, así que los adjuntos se purgan a mano para
    # no dejar blobs huérfanos.
    ActiveStorage::Attachment.where(record_type: %w[RenovationBatch Poliza]).find_each(&:purge)

    deleted = {
      "documentos de motivos" => ActivityReasonDocument.delete_all,
      "cargas en lote" => RenovationBatch.delete_all,
      "pólizas" => Poliza.delete_all
    }

    # assignments_documents.aseguradora_id referencia aseguradoras: hay que
    # soltar la referencia antes de borrarlas.
    AssignmentsDocument.where.not(aseguradora_id: nil).update_all(aseguradora_id: nil)
    deleted["aseguradoras"] = Aseguradora.delete_all

    report = deleted.reject { |_, count| count.to_i.zero? }
    puts "Limpieza del sistema nuevo: #{report.map { |k, v| "#{v} #{k}" }.join(', ')}." if report.any?
  end

  # Borra todo lo que depende de personas/vehículos (asignaciones, vencimientos,
  # archivos) para poder reimportar preservando IDs.
  def purge_assignments_for(record_types)
    ad_ids = AssignmentsDocument.where(assignated_type: record_types).pluck(:id)
    DocumentRenovation.where(assignments_document_id: ad_ids).delete_all
    AssignmentsDocument.where(assignated_type: record_types).delete_all
    AssignmentsProfile.where(assignated_type: record_types).delete_all
    ActiveStorage::Attachment.where(record_type: record_types).find_each(&:purge)
  end

  desc "Importa TODAS las empresas (personas y vehículos) desde el legacy"
  task import_companies: :environment do
    abort "Solo en development." unless Rails.env.development?

    companies = legacy_connection.select_all(<<~SQL).to_a
      SELECT id, name, d_type, description, active, created_at, updated_at FROM companies ORDER BY id
    SQL

    # Dedup por (d_type, name): se conserva el de menor id (mantiene la unicidad).
    seen = {}
    skipped = []
    companies = companies.each_with_object([]) do |c, kept|
      key = [c["d_type"], c["name"].to_s.strip.downcase]
      if seen[key]
        skipped << c["id"]
      else
        seen[key] = true
        kept << c
      end
    end
    puts "Legacy: #{companies.size} empresas a importar." \
         "#{" Saltadas por duplicado (id): #{skipped.join(', ')}" if skipped.any?}"
    now = Time.current

    ActiveRecord::Base.transaction do
      # Limpiar data de prueba que referencia empresas (personas y vehículos).
      purge_assignments_for(%w[Person Vehicle])
      Vehicle.delete_all
      Person.delete_all
      del = Company.delete_all
      puts "Borradas #{del} empresas de prueba (y sus vehículos/personas)."

      rows = companies.map do |c|
        {
          id: c["id"], name: c["name"], d_type: c["d_type"], description: c["description"],
          active: c["active"], created_at: c["created_at"] || now, updated_at: c["updated_at"] || now
        }
      end
      rows.each_slice(500) { |batch| Company.insert_all!(batch) }
      ActiveRecord::Base.connection.execute("ALTER TABLE companies AUTO_INCREMENT = #{Company.maximum(:id).to_i + 1}")
    end

    puts "Importadas: #{Company.count} empresas " \
         "(#{Company.d_type_people.count} personas, #{Company.d_type_vehicles.count} vehículos)."
  end

  desc "Importa las personas desde el legacy (requiere empresas importadas)"
  task import_people: :environment do
    abort "Solo en development." unless Rails.env.development?

    people = legacy_connection.select_all(<<~SQL).to_a
      SELECT id, file, name, last_name, dni, tramit_number, cuil, email,
             birth_date, nationality, direction, phone, start_activity,
             active, company_id, created_at, updated_at
      FROM people
    SQL
    puts "Legacy: #{people.size} personas."
    now = Time.current

    ActiveRecord::Base.transaction do
      purge_assignments_for(%w[Person])
      Person.delete_all

      rows = people.map do |p|
        {
          id: p["id"], file: p["file"], name: p["name"], last_name: p["last_name"],
          dni: p["dni"], tramit_number: p["tramit_number"], cuil: p["cuil"], email: p["email"],
          birth_date: p["birth_date"], nationality: p["nationality"], direction: p["direction"],
          phone: p["phone"], start_activity: p["start_activity"], active: p["active"],
          company_id: p["company_id"], created_at: p["created_at"] || now, updated_at: p["updated_at"] || now
        }
      end
      rows.each_slice(500) { |batch| Person.insert_all!(batch) }
      ActiveRecord::Base.connection.execute("ALTER TABLE people AUTO_INCREMENT = #{Person.maximum(:id).to_i + 1}")
    end

    puts "Importadas: #{Person.count} personas (#{Person.actives.count} activas)."
  end

  def bump_autoincrement(table, max_id)
    ActiveRecord::Base.connection.execute("ALTER TABLE #{table} AUTO_INCREMENT = #{max_id.to_i + 1}")
  end

  # Inserta un catálogo simple (name, description, active) preservando IDs.
  def import_simple_catalog(model, table, legacy, now)
    rows = legacy.select_all("SELECT id, name, description, active, created_at, updated_at FROM #{table} ORDER BY id").to_a
    data = rows.map do |r|
      { id: r["id"], name: r["name"], description: r["description"], active: r["active"],
        created_at: r["created_at"] || now, updated_at: r["updated_at"] || now }
    end
    data.each_slice(500) { |b| model.insert_all!(b) }
    bump_autoincrement(model.table_name, model.maximum(:id))
    data.size
  end

  desc "Importa catálogos de vehículos y vehículos desde el legacy"
  task import_vehicles: :environment do
    abort "Solo en development." unless Rails.env.development?
    legacy = legacy_connection
    now = Time.current

    models_raw = legacy.select_all(<<~SQL).to_a
      SELECT id, name, description, active, vehicle_brand_id, created_at, updated_at
      FROM vehicle_models ORDER BY id
    SQL

    # Cantidad de vencimientos por vehículo en el legacy.
    renov_counts = Hash.new(0)
    legacy.select_all(<<~SQL).each { |r| renov_counts[r["vehicle_id"]] = r["cnt"].to_i }
      SELECT ad.assignated_id AS vehicle_id, COUNT(dr.id) AS cnt
      FROM document_renovations dr
      JOIN assignments_documents ad ON ad.id = dr.assignments_document_id
      WHERE ad.assignated_type = 'Vehicle'
      GROUP BY ad.assignated_id
    SQL

    # Vehículos ordenados por code (activo primero). Por cada code conservamos el
    # principal; los duplicados sólo si tienen vencimientos (si no, se saltean).
    vehicles_raw = legacy.select_all(<<~SQL).to_a
      SELECT id, code, domain, chassis, engine, seats, year, observations, active,
             vehicle_type_id, vehicle_model_id, vehicle_location_id, company_id, created_at, updated_at
      FROM vehicles ORDER BY code, active DESC, id
    SQL
    seen = {}
    skipped = []
    vehicles = vehicles_raw.each_with_object([]) do |v, kept|
      if seen[v["code"]] # es un duplicado
        if renov_counts[v["id"]] > 0
          kept << v # tiene vencimientos: lo conservamos
        else
          skipped << v["id"] # sin vencimientos: lo salteamos
        end
      else
        seen[v["code"]] = true
        kept << v
      end
    end
    puts "Legacy: #{vehicles.size} vehículos a importar." \
         "#{" Saltados (duplicado sin vencimientos): #{skipped.join(', ')}" if skipped.any?}"

    ActiveRecord::Base.transaction do
      # Limpiar vehículos y catálogos de prueba (modelos antes que marcas por la FK).
      purge_assignments_for(%w[Vehicle])
      Vehicle.delete_all
      VehicleModel.delete_all
      VehicleBrand.delete_all
      VehicleType.delete_all
      VehicleLocation.delete_all

      b = import_simple_catalog(VehicleBrand,    "vehicle_brands",    legacy, now)
      t = import_simple_catalog(VehicleType,     "vehicle_types",     legacy, now)
      l = import_simple_catalog(VehicleLocation, "vehicle_locations", legacy, now)

      model_rows = models_raw.map do |m|
        { id: m["id"], name: m["name"], description: m["description"], active: m["active"],
          vehicle_brand_id: m["vehicle_brand_id"], created_at: m["created_at"] || now, updated_at: m["updated_at"] || now }
      end
      model_rows.each_slice(500) { |batch| VehicleModel.insert_all!(batch) }
      bump_autoincrement("vehicle_models", VehicleModel.maximum(:id))

      vehicle_rows = vehicles.map do |v|
        { id: v["id"], code: v["code"], domain: v["domain"], chassis: v["chassis"], engine: v["engine"],
          seats: v["seats"], year: v["year"], observations: v["observations"], active: v["active"],
          vehicle_type_id: v["vehicle_type_id"], vehicle_model_id: v["vehicle_model_id"],
          vehicle_location_id: v["vehicle_location_id"],
          company_id: (v["company_id"] == 6 ? 5 : v["company_id"]), # la empresa 6 se mapea a la 5
          created_at: v["created_at"] || now, updated_at: v["updated_at"] || now }
      end
      vehicle_rows.each_slice(500) { |batch| Vehicle.insert_all!(batch) }
      bump_autoincrement("vehicles", Vehicle.maximum(:id))

      puts "Catálogos: #{b} marcas, #{t} tipos, #{l} ubicaciones, #{VehicleModel.count} modelos."
    end

    puts "Importados: #{Vehicle.count} vehículos (#{Vehicle.actives.count} activos)."
  end

  # Deduplica filas por (d_type, name normalizado): conserva la de más asociaciones
  # (luego activa, luego id más bajo) y devuelve [conservadas, remap{descartada=>ganadora}].
  def dedupe_by_name(rows, count_for)
    kept = []
    remap = {}
    rows.group_by { |r| [r["d_type"], r["name"].to_s.strip.downcase] }.each_value do |grp|
      winner = grp.max_by { |r| [count_for[r["id"]], r["active"].to_i, -r["id"].to_i] }
      kept << winner
      grp.each { |r| remap[r["id"]] = winner["id"] if r["id"] != winner["id"] }
    end
    [kept, remap]
  end

  desc "Importa categorías, tipos de vencimiento, perfiles, documentos y documents_profiles"
  task import_documents: :environment do
    abort "Solo en development." unless Rails.env.development?
    legacy = legacy_connection
    now = Time.current

    prof_count = Hash.new(0)
    legacy.select_all("SELECT profile_id pid, COUNT(*) c FROM documents_profiles GROUP BY profile_id").each { |r| prof_count[r["pid"]] = r["c"].to_i }
    doc_count = Hash.new(0)
    legacy.select_all("SELECT document_id did, COUNT(*) c FROM documents_profiles GROUP BY document_id").each { |r| doc_count[r["did"]] = r["c"].to_i }

    categories  = legacy.select_all("SELECT id, name, description, active, created_at, updated_at FROM document_categories ORDER BY id").to_a
    expirations = legacy.select_all("SELECT id, name, days, description, active, created_at, updated_at FROM expiration_types ORDER BY id").to_a
    profiles_raw = legacy.select_all("SELECT id, d_type, name, start_date, end_date, description, active, created_at, updated_at FROM profiles ORDER BY id").to_a
    documents_raw = legacy.select_all(<<~SQL).to_a
      SELECT id, d_type, name, description, expires, days_of_validity, observations, renewal_methodology,
             monthly_summary, start_date, end_date, active, document_category_id, expiration_type_id, created_at, updated_at
      FROM documents ORDER BY id
    SQL
    dps_raw = legacy.select_all("SELECT id, d_type, profile_id, document_id, start_date, end_date, active, created_at, updated_at FROM documents_profiles ORDER BY id").to_a

    profiles, profile_remap = dedupe_by_name(profiles_raw, prof_count)
    documents, document_remap = dedupe_by_name(documents_raw, doc_count)

    # documents_profiles: remap a los ganadores y dedup por (profile, document).
    seen = {}
    dps = dps_raw.each_with_object([]) do |dp, kept|
      pid = profile_remap[dp["profile_id"]] || dp["profile_id"]
      did = document_remap[dp["document_id"]] || dp["document_id"]
      key = [pid, did]
      next if seen[key]

      seen[key] = true
      kept << dp.merge("profile_id" => pid, "document_id" => did)
    end

    puts "A importar: #{categories.size} categorías, #{expirations.size} tipos de vencimiento, " \
         "#{profiles.size} perfiles, #{documents.size} documentos, #{dps.size} documents_profiles."
    puts "Remap perfiles: #{profile_remap}" if profile_remap.any?
    puts "Remap documentos (merge): #{document_remap}" if document_remap.any?

    ActiveRecord::Base.transaction do
      # Todo lo que referencia documentos/perfiles por FK tiene que salir antes:
      #  - tablas del sistema nuevo (motivo-documento, cargas en lote, pólizas)
      #  - asignaciones y vencimientos (assignments_documents.document_id)
      # Sin esto la tarea sólo funciona sobre una base recién vaciada.
      purge_new_system_data
      purge_assignments_for(%w[Person Vehicle])
      DocumentsProfile.delete_all
      Document.delete_all
      Profile.delete_all
      DocumentCategory.delete_all
      ExpirationType.delete_all

      DocumentCategory.insert_all!(categories.map { |c|
        { id: c["id"], name: c["name"], description: c["description"], active: c["active"],
          created_at: c["created_at"] || now, updated_at: c["updated_at"] || now }
      })
      ExpirationType.insert_all!(expirations.map { |e|
        { id: e["id"], name: e["name"], days: e["days"], description: e["description"], active: e["active"],
          created_at: e["created_at"] || now, updated_at: e["updated_at"] || now }
      })
      Profile.insert_all!(profiles.map { |p|
        { id: p["id"], d_type: p["d_type"], name: p["name"], start_date: p["start_date"], end_date: p["end_date"],
          description: p["description"], active: p["active"], created_at: p["created_at"] || now, updated_at: p["updated_at"] || now }
      })
      documents.each_slice(500) do |batch|
        Document.insert_all!(batch.map { |d|
          { id: d["id"], d_type: d["d_type"], name: d["name"], description: d["description"], expires: d["expires"],
            days_of_validity: d["days_of_validity"], observations: d["observations"], renewal_methodology: d["renewal_methodology"],
            monthly_summary: d["monthly_summary"], start_date: d["start_date"], end_date: d["end_date"], active: d["active"],
            document_category_id: d["document_category_id"], expiration_type_id: d["expiration_type_id"],
            created_at: d["created_at"] || now, updated_at: d["updated_at"] || now }
        })
      end
      dps.each_slice(500) do |batch|
        DocumentsProfile.insert_all!(batch.map { |dp|
          { id: dp["id"], d_type: dp["d_type"], profile_id: dp["profile_id"], document_id: dp["document_id"],
            start_date: dp["start_date"], end_date: dp["end_date"], active: dp["active"],
            created_at: dp["created_at"] || now, updated_at: dp["updated_at"] || now }
        })
      end

      %w[document_categories expiration_types profiles documents documents_profiles].each do |t|
        max = ActiveRecord::Base.connection.select_value("SELECT MAX(id) FROM #{t}")
        bump_autoincrement(t, max)
      end
    end

    puts "Importados: #{DocumentCategory.count} categorías, #{ExpirationType.count} tipos, " \
         "#{Profile.count} perfiles, #{Document.count} documentos, #{DocumentsProfile.count} documents_profiles."
  end

  desc "Importa asignaciones de perfiles y documentos (a personas/vehículos)"
  task import_assignments: :environment do
    abort "Solo en development." unless Rails.env.development?
    legacy = legacy_connection
    now = Time.current

    # --- Remaps (consistentes con los imports previos) ---
    # Vehículos salteados (duplicado sin vencimientos) -> primario del code.
    renov = Hash.new(0)
    legacy.select_all(<<~SQL).each { |r| renov[r["vid"]] = r["c"].to_i }
      SELECT ad.assignated_id vid, COUNT(dr.id) c FROM document_renovations dr
      JOIN assignments_documents ad ON ad.id = dr.assignments_document_id
      WHERE ad.assignated_type = 'Vehicle' GROUP BY ad.assignated_id
    SQL
    vehicle_remap = {}
    primary_by_code = {}
    legacy.select_all("SELECT id, code, active FROM vehicles ORDER BY code, active DESC, id").each do |v|
      if primary_by_code[v["code"]]
        vehicle_remap[v["id"]] = primary_by_code[v["code"]] if renov[v["id"]] == 0
      else
        primary_by_code[v["code"]] = v["id"]
      end
    end

    # Perfiles y documentos: remap de los merges (mismo criterio que import_documents).
    prof_count = Hash.new(0)
    legacy.select_all("SELECT profile_id pid, COUNT(*) c FROM documents_profiles GROUP BY profile_id").each { |r| prof_count[r["pid"]] = r["c"].to_i }
    doc_count = Hash.new(0)
    legacy.select_all("SELECT document_id did, COUNT(*) c FROM documents_profiles GROUP BY document_id").each { |r| doc_count[r["did"]] = r["c"].to_i }
    _, profile_remap = dedupe_by_name(legacy.select_all("SELECT id, d_type, name, active FROM profiles ORDER BY id").to_a, prof_count)
    _, document_remap = dedupe_by_name(legacy.select_all("SELECT id, d_type, name, active FROM documents ORDER BY id").to_a, doc_count)

    assignated_id = ->(type, id) { type == "Vehicle" ? (vehicle_remap[id] || id) : id }

    aps = legacy.select_all("SELECT id, assignated_type, assignated_id, profile_id, start_date, end_date, active, created_at, updated_at FROM assignments_profiles ORDER BY id").to_a
    ads = legacy.select_all("SELECT id, assignated_type, assignated_id, document_id, start_date, end_date, custom, active, created_at, updated_at FROM assignments_documents ORDER BY id").to_a
    puts "Legacy: #{aps.size} asignaciones de perfil, #{ads.size} de documento. " \
         "Remaps: #{vehicle_remap.size} vehículos, perfiles #{profile_remap}, documentos #{document_remap}."

    ActiveRecord::Base.transaction do
      DocumentRenovation.delete_all
      AssignmentsDocument.delete_all
      AssignmentsProfile.delete_all

      aps.each_slice(500) do |batch|
        AssignmentsProfile.insert_all!(batch.map { |a|
          { id: a["id"], assignated_type: a["assignated_type"], assignated_id: assignated_id.call(a["assignated_type"], a["assignated_id"]),
            profile_id: profile_remap[a["profile_id"]] || a["profile_id"], start_date: a["start_date"], end_date: a["end_date"],
            active: a["active"], created_at: a["created_at"] || now, updated_at: a["updated_at"] || now }
        })
      end
      ads.each_slice(1000) do |batch|
        AssignmentsDocument.insert_all!(batch.map { |a|
          { id: a["id"], assignated_type: a["assignated_type"], assignated_id: assignated_id.call(a["assignated_type"], a["assignated_id"]),
            document_id: document_remap[a["document_id"]] || a["document_id"], start_date: a["start_date"], end_date: a["end_date"],
            custom: a["custom"], active: a["active"], created_at: a["created_at"] || now, updated_at: a["updated_at"] || now }
        })
      end

      bump_autoincrement("assignments_profiles", AssignmentsProfile.maximum(:id))
      bump_autoincrement("assignments_documents", AssignmentsDocument.maximum(:id))
    end

    puts "Importadas: #{AssignmentsProfile.count} asignaciones de perfil, #{AssignmentsDocument.count} de documento."
  end

  desc "Importa los vencimientos/renovaciones (requiere asignaciones importadas)"
  task import_renovations: :environment do
    abort "Solo en development." unless Rails.env.development?
    legacy = legacy_connection
    now = Time.current

    renovations = legacy.select_all(<<~SQL).to_a
      SELECT id, assignments_document_id, renovation_date, expiration_date, comment, active, created_at, updated_at
      FROM document_renovations ORDER BY id
    SQL

    # Solo conservamos las que apuntan a una asignación existente (evita romper la FK).
    valid_ad_ids = AssignmentsDocument.pluck(:id).to_set
    kept, skipped = renovations.partition { |r| valid_ad_ids.include?(r["assignments_document_id"]) }
    puts "Legacy: #{renovations.size} renovaciones. A importar: #{kept.size}." \
         "#{" Salteadas (sin asignación): #{skipped.map { |r| r['id'] }.join(', ')}" if skipped.any?}"

    # NOTA: no se migran los archivos adjuntos (no disponibles localmente).
    ActiveRecord::Base.transaction do
      DocumentRenovation.delete_all

      kept.each_slice(1000) do |batch|
        DocumentRenovation.insert_all!(batch.map { |r|
          { id: r["id"], assignments_document_id: r["assignments_document_id"],
            renovation_date: r["renovation_date"], expiration_date: r["expiration_date"],
            comment: r["comment"], active: r["active"],
            created_at: r["created_at"] || now, updated_at: r["updated_at"] || now }
        })
      end
      bump_autoincrement("document_renovations", DocumentRenovation.maximum(:id))
    end

    puts "Importadas: #{DocumentRenovation.count} renovaciones (#{DocumentRenovation.actives.count} activas)."
  end

  desc "Importa los motivos del legacy (reasons_to_disables) a activity_reasons (kind=baja), preservando IDs"
  task import_activity_reasons: :environment do
    abort "Solo en development." unless Rails.env.development?

    legacy = legacy_connection.select_all(<<~SQL).to_a
      SELECT id, d_type, reason, description, active, created_at, updated_at
      FROM reasons_to_disables ORDER BY id
    SQL
    puts "Legacy: #{legacy.size} motivos."

    now = Time.current
    baja_int = ActivityReason.kinds[:baja]

    ActiveRecord::Base.transaction do
      # Limpiar el histórico (referencia motivos) y los motivos de prueba para
      # reimportar el legacy preservando los IDs originales.
      # purge_new_system_data saca los documentos asociados a cada motivo, que
      # también referencian activity_reasons por FK.
      purge_new_system_data
      del_h = ActivityHistory.delete_all
      del_r = ActivityReason.delete_all
      puts "Borrados #{del_r} motivos y #{del_h} registros de histórico previos."

      rows = legacy.map do |r|
        {
          id: r["id"], d_type: r["d_type"].to_i, kind: baja_int,
          reason: r["reason"].to_s.strip, description: r["description"].presence,
          active: ActiveModel::Type::Boolean.new.cast(r["active"]),
          created_at: r["created_at"] || now, updated_at: r["updated_at"] || now
        }
      end
      rows.each_slice(500) { |batch| ActivityReason.insert_all!(batch) }
      bump_autoincrement("activity_reasons", ActivityReason.maximum(:id))
    end

    puts "Importados: #{ActivityReason.count} motivos (todos kind=baja, IDs del legacy)."
  end

  desc "Importa el histórico de altas/bajas del legacy (activity_histories de Person/Vehicle), preservando IDs"
  task import_activity_histories: :environment do
    abort "Solo en development." unless Rails.env.development?

    alta_for = {
      "Person"  => ActivityReason.kind_alta.where(d_type: :people).first,
      "Vehicle" => ActivityReason.kind_alta.where(d_type: :vehicles).first
    }
    abort "Faltan motivos de alta (corré bin/rails db:seed)." unless alta_for.values.all?

    legacy = legacy_connection.select_all(<<~SQL).to_a
      SELECT id, record_type, record_id, action, description, date,
             reasons_to_disable_id, user_id, created_at, updated_at
      FROM activity_histories
      WHERE action IN (3, 4) AND record_type IN ('Person', 'Vehicle')
      ORDER BY id
    SQL
    puts "Legacy: #{legacy.size} movimientos de alta/baja (Person/Vehicle)."

    now = Time.current
    baja_action = ActivityHistory.actions[:baja]
    alta_action = ActivityHistory.actions[:alta]
    person_ids  = Person.ids.to_set
    vehicle_ids = Vehicle.ids.to_set
    user_ids    = User.ids.to_set
    reason_text = ActivityReason.pluck(:id, :reason).to_h # motivo => texto (snapshot)

    rows = []
    skipped = Hash.new(0)
    legacy.each do |r|
      rt  = r["record_type"]
      rid = r["record_id"].to_i
      unless (rt == "Person" ? person_ids : vehicle_ids).include?(rid)
        skipped[:registro_inexistente] += 1
        next
      end

      if r["action"].to_i == 3 # disable -> baja: usa el motivo original (IDs coinciden)
        reason_id = r["reasons_to_disable_id"]&.to_i
        snapshot  = reason_text[reason_id]
        unless reason_id && snapshot
          skipped[:baja_sin_motivo] += 1
          next
        end
        action = baja_action
      else # enable -> alta: el legacy no guarda motivo, usamos el sembrado
        reason     = alta_for[rt]
        reason_id  = reason.id
        snapshot   = reason.reason
        action     = alta_action
      end

      rows << {
        id: r["id"], record_type: rt, record_id: rid,
        action: action, activity_reason_id: reason_id, reason_snapshot: snapshot,
        description: r["description"].presence,
        date: r["date"] || r["created_at"]&.to_date || Date.current,
        # Autor del movimiento. Se conserva si ese usuario fue importado
        # (legacy:import_users preserva los IDs); si no, queda sin autor para
        # no romper la FK contra users.
        user_id: (r["user_id"].to_i if user_ids.include?(r["user_id"].to_i)),
        created_at: r["created_at"] || now, updated_at: r["updated_at"] || now
      }
    end

    ActiveRecord::Base.transaction do
      del = ActivityHistory.delete_all
      puts "Borrados #{del} registros previos."
      rows.each_slice(1000) { |batch| ActivityHistory.insert_all!(batch) }
      bump_autoincrement("activity_histories", ActivityHistory.maximum(:id))
    end

    puts "Importados: #{ActivityHistory.count} " \
         "(bajas #{ActivityHistory.action_baja.count}, altas #{ActivityHistory.action_alta.count})."
    puts "Saltados: #{skipped.map { |k, v| "#{k}=#{v}" }.join(', ')}" if skipped.any?
  end

  desc "Importa los usuarios del legacy preservando IDs y contraseñas"
  task import_users: :environment do
    abort "Solo en development." unless Rails.env.development?

    legacy = legacy_connection.select_all(<<~SQL).to_a
      SELECT id, name, username, email, rol, password_digest, active, created_at, updated_at
      FROM users ORDER BY id
    SQL
    puts "Legacy: #{legacy.size} usuarios."

    # Los roles NO coinciden entre sistemas. En el legacy 1 es el personal que
    # opera y 2 el usuario de consulta; en el nuevo el enum es
    # user: 0, admin: 1, portero: 2. Copiar el valor tal cual convertiría al
    # usuario "Consulta" en portero, que es el rol del control de acceso por QR.
    role_map = { 1 => User.roles[:admin], 2 => User.roles[:user] }
    now = Time.current

    rows = legacy.filter_map do |u|
      role = role_map[u["rol"].to_i]
      if role.nil?
        puts "  Saltado id=#{u['id']} (#{u['username']}): rol #{u['rol'].inspect} desconocido."
        next
      end
      if u["password_digest"].blank?
        puts "  Saltado id=#{u['id']} (#{u['username']}): sin contraseña."
        next
      end

      {
        id: u["id"], name: u["name"], username: u["username"].to_s.strip.downcase,
        email_address: u["email"].to_s.strip.downcase,
        # Mismo formato bcrypt (has_secure_password en ambos): las contraseñas
        # actuales siguen sirviendo.
        password_digest: u["password_digest"],
        role: role,
        active: ActiveModel::Type::Boolean.new.cast(u["active"]),
        created_at: u["created_at"] || now, updated_at: u["updated_at"] || now
      }
    end

    ActiveRecord::Base.transaction do
      # Tres tablas referencian users por FK. Las sesiones se descartan (hay que
      # volver a loguearse igual); en el histórico y la auditoría se suelta el
      # autor, que es nullable, para no perder los registros.
      Session.delete_all
      ActivityHistory.where.not(user_id: nil).update_all(user_id: nil)
      Event.where.not(user_id: nil).update_all(user_id: nil)

      del = User.delete_all
      puts "Borrados #{del} usuarios previos."
      rows.each_slice(500) { |batch| User.insert_all!(batch) }
      bump_autoincrement("users", User.maximum(:id))
    end

    puts "Importados: #{User.count} usuarios " \
         "(#{User.where(role: :admin).count} admin, #{User.where(role: :user).count} consulta, " \
         "#{User.inactives.count} inactivos)."
  end

  desc "Importa los adjuntos (blobs + attachments). Requiere los archivos en storage/"
  task import_attachments: :environment do
    abort "Solo en development." unless Rails.env.development?

    legacy = legacy_connection
    root = Rails.root.join("storage")

    # El legacy es anterior a Rails 6.1 y no tiene service_name: se completa con
    # el servicio configurado en storage.yml.
    service = Rails.application.config.active_storage.service.to_s

    blobs = legacy.select_all(<<~SQL).to_a
      SELECT id, `key`, filename, content_type, metadata, byte_size, checksum, created_at
      FROM active_storage_blobs ORDER BY id
    SQL

    # Sólo los que están físicamente en disco: Active Storage resuelve la ruta
    # desde la clave (storage/XX/YY/clave), así que si el archivo no está el
    # registro quedaría roto.
    present, missing = blobs.partition do |b|
      k = b["key"].to_s
      k.length > 4 && File.exist?(root.join(k[0, 2], k[2, 2], k))
    end
    puts "Legacy: #{blobs.size} blobs. En disco: #{present.size}. Sin archivo: #{missing.size}."
    puts "  Sin archivo (se saltean): #{missing.map { |b| b['key'] }.join(', ')}" if missing.any?

    # Adjuntos: sólo de los modelos que existen en el sistema nuevo y cuyo
    # registro padre sobrevivió a la migración (se descartaron duplicados).
    attachments = legacy.select_all(<<~SQL).to_a
      SELECT id, name, record_type, record_id, blob_id, created_at
      FROM active_storage_attachments ORDER BY id
    SQL

    owners = {
      "Person" => Person.ids.to_set,
      "Vehicle" => Vehicle.ids.to_set,
      "DocumentRenovation" => DocumentRenovation.ids.to_set
    }
    blob_ids = present.map { |b| b["id"] }.to_set

    skipped = Hash.new(0)
    kept = attachments.select do |a|
      owner_ids = owners[a["record_type"]]
      if owner_ids.nil?
        skipped[:"modelo_inexistente(#{a['record_type']})"] += 1
        next false
      end
      unless owner_ids.include?(a["record_id"].to_i)
        skipped[:registro_inexistente] += 1
        next false
      end
      unless blob_ids.include?(a["blob_id"])
        skipped[:blob_sin_archivo] += 1
        next false
      end
      true
    end
    puts "Legacy: #{attachments.size} adjuntos. A importar: #{kept.size}."

    now = Time.current
    ActiveRecord::Base.transaction do
      ActiveStorage::Attachment.delete_all
      ActiveStorage::Blob.delete_all

      present.each_slice(1000) do |batch|
        ActiveStorage::Blob.insert_all!(batch.map { |b|
          { id: b["id"], key: b["key"], filename: b["filename"], content_type: b["content_type"],
            metadata: b["metadata"], byte_size: b["byte_size"], checksum: b["checksum"],
            service_name: service, created_at: b["created_at"] || now }
        })
      end

      kept.each_slice(1000) do |batch|
        ActiveStorage::Attachment.insert_all!(batch.map { |a|
          { id: a["id"], name: a["name"], record_type: a["record_type"], record_id: a["record_id"],
            blob_id: a["blob_id"], created_at: a["created_at"] || now }
        })
      end

      bump_autoincrement("active_storage_blobs", ActiveStorage::Blob.maximum(:id))
      bump_autoincrement("active_storage_attachments", ActiveStorage::Attachment.maximum(:id))
    end

    por_tipo = ActiveStorage::Attachment.group(:record_type).count
    puts "Importados: #{ActiveStorage::Blob.count} blobs, #{ActiveStorage::Attachment.count} adjuntos #{por_tipo.inspect}."
    puts "Saltados: #{skipped.map { |k, v| "#{k}=#{v}" }.join(', ')}" if skipped.any?
  end

  desc "Importa empresas y personas (en orden)"
  task import_all: %i[import_companies import_people]
end
