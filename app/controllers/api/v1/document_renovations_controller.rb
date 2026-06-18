module Api
  module V1
    # Vencimientos/renovaciones de un documento asignado (assignments_document).
    class DocumentRenovationsController < BaseController
      before_action :set_assignments_document
      before_action :set_renovation, only: %i[destroy]

      # GET /api/v1/assignments_documents/:assignments_document_id/document_renovations
      def index
        authorize @assignments_document.assignated, :show?
        renovations = @assignments_document.document_renovations.actives
                                           .includes(files_attachments: :blob)
                                           .order(expiration_date: :desc, created_at: :desc)
        render json: { data: renovations.map { |r| serialize(r) } }
      end

      # POST /api/v1/assignments_documents/:assignments_document_id/document_renovations
      def create
        authorize @assignments_document.assignated, :update?
        renovation = @assignments_document.document_renovations.new(renovation_params)
        renovation.files.attach(file_params) if file_params.present?
        if renovation.save
          render json: { data: serialize(renovation) }, status: :created
        else
          render json: { errors: renovation.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/assignments_documents/:assignments_document_id/document_renovations/:id — baja lógica.
      def destroy
        authorize @assignments_document.assignated, :update?
        @renovation.disable
        render json: { data: serialize(@renovation) }
      end

      private

      def set_assignments_document
        @assignments_document = AssignmentsDocument.find(params[:assignments_document_id])
      end

      def set_renovation
        @renovation = @assignments_document.document_renovations.find(params[:id])
      end

      def renovation_params
        params.require(:document_renovation).permit(:renovation_date, :expiration_date, :comment)
      end

      def file_params
        params.dig(:document_renovation, :files)
      end

      def serialize(r)
        {
          id: r.id,
          renovation_date: r.renovation_date,
          expiration_date: r.expiration_date,
          comment: r.comment,
          active: r.active,
          files: r.files.map { |f| { id: f.id, filename: f.filename.to_s, url: rails_blob_path(f, only_path: true) } },
          created_at: r.created_at
        }
      end
    end
  end
end
