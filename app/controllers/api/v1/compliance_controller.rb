module Api
  module V1
    # Control de acceso: el portero busca por DNI o dominio y obtiene un QR; al
    # escanearlo se abre la pantalla que dice si está apto.
    class ComplianceController < BaseController
      # `lookup` es público: cualquiera puede sacar el QR de sí mismo o de un
      # vehículo sin tener usuario. Para que no se pueda usar para cosechar
      # datos personales tipeando DNIs, la respuesta no incluye el nombre y
      # está limitada por rate limit.
      allow_unauthenticated_access only: :lookup
      rate_limit to: 20, within: 1.minute, only: :lookup

      # Leer el estado sí requiere sesión de portero o admin.
      before_action :require_gate_access, only: :show

      # GET /api/v1/compliance/lookup?q=DNI|DOMINIO — PÚBLICA
      # Devuelve el token para armar el QR. No calcula la aptitud ni expone el
      # nombre: el estado sólo se ve al escanear, con sesión.
      def lookup
        records = ComplianceLookup.new(params[:q]).results

        render json: {
          data: records.map { |record| serialize_candidate(record) },
          expires_in: ComplianceToken.ttl_seconds
        }
      end

      # GET /api/v1/compliance/:token — sólo portero o admin
      def show
        record = ComplianceToken.resolve(params[:token])

        if record.nil?
          render json: { error: "El código no es válido o venció. Pedí que lo generen de nuevo." },
                 status: :not_found
          return
        end

        render json: { data: ComplianceCheck.new(record).as_json }
      end

      private

      # Identificación mínima para que la persona reconozca su registro, sin
      # revelar el nombre (este endpoint es público). En vehículos el dominio
      # no se oculta: es el dato que acaba de tipear.
      def serialize_candidate(record)
        if record.is_a?(Person)
          { type: "Person", id: record.id, label: "Legajo #{record.file}", detail: nil,
            token: ComplianceToken.generate(record) }
        else
          { type: "Vehicle", id: record.id, label: record.domain.presence || record.code,
            detail: "Interno #{record.code}", token: ComplianceToken.generate(record) }
        end
      end

      def require_gate_access
        return if Current.user&.admin? || Current.user&.portero?

        render json: { error: "No autorizado" }, status: :forbidden
      end
    end
  end
end
