class Person < ApplicationRecord
  include Auditable
  include HasActivityHistory
  # Después de HasActivityHistory: extiende change_status! con super.
  include HasProcessState

  belongs_to :company

  has_one_attached :dni_file
  has_one_attached :cuil_file
  has_one_attached :start_activity_file

  has_many :assignments_profiles,  as: :assignated
  has_many :assignments_documents, as: :assignated
  has_many :profiles,  through: :assignments_profiles
  has_many :documents, through: :assignments_documents

  # Al registrar una persona se le asignan los documentos "aplica a todos".
  after_create -> { AssignmentsDocument.assign_globals_to(self, d_type: :people) }

  validates :file, presence: true
  validates :name, presence: true, length: { minimum: 2 }
  validates :last_name, presence: true, length: { minimum: 2 }
  validates :email, format: { with: URI::MailTo::EMAIL_REGEXP }, allow_blank: true

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }
  scope :search, ->(query) {
    next all if query.blank?
    q = "%#{sanitize_sql_like(query)}%"
    where(
      "name LIKE :q OR last_name LIKE :q OR dni LIKE :q OR cuil LIKE :q OR CAST(file AS CHAR) LIKE :q",
      q: q
    )
  }

  def fullname = "#{last_name} #{name}".strip

  # Baja lógica.
  def disable = update(active: false)
  def enable  = update(active: true)

  def audit_label = fullname
end
