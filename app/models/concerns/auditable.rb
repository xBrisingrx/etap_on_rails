# Registra automáticamente un Event cada vez que un registro se crea o edita.
# Guarda quién (Current.user), qué acción (create/update) y qué cambió.
#
# Incluir en cada modelo que quieras auditar:
#   class Person < ApplicationRecord
#     include Auditable
#   end
module Auditable
  extend ActiveSupport::Concern

  # Columnas que nunca se guardan en el registro de eventos.
  SKIP_COLUMNS = %w[created_at updated_at password_digest].freeze

  included do
    # Sin dependent: el log de auditoría es append-only y se conserva aunque el
    # registro se elimine (en la práctica usamos baja lógica, no se elimina nada).
    has_many :events, as: :auditable

    after_create_commit  { log_event!("create") }
    after_update_commit  { log_event!("update") }
  end

  private

  def log_event!(action)
    changeset = saved_changes.except(*SKIP_COLUMNS)
    # En "create" guardamos sólo el valor final de cada columna.
    changeset = changeset.transform_values(&:last) if action == "create"
    return if changeset.blank? # nada relevante cambió

    Event.create!(
      user: Current.user,
      action: action,
      auditable: self,
      changeset: changeset,
      record_label: audit_label
    )
  end

  # Texto legible del registro para mostrar en el log. Sobreescribible por modelo.
  def audit_label
    return name if respond_to?(:name) && name.present?

    "#{self.class.name} ##{id}"
  end
end
