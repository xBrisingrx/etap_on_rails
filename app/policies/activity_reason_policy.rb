# frozen_string_literal: true

class ActivityReasonPolicy < ApplicationPolicy
  def enable? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
