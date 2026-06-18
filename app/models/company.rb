class Company < ApplicationRecord
  include Auditable

  # 1=people, 2=vehicles. Prefijo para no chocar con la asociación has_many :people.
  enum :d_type, { people: 1, vehicles: 2 }, prefix: true

  has_many :people, dependent: :restrict_with_error

  validates :name, presence: true, uniqueness: { scope: :d_type, case_sensitive: false }
  validates :d_type, presence: true

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("name LIKE ? OR description LIKE ?", q, q)
  }

  # Baja lógica.
  def disable = update(active: false)
  def enable  = update(active: true)
end
