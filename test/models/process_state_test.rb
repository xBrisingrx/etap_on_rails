require "test_helper"

# Estado "en proceso" de vehículos: el alta/baja queda abierta hasta tener al
# día los documentos marcados como requeridos para esa acción.
class ProcessStateTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)
    @motivo_baja = ActivityReason.create!(d_type: :vehicles, kind: :baja, reason: "Venta")
    @motivo_alta = ActivityReason.create!(d_type: :vehicles, kind: :alta, reason: "Compra")
  end

  def vehicle(code = "V1")
    Vehicle.create!(
      code: code, company: @company,
      vehicle_type: VehicleType.create!(name: "T#{code}"),
      vehicle_model: VehicleModel.create!(name: "M#{code}", vehicle_brand: VehicleBrand.create!(name: "B#{code}")),
      vehicle_location: VehicleLocation.create!(name: "L#{code}")
    )
  end

  def document(name, expires: true, **flags)
    Document.create!(name: name, d_type: :vehicles, expires: expires,
                     days_of_validity: (365 if expires),
                     expiration_type: (@exp_type if expires),
                     document_category: @category, **flags)
  end

  def load_renovation(v, doc, expiration: Date.current + 365)
    v.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current, expiration_date: expiration)
  end

  # --- Alta ---

  test "sin documentos requeridos el alta queda completa" do
    v = vehicle
    assert_equal "activo", v.reload.status
    assert_not v.in_process?
  end

  test "con un documento requerido para el alta queda en proceso" do
    document("VTV", required_for_alta: true)
    v = vehicle

    assert_equal "activo_en_proceso", v.reload.status
    assert v.active?, "en proceso sigue estando activo"
  end

  test "el documento requerido se le asigna al darlo de alta" do
    doc = document("VTV", required_for_alta: true)
    v = vehicle

    assert v.assignments_documents.actives.exists?(document: doc)
  end

  test "al cargar la renovacion el alta se completa" do
    doc = document("VTV", required_for_alta: true)
    v = vehicle
    assert v.reload.in_process?

    load_renovation(v, doc)

    assert_equal "activo", v.reload.status
  end

  test "una renovacion vencida no completa el alta" do
    doc = document("VTV", required_for_alta: true)
    v = vehicle

    load_renovation(v, doc, expiration: Date.current - 1)

    assert_equal "activo_en_proceso", v.reload.status
  end

  test "un documento que no vence se completa con solo estar cargado" do
    doc = document("TITULO", expires: false, required_for_alta: true)
    v = vehicle
    assert v.reload.in_process?

    v.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current)

    assert_equal "activo", v.reload.status
  end

  test "con varios requeridos no se completa hasta tenerlos todos" do
    a = document("VTV", required_for_alta: true)
    b = document("RUTA", required_for_alta: true)
    v = vehicle

    load_renovation(v, a)
    assert_equal "activo_en_proceso", v.reload.status, "todavía falta el segundo"

    load_renovation(v, b)
    assert_equal "activo", v.reload.status
  end

  # --- No retroactividad: el requisito rige desde que se marca ---

  test "los vehiculos ya dados de alta no se ven afectados" do
    v = vehicle
    assert_equal "activo", v.reload.status

    document("VTV", required_for_alta: true) # se marca después

    assert_equal "activo", v.reload.status, "un vehículo ya activo no debe pasar a en proceso"
  end

  test "el requisito aplica recien en la siguiente alta" do
    v = vehicle
    document("VTV", required_for_alta: true)
    v.change_status!(action: :baja, reason_id: @motivo_baja.id)
    v.change_status!(action: :alta, reason_id: @motivo_alta.id)

    assert_equal "activo_en_proceso", v.reload.status
  end

  # --- Baja ---

  test "la baja queda en proceso si falta un documento del motivo" do
    @motivo_baja.documents << document("FORMULARIO 08", expires: false)
    v = vehicle
    assert_equal "activo", v.reload.status, "el doc es del motivo de baja, no afecta el alta"

    v.change_status!(action: :baja, reason_id: @motivo_baja.id)

    assert_equal "inactivo_en_proceso", v.reload.status
    assert_not v.active?
  end

  test "al cargar el documento del motivo la baja se completa" do
    doc = document("FORMULARIO 08", expires: false)
    @motivo_baja.documents << doc
    v = vehicle
    v.change_status!(action: :baja, reason_id: @motivo_baja.id)

    v.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current)

    assert_equal "inactivo", v.reload.status
  end

  test "los requisitos de alta y baja son independientes" do
    alta = document("VTV", required_for_alta: true)
    @motivo_baja.documents << document("FORMULARIO 08", expires: false)
    v = vehicle

    load_renovation(v, alta)
    assert_equal "activo", v.reload.status

    v.change_status!(action: :baja, reason_id: @motivo_baja.id)
    assert_equal "inactivo_en_proceso", v.reload.status, "la baja tiene su propio requisito"
  end

  # --- Alcance ---

  test "un documento de personas no afecta a los vehiculos" do
    Document.create!(name: "DNI", d_type: :people, expires: false,
                     document_category: @category, required_for_alta: true)

    assert_equal "activo", vehicle.reload.status
  end

  test "los scopes filtran por estado de proceso" do
    document("VTV", required_for_alta: true)
    en_proceso = vehicle("V1")

    assert_includes Vehicle.in_process, en_proceso
    assert_not_includes Vehicle.completed, en_proceso
  end

  test "el historial de la baja se registra igual" do
    @motivo_baja.documents << document("FORMULARIO 08", expires: false)
    v = vehicle

    assert_difference -> { v.activity_histories.count }, 1 do
      v.change_status!(action: :baja, reason_id: @motivo_baja.id)
    end
    assert_equal "inactivo_en_proceso", v.reload.status
  end
end
