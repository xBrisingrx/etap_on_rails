module Api
  module V1
    # Motivos de alta/baja (people/vehicles). CRUD de catálogo con baja lógica.
    class ActivityReasonsController < BaseController
      before_action :set_record, only: %i[show update destroy enable]

      # GET /api/v1/activity_reasons?d_type=people|vehicles&kind=baja|alta&q=&active=&page=&per_page=
      def index
        authorize ActivityReason
        scope = filter_dtype(filter_active(policy_scope(ActivityReason)))
        scope = scope.where(kind: params[:kind]) if params[:kind].present?
        scope = scope.search(params[:q]).order(:reason)
        @pagy, @records = pagy(scope, limit: per_page)
        render json: { data: @records.map { |r| serialize(r) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @record
        render json: { data: serialize(@record) }
      end

      def create
        authorize ActivityReason
        @record = ActivityReason.new(record_params)
        if @record.save
          render json: { data: serialize(@record) }, status: :created
        else
          render json: { errors: @record.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @record
        if @record.update(record_params)
          render json: { data: serialize(@record) }
        else
          render json: { errors: @record.errors.full_messages }, status: :unprocessable_content
        end
      end

      def destroy
        authorize @record
        @record.disable
        render json: { data: serialize(@record) }
      end

      def enable
        authorize @record
        @record.enable
        render json: { data: serialize(@record) }
      end

      private

      def set_record
        @record = ActivityReason.find(params[:id])
      end

      def record_params
        params.require(:activity_reason).permit(:d_type, :kind, :reason, :description)
      end

      def serialize(r)
        { id: r.id, d_type: r.d_type, kind: r.kind, reason: r.reason, description: r.description, active: r.active, created_at: r.created_at }
      end
    end
  end
end
