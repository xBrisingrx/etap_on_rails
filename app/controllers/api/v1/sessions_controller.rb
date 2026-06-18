module Api
  module V1
    class SessionsController < BaseController
      allow_unauthenticated_access only: %i[create me]

      # GET /api/v1/me
      def me
        if resume_session
          render json: user_payload(Current.user)
        else
          render json: { user: nil }, status: :ok
        end
      end

      # POST /api/v1/session
      # Acepta { login: "email@x.com" | "username", password: "..." }
      # También acepta `email_address` por compatibilidad.
      def create
        login    = params[:login].presence || params[:email_address]
        password = params[:password]

        user = User.find_for_login(login)
        if user&.authenticate(password)
          unless user.active?
            render json: { error: "Usuario inactivo. Contactá a un administrador." }, status: :unauthorized
            return
          end
          start_new_session_for(user)
          render json: user_payload(user)
        else
          render json: { error: "Credenciales inválidas" }, status: :unauthorized
        end
      end

      # DELETE /api/v1/session
      def destroy
        terminate_session if Current.session
        render json: { ok: true }
      end

      private

      def user_payload(user)
        {
          user: {
            id: user.id,
            name: user.name,
            username: user.username,
            email_address: user.email_address,
            role: user.role,
            active: user.active
          }
        }
      end
    end
  end
end
