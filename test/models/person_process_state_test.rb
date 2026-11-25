require "test_helper"

# El estado "en proceso" funciona igual en personas que en vehículos
# (ver test/models/process_state_test.rb). Acá se cubre el caso de personas,
# incluida la no-retroactividad.
class PersonProcessStateTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)
    @motivo_baja = ActivityReason.create!(d_type: :people, kind: :baja, reason: "Renuncia")
    @motivo_alta = ActivityReason.create!(d_type: :people, kind: :alta, reason: "Ingreso")
  end

  def person(file = 1)
    Person.create!(file: file, name: "N#{file}", last_name: "L#{file}", company: @company)
  end

  def document(name, expires: true, **flags)
    Document.create!(name: name, d_type: :people, expires: expires,
                     days_of_validity: (365 if expires),
                     expiration_type: (@exp_type if expires),
                     document_category: @category, **flags)
  end

  test "sin requisitos el alta queda completa" do
    assert_equal "activo", person.reload.status
  end

  test "con un documento requerido para el alta queda en proceso" do
    document("Examen Medico", required_for_alta: true)
    p = person

    assert_equal "activo_en_proceso", p.reload.status
    assert p.active?, "en proceso sigue estando activa"
  end

  test "el documento requerido se le asigna al darla de alta" do
    doc = document("Examen Medico", required_for_alta: true)

    assert person.assignments_documents.actives.exists?(document: doc)
  end

  test "al cargar la renovacion el alta se completa" do
    doc = document("Examen Medico", required_for_alta: true)
    p = person
    assert p.reload.in_process?

    p.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 365)

    assert_equal "activo", p.reload.status
  end

  test "una renovacion vencida no completa el alta" do
    doc = document("Examen Medico", required_for_alta: true)
    p = person

    p.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 1)

    assert_equal "activo_en_proceso", p.reload.status
  end

  test "las personas ya dadas de alta no se ven afectadas" do
    p = person
    assert_equal "activo", p.reload.status

    document("Examen Medico", required_for_alta: true) # se marca después

    assert_equal "activo", p.reload.status
  end

  test "la baja queda en proceso si falta un documento del motivo" do
    doc = document("Telegrama", expires: false)
    @motivo_baja.documents << doc
    p = person
    assert_equal "activo", p.reload.status, "el doc es de baja, no afecta el alta"

    p.change_status!(action: :baja, reason_id: @motivo_baja.id)
    assert_equal "inactivo_en_proceso", p.reload.status

    p.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current)
    assert_equal "inactivo", p.reload.status
  end

  test "un documento de vehiculos no afecta a las personas" do
    Document.create!(name: "VTV", d_type: :vehicles, expires: false,
                     document_category: @category, required_for_alta: true)

    assert_equal "activo", person.reload.status
  end

  test "los scopes filtran por estado de proceso" do
    document("Examen Medico", required_for_alta: true)
    p = person

    assert_includes Person.in_process, p
    assert_not_includes Person.completed, p
  end

  test "el historial de la baja se registra igual" do
    @motivo_baja.documents << document("Telegrama", expires: false)
    p = person

    assert_difference -> { p.activity_histories.count }, 1 do
      p.change_status!(action: :baja, reason_id: @motivo_baja.id)
    end
    assert_equal "inactivo_en_proceso", p.reload.status
  end
end
