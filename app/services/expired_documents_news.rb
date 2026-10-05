# Novedades al iniciar sesión: personas / vehículos con documentos vencidos.
#
# Sólo considera documentos activos que vencen. Un documento asignado cuenta
# como vencido si su última renovación activa expiró, o si nunca se le cargó
# una renovación (mismo criterio que usa el widget de Recursos para contar
# inhabilitados).
#
# Devuelve únicamente los registros activos con más de un documento vencido,
# ordenados de mayor a menor cantidad.
#
# Sin N+1: 4 queries (documentos, asignaciones, renovaciones, etiquetas).
class ExpiredDocumentsNews
  MODELS = { "people" => Person, "vehicles" => Vehicle }.freeze
  ASSIGNATED_TYPES = { "people" => "Person", "vehicles" => "Vehicle" }.freeze

  # "más de 1 documento" => al menos 2.
  MINIMUM = 2

  def initialize(d_type, minimum: MINIMUM)
    @d_type = d_type.to_s
    @model = MODELS.fetch(@d_type) { raise ArgumentError, "Tipo inválido: #{d_type}" }
    @assignated_type = ASSIGNATED_TYPES.fetch(@d_type)
    @minimum = minimum
  end

  # [{ id:, label:, expired: }, ...]
  def as_json(*)
    rows.map { |id, expired| { id: id, label: labels[id], expired: expired } }
  end

  private

  # Filas finales: descarta los registros dados de baja (no están en labels) y
  # ordena por cantidad de vencidos desc, después alfabético.
  def rows
    @rows ||= counts.select { |id, _| labels.key?(id) }
                    .sort_by { |id, expired| [-expired, labels[id]] }
  end

  # { registro_id => cantidad de documentos vencidos }, sólo los que superan el mínimo.
  def counts
    @counts ||= assignments_by_entity.each_with_object({}) do |(entity_id, ad_ids), acc|
      expired = ad_ids.count { |ad_id| expired?(ad_id) }
      acc[entity_id] = expired if expired >= @minimum
    end
  end

  def expired?(assignments_document_id)
    expiration = latest_expirations[assignments_document_id]
    expiration.nil? || expiration < Date.current
  end

  # IDs de documentos activos que vencen para este tipo.
  def expiring_document_ids
    @expiring_document_ids ||= Document.actives.expire.where(d_type: @d_type).pluck(:id)
  end

  # { assignated_id => [assignments_document_id, ...] }
  def assignments_by_entity
    @assignments_by_entity ||= AssignmentsDocument.actives
                                                  .where(assignated_type: @assignated_type, document_id: expiring_document_ids)
                                                  .pluck(:assignated_id, :id)
                                                  .group_by(&:first)
                                                  .transform_values { |pairs| pairs.map(&:last) }
  end

  # { assignments_document_id => fecha de expiración más reciente }
  def latest_expirations
    @latest_expirations ||= DocumentRenovation.actives
                                              .where.not(expiration_date: nil)
                                              .where(assignments_document_id: assignments_by_entity.values.flatten)
                                              .group(:assignments_document_id)
                                              .maximum(:expiration_date)
  end

  # { id => etiqueta } sólo de los registros activos que superan el mínimo.
  def labels
    @labels ||= if @d_type == "people"
                  @model.actives.where(id: counts.keys).pluck(:id, :last_name, :name)
                        .to_h { |id, last_name, name| [id, "#{last_name} #{name}".squeeze(" ").strip] }
                else
                  @model.actives.where(id: counts.keys).pluck(:id, :code, :domain)
                        .to_h { |id, code, domain| [id, domain.present? ? "#{code} · #{domain}" : code] }
                end
  end
end
