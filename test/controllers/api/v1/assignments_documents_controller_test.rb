require "test_helper"

# La vista de Vencimientos se alimenta de este endpoint. Necesita recibir
# requires_insurer para ocultar el formulario de carga en el Seguro.
class Api::V1::AssignmentsDocumentsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)

    @vehicle = Vehicle.create!(
      code: "V1", company: @company,
      vehicle_type: VehicleType.create!(name: "T"),
      vehicle_model: VehicleModel.create!(name: "M", vehicle_brand: VehicleBrand.create!(name: "B")),
      vehicle_location: VehicleLocation.create!(name: "L")
    )

    @seguro = Document.create!(name: "SEGURO", d_type: :vehicles, expires: true, days_of_validity: 365,
                              document_category: @category, expiration_type: @exp_type,
                              requires_insurer: true)
    @vtv = Document.create!(name: "VTV", d_type: :vehicles, expires: true, days_of_validity: 365,
                            document_category: @category, expiration_type: @exp_type)

    [@seguro, @vtv].each do |doc|
      AssignmentsDocument.create!(assignated: @vehicle, document: doc, custom: true, start_date: Date.current)
    end

    admin = User.create!(name: "A", username: "admin_ad", email_address: "a_ad@x.com",
                         password: "secret123", role: :admin)
    post api_v1_session_path, params: { login: admin.username, password: "secret123" }, as: :json
    assert_response :success
  end

  test "expone requires_insurer para distinguir el documento de Seguro" do
    get api_v1_assignments_documents_path,
        params: { assignated_type: "Vehicle", assignated_id: @vehicle.id }, as: :json
    assert_response :success

    by_name = JSON.parse(response.body)["data"].index_by { |ad| ad["document"]["name"] }

    assert_equal true,  by_name["SEGURO"]["document"]["requires_insurer"]
    assert_equal false, by_name["VTV"]["document"]["requires_insurer"]
  end
end
