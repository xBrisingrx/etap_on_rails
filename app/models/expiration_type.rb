class ExpirationType < ApplicationRecord
  include Auditable

  has_many :documents, dependent: :restrict_with_error

  validates :name, presence: true, uniqueness: { case_sensitive: false }
  validates :days, numericality: { only_integer: true, greater_than_or_equal_to: 0 }, allow_nil: true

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
