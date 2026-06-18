# frozen_string_literal: true

class DocumentPolicy < ApplicationPolicy
  def enable? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
