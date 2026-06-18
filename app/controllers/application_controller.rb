class ApplicationController < ActionController::Base
  include Authentication
  include Pundit::Authorization

  allow_browser versions: :modern

  rescue_from Pundit::NotAuthorizedError, with: :user_not_authorized

  helper_method :current_user

  private

  def current_user
    Current.user
  end

  def user_not_authorized
    respond_to do |format|
      format.json { render json: { error: "No autorizado" }, status: :forbidden }
      format.html { redirect_back fallback_location: root_path, alert: "No autorizado." }
    end
  end
end
