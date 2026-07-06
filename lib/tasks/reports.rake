# Tareas para el reporte matriz de vencimientos.
#
# Uso:
#   bin/rails reports:matriz                      # a los destinatarios de credentials
#   bin/rails reports:matriz[mauro@etap.com]      # a un destinatario puntual (override)
#
# Envía con deliver_now (sincrónico) para ver el resultado en el momento.
namespace :reports do
  desc "Envía la matriz de vencimientos por email (destinatarios de credentials o argumento)"
  task :matriz, [:recipient] => :environment do |_t, args|
    recipients = args[:recipient].presence ||
                 Rails.application.credentials.dig(:matrix_report, :recipients)

    if recipients.blank?
      abort "Sin destinatarios: pasá uno como argumento o configurá matrix_report.recipients en credentials."
    end

    MatrixReportMailer.weekly(recipients: recipients).deliver_now
    puts "Matriz enviada a: #{Array(recipients).join(', ')}"
  end
end
