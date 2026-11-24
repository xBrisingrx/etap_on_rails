require "test_helper"

# Propagación en lote de un documento "aplica a todos".
# Los casos de semántica (no duplicar, respetar custom, no cruzar d_type) están
# en test/models/applies_to_all_test.rb; acá se cubre el comportamiento propio
# del lote: conteos, reactivación y el evento resumen.
class GlobalDocumentAssignerTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @category = DocumentCategory.create!(name: "Cat")
  end

  def person(file)
    Person.create!(file: file, name: "N#{file}", last_name: "L#{file}", company: @company)
  end

  def global_document(name = "Global")
    Document.create!(name: name, d_type: :people, document_category: @category, applies_to_all: true)
  end

  def plain_document(name = "Suelto")
    Document.create!(name: name, d_type: :people, document_category: @category, applies_to_all: false)
  end

  test "asigna a todos los activos y devuelve la cantidad" do
    3.times { |i| person(i + 1) }

    doc = plain_document
    afectadas = GlobalDocumentAssigner.new(doc).call

    assert_equal 3, afectadas
    assert_equal 3, AssignmentsDocument.where(document: doc, active: true).count
  end

  test "las asignaciones creadas en lote quedan bien formadas" do
    p = person(1)
    doc = plain_document

    GlobalDocumentAssigner.new(doc).call
    ad = AssignmentsDocument.find_by!(document: doc, assignated: p)

    assert ad.active?
    assert_not ad.custom?, "las creadas por propagación no son custom"
    assert_equal Date.current, ad.start_date
    assert_nil ad.end_date
    assert ad.created_at.present?, "insert_all tiene que setear los timestamps"
    assert ad.updated_at.present?
  end

  test "es idempotente: correrlo dos veces no duplica" do
    person(1)
    doc = plain_document

    assert_equal 1, GlobalDocumentAssigner.new(doc).call
    assert_equal 0, GlobalDocumentAssigner.new(doc).call
    assert_equal 1, AssignmentsDocument.where(document: doc).count
  end

  test "reactiva las bajas del sistema pero no las manuales" do
    del_sistema = person(1)
    manual = person(2)
    doc = plain_document
    GlobalDocumentAssigner.new(doc).call

    AssignmentsDocument.find_by!(document: doc, assignated: del_sistema).disable_from_profile
    AssignmentsDocument.find_by!(document: doc, assignated: manual).disable_manual

    afectadas = GlobalDocumentAssigner.new(doc).call

    assert_equal 1, afectadas, "sólo se reactiva la baja del sistema"
    assert AssignmentsDocument.find_by!(document: doc, assignated: del_sistema).active?
    assert_not AssignmentsDocument.find_by!(document: doc, assignated: manual).active?
  end

  test "no toca registros inactivos" do
    activa = person(1)
    inactiva = Person.create!(file: 9, name: "Zz", last_name: "Yy", company: @company, active: false)
    doc = plain_document

    assert_equal 1, GlobalDocumentAssigner.new(doc).call
    assert AssignmentsDocument.exists?(document: doc, assignated: activa)
    assert_not AssignmentsDocument.exists?(document: doc, assignated: inactiva)
  end

  test "deja un solo evento con el total en lugar de uno por asignacion" do
    5.times { |i| person(i + 1) }
    doc = plain_document

    assert_difference -> { Event.where(auditable_type: "AssignmentsDocument").count }, 0,
                      "el lote no debe generar un evento por asignación" do
      assert_difference -> { Event.where(auditable_type: "Document").count }, 1 do
        GlobalDocumentAssigner.new(doc).call
      end
    end

    evento = Event.where(auditable_type: "Document").order(:id).last
    assert_equal [0, 5], evento.changeset["assignments_created"]
    assert_includes evento.record_label, "5 asignada(s)"
  end

  test "sin cambios no escribe ningun evento" do
    doc = plain_document # sin personas en la base

    assert_no_difference -> { Event.count } do
      assert_equal 0, GlobalDocumentAssigner.new(doc).call
    end
  end

  test "un documento de vehiculos no alcanza a las personas" do
    person(1)
    truck_co = Company.create!(name: "V", d_type: :vehicles)
    Vehicle.create!(
      code: "V1", company: truck_co,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )
    doc = Document.create!(name: "Global V", d_type: :vehicles, document_category: @category)

    assert_equal 1, GlobalDocumentAssigner.new(doc).call
    assert_equal ["Vehicle"], AssignmentsDocument.where(document: doc).pluck(:assignated_type).uniq
  end
end
