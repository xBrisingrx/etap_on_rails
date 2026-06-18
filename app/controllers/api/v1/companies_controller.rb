module Api
  module V1
    class CompaniesController < BaseController
      before_action :set_company, only: %i[show update destroy enable]

      # GET /api/v1/companies?q=&active=&page=&per_page=
      def index
        authorize Company
        scope = filter_dtype(filter_active(policy_scope(Company))).search(params[:q]).order(:name)
        @pagy, @companies = pagy(scope, limit: per_page)
        render json: { data: @companies.map { |c| serialize(c) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @company
        render json: { data: serialize(@company) }
      end

      def create
        authorize Company
        @company = Company.new(company_params)
        if @company.save
          render json: { data: serialize(@company) }, status: :created
        else
          render json: { errors: @company.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @company
        if @company.update(company_params)
          render json: { data: serialize(@company) }
        else
          render json: { errors: @company.errors.full_messages }, status: :unprocessable_content
        end
      end

      # Baja lógica (no se borra).
      def destroy
        authorize @company
        @company.disable
        render json: { data: serialize(@company) }
      end

      # Reactivar.
      def enable
        authorize @company
        @company.enable
        render json: { data: serialize(@company) }
      end

      private

      def set_company
        @company = Company.find(params[:id])
      end

      def company_params
        params.require(:company).permit(:name, :d_type, :description)
      end

      def serialize(c)
        {
          id: c.id,
          name: c.name,
          d_type: c.d_type,
          description: c.description,
          active: c.active,
          created_at: c.created_at
        }
      end
    end
  end
end
