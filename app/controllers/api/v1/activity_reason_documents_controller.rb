module Api
  module V1
    # Documentos que exige un motivo de baja. Se administran desde el catálogo
    # de motivos y se consultan al dar de baja (ver ProcessRequirements).
    class ActivityReasonDocumentsController < BaseController
      before_action :set_activity_reason
      before_action :set_record, only: %i[destroy]

      # GET /api/v1/activity_reasons/:activity_reason_id/activity_reason_documents
      def index
        authorize @activity_reason, :show?
        records = @activity_reason.activity_reason_documents.includes(:document).order(:created_at)
        render json: { data: records.map { |ard| serialize(ard) } }
      end

      # POST /api/v1/activity_reasons/:activity_reason_id/activity_reason_documents
      def create
        authorize @activity_reason, :update?
        record = @activity_reason.activity_reason_documents.new(document_id: params.dig(:activity_reason_document, :document_id))

        if record.save
          render json: { data: serialize(record) }, status: :created
        else
          render json: { errors: record.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/activity_reasons/:activity_reason_id/activity_reason_documents/:id
      # Se borra de verdad: es configuración, no hay cascada que desarmar.
      def destroy
        authorize @activity_reason, :update?
        @record.destroy!
        render json: { ok: true }
      end

      private

      def set_activity_reason
        @activity_reason = ActivityReason.find(params[:activity_reason_id])
      end

      def set_record
        @record = @activity_reason.activity_reason_documents.find(params[:id])
      end

      def serialize(ard)
        {
          id: ard.id,
          document: { id: ard.document_id, name: ard.document.name, expires: ard.document.expires },
          created_at: ard.created_at
        }
      end
    end
  end
end
