require "test_helper"

class VehicleTest < ActiveSupport::TestCase
  setup do
    @brand    = VehicleBrand.create!(name: "MarcaTest")
    @model    = VehicleModel.create!(name: "ModeloTest", vehicle_brand: @brand)
    @type     = VehicleType.create!(name: "TipoTest")
    @location = VehicleLocation.create!(name: "UbicacionTest")
    @company  = Company.create!(name: "FlotaTest", d_type: :vehicles)
    @vehicle  = Vehicle.create!(
      code: "T-001", vehicle_model: @model, vehicle_type: @type,
      vehicle_location: @location, company: @company
    )
  end

  test "la marca se obtiene a través del modelo" do
    assert_equal "MarcaTest", @vehicle.vehicle_brand.name
    assert_equal "MarcaTest", @vehicle.brand_name
  end

  test "el vehículo pertenece a una empresa de tipo vehicles" do
    assert @vehicle.company.d_type_vehicles?
  end

  test "baja lógica: active false y el registro no se borra" do
    @vehicle.disable
    assert_not @vehicle.reload.active?
    assert Vehicle.where(id: @vehicle.id).exists?
  end

  test "crear un vehículo queda auditado" do
    assert_equal 1, @vehicle.events.where(action: "create").count
  end

  test "puede adjuntar varias imágenes" do
    @vehicle.images.attach(io: StringIO.new("img1"), filename: "a.png", content_type: "image/png")
    @vehicle.images.attach(io: StringIO.new("img2"), filename: "b.png", content_type: "image/png")
    assert_equal 2, @vehicle.images.count
  end
end
