class Document < ApplicationRecord
  include Auditable

  enum :d_type, { people: 1, vehicles: 2 }, prefix: true

  belongs_to :document_category
  belongs_to :expiration_type, optional: true

  validates :name, presence: true, uniqueness: { scope: :d_type, case_sensitive: false }
  validates :d_type, presence: true
  # Si el documento vence, la cantidad de días de validez es obligatoria.
  validates :days_of_validity,
            numericality: { only_integer: true, greater_than: 0 },
            if: :expires?
  # Si el documento vence, hay que elegir un período de vencimiento.
  validates :expiration_type_id, presence: { message: "elegí un período de vencimiento" }, if: :expires?
  # Al dar de baja un documento hay que indicar desde cuándo deja de usarse.
  validates :end_date, presence: true, unless: :active?

  scope :actives,    -> { where(active: true) }
  scope :inactives,  -> { where(active: false) }
  scope :expire,     -> { where(expires: true) }
  scope :no_expire,  -> { where(expires: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("name LIKE ? OR description LIKE ?", q, q)
  }

  # Baja lógica (requiere fecha de fin).
  def disable(end_date = Date.current)
    update(active: false, end_date: end_date)
  end

  def enable
    update(active: true, end_date: nil)
  end
end
