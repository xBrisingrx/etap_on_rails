# Carga en lote de un vencimiento: se registra una vez (fechas, comprobante y
# archivos) y se propaga como renovación a cada registro seleccionado.
#
# Primer uso: Patente. Sirve para cualquier documento marcado batch_loaded
# (VTV, tasas anuales, etc.) sin escribir código nuevo.
#
# El archivo vive acá y no en cada renovación, así un comprobante no se duplica
# una vez por vehículo. Mismo criterio que Poliza.
class RenovationBatch < ApplicationRecord
  include Auditable

  belongs_to :document
  has_many :document_renovations, dependent: :nullify
  has_many_attached :files

  validates :renovation_date, presence: { message: "es obligatoria" }
  # Sólo se exige el vencimiento si el documento vence.
  validates :expiration_date, presence: { message: "es obligatoria" }, if: -> { document&.expires? }
  validate  :expiration_after_renovation

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Baja lógica: arrastra las renovaciones que generó, como Poliza#disable.
  def disable
    transaction do
      update!(active: false)
      document_renovations.actives.find_each(&:disable)
    end
  end

  def audit_label
    "#{document&.name} #{receipt_number} (#{renovation_date}–#{expiration_date})".squeeze(" ").strip
  end

  private

  def expiration_after_renovation
    return if renovation_date.blank? || expiration_date.blank?
    return if expiration_date >= renovation_date

    errors.add(:expiration_date, "debe ser posterior a la fecha de renovación")
  end
end
