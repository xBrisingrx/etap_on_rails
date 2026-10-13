class DocumentRenovation < ApplicationRecord
  include Auditable

  belongs_to :assignments_document
  # Póliza que generó esta renovación (renovaciones de Seguro). La aseguradora
  # se obtiene vía poliza.
  belongs_to :poliza, optional: true
  # Carga en lote que generó esta renovación (Patente y otros). El comprobante
  # vive en el lote.
  belongs_to :renovation_batch, optional: true
  has_one :document, through: :assignments_document
  has_one :aseguradora, through: :poliza
  has_many_attached :files

  # Si el documento vence, las fechas de renovación y expiración son obligatorias.
  validates :renovation_date, presence: { message: "es obligatoria" }, if: :document_expires?
  validates :expiration_date, presence: { message: "es obligatoria" }, if: :document_expires?

  # Algunos documentos se cargan sólo desde su propio módulo, porque es lo único
  # que da trazabilidad de qué carga cubre a qué registro:
  #   - Seguro (requires_insurer) → desde la póliza de la aseguradora
  #   - Patente y otros (batch_loaded) → desde la carga en lote
  # Los loaders siempre setean poliza / renovation_batch, así que el fan-out
  # sigue funcionando; lo que queda bloqueado es la carga manual desde la vista
  # de vencimientos.
  #
  # Sólo on: :create. Hay miles de renovaciones viejas sin póliza ni lote y
  # tienen que poder seguir editándose y dándose de baja.
  validate :loaded_from_its_own_module, on: :create

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  def disable = update(active: false)

  def audit_label = "#{document&.name}#{expiration_date ? " (vence #{expiration_date})" : ""}"

  private

  def document_expires?
    assignments_document&.document&.expires?
  end

  def loaded_from_its_own_module
    document = assignments_document&.document
    return if document.nil?

    if document.requires_insurer? && poliza_id.blank?
      errors.add(:base, "El Seguro se carga desde la póliza de la aseguradora, no desde los vencimientos.")
    elsif document.batch_loaded? && renovation_batch_id.blank?
      errors.add(:base, "#{document.name} se carga desde su módulo de carga, no desde los vencimientos.")
    end
  end
end
