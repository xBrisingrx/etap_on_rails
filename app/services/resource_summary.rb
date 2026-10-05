# Resumen de recursos (personas / vehículos) para el widget "Recursos" del
# calendario.
#
# Un recurso (persona o vehículo) está "habilitado" si TODOS sus documentos
# asignados que vencen tienen la última renovación activa con
# expiration_date >= hoy. Está "inhabilitado" si al menos uno venció o no
# tiene renovación.
#
# Eficiente: 3 queries, sin N+1.
class ResourceSummary
  ASSIGNATED_TYPES = { "people" => "Person", "vehicles" => "Vehicle" }.freeze

  def initialize(d_type)
    @d_type = d_type.to_s
    @assignated_type = ASSIGNATED_TYPES.fetch(@d_type) { raise ArgumentError, "Tipo inválido: #{d_type}" }
  end

  # { total:, enabled:, disabled: }
  def as_json(*)
    { total: total, enabled: enabled_count, disabled: disabled_count }
  end

  private

  # IDs de documentos activos que vencen para este tipo.
  def expiring_document_ids
    @expiring_document_ids ||= Document.actives.expire.where(d_type: @d_type).pluck(:id)
  end

  # Asignaciones activas de documentos que vencen, agrupadas por recurso.
  # { assignated_id => [assignments_document_id, ...] }
  def assignments_by_entity
    @assignments_by_entity ||= AssignmentsDocument.actives
                                                  .where(assignated_type: @assignated_type, document_id: expiring_document_ids)
                                                  .pluck(:assignated_id, :id)
                                                  .group_by(&:first)
                                                  .transform_values { |pairs| pairs.map(&:last) }
  end

  # { assignments_document_id => max expiration_date }
  def latest_expirations
    @latest_expirations ||= DocumentRenovation.actives
                                              .where.not(expiration_date: nil)
                                              .where(assignments_document_id: all_ad_ids)
                                              .group(:assignments_document_id)
                                              .maximum(:expiration_date)
  end

  def all_ad_ids
    assignments_by_entity.values.flatten
  end

  # Total de recursos activos que tienen al menos un documento que vence asignado.
  def total
    assignments_by_entity.size
  end

  # Cantidad de recursos donde TODOS los documentos que vencen están vigentes.
  def enabled_count
    @enabled_count ||= assignments_by_entity.count do |_entity_id, ad_ids|
      ad_ids.all? { |ad_id| vigente?(ad_id) }
    end
  end

  def disabled_count
    total - enabled_count
  end

  def vigente?(ad_id)
    exp = latest_expirations[ad_id]
    exp.present? && exp >= Date.current
  end
end
