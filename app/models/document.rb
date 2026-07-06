class Document < ApplicationRecord
  include Auditable

  enum :d_type, { people: 1, vehicles: 2 }, prefix: true

  belongs_to :document_category
  belongs_to :expiration_type, optional: true

  has_many :documents_profiles, dependent: :destroy
  has_many :profiles, through: :documents_profiles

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

  scope :actives,         -> { where(active: true) }
  scope :inactives,       -> { where(active: false) }
  scope :expire,          -> { where(expires: true) }
  scope :no_expire,       -> { where(expires: false) }
  scope :applies_globally, -> { where(applies_to_all: true) }

  # Al marcar un documento como "aplica a todos" (al crear o al activarlo), se
  # asigna a todas las personas/vehículos activos de su tipo. No se desasigna
  # nada al desmarcarlo (las asignaciones existentes se mantienen).
  after_save :assign_to_all_records, if: -> { applies_to_all? && saved_change_to_applies_to_all? }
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

  private

  # Asigna este documento a todas las personas/vehículos activos de su tipo.
  def assign_to_all_records
    klass = d_type_people? ? Person : Vehicle
    klass.actives.find_each do |record|
      AssignmentsDocument.ensure_assigned(
        assignated_type: klass.name, assignated_id: record.id, document_id: id
      )
    end
  end
end
