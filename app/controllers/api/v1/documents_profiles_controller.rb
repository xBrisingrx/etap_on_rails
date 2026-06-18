module Api
  module V1
    # Documentos asignados a un perfil. Se administra desde la vista del perfil.
    class DocumentsProfilesController < BaseController
      before_action :set_profile
      before_action :set_documents_profile, only: %i[destroy]

      # GET /api/v1/profiles/:profile_id/documents_profiles?active=
      def index
        authorize @profile, :show?
        scope = @profile.documents_profiles.includes(:document)
        scope = scope.actives unless params[:active] == "all"
        render json: { data: scope.order(:created_at).map { |dp| serialize(dp) } }
      end

      # POST /api/v1/profiles/:profile_id/documents_profiles
      def create
        authorize @profile, :update?
        existing = @profile.documents_profiles.find_by(document_id: dp_params[:document_id])

        if existing&.active?
          return render json: { errors: ["Este perfil ya tiene asignado ese documento."] }, status: :unprocessable_content
        elsif existing # estaba dado de baja: lo reactivamos
          existing.update!(active: true, end_date: nil, start_date: start_date_param)
          return render json: { data: serialize(existing) }, status: :created
        end

        dp = @profile.documents_profiles.new(
          document_id: dp_params[:document_id],
          d_type: @profile.d_type,
          start_date: start_date_param
        )
        if dp.save
          render json: { data: serialize(dp) }, status: :created
        else
          render json: { errors: dp.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/profiles/:profile_id/documents_profiles/:id — baja lógica.
      def destroy
        authorize @profile, :update?
        @documents_profile.disable(params[:end_date].presence || Date.current)
        render json: { data: serialize(@documents_profile) }
      end

      private

      def set_profile
        @profile = Profile.find(params[:profile_id])
      end

      def set_documents_profile
        @documents_profile = @profile.documents_profiles.find(params[:id])
      end

      def dp_params
        params.require(:documents_profile).permit(:document_id, :start_date)
      end

      def start_date_param
        dp_params[:start_date].presence || Date.current
      end

      def serialize(dp)
        {
          id: dp.id,
          document: { id: dp.document_id, name: dp.document.name },
          start_date: dp.start_date,
          end_date: dp.end_date,
          active: dp.active,
          created_at: dp.created_at
        }
      end
    end
  end
end
