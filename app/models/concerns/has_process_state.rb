# Estado "en proceso": el registro quedó dado de alta (o de baja) pero todavía
# le faltan los documentos requeridos para esa acción.
#
# Combinado con `active` da los cuatro estados que se muestran en la UI:
#   Activo · Activo en proceso · Inactivo · Inactivo en proceso
#
# Se incluye sólo en los modelos que tienen la columna in_process (hoy Vehicle).
# Requiere HasActivityHistory incluido ANTES, porque extiende change_status!.
module HasProcessState
  extend ActiveSupport::Concern

  included do
    scope :in_process, -> { where(in_process: true) }
    scope :completed,  -> { where(in_process: false) }

    # Al registrarse, el alta pasa por los mismos requisitos.
    after_create :apply_process_requirements
  end

  # Alta/baja con motivo: además del histórico, asigna los documentos exigidos
  # y deja el registro en proceso si no están al día. En la baja los documentos
  # los define el motivo elegido, así que se lo pasamos al servicio.
  def change_status!(action:, reason_id:, **kwargs)
    transaction do
      super(action: action, reason_id: reason_id, **kwargs)
      process_requirements.apply!(action, reason: ActivityReason.find_by(id: reason_id))
    end
  end

  # Estado completo para la UI.
  def status
    if active?
      in_process? ? "activo_en_proceso" : "activo"
    else
      in_process? ? "inactivo_en_proceso" : "inactivo"
    end
  end

  # Documentos requeridos que faltan para cerrar el proceso.
  def pending_process_documents
    return [] unless in_process?

    process_requirements.pending_documents
  end

  # Se llama al cargar una renovación: cierra el proceso si ya está completo.
  def refresh_process_state!
    process_requirements.refresh!
  end

  private

  def process_requirements
    ProcessRequirements.new(self)
  end

  def apply_process_requirements
    process_requirements.apply!(active? ? :alta : :baja)
  end
end
