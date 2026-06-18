# frozen_string_literal: true

class VehiclePolicy < ApplicationPolicy
  def enable?       = update?
  def delete_image? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
