# Da a Person/Vehicle el histórico de altas y bajas y el cambio de estado
# transaccional: la baja/alta del registro y su entrada en el histórico se
# guardan juntas o no se guarda ninguna.
module HasActivityHistory
  extend ActiveSupport::Concern

  included do
    has_many :activity_histories, as: :record, dependent: :destroy
  end

  # action: :baja | :alta. Busca el motivo, cambia el estado y registra el
  # movimiento. Levanta RecordNotFound si el motivo no existe y RecordInvalid
  # si el motivo no corresponde a la acción/entidad.
  def change_status!(action:, reason_id:, description: nil, date: nil)
    reason = ActivityReason.find(reason_id)

    transaction do
      update!(active: action.to_sym == :alta)
      activity_histories.create!(
        action: action,
        activity_reason: reason,
        reason_snapshot: reason.reason,
        description: description.presence,
        date: date.presence || Date.current,
        user: Current.user
      )
    end
  end
end
