class HomeController < ApplicationController
  allow_unauthenticated_access

  layout "spa"

  def index
  end
end
