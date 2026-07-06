# frozen_string_literal: true

class AseguradoraPolicy < ApplicationPolicy
  def enable?       = update?
  def vehicles?     = show?
  def fleet_pool?   = show?
  def set_vehicles? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
