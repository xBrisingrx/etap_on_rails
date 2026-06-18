# frozen_string_literal: true

class VehicleModelPolicy < ApplicationPolicy
  def enable? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
