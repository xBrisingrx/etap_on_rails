class AssignmentsDocument < ApplicationRecord
  include Auditable

  belongs_to :assignated, polymorphic: true
  belongs_to :document
  has_many :document_renovations, dependent: :destroy

  # Un documento no se asigna dos veces al mismo registro (cualquier estado).
  validates :document_id, uniqueness: { scope: %i[assignated_type assignated_id], message: "ya está asignado" }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Baja automática (al dar de baja un perfil): sólo si no es custom ni compartido.
  def disable_from_profile(end_date = Date.current)
    return if custom?

    update!(active: false, end_date: end_date)
  end

  # Baja manual desde la UI de documentos: marca custom para que la cascada de
  # perfiles no lo vuelva a asignar.
  def disable_manual(end_date = Date.current)
    update!(active: false, custom: true, end_date: end_date)
  end

  # ¿El registro tiene este documento en más de un perfil activo?
  def shared_with_other_profile?
    profile_ids = AssignmentsProfile.actives
                                    .where(assignated_type: assignated_type, assignated_id: assignated_id)
                                    .pluck(:profile_id)
    DocumentsProfile.where(profile_id: profile_ids, document_id: document_id, active: true).count > 1
  end

  # Último vencimiento activo (el de expiración más reciente). El archivo que se
  # muestra en la tabla es el de este vencimiento.
  def last_active_renovation
    document_renovations
      .select(&:active?)
      .max_by { |r| [r.expiration_date || Date.new(0), r.created_at] }
  end

  def renovations?
    document_renovations.any?(&:active?)
  end

  def audit_label = "#{assignated_label} → #{document&.name}"

  private

  def assignated_label
    assignated.try(:fullname) || assignated.try(:code) || "#{assignated_type}##{assignated_id}"
  end
end
