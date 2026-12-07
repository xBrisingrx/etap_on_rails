# Documento que exige un motivo de baja. Al dar de baja con ese motivo, el
# registro queda "en proceso" hasta tener estos documentos al día.
#
# A diferencia de DocumentsProfile no tiene baja lógica: acá no hay cascada que
# desarmar, la lista sólo se consulta en el momento de la baja.
class ActivityReasonDocument < ApplicationRecord
  include Auditable

  belongs_to :activity_reason
  belongs_to :document

  validates :document_id, uniqueness: { scope: :activity_reason_id, message: "ya está asociado a este motivo" }
  validate :reason_is_baja
  validate :same_d_type

  # Si se agrega un documento al motivo, los registros que están en baja en
  # proceso por ese mismo motivo pasan a necesitarlo: se les asigna para que lo
  # puedan cargar. Mismo criterio que DocumentsProfile#propagate_to_assignments.
  #
  # Sin esto, un documento agregado después de la baja queda exigido pero sin
  # asignación, así que figura como pendiente y no hay dónde cargarlo.
  after_create :propagate_to_records_in_process

  def audit_label = "#{activity_reason&.reason} ← #{document&.name}"

  # Registros en baja en proceso cuya última baja usó este motivo.
  def records_in_process
    model = activity_reason.d_type_people? ? Person : Vehicle
    candidates = model.where(active: false, in_process: true)
    return model.none if candidates.empty?

    ids = candidates.select { |record| last_baja_reason_id(record) == activity_reason_id }.map(&:id)
    model.where(id: ids)
  end

  private

  def propagate_to_records_in_process
    records_in_process.each do |record|
      AssignmentsDocument.ensure_assigned(
        assignated_type: record.class.name, assignated_id: record.id, document_id: document_id
      )
      # Recalcula: con el documento nuevo sin cargar sigue en proceso.
      record.refresh_process_state!
    end
  end

  def last_baja_reason_id(record)
    record.activity_histories
          .where(action: ActivityHistory.actions[:baja])
          .order(date: :desc, created_at: :desc)
          .limit(1)
          .pick(:activity_reason_id)
  end

  def reason_is_baja
    return if activity_reason.nil?

    errors.add(:activity_reason, "sólo los motivos de baja llevan documentos") unless activity_reason.kind_baja?
  end

  # Un documento de personas no puede exigirse en un motivo de vehículos.
  def same_d_type
    return if activity_reason.nil? || document.nil?
    return if activity_reason.d_type == document.d_type

    errors.add(:document, "no corresponde al tipo del motivo")
  end
end
