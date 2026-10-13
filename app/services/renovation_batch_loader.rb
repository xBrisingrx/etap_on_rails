# Carga un vencimiento en lote y lo propaga: crea el lote y una renovación por
# cada registro seleccionado, en una sola transacción.
#
# Mismo fan-out que PolizaLoader, pero para cualquier documento. El alcance son
# las asignaciones activas de ese documento sobre los registros elegidos, así
# que nunca se crea una renovación para alguien que no lo tiene asignado.
class RenovationBatchLoader
  Result = Struct.new(:batch, :renovations, keyword_init: true)

  class NoTargets < StandardError; end

  def initialize(document, renovation_date:, expiration_date:, assignated_ids:,
                 receipt_number: nil, files: nil)
    @document        = document
    @renovation_date = renovation_date
    @expiration_date = expiration_date
    @assignated_ids  = Array(assignated_ids).map(&:to_i).uniq
    @receipt_number  = receipt_number
    @files           = files
  end

  def call
    assignments = target_assignments
    raise NoTargets, "Seleccioná al menos un registro que tenga el documento asignado." if assignments.empty?

    ActiveRecord::Base.transaction do
      batch = RenovationBatch.create!(
        document: @document,
        receipt_number: @receipt_number,
        renovation_date: @renovation_date,
        expiration_date: @expiration_date
      )
      batch.files.attach(@files) if @files.present?

      renovations = assignments.map do |assignment|
        assignment.document_renovations.create!(
          renovation_batch: batch,
          renovation_date: @renovation_date,
          expiration_date: @expiration_date
        )
      end

      Result.new(batch: batch, renovations: renovations)
    end
  end

  private

  # Asignaciones activas del documento, acotadas a los registros seleccionados.
  def target_assignments
    return [] if @assignated_ids.empty?

    AssignmentsDocument.actives
                       .where(document_id: @document.id, assignated_id: @assignated_ids)
                       .to_a
  end
end
