# frozen_string_literal: true

class PolizaPolicy < ApplicationPolicy
  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
