# Aptitud documental de una persona o un vehículo (pantalla pública del QR).
#
# Apto = el 100% de los documentos activos asignados están en regla:
#   - documentos que vencen: la última renovación activa tiene
#     expiration_date >= hoy
#   - documentos que no vencen: alcanza con que esté cargado (tiene al menos
#     una renovación activa)
#
# Se distingue "vencido" (tenía fecha y pasó) de "sin presentar" (nunca se
# cargó), porque llamar vencido a un documento que nunca se entregó es
# incorrecto y en la portería confunde.
#
# Un registro sin documentos asignados no se considera apto: no hay nada que
# avale el control.
class ComplianceCheck
  def initialize(record)
    @record = record
  end

  def as_json(*)
    {
      type: @record.class.name,
      id: @record.id,
      label: label,
      detail: detail,
      apto: apto?,
      total: evaluations.size,
      valid: evaluations.count { |e| e[:status] == :ok },
      expired: evaluations.select { |e| e[:status] == :expired }
                          .map { |e| { name: e[:name], expiration_date: e[:expiration_date] } }
                          .sort_by { |e| e[:expiration_date] },
      missing: evaluations.select { |e| e[:status] == :missing }
                          .map { |e| { name: e[:name] } }
                          .sort_by { |e| e[:name] },
      checked_at: Time.current.iso8601
    }
  end

  # Público: el lookup los usa para listar candidatos sin calcular la aptitud.
  def label
    if person?
      @record.fullname.squeeze(" ")
    else
      @record.domain.presence || @record.code
    end
  end

  def detail
    person? ? "Legajo #{@record.file}" : "Interno #{@record.code}"
  end

  private

  def person? = @record.is_a?(Person)

  def apto?
    evaluations.any? && evaluations.all? { |e| e[:status] == :ok }
  end

  def evaluations
    @evaluations ||= assignments.map { |assignment| evaluate(assignment) }
  end

  def assignments
    @assignments ||= @record.assignments_documents
                            .actives
                            .includes(:document, :document_renovations)
                            .to_a
  end

  # :ok | :expired | :missing
  def evaluate(assignment)
    document = assignment.document
    base = { name: document.name }

    unless document.expires?
      # No vence: sólo importa que esté cargado.
      return base.merge(status: assignment.renovations? ? :ok : :missing)
    end

    expiration = assignment.last_active_renovation&.expiration_date
    return base.merge(status: :missing) if expiration.nil?

    base.merge(status: expiration >= Date.current ? :ok : :expired, expiration_date: expiration)
  end
end
