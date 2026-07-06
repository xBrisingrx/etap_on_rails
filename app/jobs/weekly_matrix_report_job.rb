# Dispara el envío semanal de la matriz de vencimientos.
# Agendado en config/recurring.yml (Solid Queue).
class WeeklyMatrixReportJob < ApplicationJob
  queue_as :default

  def perform
    recipients = Rails.application.credentials.dig(:matrix_report, :recipients)
    return Rails.logger.warn("[WeeklyMatrixReportJob] sin destinatarios configurados") if recipients.blank?

    MatrixReportMailer.weekly(recipients: recipients).deliver_now
  end
end
