class User < ApplicationRecord
  include Auditable

  has_secure_password
  has_many :sessions, dependent: :destroy

  normalizes :email_address, with: ->(e) { e.strip.downcase }
  normalizes :username,      with: ->(u) { u.to_s.strip.downcase.presence }

  # portero: sólo opera la vista de control de acceso (genera el QR de
  # verificación). No tiene acceso de lectura al resto del sistema.
  enum :role, { user: 0, admin: 1, portero: 2 }

  validates :email_address, presence: true, uniqueness: true
  validates :username,
            presence: true,
            uniqueness: true,
            format: { with: /\A[a-z0-9_]{3,30}\z/, message: "solo letras minúsculas, números y guión bajo (3-30)" }
  validates :name, presence: true

  scope :actives,   -> { where(active: true) }
  scope :inactives, -> { where(active: false) }

  # Acepta email o username (case-insensitive).
  def self.find_for_login(login)
    return nil if login.blank?

    normalized = login.to_s.strip.downcase
    if normalized.include?("@")
      find_by(email_address: normalized)
    else
      find_by(username: normalized)
    end
  end

  # Baja lógica.
  def disable = update(active: false)
  def enable  = update(active: true)

  def audit_label = name
end
