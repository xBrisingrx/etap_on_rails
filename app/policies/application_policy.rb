# frozen_string_literal: true

class ApplicationPolicy
  attr_reader :user, :record

  def initialize(user, record)
    @user = user
    @record = record
  end

  # El portero queda fuera de la lectura general: su único permiso es la
  # verificación de aptitud (ver Api::V1::ComplianceController).
  def index?   = user.present? && !user.portero?
  def show?    = user.present? && !user.portero?
  def create?  = user&.admin?
  def new?     = create?
  def update?  = user&.admin?
  def edit?    = update?
  def destroy? = user&.admin?

  class Scope
    def initialize(user, scope)
      @user = user
      @scope = scope
    end

    def resolve
      raise NoMethodError, "You must define #resolve in #{self.class}"
    end

    private

    attr_reader :user, :scope
  end
end
