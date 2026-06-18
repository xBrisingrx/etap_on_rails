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

  desc "Importa empresas y personas (en orden)"
  task import_all: %i[import_companies import_people]
end
