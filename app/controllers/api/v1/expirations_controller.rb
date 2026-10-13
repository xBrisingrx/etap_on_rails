module Api
  module V1
    # Vencimientos para el calendario: documentos que vencen en un rango de fechas.
    # El vencimiento vigente de un documento asignado es la expiración del último
    # vencimiento activo (el de mayor expiration_date).
    class ExpirationsController < BaseController
      # Todas las acciones exponen datos de personas y vehículos (nombres y
      # estado documental), así que piden sesión y lectura del sistema: admin y
      # user. El portero queda afuera, su único permiso es el control de acceso
      # (ver ComplianceController).
      #
      # Se delega en la policy en vez de listar roles acá, para que
      # ApplicationPolicy siga siendo la única fuente de verdad.
      before_action :authorize_read

      # GET /api/v1/expirations?from=YYYY-MM-DD&to=YYYY-MM-DD&d_type=people|vehicles
      def index
        from = parse_date(params[:from]) || Date.current.beginning_of_month
        to   = parse_date(params[:to])   || Date.current.end_of_month

        # Última (máxima) expiración activa por documento asignado.
        last_expiration = DocumentRenovation.actives
                                            .where.not(expiration_date: nil)
                                            .group(:assignments_document_id)
                                            .maximum(:expiration_date)

        ad_ids = last_expiration.select { |_id, date| date.between?(from, to) }.keys

        scope = AssignmentsDocument.actives.where(id: ad_ids)
        if params[:d_type].present? && Document.d_types.key?(params[:d_type])
          # Filtramos por document_id (no por join) para no forzar el eager-load
          # del polimórfico :assignated.
          doc_ids = Document.where(d_type: Document.d_types[params[:d_type]]).pluck(:id)
          scope = scope.where(document_id: doc_ids)
        end

        # Agrupo por (fecha, documento): cada evento del calendario.
        events = scope.includes(:document, :assignated).group_by { |ad| [last_expiration[ad.id], ad.document_id] }.map do |(date, _doc_id), ads|
          doc = ads.first.document
          {
            date: date,
            document: { id: doc.id, name: doc.name },
            d_type: doc.d_type,
            assignated_type: ads.first.assignated_type,
            count: ads.size,
            items: ads.map { |ad| { type: ad.assignated_type, id: ad.assignated_id, label: assignated_label(ad.assignated) } }
                      .sort_by { |i| i[:label] }
          }
        end

        render json: { data: events.sort_by { |e| [e[:date], e[:document][:name]] } }
      end

      # GET /api/v1/expirations/summary
      # Estado de renovaciones (sólo documentos que vencen) para la barra de
      # progreso del calendario: % vigente por tipo y desglose por documento.
      def summary
        render json: {
          people: RenovationSummary.new("people").as_json,
          vehicles: RenovationSummary.new("vehicles").as_json
        }
      end

      # GET /api/v1/expirations/resources
      # Cantidad de personas/vehículos habilitados (todos los docs vigentes)
      # vs inhabilitados (al menos un doc vencido) para el widget Recursos.
      def resources
        render json: {
          people: ResourceSummary.new("people").as_json,
          vehicles: ResourceSummary.new("vehicles").as_json
        }
      end

      # GET /api/v1/expirations/news
      # Novedades para el modal de inicio de sesión: personas y vehículos con
      # más de un documento vencido.
      def news
        render json: {
          people: ExpiredDocumentsNews.new("people").as_json,
          vehicles: ExpiredDocumentsNews.new("vehicles").as_json
        }
      end

      private

      def authorize_read
        authorize Document, :index?
      end

      def parse_date(value)
        Date.parse(value) if value.present?
      rescue ArgumentError
        nil
      end

      def assignated_label(assignated)
        case assignated
        when Person  then "#{assignated.fullname} (leg. #{assignated.file})"
        when Vehicle then assignated.domain.present? ? "#{assignated.code} · #{assignated.domain}" : assignated.code
        else "#{assignated.class.name}##{assignated.id}"
        end
      end
    end
  end
end
