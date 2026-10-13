require "test_helper"

# El Seguro se carga sólo desde la póliza de la aseguradora, no a mano desde
# la vista de vencimientos.
class InsuranceRenovationTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)
    @vehicle = vehicle("V1")

    @seguro = Document.create!(name: "SEGURO", d_type: :vehicles, expires: true, days_of_validity: 365,
                               document_category: @category, expiration_type: @exp_type,
                               requires_insurer: true)
    @otro = Document.create!(name: "VTV", d_type: :vehicles, expires: true, days_of_validity: 365,
                             document_category: @category, expiration_type: @exp_type)
  end

  def vehicle(code)
    Vehicle.create!(
      code: code, company: @company,
      vehicle_type: VehicleType.create!(name: "T#{code}"),
      vehicle_model: VehicleModel.create!(name: "M#{code}", vehicle_brand: VehicleBrand.create!(name: "B#{code}")),
      vehicle_location: VehicleLocation.create!(name: "L#{code}")
    )
  end

  def assign(record, document)
    AssignmentsDocument.create!(assignated: record, document: document, custom: true, start_date: Date.current)
  end

  test "no se puede cargar el Seguro a mano" do
    assignment = assign(@vehicle, @seguro)
    renovation = assignment.document_renovations.build(
      renovation_date: Date.current, expiration_date: Date.current + 365
    )

    assert_not renovation.save
    assert_includes renovation.errors.full_messages.join, "se carga desde la póliza"
  end

  test "la poliza si puede generar la renovacion del Seguro" do
    assignment = assign(@vehicle, @seguro)
    aseguradora = Aseguradora.create!(name: "La Segunda")
    poliza = aseguradora.polizas.create!(renovation_date: Date.current, expiration_date: Date.current + 365)

    renovation = assignment.document_renovations.build(
      poliza: poliza, renovation_date: Date.current, expiration_date: Date.current + 365
    )

    assert renovation.save, renovation.errors.full_messages.join(" · ")
  end

  test "PolizaLoader sigue funcionando con la restriccion puesta" do
    assignment = assign(@vehicle, @seguro)
    aseguradora = Aseguradora.create!(name: "La Segunda")
    assignment.update!(aseguradora: aseguradora)

    result = PolizaLoader.new(aseguradora,
                              renovation_date: Date.current,
                              expiration_date: Date.current + 365,
                              number: "P-1").call

    assert_equal 1, result.renovations.size
    assert_equal poliza_id = result.poliza.id, result.renovations.first.poliza_id
    assert poliza_id.present?
  end

  test "los otros documentos se siguen cargando a mano" do
    assignment = assign(@vehicle, @otro)
    renovation = assignment.document_renovations.build(
      renovation_date: Date.current, expiration_date: Date.current + 365
    )

    assert renovation.save, renovation.errors.full_messages.join(" · ")
  end

  test "una renovacion de Seguro vieja sin poliza se puede seguir dando de baja" do
    assignment = assign(@vehicle, @seguro)
    # Simula los datos que ya existen: cargados antes de la restricción.
    legacy = assignment.document_renovations.build(
      renovation_date: Date.current, expiration_date: Date.current + 365
    )
    legacy.save!(validate: false)

    assert legacy.disable, "la validación es on: :create, no debe frenar la baja"
    assert_not legacy.reload.active?
  end
end
