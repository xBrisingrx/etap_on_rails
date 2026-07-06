class Poliza < ApplicationRecord
  include Auditable

  belongs_to :aseguradora
  # Renovaciones (una por vehículo) generadas por esta póliza.
  has_many :document_renovations, dependent: :nullify
  has_many_attached :files

  validates :renovation_date, presence: { message: "es obligatoria" }
  validates :expiration_date, presence: { message: "es obligatoria" }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Baja lógica: da de baja también las renovaciones que generó.
  def disable
    transaction do
      update!(active: false)
      document_renovations.actives.find_each(&:disable)
    end
  end

  def audit_label = "#{aseguradora&.name} #{number} (#{renovation_date}–#{expiration_date})".strip
end
