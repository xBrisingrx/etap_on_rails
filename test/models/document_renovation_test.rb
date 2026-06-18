require "test_helper"

class DocumentRenovationTest < ActiveSupport::TestCase
  setup do
    company = Company.create!(name: "C", d_type: :people)
    person  = Person.create!(file: 1, name: "Aa", last_name: "Bb", company: company)
    @doc = Document.create!(
      name: "Carnet", d_type: :people, expires: true, days_of_validity: 365,
      document_category: DocumentCategory.create!(name: "Cat"),
      expiration_type: ExpirationType.create!(name: "Anual", days: 365)
    )
    @ad  = AssignmentsDocument.create!(assignated: person, document: @doc, custom: true, start_date: Date.current)
  end

  test "un documento que vence exige fechas en la renovación" do
    r = @ad.document_renovations.new
    assert_not r.valid?
    assert r.errors[:renovation_date].present?
    assert r.errors[:expiration_date].present?
  end

  test "el último vencimiento es el de mayor fecha de expiración" do
    @ad.document_renovations.create!(renovation_date: Date.today, expiration_date: Date.today + 100)
    last = @ad.document_renovations.create!(renovation_date: Date.today, expiration_date: Date.today + 300)
    assert_equal last.id, @ad.reload.last_active_renovation.id
    assert @ad.renovations?
  end

  test "se pueden adjuntar varios archivos a un vencimiento" do
    r = @ad.document_renovations.create!(renovation_date: Date.today, expiration_date: Date.today + 100)
    r.files.attach(io: StringIO.new("a"), filename: "a.pdf", content_type: "application/pdf")
    r.files.attach(io: StringIO.new("b"), filename: "b.pdf", content_type: "application/pdf")
    assert_equal 2, r.files.count
  end

  test "baja lógica de un vencimiento" do
    r = @ad.document_renovations.create!(renovation_date: Date.today, expiration_date: Date.today + 100)
    r.disable
    assert_not r.reload.active?
    assert_nil @ad.reload.last_active_renovation
  end
end
