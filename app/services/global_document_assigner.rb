# Propaga un documento "aplica a todos" a los registros activos de su tipo.
#
# Reemplaza el alta fila por fila por operaciones en lote: con ~600 registros
# esto baja de unas 1.800 queries (un find_by, un create! y un Event por
# registro) a cuatro.
#
# Dos caminos, los mismos que hacía AssignmentsDocument.ensure_assigned:
#   - registros sin ninguna fila para el documento → se insertan
#   - filas inactivas y no custom (las que quedaron de baja al desactivar un
#     perfil) → se reactivan
#
# Respeta la semántica de `custom`: una baja manual no revive nunca.
#
# Deja un único evento de auditoría con los totales en lugar de uno por
# asignación. El log ya está dominado por ruido de asignaciones y 600 filas
# idénticas no agregan información; el total sí.
class GlobalDocumentAssigner
  BATCH_SIZE = 1000

  def initialize(document)
    @document = document
    @model = document.d_type_people? ? Person : Vehicle
  end

  # Cantidad de asignaciones afectadas (creadas + reactivadas).
  def call
    created = insert_missing
    reactivated = reactivate_disabled
    total = created + reactivated

    log_event(created, reactivated) if total.positive?
    total
  end

  private

  def active_record_ids
    @active_record_ids ||= @model.actives.pluck(:id)
  end

  # IDs de registros activos que no tienen ninguna fila para este documento.
  # Se excluye cualquier fila existente (de cualquier estado) para no pisar
  # bajas manuales; esas se resuelven en reactivate_disabled.
  def missing_ids
    assigned = AssignmentsDocument.where(document_id: @document.id, assignated_type: @model.name)
                                  .pluck(:assignated_id)
    active_record_ids - assigned
  end

  def insert_missing
    ids = missing_ids
    return 0 if ids.empty?

    now = Time.current
    ids.each_slice(BATCH_SIZE) do |slice|
      AssignmentsDocument.insert_all(
        slice.map do |assignated_id|
          {
            assignated_type: @model.name,
            assignated_id: assignated_id,
            document_id: @document.id,
            custom: false,
            active: true,
            start_date: now.to_date,
            created_at: now,
            updated_at: now
          }
        end
      )
    end
    ids.size
  end

  # Las que el sistema había dado de baja (no custom) vuelven a activarse.
  def reactivate_disabled
    return 0 if active_record_ids.empty?

    AssignmentsDocument.where(document_id: @document.id, assignated_type: @model.name,
                              assignated_id: active_record_ids, active: false, custom: false)
                       .update_all(active: true, end_date: nil, updated_at: Time.current)
  end

  # insert_all y update_all saltean los callbacks, así que Auditable no corre:
  # el evento se escribe acá a mano.
  def log_event(created, reactivated)
    changeset = {}
    changeset["assignments_created"] = [0, created] if created.positive?
    changeset["assignments_reactivated"] = [0, reactivated] if reactivated.positive?

    Event.create!(
      user: Current.user,
      action: "update",
      auditable: @document,
      changeset: changeset,
      record_label: "#{@document.name} (#{detail(created, reactivated)})"
    )
  end

  def detail(created, reactivated)
    parts = []
    parts << "#{created} asignada(s)" if created.positive?
    parts << "#{reactivated} reactivada(s)" if reactivated.positive?
    parts.join(", ")
  end
end
