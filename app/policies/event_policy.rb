# frozen_string_literal: true

# El registro de eventos (auditoría) es sensible: sólo admins.
class EventPolicy < ApplicationPolicy
  def index? = user&.admin?
  def show?  = user&.admin?

  class Scope < ApplicationPolicy::Scope
    def resolve = user&.admin? ? scope.all : scope.none
  end
end
