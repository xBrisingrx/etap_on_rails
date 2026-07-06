# Envía la matriz de vencimientos por email con el/los Excel adjuntos.
# Reutiliza MatrixReport (mismo Excel que la descarga del sistema).
class MatrixReportMailer < ApplicationMailer
  # weekly(recipients: ["a@x.com"], types: ["Person", "Vehicle"])
  # Un solo mail con un adjunto .xlsx por tipo. Los destinatarios van en BCC
  # para que no se vean entre ellos.
  def weekly(recipients:, types: %w[Person Vehicle])
    Array(types).each do |type|
      report = MatrixReport.new(type)
      attachments[report.filename] = report.to_xlsx
    end

    @date = Date.current

    mail(bcc: Array(recipients),
         subject: "Matriz de vencimientos · #{I18n.l(@date, format: :long)}")
  end
end
