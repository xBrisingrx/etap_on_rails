class ApplicationMailer < ActionMailer::Base
  default from: Rails.application.credentials.dig(:smtp, :from) || "notificaciones@example.com"
  layout "mailer"
end
