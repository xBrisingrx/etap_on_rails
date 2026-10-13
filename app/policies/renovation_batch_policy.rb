# frozen_string_literal: true

class RenovationBatchPolicy < ApplicationPolicy
  # index?/show? = cualquier usuario logueado salvo portero
  # create?/destroy? = sólo admin (heredado de ApplicationPolicy)

  class Scope < ApplicationPolicy::Scope
    def resolve = scope.all
  end
end
