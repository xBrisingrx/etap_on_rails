require "test_helper"

class Api::V1::RenovationBatchesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Mensual", days: 30)

    @patente = Document.create!(name: "Patente", d_type: :vehicles, expires: true, days_of_validity: 30,
                                document_category: @category, expiration_type: @exp_type,
                                batch_loaded: true)
    @otro = Document.create!(name: "VTV", d_type: :vehicles, expires: true, days_of_validity: 365,
                             document_category: @category, expiration_type: @exp_type)

    @vehicle = vehicle("V1")
    AssignmentsDocument.create!(assignated: @vehicle, document: @patente, custom: true, start_date: Date.current)
  end

  def vehicle(code)
    Vehicle.create!(
      code: code, domain: "AA#{code}", company: @company,
      vehicle_type: VehicleType.create!(name: "T#{code}"),
      vehicle_model: VehicleModel.create!(name: "M#{code}", vehicle_brand: VehicleBrand.create!(name: "B#{code}")),
      vehicle_location: VehicleLocation.create!(name: "L#{code}")
    )
  end

  def user_with(role)
    User.create!(name: role.to_s, username: "#{role}_rb", email_address: "#{role}_rb@x.com",
                 password: "secret123", role: role)
  end

  def login_as(user)
    post api_v1_session_path, params: { login: user.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "requiere sesion" do
    get documents_api_v1_renovation_batches_path, as: :json
    assert_response :unauthorized
  end

  test "lista solo los documentos marcados para carga en lote" do
    login_as user_with(:admin)
    get documents_api_v1_renovation_batches_path, as: :json
    assert_response :success

    names = JSON.parse(response.body)["data"].map { |d| d["name"] }
    assert_includes names, "Patente"
    assert_not_includes names, "VTV"
  end

  test "lista los vehiculos que tienen el documento asignado" do
    login_as user_with(:admin)
    vehicle("V2") # activo pero sin el documento asignado

    get targets_api_v1_renovation_batches_path, params: { document_id: @patente.id }, as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal 1, data.size
    assert_equal "V1", data.first["code"]
  end

  test "crea la carga y propaga el vencimiento" do
    login_as user_with(:admin)

    post api_v1_renovation_batches_path, params: {
      renovation_batch: { document_id: @patente.id, renovation_date: "2026-10-01",
                          expiration_date: "2026-10-31", receipt_number: "A-1" },
      assignated_ids: [@vehicle.id]
    }, as: :json

    assert_response :created
    body = JSON.parse(response.body)
    assert_equal 1, body["meta"]["renovations"]
    assert_equal "A-1", body["data"]["receipt_number"]
  end

  test "rechaza la carga sin destinos" do
    login_as user_with(:admin)
    suelto = vehicle("V9")

    post api_v1_renovation_batches_path, params: {
      renovation_batch: { document_id: @patente.id, renovation_date: "2026-10-01", expiration_date: "2026-10-31" },
      assignated_ids: [suelto.id]
    }, as: :json

    assert_response :unprocessable_content
  end

  test "el rol user no puede crear cargas" do
    login_as user_with(:user)

    post api_v1_renovation_batches_path, params: {
      renovation_batch: { document_id: @patente.id, renovation_date: "2026-10-01", expiration_date: "2026-10-31" },
      assignated_ids: [@vehicle.id]
    }, as: :json

    assert_response :forbidden
  end

  test "el portero no accede" do
    login_as user_with(:portero)
    get documents_api_v1_renovation_batches_path, as: :json
    assert_response :forbidden
  end
end
