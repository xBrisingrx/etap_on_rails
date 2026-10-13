require "test_helper"

# Verifica lo sensible del control de acceso: que la pantalla pública funcione
# sin sesión, y que el lookup esté restringido a admin y portero.
class Api::V1::ComplianceControllerTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @person = Person.create!(file: 1, name: "Ana", last_name: "Perez", dni: "30123456", company: @company)
    @token = ComplianceToken.generate(@person)
  end

  def user_with(role)
    User.create!(name: role.to_s, username: "#{role}_u", email_address: "#{role}@x.com",
                 password: "secret123", role: role)
  end

  def login_as(user)
    post api_v1_session_path, params: { login: user.username, password: "secret123" }, as: :json
    assert_response :success
  end

  # --- Resultado del QR: requiere sesión de admin o portero ---

  test "show requiere sesion" do
    get "/api/v1/compliance/#{@token}", as: :json
    assert_response :unauthorized
  end

  test "show prohibido al rol user" do
    login_as user_with(:user)
    get "/api/v1/compliance/#{@token}", as: :json
    assert_response :forbidden
  end

  test "show permitido al portero" do
    login_as user_with(:portero)
    get "/api/v1/compliance/#{@token}", as: :json
    assert_response :success
    body = JSON.parse(response.body)["data"]
    assert_equal "Perez Ana", body["label"]
    assert_includes body.keys, "apto"
  end

  test "show permitido al admin" do
    login_as user_with(:admin)
    get "/api/v1/compliance/#{@token}", as: :json
    assert_response :success
  end

  test "show no expone el dni" do
    login_as user_with(:portero)
    get "/api/v1/compliance/#{@token}", as: :json
    assert_response :success
    assert_not_includes response.body, "30123456"
  end

  test "show rechaza un token caducado" do
    login_as user_with(:portero)
    get "/api/v1/compliance/#{ComplianceToken.generate(@person, ttl: -1.second)}", as: :json
    assert_response :not_found
  end

  test "show rechaza un token invalido" do
    login_as user_with(:portero)
    get "/api/v1/compliance/basura", as: :json
    assert_response :not_found
  end

  # --- Lookup: público (autoconsulta del propio QR) ---

  test "lookup responde sin sesion" do
    get "/api/v1/compliance/lookup", params: { q: "30123456" }, as: :json
    assert_response :success
    data = JSON.parse(response.body)["data"]
    assert_equal 1, data.size
    assert data.first["token"].present?
  end

  test "lookup no expone el nombre de la persona" do
    get "/api/v1/compliance/lookup", params: { q: "30123456" }, as: :json
    assert_response :success
    assert_not_includes response.body, "Perez"
    assert_not_includes response.body, "Ana"
  end

  test "lookup identifica a la persona por legajo" do
    get "/api/v1/compliance/lookup", params: { q: "30123456" }, as: :json
    assert_equal "Legajo 1", JSON.parse(response.body)["data"].first["label"]
  end

  test "el token del lookup publico sirve para consultar el estado con sesion" do
    get "/api/v1/compliance/lookup", params: { q: "30123456" }, as: :json
    token = JSON.parse(response.body)["data"].first["token"]

    login_as user_with(:portero)
    get "/api/v1/compliance/#{token}", as: :json
    assert_response :success
    assert_equal "Perez Ana", JSON.parse(response.body)["data"]["label"]
  end

  test "el portero no puede leer el resto del sistema" do
    login_as user_with(:portero)
    get api_v1_people_path, as: :json
    assert_response :forbidden
  end

  test "el rol user si puede leer el resto del sistema" do
    login_as user_with(:user)
    get api_v1_people_path, as: :json
    assert_response :success
  end
end
