module Api
  module V1
    # Carga en lote de vencimientos para un documento (Patente y cualquier otro
    # marcado batch_loaded). Al crear el lote se propaga como renovación a los
    # registros seleccionados (ver RenovationBatchLoader).
    class RenovationBatchesController < BaseController
      before_action :set_document, only: %i[index create targets]
      before_action :set_batch,    only: %i[destroy]

      # GET /api/v1/renovation_batches?document_id=91 — histórico de cargas.
      def index
        authorize RenovationBatch
        batches = RenovationBatch.where(document_id: @document.id)
                                 .includes(files_attachments: :blob)
                                 .order(created_at: :desc)
        render json: { data: batches.map { |b| serialize(b) } }
      end

      # GET /api/v1/renovation_batches/documents
      # Documentos que se cargan en lote. Evita que el frontend hardcodee ids:
      # al marcar otro documento como batch_loaded aparece acá solo.
      def documents
        authorize RenovationBatch, :index?
        docs = Document.actives.where(batch_loaded: true).order(:name)
        render json: {
          data: docs.map do |d|
            { id: d.id, name: d.name, d_type: d.d_type, expires: d.expires,
              days_of_validity: d.days_of_validity }
          end
        }
      end

      # GET /api/v1/renovation_batches/targets?document_id=91
      # Registros activos que tienen el documento asignado: los seleccionables.
      def targets
        authorize RenovationBatch, :index?
        render json: { data: targets_for(@document) }
      end

      # POST /api/v1/renovation_batches
      def create
        authorize RenovationBatch
        result = RenovationBatchLoader.new(
          @document,
          renovation_date: params.dig(:renovation_batch, :renovation_date),
          expiration_date: params.dig(:renovation_batch, :expiration_date),
          receipt_number: params.dig(:renovation_batch, :receipt_number),
          files: params.dig(:renovation_batch, :files),
          assignated_ids: params[:assignated_ids]
        ).call

        render json: { data: serialize(result.batch), meta: { renovations: result.renovations.size } },
               status: :created
      rescue RenovationBatchLoader::NoTargets => e
        render json: { errors: [e.message] }, status: :unprocessable_content
      rescue ActiveRecord::RecordInvalid => e
        render json: { errors: e.record.errors.full_messages }, status: :unprocessable_content
      end

      # DELETE /api/v1/renovation_batches/:id — baja lógica, cascada a renovaciones.
      def destroy
        authorize @batch
        @batch.disable
        render json: { data: serialize(@batch) }
      end

      private

      def set_document
        id = params[:document_id] || params.dig(:renovation_batch, :document_id)
        @document = Document.find(id)
      end

      def set_batch
        @batch = RenovationBatch.find(params[:id])
      end

      # Sólo vehículos por ahora: los documentos en lote son todos de d_type
      # vehicles. Si se usa en personas, acá se agrega la rama.
      def targets_for(document)
        return [] unless document.d_type_vehicles?

        assignated_ids = AssignmentsDocument.actives
                                            .where(document_id: document.id, assignated_type: "Vehicle")
                                            .pluck(:assignated_id)
        Vehicle.actives.where(id: assignated_ids).includes(:vehicle_model, :vehicle_location).order(:code).map do |v|
          {
            id: v.id,
            code: v.code,
            domain: v.domain,
            model: v.vehicle_model&.name,
            location: v.vehicle_location&.name
          }
        end
      end

      def serialize(batch)
        {
          id: batch.id,
          document: { id: batch.document_id, name: batch.document.name },
          receipt_number: batch.receipt_number,
          renovation_date: batch.renovation_date,
          expiration_date: batch.expiration_date,
          active: batch.active,
          renovations_count: batch.document_renovations.count,
          files: batch.files.map { |f| { id: f.id, filename: f.filename.to_s, url: rails_blob_path(f, only_path: true) } },
          created_at: batch.created_at
        }
      end
    end
  end
end
