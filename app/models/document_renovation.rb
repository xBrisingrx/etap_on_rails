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

  # El Seguro se carga exclusivamente desde la póliza de la aseguradora, que es
  # lo único que da trazabilidad de qué póliza cubre a qué vehículo.
  # PolizaLoader siempre setea `poliza`, así que el fan-out sigue funcionando;
  # lo que queda bloqueado es la carga manual desde la vista de vencimientos.
  #
  # Sólo on: :create. Hay miles de renovaciones de Seguro viejas sin póliza y
  # tienen que poder seguir editándose y dándose de baja.
  validate :insurance_loaded_from_poliza, on: :create

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  def disable = update(active: false)

  def audit_label = "#{document&.name}#{expiration_date ? " (vence #{expiration_date})" : ""}"

  private

  def document_expires?
    assignments_document&.document&.expires?
  end

  def insurance_loaded_from_poliza
    return if poliza_id.present?
    return unless assignments_document&.document&.requires_insurer?

    errors.add(:base, "El Seguro se carga desde la póliza de la aseguradora, no desde los vencimientos.")
  end
end
