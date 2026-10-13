require "test_helper"

class RenovationBatchLoaderTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Mensual", days: 30)

    @patente = Document.create!(name: "Patente", d_type: :vehicles, expires: true, days_of_validity: 30,
                                document_category: @category, expiration_type: @exp_type,
                                batch_loaded: true)

    @v1 = vehicle("V1")
    @v2 = vehicle("V2")
    @v3 = vehicle("V3") # con el documento asignado pero no se selecciona
    [@v1, @v2, @v3].each { |v| assign(v, @patente) }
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

  def load_batch(ids, **opts)
    RenovationBatchLoader.new(
      @patente,
      renovation_date: opts.fetch(:renovation_date, Date.current),
      expiration_date: opts.fetch(:expiration_date, Date.current + 30),
      receipt_number: opts.fetch(:receipt_number, "COMP-1"),
      assignated_ids: ids
    ).call
  end

  test "genera una renovacion por vehiculo seleccionado" do
    result = load_batch([@v1.id, @v2.id])

    assert_equal 2, result.renovations.size
    assert result.renovations.all? { |r| r.renovation_batch_id == result.batch.id }
    assert_equal [Date.current + 30], result.renovations.map(&:expiration_date).uniq
  end

  test "no toca a los vehiculos que no se seleccionaron" do
    load_batch([@v1.id])

    assignment = AssignmentsDocument.find_by(assignated: @v3, document: @patente)
    assert_equal 0, assignment.document_renovations.count
  end

  test "guarda el numero de comprobante en el lote y no en cada renovacion" do
    result = load_batch([@v1.id], receipt_number: "A-0001")

    assert_equal "A-0001", result.batch.receipt_number
    assert_equal "A-0001", result.renovations.first.renovation_batch.receipt_number
  end

  test "ignora ids que no tienen el documento asignado" do
    suelto = vehicle("V9") # no tiene Patente asignada
    result = load_batch([@v1.id, suelto.id])

    assert_equal 1, result.renovations.size
  end

  test "falla si no queda ningun destino" do
    suelto = vehicle("V9")

    assert_raises(RenovationBatchLoader::NoTargets) { load_batch([suelto.id]) }
    assert_raises(RenovationBatchLoader::NoTargets) { load_batch([]) }
  end

  test "no deja el lote creado si falla el fan-out" do
    assert_no_difference -> { RenovationBatch.count } do
      assert_raises(ActiveRecord::RecordInvalid) do
        # Sin fecha de vencimiento: el documento vence, así que la renovación es inválida.
        load_batch([@v1.id], expiration_date: nil)
      end
    end
  end

  test "la baja del lote arrastra sus renovaciones" do
    result = load_batch([@v1.id, @v2.id])

    result.batch.disable

    assert_not result.batch.reload.active?
    assert_equal 0, result.batch.document_renovations.where(active: true).count
  end

  test "ignora asignaciones dadas de baja" do
    AssignmentsDocument.find_by(assignated: @v2, document: @patente).update!(active: false, end_date: Date.current)

    result = load_batch([@v1.id, @v2.id])

    assert_equal 1, result.renovations.size
  end

  test "la carga manual del documento en lote esta bloqueada" do
    assignment = AssignmentsDocument.find_by(assignated: @v1, document: @patente)
    manual = assignment.document_renovations.build(
      renovation_date: Date.current, expiration_date: Date.current + 30
    )

    assert_not manual.save
    assert_includes manual.errors.full_messages.join, "se carga desde su módulo"
  end
end
