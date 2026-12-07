require "test_helper"

# El modal de documentos pendientes también tiene que servir para la baja:
# el estado "inactivo en proceso" se clickea y muestra lo que exige el motivo.
class Api::V1::BajaProcessTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @venta = ActivityReason.create!(d_type: :vehicles, kind: :baja, reason: "Venta")

    @form08 = Document.create!(name: "Formulario 08", d_type: :vehicles, expires: false,
                               document_category: @category)
    @venta.documents << @form08

    @vehicle = Vehicle.create!(
      code: "V1", domain: "AA123BB", company: @company,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )

    admin = User.create!(name: "A", username: "admin_bp", email_address: "a_bp@x.com",
                         password: "secret123", role: :admin)
    post api_v1_session_path, params: { login: admin.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "el show de un registro en baja en proceso lista lo que exige el motivo" do
    @vehicle.change_status!(action: :baja, reason_id: @venta.id)

    get api_v1_vehicle_path(@vehicle), as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal "inactivo_en_proceso", data["status"]
    assert_equal false, data["active"]
    assert_equal true, data["in_process"]
    assert_equal ["Formulario 08"], data["pending_documents"].map { |d| d["name"] }
  end

  test "al completar la documentacion el show deja de listar pendientes" do
    @vehicle.change_status!(action: :baja, reason_id: @venta.id)
    @vehicle.assignments_documents.find_by!(document: @form08)
            .document_renovations.create!(renovation_date: Date.current)

    get api_v1_vehicle_path(@vehicle), as: :json
    assert_response :success

    data = JSON.parse(response.body)["data"]
    assert_equal "inactivo", data["status"]
    assert_not data.key?("pending_documents")
  end

  test "el listado de inactivos trae el estado para pintar la chapa" do
    @vehicle.change_status!(action: :baja, reason_id: @venta.id)

    get api_v1_vehicles_path, params: { active: "false" }, as: :json
    assert_response :success

    fila = JSON.parse(response.body)["data"].find { |v| v["id"] == @vehicle.id }
    assert_equal "inactivo_en_proceso", fila["status"]
    assert_equal true, fila["in_process"]
    assert_not fila.key?("pending_documents"), "en la lista no se calculan"
  end

  # Cadena completa del modal: lista los pendientes, encuentra la asignación,
  # carga el vencimiento por el endpoint de renovaciones y el estado se cierra.
  test "cargar el vencimiento por el endpoint del modal cierra la baja" do
    @vehicle.change_status!(action: :baja, reason_id: @venta.id)

    # 1. El detalle dice qué falta.
    get api_v1_vehicle_path(@vehicle), as: :json
    pendiente = JSON.parse(response.body)["data"]["pending_documents"].first
    assert_equal "Formulario 08", pendiente["name"]

    # 2. El modal busca la asignación de ese documento.
    get api_v1_assignments_documents_path,
        params: { assignated_type: "Vehicle", assignated_id: @vehicle.id }, as: :json
    assignment = JSON.parse(response.body)["data"].find { |ad| ad["document"]["id"] == pendiente["id"] }
    assert_not_nil assignment, "el documento exigido tiene que estar asignado"

    # 3. Carga el vencimiento por el mismo endpoint que usa RenovationsModal.
    post api_v1_assignments_document_document_renovations_path(assignment["id"]),
         params: { document_renovation: { renovation_date: Date.current.to_s } }, as: :json
    assert_response :created

    # 4. El estado quedó cerrado.
    get api_v1_vehicle_path(@vehicle), as: :json
    data = JSON.parse(response.body)["data"]
    assert_equal "inactivo", data["status"]
    assert_equal false, data["in_process"]
    assert_not data.key?("pending_documents")
  end

  # El combo de Vencimientos tiene que poder elegir un registro en baja en
  # proceso: si no, no hay forma de cargarle los documentos que le faltan.
  test "los inactivos en proceso aparecen pidiendo active=all" do
    @vehicle.change_status!(action: :baja, reason_id: @venta.id)

    get api_v1_vehicles_path, params: { active: "all", per_page: 1000 }, as: :json
    assert_response :success

    fila = JSON.parse(response.body)["data"].find { |v| v["id"] == @vehicle.id }
    assert_not_nil fila
    assert_equal false, fila["active"]
    assert_equal true, fila["in_process"]
  end
end
