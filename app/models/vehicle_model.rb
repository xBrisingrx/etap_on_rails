class VehicleModel < ApplicationRecord
  include Auditable

  belongs_to :vehicle_brand
  has_many :vehicles, dependent: :restrict_with_error

  # Un modelo es único dentro de una marca (Corolla/Toyota ≠ Corolla/otra marca).
  validates :name, presence: true, uniqueness: { scope: :vehicle_brand_id, case_sensitive: false }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    joins(:vehicle_brand).where("vehicle_models.name LIKE ? OR vehicle_brands.name LIKE ?", q, q)
  }

  def disable = update(active: false)
  def enable  = update(active: true)

  def audit_label = "#{vehicle_brand&.name} #{name}".strip
end
