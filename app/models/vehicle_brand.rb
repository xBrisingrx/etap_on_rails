class VehicleBrand < ApplicationRecord
  include Auditable

  has_many :vehicle_models, dependent: :restrict_with_error

  validates :name, presence: true, uniqueness: { case_sensitive: false }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("name LIKE ? OR description LIKE ?", q, q)
  }

  def disable = update(active: false)
  def enable  = update(active: true)
end
