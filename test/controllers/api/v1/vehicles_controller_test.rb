require "test_helper"

# El modal de documentos pendientes se alimenta del show. El listado NO los
# trae a propósito: calcularlos por fila sería un N+1.
class Api::V1::VehiclesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)

    @vtv = Document.create!(name: "VTV", d_type: :vehicles, expires: true, days_of_validity: 365,
                            document_category: @category, expiration_type: @exp_type,
                            required_for_alta: true)
    @titulo = Document.create!(name: "TITULO", d_type: :vehicles, expires: false,
                               document_category: @category, required_for_alta: true)

    @vehicle = Vehicle.create!(
      code: "V1", domain: "AA123BB", company: @company,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )

    admin = User.create!(name: "A", username: "admin_vc", email_address: "a_vc@x.com",
                         password: "secret123", role: :admin)
    post api_v1_session_path, params: { login: admin.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "el show devuelve los documentos pendientes del proceso" do
    get api_v1_vehicle_path(@vehicle), as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal "activo_en_proceso", data["status"]
    assert_equal true, data["in_process"]

    pendientes = data["pending_documents"].index_by { |d| d["name"] }
    assert_equal %w[TITULO VTV], pendientes.keys.sort
    assert_equal true,  pendientes["VTV"]["expires"]
    assert_equal false, pendientes["TITULO"]["expires"]
  end

  test "el listado no calcula los pendientes" do
    get api_v1_vehicles_path, as: :json
    assert_response :success

    fila = JSON.parse(response.body)["data"].find { |v| v["id"] == @vehicle.id }
    assert_equal "activo_en_proceso", fila["status"], "el estado sí viaja, para pintar la chapa"
    assert_not fila.key?("pending_documents"), "los pendientes no deben venir en la lista"
  end

  test "un vehiculo sin proceso abierto no trae pendientes" do
    @vehicle.assignments_documents.find_by!(document: @vtv)
            .document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 365)
    @vehicle.assignments_documents.find_by!(document: @titulo)
            .document_renovations.create!(renovation_date: Date.current)

    get api_v1_vehicle_path(@vehicle), as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal "activo", data["status"]
    assert_not data.key?("pending_documents")
  end

  test "al completar un documento el pendiente deja de listarse" do
    @vehicle.assignments_documents.find_by!(document: @vtv)
            .document_renovations.create!(renovation_date: Date.current, expiration_date: Date.current + 365)

    get api_v1_vehicle_path(@vehicle), as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal "activo_en_proceso", data["status"], "todavía falta el TITULO"
    assert_equal ["TITULO"], data["pending_documents"].map { |d| d["name"] }
  end
end
