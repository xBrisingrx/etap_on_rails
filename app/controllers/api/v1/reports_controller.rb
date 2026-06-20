module Api
  module V1
    # Reportes descargables (Excel).
    class ReportsController < BaseController
      # GET /api/v1/reports/matriz?type=people|vehicles[&document_ids[]=…]
      # Matriz de vencimientos (personas o vehículos) como xlsx.
      def matriz
        type = params[:type] == "vehicles" ? "Vehicle" : "Person"
        authorize type.constantize, :index?

        report = MatrixReport.new(type,
                                  document_ids: params[:document_ids],
                                  start_date: params[:start_date],
                                  end_date: params[:end_date],
                                  include_non_expiring: params[:include_non_expiring])
        send_data report.to_xlsx,
                  filename: report.filename,
                  type: Mime[:xlsx].to_s,
                  disposition: "attachment"
      end
    end
  end
end
