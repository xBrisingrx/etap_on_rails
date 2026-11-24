# Requisitos documentales para completar un alta o una baja.
#
# Al dar de alta (o de baja) un registro se le asignan los documentos marcados
# como requeridos para esa acción y se evalúa si están al día. Si falta alguno,
# el registro queda "en proceso" hasta completarlos.
#
# "Al día" es el mismo criterio que usa el control de aptitud: los documentos
# que vencen necesitan la última renovación activa vigente; los que no vencen,
# alcanza con que estén cargados.
#
# El estado se guarda (vehicles.in_process) y no se deriva: el requisito rige
# desde el día en que se marca el documento, así que los registros que ya
# estaban dados de alta no se tocan nunca.
class ProcessRequirements
  ACTIONS = { alta: :required_for_alta, baja: :required_for_baja }.freeze

  def initialize(record)
    @record = record
  end

  # Alta/baja: asigna los documentos requeridos y fija el estado "en proceso".
  # Devuelve true si quedó en proceso.
  def apply!(action)
    documents = required_documents(action)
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

    documents = required_documents(current_action)
    return close! if documents.empty?
    return true if pending(documents).any?

    close!
  end

  # Documentos requeridos que todavía no están al día, para mostrarlos en la UI.
  def pending_documents
    pending(required_documents(current_action))
  end

  private

  # Estando activo rigen los documentos del alta; inactivo, los de la baja.
  def current_action = @record.active? ? :alta : :baja

  def flag_for(action)
    ACTIONS.fetch(action.to_sym) { raise ArgumentError, "Acción inválida: #{action}" }
  end

  def required_documents(action)
    Document.actives.where(d_type: d_type, flag_for(action) => true).to_a
  end

  def d_type
    @record.is_a?(Person) ? :people : :vehicles
  end

  # Los requeridos se asignan al dar de alta/baja. A diferencia de
  # applies_to_all, esto NO alcanza a los registros existentes: sólo al que
  # está pasando por el alta o la baja ahora.
  def assign(documents)
    documents.each do |document|
      AssignmentsDocument.ensure_assigned(
        assignated_type: @record.class.name, assignated_id: @record.id, document_id: document.id
      )
    end
  end

  # Documentos requeridos sin la documentación al día.
  def pending(documents)
    return [] if documents.empty?

    assignments = AssignmentsDocument.actives
                                     .where(assignated_type: @record.class.name, assignated_id: @record.id,
                                            document_id: documents.map(&:id))
                                     .includes(:document, :document_renovations)
                                     .index_by(&:document_id)

    documents.reject { |document| up_to_date?(assignments[document.id]) }
  end

  # Sin asignación cuenta como faltante: el documento es requerido, tiene que estar.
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
