module Api
  module V1
    # Asignación de perfiles a personas/vehículos (con cascada de documentos).
    class AssignmentsProfilesController < BaseController
      ASSIGNATED_TYPES = %w[Person Vehicle].freeze

      # GET /api/v1/assignments_profiles?assignated_type=Person&assignated_id=1&active=
      def index
        assignated = find_assignated!(params[:assignated_type], params[:assignated_id])
        authorize assignated, :show?
        scope = AssignmentsProfile.where(assignated_type: assignated.class.name, assignated_id: assignated.id)
                                  .includes(:profile)
        scope = scope.actives unless params[:active] == "all"
        render json: { data: scope.order(:created_at).map { |ap| serialize(ap) } }
      end

      # POST /api/v1/assignments_profiles
      def create
        assignated = find_assignated!(ap_params[:assignated_type], ap_params[:assignated_id])
        authorize assignated, :update?

        existing = AssignmentsProfile.where(
          assignated_type: assignated.class.name, assignated_id: assignated.id, profile_id: ap_params[:profile_id]
        ).order(:created_at).last

        if existing&.active?
          return render json: { errors: ["Este registro ya tiene asignado ese perfil."] }, status: :unprocessable_content
        elsif existing # estaba dado de baja: se reactiva (rehace la cascada)
          existing.reactivate(start_date_param)
          return render json: { data: serialize(existing) }, status: :created
        end

        ap = AssignmentsProfile.new(assignated: assignated, profile_id: ap_params[:profile_id], start_date: start_date_param)
        if ap.save
          render json: { data: serialize(ap) }, status: :created
        else
          render json: { errors: ap.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/assignments_profiles/:id — baja con cascada.
      def destroy
        ap = AssignmentsProfile.find(params[:id])
        authorize ap.assignated, :update?
        ap.disable(params[:end_date].presence || Date.current)
        render json: { data: serialize(ap) }
      end

      # PATCH /api/v1/assignments_profiles/:id/reactivate
      def reactivate
        ap = AssignmentsProfile.find(params[:id])
        authorize ap.assignated, :update?
        ap.reactivate(params[:start_date].presence || Date.current)
        render json: { data: serialize(ap) }
      end

      private

      def find_assignated!(type, id)
        raise ActiveRecord::RecordNotFound unless ASSIGNATED_TYPES.include?(type)

        type.constantize.find(id)
      end

      def ap_params
        params.require(:assignments_profile).permit(:assignated_type, :assignated_id, :profile_id, :start_date)
      end

      def start_date_param
        ap_params[:start_date].presence || Date.current
      end

      def serialize(ap)
        {
          id: ap.id,
          profile: { id: ap.profile_id, name: ap.profile.name, code: ap.profile.code },
          start_date: ap.start_date,
          end_date: ap.end_date,
          active: ap.active,
          created_at: ap.created_at
        }
      end
    end
  end
end
