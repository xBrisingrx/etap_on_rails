module Api
  module V1
    class EventsController < BaseController
      # GET /api/v1/events?action_type=create|update&type=Person&page=&per_page=
      # Registro de auditoría (sólo admin). `action_type` evita chocar con el
      # parámetro reservado `action` del router.
      def index
        authorize Event
        scope = policy_scope(Event)
                .for_action(params[:action_type])
                .for_type(params[:type])
                .includes(:user)
                .recent
        @pagy, @events = pagy(scope, limit: per_page)
        render json: { data: @events.map { |e| serialize(e) }, meta: pagy_metadata(@pagy) }
      end

      def show
        @event = Event.includes(:user).find(params[:id])
        authorize @event
        render json: { data: serialize(@event) }
      end

      private

      def serialize(e)
        {
          id: e.id,
          action: e.action,
          auditable_type: e.auditable_type,
          auditable_id: e.auditable_id,
          record_label: e.record_label,
          changeset: e.changeset,
          user: ({ id: e.user_id, name: e.user.name } if e.user),
          created_at: e.created_at
        }
      end
    end
  end
end
