class Aseguradora < ApplicationRecord
  include Auditable

  has_many :polizas, dependent: :restrict_with_error
  # Vehículos asignados a esta aseguradora (vía su documento de Seguro).
  has_many :assignments_documents, dependent: :nullify

  validates :name, presence: true, uniqueness: { case_sensitive: false }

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

  def audit_label = name
end
