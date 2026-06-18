module Api
  module V1
    class VehicleModelsController < BaseController
      before_action :set_record, only: %i[show update destroy enable]

      # GET /api/v1/vehicle_models?q=&active=&vehicle_brand_id=
      def index
        authorize VehicleModel
        scope = filter_active(policy_scope(VehicleModel)).includes(:vehicle_brand).search(params[:q])
        scope = scope.where(vehicle_brand_id: params[:vehicle_brand_id]) if params[:vehicle_brand_id].present?
        @pagy, @records = pagy(scope.order(:name), limit: per_page)
        render json: { data: @records.map { |r| serialize(r) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @record
        render json: { data: serialize(@record) }
      end

      def create
        authorize VehicleModel
        @record = VehicleModel.new(record_params)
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
        @record = VehicleModel.includes(:vehicle_brand).find(params[:id])
      end

      def record_params
        params.require(:vehicle_model).permit(:name, :description, :vehicle_brand_id)
      end

      def serialize(r)
        {
          id: r.id,
          name: r.name,
          description: r.description,
          active: r.active,
          vehicle_brand: ({ id: r.vehicle_brand_id, name: r.vehicle_brand.name } if r.vehicle_brand),
          created_at: r.created_at
        }
      end
    end
  end
end
