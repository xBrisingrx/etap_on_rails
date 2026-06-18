module Api
  module V1
    class DocumentsController < BaseController
      before_action :set_document, only: %i[show update destroy enable]

      # GET /api/v1/documents?q=&active=&page=&per_page=
      def index
        authorize Document
        scope = filter_dtype(filter_active(policy_scope(Document))).search(params[:q]).order(:name)
        @pagy, @documents = pagy(scope, limit: per_page)
        render json: { data: @documents.map { |d| serialize(d) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @document
        render json: { data: serialize(@document) }
      end

      def create
        authorize Document
        @document = Document.new(document_params)
        if @document.save
          render json: { data: serialize(@document) }, status: :created
        else
          render json: { errors: @document.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @document
        if @document.update(document_params)
          render json: { data: serialize(@document) }
        else
          render json: { errors: @document.errors.full_messages }, status: :unprocessable_content
        end
      end

      # Baja lógica (requiere end_date; default = hoy).
      def destroy
        authorize @document
        @document.disable(params[:end_date].presence || Date.current)
        render json: { data: serialize(@document) }
      end

      def enable
        authorize @document
        @document.enable
        render json: { data: serialize(@document) }
      end

      private

      def set_document
        @document = Document.find(params[:id])
      end

      def document_params
        params.require(:document).permit(
          :d_type, :name, :description, :expires, :days_of_validity,
          :observations, :renewal_methodology, :monthly_summary, :start_date, :end_date
        )
      end

      def serialize(d)
        {
          id: d.id,
          d_type: d.d_type,
          name: d.name,
          description: d.description,
          expires: d.expires,
          days_of_validity: d.days_of_validity,
          observations: d.observations,
          renewal_methodology: d.renewal_methodology,
          monthly_summary: d.monthly_summary,
          start_date: d.start_date,
          end_date: d.end_date,
          active: d.active,
          created_at: d.created_at
        }
      end
    end
  end
end
