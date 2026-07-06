require "test_helper"

class MatrixReportMailerTest < ActionMailer::TestCase
  XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".freeze

  test "weekly arma el mail con destinatarios en bcc y asunto en español" do
    mail = MatrixReportMailer.weekly(recipients: %w[a@etap.com b@etap.com])

    assert_equal %w[a@etap.com b@etap.com], mail.bcc
    assert_nil mail.to
    assert_match "Matriz de vencimientos", mail.subject
    assert_match I18n.l(Date.current, format: :long), mail.subject
  end

  test "weekly adjunta un xlsx por tipo" do
    mail = MatrixReportMailer.weekly(recipients: %w[a@etap.com])

    assert_equal 2, mail.attachments.size
    names = mail.attachments.map(&:filename)
    assert_includes names, "vencimientos_personas.xlsx"
    assert_includes names, "vencimientos_vehiculos.xlsx"
    assert mail.attachments.all? { |a| a.content_type.start_with?(XLSX) }
    assert mail.attachments.all? { |a| a.body.to_s.present? }
  end

  test "weekly acepta un único tipo" do
    mail = MatrixReportMailer.weekly(recipients: %w[a@etap.com], types: %w[Person])

    assert_equal 1, mail.attachments.size
    assert_equal "vencimientos_personas.xlsx", mail.attachments.first.filename
  end

  test "weekly normaliza un destinatario único a array" do
    mail = MatrixReportMailer.weekly(recipients: "solo@etap.com")

    assert_equal %w[solo@etap.com], mail.bcc
  end
end
