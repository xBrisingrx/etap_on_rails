# Resumen de renovaciones para la barra de progreso del calendario.
#
# Sólo considera documentos que vencen (los que no vencen no entran al cálculo).
# Un documento asignado está "vigente" si su última renovación activa tiene
# expiration_date >= hoy; vencido o sin renovación cuenta como no renovado.
# El porcentaje renovado es vigentes / asignados.
#
# Sin N+1: arma todo con 3 queries (documentos, asignaciones, renovaciones).
class RenovationSummary
  # d_type del documento (people/vehicles) → tipo polimórfico del asignado.
  ASSIGNATED_TYPES = { "people" => "Person", "vehicles" => "Vehicle" }.freeze

  def initialize(d_type)
    @d_type = d_type.to_s
    @assignated_type = ASSIGNATED_TYPES.fetch(@d_type) { raise ArgumentError, "Tipo inválido: #{d_type}" }
  end

  # { total:, valid:, percentage:, documents: [{ id, name, total, valid, percentage }] }
  def as_json(*)
    per_doc = documents.filter_map do |id, name|
      ad_ids = assignments_by_document[id]
      next if ad_ids.blank?

      valid = ad_ids.count { |ad_id| valid?(ad_id) }
      { id: id, name: name, total: ad_ids.size, valid: valid, percentage: pct(valid, ad_ids.size) }
    end

    total = per_doc.sum { |d| d[:total] }
    valid = per_doc.sum { |d| d[:valid] }
    { total: total, valid: valid, percentage: pct(valid, total),
      documents: per_doc.sort_by { |d| d[:name] } }
  end

  private

  def pct(valid, total)
    total.zero? ? 0 : (valid * 100.0 / total).round
  end

  def valid?(ad_id)
    exp = latest_expirations[ad_id]
    exp.present? && exp >= Date.current
  end

  # [[id, name], ...] de los documentos del tipo que vencen.
  def documents
    @documents ||= Document.actives.expire.where(d_type: @d_type).order(:name).pluck(:id, :name)
  end

  def document_ids = documents.map(&:first)

  # { document_id => [assignments_document_id, ...] }
  def assignments_by_document
    @assignments_by_document ||= AssignmentsDocument.actives
                                                    .where(assignated_type: @assignated_type, document_id: document_ids)
                                                    .pluck(:document_id, :id)
                                                    .group_by(&:first)
                                                    .transform_values { |pairs| pairs.map(&:last) }
  end

  def assignment_ids = assignments_by_document.values.flatten

  # { assignments_document_id => fecha de expiración más reciente }.
  def latest_expirations
    @latest_expirations ||= DocumentRenovation.actives
                                              .where.not(expiration_date: nil)
                                              .where(assignments_document_id: assignment_ids)
                                              .group(:assignments_document_id)
                                              .maximum(:expiration_date)
  end
end
