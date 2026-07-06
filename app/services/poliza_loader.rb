# Carga una póliza para una aseguradora y la propaga a los vehículos de su flota:
# crea una póliza y una renovación (vigencia desde-hasta) por cada vehículo con el
# documento de Seguro asignado a esa aseguradora. Por defecto cubre toda la flota;
# se puede acotar a un subconjunto con vehicle_ids (destildar en la UI de carga).
class PolizaLoader
  Result = Struct.new(:poliza, :renovations, keyword_init: true)

  class NoInsuranceDocument < StandardError; end

  def initialize(aseguradora, renovation_date:, expiration_date:, number: nil, files: nil, vehicle_ids: nil)
    @aseguradora      = aseguradora
    @renovation_date  = renovation_date
    @expiration_date  = expiration_date
    @number           = number
    @files            = files
    @vehicle_ids      = vehicle_ids
  end

  def call
    ActiveRecord::Base.transaction do
      poliza = @aseguradora.polizas.create!(
        number: @number, renovation_date: @renovation_date, expiration_date: @expiration_date
      )
      poliza.files.attach(@files) if @files.present?

      renovations = target_assignments.map do |ad|
        ad.document_renovations.create!(
          poliza: poliza, renovation_date: @renovation_date, expiration_date: @expiration_date
        )
      end

      Result.new(poliza: poliza, renovations: renovations)
    end
  end

  private

  # Asignaciones de Seguro (activas) de los vehículos de esta aseguradora.
  def target_assignments
    document = Document.find_by(requires_insurer: true)
    raise NoInsuranceDocument, "No hay un documento marcado como Seguro (requires_insurer)" if document.nil?

    scope = AssignmentsDocument.actives
                               .where(document_id: document.id, aseguradora_id: @aseguradora.id)
    scope = scope.where(assignated_type: "Vehicle", assignated_id: @vehicle_ids) if @vehicle_ids.present?
    scope
  end
end
