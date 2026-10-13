require "test_helper"

class ComplianceCheckTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)
  end

  def person(file = 1)
    Person.create!(file: file, name: "N#{file}", last_name: "L#{file}", company: @company)
  end

  def document(name, expires:)
    Document.create!(name: name, d_type: :people, expires: expires,
                     days_of_validity: expires ? 365 : nil,
                     document_category: @category, expiration_type: (expires ? @exp_type : nil))
  end

  def assign(record, doc)
    AssignmentsDocument.create!(assignated: record, document: doc, custom: true, start_date: Date.current)
  end

  test "apto cuando todos los que vencen estan vigentes" do
    p = person
    a = assign(p, document("Carnet", expires: true))
    a.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 30)

    result = ComplianceCheck.new(p).as_json
    assert result[:apto]
    assert_equal 1, result[:total]
    assert_equal 1, result[:valid]
    assert_empty result[:expired]
    assert_empty result[:missing]
  end

  test "no apto con un documento vencido y lo informa con su fecha" do
    p = person
    a = assign(p, document("Carnet", expires: true))
    a.document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 5)

    result = ComplianceCheck.new(p).as_json
    assert_not result[:apto]
    assert_equal [{ name: "Carnet", expiration_date: Date.current - 5 }], result[:expired]
    assert_empty result[:missing]
  end

  test "el que vence sin renovacion cuenta como sin presentar, no como vencido" do
    p = person
    assign(p, document("Carnet", expires: true))

    result = ComplianceCheck.new(p).as_json
    assert_not result[:apto]
    assert_empty result[:expired]
    assert_equal [{ name: "Carnet" }], result[:missing]
  end

  test "el que no vence alcanza con que este cargado" do
    p = person
    a = assign(p, document("Titulo", expires: false))
    # Sin fecha de expiración: no vence.
    a.document_renovations.create!(renovation_date: Date.current)

    result = ComplianceCheck.new(p).as_json
    assert result[:apto], "deberia ser apto: el que no vence solo requiere estar cargado"
    assert_equal 1, result[:valid]
  end

  test "el que no vence sin cargar deja no apto" do
    p = person
    assign(p, document("Titulo", expires: false))

    result = ComplianceCheck.new(p).as_json
    assert_not result[:apto]
    assert_equal [{ name: "Titulo" }], result[:missing]
  end

  test "sin documentos asignados no es apto" do
    result = ComplianceCheck.new(person).as_json
    assert_not result[:apto]
    assert_equal 0, result[:total]
  end

  test "las asignaciones dadas de baja no se evaluan" do
    p = person
    a = assign(p, document("Carnet", expires: true))
    a.document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 5)
    a.update!(active: false, end_date: Date.current)

    result = ComplianceCheck.new(p).as_json
    assert_equal 0, result[:total]
  end

  test "vigentes mas vencidos mas sin presentar es igual al total" do
    p = person
    vig = assign(p, document("A", expires: true))
    vig.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 10)
    ven = assign(p, document("B", expires: true))
    ven.document_renovations.create!(renovation_date: Date.current - 400, expiration_date: Date.current - 1)
    assign(p, document("C", expires: true))

    r = ComplianceCheck.new(p).as_json
    assert_equal r[:total], r[:valid] + r[:expired].size + r[:missing].size
    assert_equal 3, r[:total]
  end
end
