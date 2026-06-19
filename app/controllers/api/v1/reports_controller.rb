module Api
  module V1
    # Reportes descargables (Excel).
    class ReportsController < BaseController
      # GET /api/v1/reports/matriz?type=people|vehicles[&document_ids[]=…]
      # Matriz de vencimientos (personas o vehículos) como xlsx.
      def matriz
        type = params[:type] == "vehicles" ? "Vehicle" : "Person"
        authorize type.constantize, :index?

        report = MatrixReport.new(type, document_ids: params[:document_ids])
        send_data report.to_xlsx,
                  filename: report.filename,
                  type: Mime[:xlsx].to_s,
                  disposition: "attachment"
      end
    end
  end
end
