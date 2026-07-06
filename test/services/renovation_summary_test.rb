require "test_helper"

class RenovationSummaryTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)
  end

  def person(file)
    Person.create!(file: file, name: "N#{file}", last_name: "L#{file}", company: @company)
  end

  def expiring_document(name)
    Document.create!(name: name, d_type: :people, expires: true, days_of_validity: 365,
                     document_category: @category, expiration_type: @exp_type)
  end

  def assign(person, document)
    AssignmentsDocument.create!(assignated: person, document: document, custom: true, start_date: Date.current)
  end

  test "porcentaje vigente por documento y total" do
    doc = expiring_document("Carnet")
    vigente = assign(person(1), doc)
    vencido = assign(person(2), doc)
    assign(person(3), doc) # sin renovación

    vigente.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 100)
    vencido.document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 10)

    result = RenovationSummary.new("people").as_json

    assert_equal 3, result[:total]
    assert_equal 1, result[:valid]
    assert_equal 33, result[:percentage]

    carnet = result[:documents].find { |d| d[:name] == "Carnet" }
    assert_equal({ id: doc.id, name: "Carnet", total: 3, valid: 1, percentage: 33 }, carnet)
  end

  test "ignora documentos que no vencen y vencimientos en el límite (hoy = vigente)" do
    no_vence = Document.create!(name: "No vence", d_type: :people, expires: false,
                                document_category: @category)
    assign(person(1), no_vence)

    doc = expiring_document("Hoy")
    ad = assign(person(2), doc)
    ad.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current)

    result = RenovationSummary.new("people").as_json

    assert_equal 1, result[:total]
    assert_equal 1, result[:valid]
    assert_equal 100, result[:percentage]
    assert_equal ["Hoy"], result[:documents].map { |d| d[:name] }
  end

  test "toma la renovación de mayor expiración (la última renueva un vencido)" do
    doc = expiring_document("Carnet")
    ad = assign(person(1), doc)
    ad.document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 10)
    ad.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 200)

    result = RenovationSummary.new("people").as_json
    assert_equal 100, result[:percentage]
  end

  test "sin asignaciones, porcentaje 0" do
    expiring_document("Carnet")
    result = RenovationSummary.new("people").as_json
    assert_equal 0, result[:total]
    assert_equal 0, result[:percentage]
    assert_empty result[:documents]
  end
end
