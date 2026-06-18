class Profile < ApplicationRecord
  include Auditable

  enum :d_type, { people: 1, vehicles: 2 }, prefix: true

  has_many :documents_profiles, dependent: :destroy
  has_many :documents, through: :documents_profiles

  validates :name, presence: true, uniqueness: { scope: :d_type, case_sensitive: false }
  validates :d_type, presence: true
  validates :code,
            presence: true,
            uniqueness: true,
            format: { with: /\A\d{1,4}\z/, message: "solo números (hasta 4 dígitos)" }
  # Al dar de baja un perfil hay que indicar desde cuándo deja de usarse.
  validates :end_date, presence: true, unless: :active?

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("name LIKE ? OR code LIKE ? OR description LIKE ?", q, q, q)
  }

  # Baja lógica (requiere fecha de fin).
  def disable(end_date = Date.current)
    update(active: false, end_date: end_date)
  end

  def enable
    update(active: true, end_date: nil)
  end
end
