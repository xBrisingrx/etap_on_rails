module Api
  module V1
    # Histórico de altas y bajas de una persona o vehículo (anidado bajo cada uno).
    class ActivityHistoriesController < BaseController
      # GET /api/v1/people/:person_id/activity_histories
      # GET /api/v1/vehicles/:vehicle_id/activity_histories
      def index
        record = find_record
        authorize record, :show?
        histories = record.activity_histories
                          .includes(:user, :activity_reason)
                          .order(date: :desc, created_at: :desc)
        render json: { data: histories.map { |h| serialize(h) } }
      end

      private

      def find_record
        if params[:person_id]
          Person.find(params[:person_id])
        elsif params[:vehicle_id]
          Vehicle.find(params[:vehicle_id])
        else
          raise ActiveRecord::RecordNotFound
        end
      end

      def serialize(h)
        {
          id: h.id,
          action: h.action,                 # "baja" | "alta"
          reason: h.reason_snapshot,
          reason_id: h.activity_reason_id,
          description: h.description,
          date: h.date,
          user: h.user&.name,
          created_at: h.created_at
        }
      end
    end
  end
end
