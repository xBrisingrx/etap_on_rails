require "test_helper"

# Estas acciones exponen nombres de personas y vehículos con su estado
# documental, así que no alcanza con estar logueado: el portero queda afuera.
class Api::V1::ExpirationsControllerTest < ActionDispatch::IntegrationTest
  ACTIONS = {
    "index"     => "/api/v1/expirations",
    "summary"   => "/api/v1/expirations/summary",
    "resources" => "/api/v1/expirations/resources",
    "news"      => "/api/v1/expirations/news"
  }.freeze

  def user_with(role)
    User.create!(name: role.to_s, username: "#{role}_u", email_address: "#{role}@x.com",
                 password: "secret123", role: role)
  end

  def login_as(user)
    post api_v1_session_path, params: { login: user.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "todas las acciones requieren sesion" do
    ACTIONS.each do |name, path|
      get path, as: :json
      assert_response :unauthorized, "#{name} deberia pedir sesion"
    end
  end

  test "todas las acciones estan prohibidas al portero" do
    login_as user_with(:portero)
    ACTIONS.each do |name, path|
      get path, as: :json
      assert_response :forbidden, "#{name} no deberia estar disponible para el portero"
    end
  end

  test "el rol user puede leer todas las acciones" do
    login_as user_with(:user)
    ACTIONS.each do |name, path|
      get path, as: :json
      assert_response :success, "#{name} deberia estar disponible para user"
    end
  end

  test "el admin puede leer todas las acciones" do
    login_as user_with(:admin)
    ACTIONS.each do |name, path|
      get path, as: :json
      assert_response :success, "#{name} deberia estar disponible para admin"
    end
  end

  test "el portero no recibe nombres de personas en news" do
    company = Company.create!(name: "C", d_type: :people)
    Person.create!(file: 1, name: "Ana", last_name: "Perez", company: company)

    login_as user_with(:portero)
    get "/api/v1/expirations/news", as: :json
    assert_response :forbidden
    assert_not_includes response.body, "Perez"
  end
end
