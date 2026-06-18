class DocumentsProfile < ApplicationRecord
  include Auditable

  belongs_to :profile
  belongs_to :document

  enum :d_type, { people: 1, vehicles: 2 }, prefix: true

  # Un perfil no puede tener el mismo documento asignado dos veces (activo).
  validate :unique_active_association, on: :create
  # Para dar de baja una asignación hace falta la fecha de finalización.
  validates :end_date, presence: true, unless: :active?

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Si al perfil se le agrega un documento, se propaga a los registros que ya
  # tienen ese perfil asignado (activo).
  after_create :propagate_to_assignments

  def propagate_to_assignments
    AssignmentsProfile.actives.where(profile_id: profile_id).find_each do |ap|
      entry = AssignmentsDocument.find_by(
        assignated_type: ap.assignated_type, assignated_id: ap.assignated_id, document_id: document_id
      )
      if entry.nil?
        AssignmentsDocument.create!(
          assignated_type: ap.assignated_type, assignated_id: ap.assignated_id,
          document_id: document_id, custom: false, start_date: ap.start_date
        )
      elsif !entry.active? && !entry.custom?
        entry.update!(active: true, end_date: nil)
      end
    end
  end

  # Baja lógica (requiere end_date).
  def disable(end_date = Date.current)
    update(active: false, end_date: end_date)
  end

  def enable
    update(active: true, end_date: nil)
  end

  def audit_label = "#{profile&.name} ← #{document&.name}"

  private

  def unique_active_association
    return if profile_id.blank? || document_id.blank?

    if DocumentsProfile.exists?(profile_id: profile_id, document_id: document_id, active: true)
      errors.add(:base, "Este perfil ya tiene asignado ese documento.")
    end
  end
end
