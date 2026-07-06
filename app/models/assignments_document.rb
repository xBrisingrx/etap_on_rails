class AssignmentsDocument < ApplicationRecord
  include Auditable

  belongs_to :assignated, polymorphic: true
  belongs_to :document
  # Aseguradora actual (sólo en la asignación del documento de Seguro).
  belongs_to :aseguradora, optional: true
  has_many :document_renovations, dependent: :destroy

  # Un documento no se asigna dos veces al mismo registro (cualquier estado).
  validates :document_id, uniqueness: { scope: %i[assignated_type assignated_id], message: "ya está asignado" }

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Crea (o reactiva) la asignación de un documento a un registro, sin duplicar.
  # custom: false = gestionada por el sistema (perfil o "aplica a todos"); si ya
  # existe activa o fue dada de baja manualmente (custom) no se toca.
  def self.ensure_assigned(assignated_type:, assignated_id:, document_id:, start_date: Date.current)
    entry = find_by(assignated_type: assignated_type, assignated_id: assignated_id, document_id: document_id)
    if entry.nil?
      create!(assignated_type: assignated_type, assignated_id: assignated_id,
              document_id: document_id, custom: false, start_date: start_date)
    elsif !entry.active? && !entry.custom?
      entry.update!(active: true, end_date: nil)
    end
  end

  # Asigna a un registro (Person/Vehicle) todos los documentos "aplica a todos"
  # activos de su tipo. Se llama al crear el registro.
  def self.assign_globals_to(record, d_type:)
    Document.actives.applies_globally.where(d_type: d_type).find_each do |doc|
      ensure_assigned(assignated_type: record.class.name, assignated_id: record.id, document_id: doc.id)
    end
  end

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
