module Api
  module V1
    # Pólizas de una aseguradora. Al crear una póliza se propaga como renovación
    # (vigencia desde-hasta) a los vehículos de la flota (ver PolizaLoader).
    class PolizasController < BaseController
      before_action :set_aseguradora
      before_action :set_poliza, only: %i[destroy]

      # GET /api/v1/aseguradoras/:aseguradora_id/polizas — histórico.
      def index
        authorize Poliza
        polizas = @aseguradora.polizas.includes(files_attachments: :blob).order(created_at: :desc)
        render json: { data: polizas.map { |p| serialize(p) } }
      end

      # POST /api/v1/aseguradoras/:aseguradora_id/polizas — carga + fan-out.
      def create
        authorize Poliza
        result = PolizaLoader.new(
          @aseguradora,
          renovation_date: params.dig(:poliza, :renovation_date),
          expiration_date: params.dig(:poliza, :expiration_date),
          number: params.dig(:poliza, :number),
          files: params.dig(:poliza, :files),
          vehicle_ids: params[:vehicle_ids]
        ).call
        render json: {
          data: serialize(result.poliza),
          meta: { renovations: result.renovations.size }
        }, status: :created
      rescue PolizaLoader::NoInsuranceDocument => e
        render json: { errors: [e.message] }, status: :unprocessable_content
      rescue ActiveRecord::RecordInvalid => e
        render json: { errors: e.record.errors.full_messages }, status: :unprocessable_content
      end

      # DELETE /api/v1/aseguradoras/:aseguradora_id/polizas/:id — baja lógica (cascada a renovaciones).
      def destroy
        authorize @poliza
        @poliza.disable
        render json: { data: serialize(@poliza) }
      end

      private

      def set_aseguradora
        @aseguradora = Aseguradora.find(params[:aseguradora_id])
      end

      def set_poliza
        @poliza = @aseguradora.polizas.find(params[:id])
      end

      def serialize(p)
        {
          id: p.id,
          number: p.number,
          renovation_date: p.renovation_date,
          expiration_date: p.expiration_date,
          active: p.active,
          renovations_count: p.document_renovations.count,
          aseguradora: { id: p.aseguradora_id, name: @aseguradora.name },
          files: p.files.map { |f| { id: f.id, filename: f.filename.to_s, url: rails_blob_path(f, only_path: true) } },
          created_at: p.created_at
        }
      end
    end
  end
end
