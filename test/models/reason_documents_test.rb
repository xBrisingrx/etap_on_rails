require "test_helper"

# Los documentos que exige una baja los define el motivo elegido, no un flag
# del documento. Cada motivo pide su propio papelerío.
class ReasonDocumentsTest < ActiveSupport::TestCase
  setup do
    @company = Company.create!(name: "C", d_type: :vehicles)
    @category = DocumentCategory.create!(name: "Cat")
    @exp_type = ExpirationType.create!(name: "Anual", days: 365)

    @venta = ActivityReason.create!(d_type: :vehicles, kind: :baja, reason: "Venta")
    @destruccion = ActivityReason.create!(d_type: :vehicles, kind: :baja, reason: "Destruccion")
    @alta = ActivityReason.create!(d_type: :vehicles, kind: :alta, reason: "Compra")

    @form08 = document("Formulario 08")
    @baja_seguro = document("Baja de seguro")
  end

  def document(name, d_type: :vehicles, expires: false)
    Document.create!(name: name, d_type: d_type, expires: expires,
                     days_of_validity: (365 if expires),
                     expiration_type: (@exp_type if expires),
                     document_category: @category)
  end

  def vehicle(code = "V1")
    Vehicle.create!(
      code: code, company: @company,
      vehicle_type: VehicleType.create!(name: "T#{code}"),
      vehicle_model: VehicleModel.create!(name: "M#{code}", vehicle_brand: VehicleBrand.create!(name: "B#{code}")),
      vehicle_location: VehicleLocation.create!(name: "L#{code}")
    )
  end

  def complete(v, doc)
    v.assignments_documents.find_by!(document: doc)
     .document_renovations.create!(renovation_date: Date.current)
  end

  # --- Asociación ---

  test "sólo los motivos de baja llevan documentos" do
    record = ActivityReasonDocument.new(activity_reason: @alta, document: @form08)

    assert_not record.valid?
    assert_includes record.errors.full_messages.join, "sólo los motivos de baja"
  end

  test "el documento tiene que ser del mismo tipo que el motivo" do
    de_personas = document("DNI", d_type: :people)
    record = ActivityReasonDocument.new(activity_reason: @venta, document: de_personas)

    assert_not record.valid?
    assert_includes record.errors.full_messages.join, "no corresponde al tipo"
  end

  test "no se asocia el mismo documento dos veces" do
    @venta.documents << @form08
    repetido = ActivityReasonDocument.new(activity_reason: @venta, document: @form08)

    assert_not repetido.valid?
    assert_includes repetido.errors.full_messages.join, "ya está asociado"
  end

  # --- Baja ---

  test "exige los documentos del motivo elegido y los asigna" do
    @venta.documents << @form08 << @baja_seguro
    v = vehicle

    v.change_status!(action: :baja, reason_id: @venta.id)

    assert_equal "inactivo_en_proceso", v.reload.status
    assert v.assignments_documents.actives.exists?(document: @form08), "el motivo asigna lo que falta"
    assert v.assignments_documents.actives.exists?(document: @baja_seguro)
    assert_equal ["Baja de seguro", "Formulario 08"], v.pending_process_documents.map(&:name).sort
  end

  test "cada motivo exige lo suyo" do
    @venta.documents << @form08 << @baja_seguro
    @destruccion.documents << @baja_seguro

    por_destruccion = vehicle("V2")
    por_destruccion.change_status!(action: :baja, reason_id: @destruccion.id)

    assert_equal ["Baja de seguro"], por_destruccion.reload.pending_process_documents.map(&:name),
                 "Destruccion no debe exigir el Formulario 08"
  end

  test "un motivo sin documentos cierra la baja de inmediato" do
    v = vehicle

    v.change_status!(action: :baja, reason_id: @venta.id)

    assert_equal "inactivo", v.reload.status
  end

  test "la baja se completa al cargar todos los documentos del motivo" do
    @venta.documents << @form08 << @baja_seguro
    v = vehicle
    v.change_status!(action: :baja, reason_id: @venta.id)

    complete(v, @form08)
    assert_equal "inactivo_en_proceso", v.reload.status, "falta el segundo"

    complete(v, @baja_seguro)
    assert_equal "inactivo", v.reload.status
  end

  test "al refrescar se usa el motivo de la ultima baja" do
    @venta.documents << @form08 << @baja_seguro
    @destruccion.documents << @baja_seguro
    v = vehicle

    # Primera baja por Venta, se completa.
    v.change_status!(action: :baja, reason_id: @venta.id)
    complete(v, @form08)
    complete(v, @baja_seguro)
    assert_equal "inactivo", v.reload.status

    # Reactivar y volver a dar de baja, ahora por Destruccion.
    v.change_status!(action: :alta, reason_id: @alta.id)
    otro = document("Certificado de destruccion")
    @destruccion.documents << otro
    v.change_status!(action: :baja, reason_id: @destruccion.id)

    assert_equal ["Certificado de destruccion"], v.reload.pending_process_documents.map(&:name),
                 "debe mirar los documentos de Destruccion, no los de Venta"
  end

  # Caso real: se dio la baja y DESPUÉS se agregó el documento al motivo. Sin
  # propagación quedaba exigido pero sin asignación, así que figuraba como
  # pendiente y no había dónde cargarlo.
  test "un documento agregado despues de la baja se asigna a los que estan en proceso" do
    @venta.documents << @form08
    v = vehicle
    v.change_status!(action: :baja, reason_id: @venta.id)
    complete(v, @form08)
    assert_equal "inactivo", v.reload.status

    # Ahora se agrega un documento más al motivo.
    factura = document("Factura")
    @venta.documents << factura

    assert_not v.reload.assignments_documents.exists?(document: factura),
               "una baja ya cerrada no se reabre"
  end

  test "al agregar un documento al motivo se asigna a los que siguen en proceso" do
    @venta.documents << @form08
    v = vehicle
    v.change_status!(action: :baja, reason_id: @venta.id)
    assert_equal "inactivo_en_proceso", v.reload.status

    factura = document("Factura")
    @venta.documents << factura

    assert v.reload.assignments_documents.actives.exists?(document: factura),
           "tiene que quedar asignado para poder cargarlo"
    assert_equal ["Factura", "Formulario 08"], v.pending_process_documents.map(&:name).sort
    assert_equal "inactivo_en_proceso", v.status
  end

  test "no se asigna a los que estan en proceso por otro motivo" do
    @destruccion.documents << @baja_seguro
    v = vehicle
    v.change_status!(action: :baja, reason_id: @destruccion.id)
    assert_equal "inactivo_en_proceso", v.reload.status

    # El documento se agrega a Venta, no a Destruccion.
    factura = document("Factura")
    @venta.documents << factura

    assert_not v.reload.assignments_documents.exists?(document: factura)
  end

  test "no se asigna a los activos" do
    v = vehicle
    assert_equal "activo", v.reload.status

    @venta.documents << @form08

    assert_not v.reload.assignments_documents.exists?(document: @form08)
  end

  test "un documento inactivo no se exige" do
    @venta.documents << @form08
    @form08.disable(Date.current)
    v = vehicle

    v.change_status!(action: :baja, reason_id: @venta.id)

    assert_equal "inactivo", v.reload.status
  end

  test "quitar el documento del motivo no afecta bajas ya cerradas" do
    @venta.documents << @form08
    v = vehicle
    v.change_status!(action: :baja, reason_id: @venta.id)
    complete(v, @form08)
    assert_equal "inactivo", v.reload.status

    @venta.activity_reason_documents.destroy_all

    assert_equal "inactivo", v.reload.status
  end

  test "dar de baja el motivo no borra su historial" do
    @venta.documents << @form08
    v = vehicle
    v.change_status!(action: :baja, reason_id: @venta.id)

    assert_equal 1, v.activity_histories.count
    assert_equal "Venta", v.activity_histories.first.reason_snapshot
  end
end
