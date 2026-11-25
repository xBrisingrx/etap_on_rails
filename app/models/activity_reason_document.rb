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

  def audit_label = "#{activity_reason&.reason} ← #{document&.name}"

  private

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
