class Vehicle < ApplicationRecord
  include Auditable
  include HasActivityHistory
  # Después de HasActivityHistory: extiende change_status! con super.
  include HasProcessState

  belongs_to :vehicle_type
  belongs_to :vehicle_model
  belongs_to :vehicle_location
  belongs_to :company
  has_one :vehicle_brand, through: :vehicle_model # la marca se obtiene a través del modelo

  has_many :assignments_profiles,  as: :assignated
  has_many :assignments_documents, as: :assignated
  has_many :profiles,  through: :assignments_profiles
  has_many :documents, through: :assignments_documents

  # Al registrar un vehículo se le asignan los documentos "aplica a todos".
  after_create -> { AssignmentsDocument.assign_globals_to(self, d_type: :vehicles) }

  has_many_attached :images

  # El legacy permite codes repetidos (mismo vehículo cargado dos veces), así que sólo presencia.
  validates :code, presence: true
  validates :year, numericality: { only_integer: true, greater_than: 1900 }, allow_blank: true

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where("code LIKE ? OR domain LIKE ? OR chassis LIKE ?", q, q, q)
  }

  # Nombre de la marca (a través del modelo).
  def brand_name = vehicle_brand&.name

  # Baja lógica.
  def disable = update(active: false)
  def enable  = update(active: true)

  def audit_label = code
end
