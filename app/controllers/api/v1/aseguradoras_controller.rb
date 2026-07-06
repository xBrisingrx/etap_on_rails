module Api
  module V1
    class AseguradorasController < BaseController
      before_action :set_record, only: %i[show update destroy enable vehicles set_vehicles]

      def index
        authorize Aseguradora
        scope = filter_active(policy_scope(Aseguradora)).search(params[:q]).order(:name)
        @pagy, @records = pagy(scope, limit: per_page)
        render json: { data: @records.map { |r| serialize(r) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @record
        render json: { data: serialize(@record) }
      end

      def create
        authorize Aseguradora
        @record = Aseguradora.new(record_params)
        if @record.save
          render json: { data: serialize(@record) }, status: :created
        else
          render json: { errors: @record.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @record
        if @record.update(record_params)
          render json: { data: serialize(@record) }
        else
          render json: { errors: @record.errors.full_messages }, status: :unprocessable_content
        end
      end

      def destroy
        authorize @record
        @record.disable
        render json: { data: serialize(@record) }
      end

      def enable
        authorize @record
        @record.enable
        render json: { data: serialize(@record) }
      end

      # GET /api/v1/aseguradoras/fleet_pool — vehículos con el documento de Seguro
      # asignado (candidatos de flota), con su aseguradora actual si la tienen.
      def fleet_pool
        authorize Aseguradora, :fleet_pool?
        document = insurance_document
        return render(json: { data: [] }) if document.nil?

        assignments = AssignmentsDocument.actives
                                         .where(document_id: document.id, assignated_type: "Vehicle")
        by_vehicle   = assignments.index_by(&:assignated_id)
        aseguradoras = Aseguradora.where(id: assignments.filter_map(&:aseguradora_id).uniq).index_by(&:id)
        vehicles     = Vehicle.where(id: by_vehicle.keys).includes(:vehicle_model).order(:code)

        data = vehicles.map do |v|
          aseg = aseguradoras[by_vehicle[v.id].aseguradora_id]
          vehicle_option(v).merge(aseguradora: aseg && { id: aseg.id, name: aseg.name })
        end
        render json: { data: data }
      end

      # GET /api/v1/aseguradoras/:id/vehicles — vehículos de la flota de esta aseguradora.
      def vehicles
        authorize @record
        render json: { data: fleet_vehicles.map { |v| vehicle_option(v) } }
      end

      # PATCH /api/v1/aseguradoras/:id/vehicles — sincroniza la flota: los vehículos
      # de `vehicle_ids` quedan con esta aseguradora; los que estaban y ya no, se limpian.
      def set_vehicles
        authorize @record, :set_vehicles?
        document = insurance_document
        return render(json: { error: "No hay un documento de Seguro configurado" }, status: :unprocessable_content) if document.nil?

        ids  = Array(params[:vehicle_ids]).map(&:to_i)
        base = AssignmentsDocument.where(document_id: document.id, assignated_type: "Vehicle")
        # Sacar los que ya no están en la lista.
        base.where(aseguradora_id: @record.id).where.not(assignated_id: ids).update_all(aseguradora_id: nil)
        # Asignar (o mover desde otra aseguradora) los seleccionados.
        base.where(assignated_id: ids).update_all(aseguradora_id: @record.id) if ids.any?

        render json: { data: fleet_vehicles.map { |v| vehicle_option(v) } }
      end

      private

      def set_record
        @record = Aseguradora.find(params[:id])
      end

      def record_params
        params.require(:aseguradora).permit(:name, :description)
      end

      def insurance_document
        Document.find_by(requires_insurer: true)
      end

      # Vehículos cuya asignación de Seguro apunta a esta aseguradora.
      def fleet_vehicles
        document = insurance_document
        return Vehicle.none if document.nil?

        vehicle_ids = AssignmentsDocument.where(
          document_id: document.id, assignated_type: "Vehicle", aseguradora_id: @record.id
        ).select(:assignated_id)
        Vehicle.where(id: vehicle_ids).includes(:vehicle_model).order(:code)
      end

      def serialize(r)
        {
          id: r.id, name: r.name, description: r.description,
          active: r.active, created_at: r.created_at,
          fleet_count: fleet_count(r)
        }
      end

      def fleet_count(aseguradora)
        document = insurance_document
        return 0 if document.nil?

        AssignmentsDocument.where(document_id: document.id, aseguradora_id: aseguradora.id).count
      end

      def vehicle_option(v)
        { id: v.id, code: v.code, domain: v.domain, model: v.vehicle_model&.name }
      end
    end
  end
end
