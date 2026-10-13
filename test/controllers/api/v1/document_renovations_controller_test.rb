require "test_helper"

# El comprobante de una carga en lote vive en el lote, no en cada renovación.
# El modal de vencimientos lo necesita en la respuesta para poder mostrarlo.
class Api::V1::DocumentRenovationsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Mensual", days: 30)

    @patente = Document.create!(name: "Patente", d_type: :vehicles, expires: true, days_of_validity: 30,
                                document_category: @category, expiration_type: @exp_type,
                                batch_loaded: true)

    @vehicle = Vehicle.create!(
      code: "V1", company: @company,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )
    @assignment = AssignmentsDocument.create!(assignated: @vehicle, document: @patente,
                                              custom: true, start_date: Date.current)

    admin = User.create!(name: "A", username: "admin_dr", email_address: "a_dr@x.com",
                         password: "secret123", role: :admin)
    post api_v1_session_path, params: { login: admin.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "devuelve el comprobante y el archivo de la carga en lote" do
    result = RenovationBatchLoader.new(
      @patente,
      renovation_date: Date.current,
      expiration_date: Date.current + 30,
      receipt_number: "A-0001",
      assignated_ids: [@vehicle.id],
      files: [fixture_file_upload_stub]
    ).call
    assert_equal 1, result.renovations.size

    get api_v1_assignments_document_document_renovations_path(@assignment), as: :json
    assert_response :success

    renovation = JSON.parse(response.body)["data"].first
    batch = renovation["renovation_batch"]

    assert_not_nil batch, "la renovación debe traer su carga en lote"
    assert_equal "A-0001", batch["receipt_number"]
    assert_equal 1, batch["files"].size
    assert_equal "comprobante.txt", batch["files"].first["filename"]
    assert batch["files"].first["url"].present?
  end

  test "las renovaciones sueltas traen renovation_batch en nil" do
    otro = Document.create!(name: "VTV", d_type: :vehicles, expires: true, days_of_validity: 365,
                            document_category: @category, expiration_type: @exp_type)
    assignment = AssignmentsDocument.create!(assignated: @vehicle, document: otro,
                                             custom: true, start_date: Date.current)
    assignment.document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 365)

    get api_v1_assignments_document_document_renovations_path(assignment), as: :json
    assert_response :success

    assert_nil JSON.parse(response.body)["data"].first["renovation_batch"]
  end

  private

  def fixture_file_upload_stub
    Rack::Test::UploadedFile.new(StringIO.new("comprobante de pago"), "text/plain", original_filename: "comprobante.txt")
  end
end
