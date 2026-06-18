# frozen_string_literal: true

class PersonPolicy < ApplicationPolicy
  # index?/show? = cualquier usuario logueado
  # create?/update?/destroy? = sólo admin (heredado de ApplicationPolicy)
  def enable? = update?

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
