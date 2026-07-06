require "test_helper"

# Documentos "aplica a todos": se asignan a todas las personas/vehículos
# activos del tipo, y a los que se registren después.
class AppliesToAllTest < ActiveSupport::TestCase
  setup do
    @company   = Company.create!(name: "C", d_type: :people)
    @category  = DocumentCategory.create!(name: "Cat")
    @active    = Person.create!(file: 1, name: "Aa", last_name: "Bb", company: @company)
    @inactive  = Person.create!(file: 2, name: "Cc", last_name: "Dd", company: @company, active: false)
  end

  def assigned?(person, document)
    person.assignments_documents.actives.exists?(document: document)
  end

  test "crear un documento que aplica a todos lo asigna a las personas activas" do
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: true)

    assert assigned?(@active, doc)
    assert_not assigned?(@inactive, doc), "no debe asignarse a personas inactivas"
  end

  test "una persona nueva recibe los documentos que aplican a todos" do
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: true)
    nueva = Person.create!(file: 3, name: "Ee", last_name: "Ff", company: @company)

    assert assigned?(nueva, doc)
  end

  test "activar aplica a todos en un documento existente lo propaga" do
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: false)
    assert_not assigned?(@active, doc)

    doc.update!(applies_to_all: true)
    assert assigned?(@active, doc)
  end

  test "no reasigna ni duplica si ya existe la asignación" do
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: true)

    assert_no_difference -> { AssignmentsDocument.count } do
      doc.update!(name: "Global v2")           # otro cambio, no toca applies_to_all
      Document.create!(name: "Otro", d_type: :people, document_category: @category) # doc no global
    end
    assert_equal 1, @active.assignments_documents.where(document: doc).count
  end

  test "un documento de personas no se asigna a vehículos" do
    truck_co = Company.create!(name: "V", d_type: :vehicles)
    vehicle  = Vehicle.create!(
      code: "V1", company: truck_co,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: true)

    assert_not vehicle.assignments_documents.exists?(document: doc)
  end

  test "no reactiva una asignación dada de baja manualmente (custom)" do
    doc = Document.create!(name: "Global", d_type: :people, document_category: @category, applies_to_all: true)
    @active.assignments_documents.find_by(document: doc).disable_manual

    doc.update!(applies_to_all: false)
    doc.update!(applies_to_all: true) # re-dispara la propagación del mismo documento

    assert_not assigned?(@active, doc), "la baja manual no debe revivir por la propagación"
  end
end
