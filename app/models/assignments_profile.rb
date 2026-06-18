class AssignmentsProfile < ApplicationRecord
  include Auditable

  belongs_to :assignated, polymorphic: true
  belongs_to :profile

  validates :start_date, presence: true
  validate :unique_active_assignment, on: :create

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Al asignar un perfil, se asignan también sus documentos.
  after_create :assign_documents

  # Asigna a este registro los documentos del perfil (los que aún no tiene).
  def assign_documents
    DocumentsProfile.where(profile_id: profile_id, active: true).find_each do |dp|
      entry = find_assignment_document(dp.document_id)
      if entry.nil?
        AssignmentsDocument.create!(
          assignated_type: assignated_type, assignated_id: assignated_id,
          document_id: dp.document_id, custom: false, start_date: start_date
        )
      elsif !entry.active? && !entry.custom?
        # Documento que tuvo por un perfil y se había dado de baja: se reactiva.
        entry.update!(active: true, end_date: nil)
      end
    end
  end

  # Baja del perfil: desactiva sus documentos (salvo custom o compartidos) y luego el perfil.
  def disable(end_date = Date.current)
    transaction do
      profile_document_ids.each do |document_id|
        next if shared_document?(document_id)

        entry = find_assignment_document(document_id)
        entry&.disable_from_profile(end_date)
      end
      update!(active: false, end_date: end_date)
    end
  end

  # Reactivación del perfil: rehace la cascada de documentos.
  def reactivate(start_date = Date.current)
    transaction do
      update!(active: true, start_date: start_date, end_date: nil)
      assign_documents
    end
  end

  # ¿El registro tiene este documento en más de un perfil activo?
  def shared_document?(document_id)
    profile_ids = AssignmentsProfile.actives
                                    .where(assignated_type: assignated_type, assignated_id: assignated_id)
                                    .pluck(:profile_id)
    DocumentsProfile.where(profile_id: profile_ids, document_id: document_id, active: true).count > 1
  end

  def audit_label = "#{assignated_label} → #{profile&.name}"

  private

  def profile_document_ids
    DocumentsProfile.where(profile_id: profile_id, active: true).pluck(:document_id)
  end

  def find_assignment_document(document_id)
    AssignmentsDocument.find_by(
      assignated_type: assignated_type, assignated_id: assignated_id, document_id: document_id
    )
  end

  def assignated_label
    assignated.try(:fullname) || assignated.try(:code) || "#{assignated_type}##{assignated_id}"
  end

  def unique_active_assignment
    return if assignated_type.blank? || assignated_id.blank? || profile_id.blank?

    if AssignmentsProfile.exists?(
      assignated_type: assignated_type, assignated_id: assignated_id, profile_id: profile_id, active: true
    )
      errors.add(:base, "Este registro ya tiene asignado ese perfil.")
    end
  end
end
