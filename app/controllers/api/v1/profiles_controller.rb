module Api
  module V1
    class ProfilesController < BaseController
      before_action :set_profile, only: %i[show update destroy enable]

      # GET /api/v1/profiles?q=&active=&page=&per_page=
      def index
        authorize Profile
        scope = filter_dtype(filter_active(policy_scope(Profile))).search(params[:q]).order(active: :desc).order(:name)
        @pagy, @profiles = pagy(scope, limit: per_page)
        # Conteo de documentos activos por perfil en una sola query (evita N+1).
        @documents_counts = DocumentsProfile.actives.where(profile_id: @profiles.map(&:id)).group(:profile_id).count
        render json: { data: @profiles.map { |p| serialize(p) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @profile
        render json: { data: serialize(@profile) }
      end

      def create
        authorize Profile
        @profile = Profile.new(profile_params)
        if @profile.save
          render json: { data: serialize(@profile) }, status: :created
        else
          render json: { errors: @profile.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @profile
        if @profile.update(profile_params)
          render json: { data: serialize(@profile) }
        else
          render json: { errors: @profile.errors.full_messages }, status: :unprocessable_content
        end
      end

      # Baja lógica (requiere end_date; default = hoy).
      def destroy
        authorize @profile
        @profile.disable(params[:end_date].presence || Date.current)
        render json: { data: serialize(@profile) }
      end

      def enable
        authorize @profile
        @profile.enable
        render json: { data: serialize(@profile) }
      end

      private

      def set_profile
        @profile = Profile.find(params[:id])
      end

      def profile_params
        params.require(:profile).permit(:d_type, :name, :description, :start_date, :end_date)
      end

      def serialize(p)
        {
          id: p.id,
          d_type: p.d_type,
          name: p.name,
          description: p.description,
          start_date: p.start_date,
          end_date: p.end_date,
          active: p.active,
          documents_count: @documents_counts&.fetch(p.id, 0) || p.documents_profiles.actives.count,
          created_at: p.created_at
        }
      end
    end
  end
end
