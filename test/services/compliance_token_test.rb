require "test_helper"

class ComplianceTokenTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :people)
    @person = Person.create!(file: 1, name: "Ana", last_name: "Perez", company: @company)
  end

  test "resuelve al registro que lo genero" do
    assert_equal @person, ComplianceToken.resolve(ComplianceToken.generate(@person))
  end

  test "el token es seguro para usar en el path de una URL" do
    token = ComplianceToken.generate(@person)
    assert_match(/\A[A-Za-z0-9_\-.]+\z/, token, "no debe contener / + = que rompan la ruta")
  end

  test "no lleva el dni ni datos personales en claro" do
    @person.update!(dni: "30123456")
    token = ComplianceToken.generate(@person)
    assert_not_includes Base64.urlsafe_decode64(token.split("--").first), "30123456"
  end

  test "rechaza un token caducado" do
    assert_nil ComplianceToken.resolve(ComplianceToken.generate(@person, ttl: -1.second))
  end

  test "rechaza un token manipulado" do
    token = ComplianceToken.generate(@person)
    assert_nil ComplianceToken.resolve("#{token[0..-3]}xx")
  end

  test "rechaza basura" do
    assert_nil ComplianceToken.resolve("basura")
    assert_nil ComplianceToken.resolve("")
    assert_nil ComplianceToken.resolve(nil)
  end

  test "no resuelve un registro dado de baja" do
    token = ComplianceToken.generate(@person)
    @person.disable
    assert_nil ComplianceToken.resolve(token)
  end
end
