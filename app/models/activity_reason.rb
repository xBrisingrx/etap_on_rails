# Catálogo de motivos de alta y baja de personas/vehículos.
# Cada motivo pertenece a un tipo de entidad (people/vehicles) y a un tipo de
# movimiento (baja/alta), para categorizar el histórico de actividad.
class ActivityReason < ApplicationRecord
  include Auditable

  enum :d_type, { people: 1, vehicles: 2 }, prefix: true
  enum :kind,   { baja: 1, alta: 2 }, prefix: true

  has_many :activity_histories, dependent: :restrict_with_error
  # Documentos que exige este motivo para cerrar la baja (sólo kind: baja).
  has_many :activity_reason_documents, dependent: :destroy
  has_many :documents, through: :activity_reason_documents

  validates :d_type, presence: true
  validates :kind, presence: true
  validates :reason, presence: true, uniqueness: { scope: %i[d_type kind], case_sensitive: false }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("reason LIKE ? OR description LIKE ?", q, q)
  }

  def disable = update(active: false)
  def enable  = update(active: true)

  def audit_label = reason
end
