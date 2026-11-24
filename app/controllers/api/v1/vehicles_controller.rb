module Api
  module V1
    class VehiclesController < BaseController
      before_action :set_vehicle, only: %i[show update destroy enable delete_image]

      INCLUDES = [:vehicle_type, :vehicle_location, :company, { vehicle_model: :vehicle_brand }, { images_attachments: :blob }].freeze

      # GET /api/v1/vehicles?q=&active=&page=&per_page=
      def index
        authorize Vehicle
        scope = filter_active(policy_scope(Vehicle)).search(params[:q]).includes(*INCLUDES).order(:code)
        @pagy, @vehicles = pagy(scope, limit: per_page)
        render json: { data: @vehicles.map { |v| serialize(v) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @vehicle
        render json: { data: serialize(@vehicle, with_pending: true) }
      end

      def create
        authorize Vehicle
        @vehicle = Vehicle.new(vehicle_params)
        @vehicle.images.attach(image_files) if image_files.present?
        if @vehicle.save
          render json: { data: serialize(@vehicle) }, status: :created
        else
          render json: { errors: @vehicle.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @vehicle
        if @vehicle.update(vehicle_params)
          # Las imágenes se agregan (no reemplazan); se borran con delete_image.
          @vehicle.images.attach(image_files) if image_files.present?
          render json: { data: serialize(@vehicle) }
        else
          render json: { errors: @vehicle.errors.full_messages }, status: :unprocessable_content
        end
      end

      # Baja lógica con motivo (no se borra). Registra el movimiento en el histórico.
      def destroy
        authorize @vehicle
        @vehicle.change_status!(action: :baja, **status_change_params)
        render json: { data: serialize(@vehicle) }
      end

      # Reactivación (alta) con motivo. Registra el movimiento en el histórico.
      def enable
        authorize @vehicle
        @vehicle.change_status!(action: :alta, **status_change_params)
        render json: { data: serialize(@vehicle) }
      end

      # DELETE /api/v1/vehicles/:id/images/:image_id — borra una imagen puntual.
      def delete_image
        authorize @vehicle, :update?
        image = @vehicle.images.find(params[:image_id])
        image.purge
        render json: { ok: true }
      end

      private

      def status_change_params
        {
          reason_id: params[:activity_reason_id],
          description: params[:description],
          date: params[:date]
        }
      end

      def set_vehicle
        @vehicle = Vehicle.includes(*INCLUDES).find(params[:id])
      end

      def vehicle_params
        params.require(:vehicle).permit(
          :code, :domain, :chassis, :engine, :seats, :year, :observations,
          :vehicle_type_id, :vehicle_model_id, :vehicle_location_id, :company_id
        )
      end

      # Archivos de imágenes enviados como multipart (vehicle[images][]).
      def image_files
        params.dig(:vehicle, :images)
      end

      # with_pending: qué documentos faltan para cerrar el alta/baja en proceso.
      # Sólo en el show: calcularlo en la lista sería un N+1 por fila.
      def serialize(v, with_pending: false)
        data = {
          id: v.id,
          code: v.code,
          domain: v.domain,
          chassis: v.chassis,
          engine: v.engine,
          seats: v.seats,
          year: v.year,
          observations: v.observations,
          active: v.active,
          in_process: v.in_process,
          # activo | activo_en_proceso | inactivo | inactivo_en_proceso
          status: v.status,
          vehicle_type: ({ id: v.vehicle_type_id, name: v.vehicle_type.name } if v.vehicle_type),
          vehicle_model: ({ id: v.vehicle_model_id, name: v.vehicle_model.name } if v.vehicle_model),
          vehicle_brand: ({ id: v.vehicle_brand.id, name: v.vehicle_brand.name } if v.vehicle_brand),
          vehicle_location: ({ id: v.vehicle_location_id, name: v.vehicle_location.name } if v.vehicle_location),
          company: ({ id: v.company_id, name: v.company.name } if v.company),
          images: v.images.map { |img| { id: img.id, filename: img.filename.to_s, url: rails_blob_path(img, only_path: true) } },
          created_at: v.created_at
        }
        if with_pending && v.in_process?
          data[:pending_documents] = v.pending_process_documents.map { |d| { id: d.id, name: d.name, expires: d.expires } }
        end
        data
      end
    end
  end
end
