module Api
  module V1
    class DocumentsController < BaseController
      before_action :set_document, only: %i[show update destroy enable]

      # GET /api/v1/documents?q=&active=&page=&per_page=
      def index
        authorize Document
        scope = filter_dtype(filter_active(policy_scope(Document)))
                .includes(:document_category, :expiration_type).search(params[:q]).order(active: :desc).order(:name)
        @pagy, @documents = pagy(scope, limit: per_page)
        render json: { data: @documents.map { |d| serialize(d) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @document
        render json: { data: serialize(@document, with_profiles: true) }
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
          :observations, :renewal_methodology, :monthly_summary, :start_date, :end_date,
          :document_category_id, :expiration_type_id, :applies_to_all,
          :required_for_alta, :required_for_baja
        )
      end

      # with_profiles: incluye los perfiles donde está asignado el documento.
      # Sólo se pide en el show (en la lista sería un N+1 y payload innecesario).
      def serialize(d, with_profiles: false)
        data = {
          id: d.id,
          d_type: d.d_type,
          name: d.name,
          description: d.description,
          expires: d.expires,
          days_of_validity: d.days_of_validity,
          observations: d.observations,
          renewal_methodology: d.renewal_methodology,
          monthly_summary: d.monthly_summary,
          applies_to_all: d.applies_to_all,
          # Requisitos para cerrar un alta o una baja (ver ProcessRequirements).
          required_for_alta: d.required_for_alta,
          required_for_baja: d.required_for_baja,
          start_date: d.start_date,
          end_date: d.end_date,
          active: d.active,
          document_category: ({ id: d.document_category_id, name: d.document_category.name } if d.document_category),
          expiration_type: ({ id: d.expiration_type_id, name: d.expiration_type.name, days: d.expiration_type.days } if d.expiration_type),
          created_at: d.created_at
        }
        data[:profiles] = serialize_profiles(d) if with_profiles
        data
      end

      # Perfiles activos con asignación activa de este documento, por nombre.
      def serialize_profiles(d)
        d.documents_profiles.actives.includes(:profile).filter_map do |dp|
          { id: dp.profile_id, name: dp.profile.name } if dp.profile.active
        end.sort_by { |p| p[:name] }
      end
    end
  end
end
