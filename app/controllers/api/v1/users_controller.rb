module Api
  module V1
    class UsersController < BaseController
      before_action :set_user, only: %i[show update destroy enable]

      # GET /api/v1/users?q=&active=&page=&per_page=
      def index
        authorize User
        scope = filter_active(policy_scope(User)).order(:name)
        if params[:q].present?
          like = "%#{User.sanitize_sql_like(params[:q])}%"
          scope = scope.where("name LIKE :q OR email_address LIKE :q OR username LIKE :q", q: like)
        end
        @pagy, @users = pagy(scope, limit: per_page)
        render json: {
          data: @users.map { |u| serialize(u) },
          meta: pagy_metadata(@pagy)
        }
      end

      # GET /api/v1/users/:id
      def show
        authorize @user
        render json: { data: serialize(@user) }
      end

      # POST /api/v1/users
      def create
        authorize User
        @user = User.new(create_params)
        if @user.save
          render json: { data: serialize(@user) }, status: :created
        else
          render json: { errors: @user.errors.full_messages }, status: :unprocessable_content
        end
      end

      # PATCH /api/v1/users/:id
      # `username` no es editable después del alta.
      def update
        authorize @user
        attrs = update_params.to_h
        attrs.delete(:password) if attrs[:password].blank?
        if @user.update(attrs)
          render json: { data: serialize(@user) }
        else
          render json: { errors: @user.errors.full_messages }, status: :unprocessable_content
        end
      end

      # DELETE /api/v1/users/:id — baja lógica (no se borra).
      def destroy
        authorize @user
        if @user == Current.user
          render json: { errors: ["No podés dar de baja tu propio usuario."] }, status: :unprocessable_content
          return
        end
        @user.disable
        render json: { data: serialize(@user) }
      end

      # PATCH /api/v1/users/:id/enable — reactivar.
      def enable
        authorize @user
        @user.enable
        render json: { data: serialize(@user) }
      end

      private

      def set_user
        @user = User.find(params[:id])
      end

      def create_params
        params.require(:user).permit(:name, :username, :email_address, :role, :password)
      end

      def update_params
        params.require(:user).permit(:name, :email_address, :role, :password)
      end

      def serialize(user)
        {
          id: user.id,
          name: user.name,
          username: user.username,
          email_address: user.email_address,
          role: user.role,
          active: user.active
        }
      end
    end
  end
end
