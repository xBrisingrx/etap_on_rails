module Api
  module V1
    class ExpirationTypesController < BaseController
      before_action :set_record, only: %i[show update destroy enable]

      def index
        authorize ExpirationType
        scope = filter_active(policy_scope(ExpirationType)).search(params[:q]).order(:name)
        @pagy, @records = pagy(scope, limit: per_page)
        render json: { data: @records.map { |r| serialize(r) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @record
        render json: { data: serialize(@record) }
      end

      def create
        authorize ExpirationType
        @record = ExpirationType.new(record_params)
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
        @record = ExpirationType.find(params[:id])
      end

      def record_params
        params.require(:expiration_type).permit(:name, :days, :description)
      end

      def serialize(r)
        { id: r.id, name: r.name, days: r.days, description: r.description, active: r.active, created_at: r.created_at }
      end
    end
  end
end
