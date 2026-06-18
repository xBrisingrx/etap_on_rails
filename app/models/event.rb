class Event < ApplicationRecord
  # Log append-only: sólo tiene created_at, no se actualiza nunca.
  self.record_timestamps = false

  # Guardamos el diff como JSON en una columna text (portable MySQL/MariaDB).
  serialize :changeset, coder: JSON

  belongs_to :user, optional: true
  belongs_to :auditable, polymorphic: true

  ACTIONS = %w[create update].freeze

  validates :action, presence: true, inclusion: { in: ACTIONS }

  before_create { self.created_at ||= Time.current }

  scope :recent, -> { order(created_at: :desc) }
  scope :for_action, ->(a) { a.present? ? where(action: a) : all }
  scope :for_type, ->(t) { t.present? ? where(auditable_type: t) : all }
end
