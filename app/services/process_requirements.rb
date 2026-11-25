# Requisitos documentales para completar un alta o una baja.
#
# Al dar de alta (o de baja) un registro se le asignan los documentos exigidos
# para esa acción y se evalúa si están al día. Si falta alguno, el registro
# queda "en proceso" hasta completarlos.
#
# De dónde salen los documentos exigidos:
#   - alta: los documentos marcados required_for_alta de ese d_type. Es un flag
#     global porque al *crear* un registro no hay motivo de alta, sólo lo hay
#     al reactivar uno existente.
#   - baja: los asociados al motivo de baja elegido. Cada motivo pide su propio
#     papelerío, así que no hay flag en el documento.
#
# "Al día" es el mismo criterio que usa el control de aptitud: los documentos
# que vencen necesitan la última renovación activa vigente; los que no vencen,
# alcanza con que estén cargados.
#
# El estado se guarda (in_process) y no se deriva: el requisito rige desde el
# día en que se configura, así que los registros que ya estaban dados de alta
# no se tocan nunca.
class ProcessRequirements
  def initialize(record)
    @record = record
  end

  # Alta/baja: asigna los documentos exigidos y fija el estado "en proceso".
  # `reason` es el motivo del movimiento (obligatorio para la baja).
  # Devuelve true si quedó en proceso.
  def apply!(action, reason: nil)
    documents = required_documents(action, reason)
    return close! if documents.empty?

    assign(documents)
    pendientes = pending(documents).any?
    @record.update_column(:in_process, pendientes)
    pendientes
  end

  # Se llama al cargar una renovación. Sólo actúa si el registro está en
  # proceso: si ya se completó, lo cierra. Nunca vuelve a abrirlo.
  def refresh!
    return false unless @record.in_process?

    documents = required_documents(current_action, last_baja_reason)
    return close! if documents.empty?
    return true if pending(documents).any?

    close!
  end

  # Documentos exigidos que todavía no están al día, para mostrarlos en la UI.
  def pending_documents
    pending(required_documents(current_action, last_baja_reason))
  end

  private

  # Estando activo rigen los documentos del alta; inactivo, los de la baja.
  def current_action = @record.active? ? :alta : :baja

  # El motivo de la baja vigente. Ya quedó guardado en el histórico al darla,
  # así que no hace falta una columna extra en el registro.
  def last_baja_reason
    return nil if @record.active?

    @record.activity_histories
           .where(action: ActivityHistory.actions[:baja])
           .order(date: :desc, created_at: :desc)
           .first
           &.activity_reason
  end

  def required_documents(action, reason)
    case action.to_sym
    when :alta then Document.actives.where(d_type: d_type, required_for_alta: true).to_a
    when :baja then baja_documents(reason)
    else raise ArgumentError, "Acción inválida: #{action}"
    end
  end

  # Sin motivo (o un motivo sin documentos) no hay nada que exigir.
  def baja_documents(reason)
    return [] if reason.nil?

    reason.documents.merge(Document.actives).to_a
  end

  def d_type
    @record.is_a?(Person) ? :people : :vehicles
  end

  # Los exigidos se asignan al dar de alta/baja. A diferencia de
  # applies_to_all, esto NO alcanza a los registros existentes: sólo al que
  # está pasando por el alta o la baja ahora.
  def assign(documents)
    documents.each do |document|
      AssignmentsDocument.ensure_assigned(
        assignated_type: @record.class.name, assignated_id: @record.id, document_id: document.id
      )
    end
  end

  # Documentos exigidos sin la documentación al día.
  def pending(documents)
    return [] if documents.empty?

    assignments = AssignmentsDocument.actives
                                     .where(assignated_type: @record.class.name, assignated_id: @record.id,
                                            document_id: documents.map(&:id))
                                     .includes(:document, :document_renovations)
                                     .index_by(&:document_id)

    documents.reject { |document| up_to_date?(assignments[document.id]) }
  end

  # Sin asignación cuenta como faltante: el documento es exigido, tiene que estar.
  def up_to_date?(assignment)
    return false if assignment.nil?

    if assignment.document.expires?
      expiration = assignment.last_active_renovation&.expiration_date
      expiration.present? && expiration >= Date.current
    else
      assignment.renovations?
    end
  end

  def close!
    @record.update_column(:in_process, false)
    false
  end
end
