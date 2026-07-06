class DocumentRenovation < ApplicationRecord
  include Auditable

  belongs_to :assignments_document
  # Póliza que generó esta renovación (renovaciones de Seguro). La aseguradora
  # se obtiene vía poliza.
  belongs_to :poliza, optional: true
  has_one :document, through: :assignments_document
  has_one :aseguradora, through: :poliza
  has_many_attached :files

  # Si el documento vence, las fechas de renovación y expiración son obligatorias.
  validates :renovation_date, presence: { message: "es obligatoria" }, if: :document_expires?
  validates :expiration_date, presence: { message: "es obligatoria" }, if: :document_expires?

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  def disable = update(active: false)

  def audit_label = "#{document&.name}#{expiration_date ? " (vence #{expiration_date})" : ""}"

  private

  def document_expires?
    assignments_document&.document&.expires?
  end
end
