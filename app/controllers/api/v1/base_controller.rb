module Api
  module V1
    class BaseController < ApplicationController
      include Pagy::Backend

      # Same-origin SPA con cookies SameSite=Lax (default de Rails 8) ya bloquea CSRF cross-site.
      # Si el frontend pasara a un dominio distinto habría que volver a habilitar y enviar X-CSRF-Token.
      skip_before_action :verify_authenticity_token

      rescue_from ActiveRecord::RecordNotFound, with: :record_not_found
      rescue_from ActiveRecord::RecordInvalid,  with: :record_invalid

      protected

      def render_unauthenticated
        render json: { error: "No autenticado" }, status: :unauthorized
      end

      # Cantidad de elementos por página (default 10).
      def per_page
        (params[:per_page].presence || 10).to_i
      end

      # Filtra por estado según ?active=true|false|all (default: solo activos).
      def filter_active(scope)
        case params[:active]
        when "false" then scope.inactives
        when "all"   then scope
        else scope.actives
        end
      end

      # Discrimina por ?d_type=people|vehicles (igual que docs_on_rails).
      def filter_dtype(scope)
        params[:d_type].present? ? scope.where(d_type: params[:d_type]) : scope
      end

      private

      def require_authentication
        resume_session || render_unauthenticated
      end

      def record_not_found
        render json: { error: "No encontrado" }, status: :not_found
      end

      def record_invalid(error)
        render json: { errors: error.record.errors.full_messages }, status: :unprocessable_content
      end
    end
  end
end
