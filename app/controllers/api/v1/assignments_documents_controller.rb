module Api
  module V1
    # Documentos asignados a personas/vehículos. Combina los que vienen por perfil
    # (custom: false) y los asignados manualmente (custom: true).
    class AssignmentsDocumentsController < BaseController
      ASSIGNATED_TYPES = %w[Person Vehicle].freeze

      # GET /api/v1/assignments_documents?assignated_type=Person&assignated_id=1&active=
      def index
        assignated = find_assignated!(params[:assignated_type], params[:assignated_id])
        authorize assignated, :show?
        scope = AssignmentsDocument.where(assignated_type: assignated.class.name, assignated_id: assignated.id)
                                   .includes(document: :document_category, document_renovations: { files_attachments: :blob })
        scope = scope.actives unless params[:active] == "all"
        render json: { data: scope.order(:created_at).map { |ad| serialize(ad) } }
      end

      # POST /api/v1/assignments_documents — asignación manual (custom: true).
      def create
        assignated = find_assignated!(ad_params[:assignated_type], ad_params[:assignated_id])
        authorize assignated, :update?

        existing = AssignmentsDocument.find_by(
          assignated_type: assignated.class.name, assignated_id: assignated.id, document_id: ad_params[:document_id]
        )

        if existing&.active?
          return render json: { errors: ["Este registro ya tiene asignado ese documento."] }, status: :unprocessable_content
        elsif existing
          existing.update!(active: true, custom: true, end_date: nil, start_date: start_date_param)
          return render json: { data: serialize(existing) }, status: :created
        end

        ad = AssignmentsDocument.new(assignated: assignated, document_id: ad_params[:document_id], custom: true, start_date: start_date_param)
        if ad.save
          render json: { data: serialize(ad) }, status: :created
        else
          render json: { errors: ad.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/assignments_documents/:id — baja manual (marca custom).
      def destroy
        ad = AssignmentsDocument.find(params[:id])
        authorize ad.assignated, :update?
        ad.disable_manual(params[:end_date].presence || Date.current)
        render json: { data: serialize(ad) }
      end

      private

      def find_assignated!(type, id)
        raise ActiveRecord::RecordNotFound unless ASSIGNATED_TYPES.include?(type)

        type.constantize.find(id)
      end

      def ad_params
        params.require(:assignments_document).permit(:assignated_type, :assignated_id, :document_id, :start_date)
      end

      def start_date_param
        ad_params[:start_date].presence || Date.current
      end

      def serialize(ad)
        lr = ad.last_active_renovation
        {
          id: ad.id,
          document: { id: ad.document_id, name: ad.document.name, expires: ad.document.expires,
                      days_of_validity: ad.document.days_of_validity, category: ad.document.document_category&.name,
                      # Documentos que se cargan desde su propio módulo (Seguro
                      # vía póliza, Patente en lote): la UI oculta el alta.
                      requires_insurer: ad.document.requires_insurer,
                      batch_loaded: ad.document.batch_loaded },
          custom: ad.custom,
          start_date: ad.start_date,
          end_date: ad.end_date,
          active: ad.active,
          has_renovations: ad.renovations?,
          last_renovation: lr && {
            id: lr.id,
            renovation_date: lr.renovation_date,
            expiration_date: lr.expiration_date,
            files: lr.files.map { |f| { id: f.id, filename: f.filename.to_s, url: rails_blob_path(f, only_path: true) } }
          },
          created_at: ad.created_at
        }
      end
    end
  end
end
