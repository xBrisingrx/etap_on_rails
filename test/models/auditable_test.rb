require "test_helper"

class AuditableTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "ACME Test", d_type: :people)
  end

  test "crear un registro genera un Event de tipo create" do
    assert_equal 1, @company.events.where(action: "create").count
    event = @company.events.find_by(action: "create")
    assert_equal "ACME Test", event.record_label
    assert_includes event.changeset.keys, "name"
  end

  test "editar un registro genera un Event de tipo update con el diff" do
    @company.update!(name: "ACME S.A.")
    event = @company.events.where(action: "update").last
    assert_equal ["ACME Test", "ACME S.A."], event.changeset["name"]
  end

  test "la baja es lógica: active pasa a false y queda auditada" do
    @company.disable
    assert_not @company.reload.active?
    assert Company.where(id: @company.id).exists?, "el registro no debe borrarse físicamente"

    event = @company.events.where(action: "update").last
    assert_equal [true, false], event.changeset["active"]
  end

  test "el password_digest nunca se guarda en el log" do
    user = User.create!(name: "Tester", username: "tester", email_address: "t@x.com", password: "password123")
    event = user.events.find_by(action: "create")
    assert_not_includes event.changeset.keys, "password_digest"
  end
end
