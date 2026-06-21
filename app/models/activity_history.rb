# Histórico de altas y bajas de personas/vehículos. Cada registro guarda la
# acción (alta/baja), el motivo elegido (con un snapshot de su texto), un
# detalle libre, la fecha efectiva y el usuario que la realizó.
class ActivityHistory < ApplicationRecord
  belongs_to :record, polymorphic: true
  belongs_to :activity_reason
  belongs_to :user, optional: true

  enum :action, { baja: 1, alta: 2 }, prefix: true

  # Mapea el tipo de registro polimórfico al d_type del catálogo de motivos.
  RECORD_D_TYPE = { "Person" => "people", "Vehicle" => "vehicles" }.freeze

  validates :action, presence: true
  validates :reason_snapshot, presence: true
  validates :date, presence: true
  validate :reason_matches_action
  validate :reason_matches_record

  private

  # El motivo elegido tiene que ser del mismo tipo de movimiento que la acción.
  def reason_matches_action
    return if activity_reason.nil? || action.nil?

    errors.add(:activity_reason, "no corresponde a un movimiento de #{action}") if activity_reason.kind != action
  end

  # El motivo tiene que ser del tipo de entidad correcta (people/vehicles).
  def reason_matches_record
    return if activity_reason.nil?

    expected = RECORD_D_TYPE[record_type]
    errors.add(:activity_reason, "no corresponde a #{record_type}") if expected && activity_reason.d_type != expected
  end
end
