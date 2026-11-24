module Api
  module V1
    class PeopleController < BaseController
      before_action :set_person, only: %i[show update destroy enable]

      # GET /api/v1/people?q=&active=&page=&per_page=
      def index
        authorize Person
        scope = filter_active(policy_scope(Person)).search(params[:q]).includes(:company).order(:last_name, :name)
        @pagy, @people = pagy(scope, limit: per_page)
        render json: { data: @people.map { |p| serialize(p) }, meta: pagy_metadata(@pagy) }
      end

      def show
        authorize @person
        render json: { data: serialize(@person, with_files: true, with_pending: true) }
      end

      def create
        authorize Person
        @person = Person.new(person_params)
        if @person.save
          render json: { data: serialize(@person, with_files: true) }, status: :created
        else
          render json: { errors: @person.errors.full_messages }, status: :unprocessable_content
        end
      end

      def update
        authorize @person
        if @person.update(person_params)
          render json: { data: serialize(@person, with_files: true) }
        else
          render json: { errors: @person.errors.full_messages }, status: :unprocessable_content
        end
      end

      # Baja lógica con motivo (no se borra). Registra el movimiento en el histórico.
      def destroy
        authorize @person
        @person.change_status!(action: :baja, **status_change_params)
        render json: { data: serialize(@person) }
      end

      # Reactivación (alta) con motivo. Registra el movimiento en el histórico.
      def enable
        authorize @person
        @person.change_status!(action: :alta, **status_change_params)
        render json: { data: serialize(@person) }
      end

      private

      def status_change_params
        {
          reason_id: params[:activity_reason_id],
          description: params[:description],
          date: params[:date]
        }
      end

      def set_person
        @person = Person.with_attached_dni_file.with_attached_cuil_file
                        .with_attached_start_activity_file.find(params[:id])
      end

      def person_params
        params.require(:person).permit(
          :file, :name, :last_name, :dni, :tramit_number, :cuil, :email, :birth_date,
          :nationality, :direction, :phone, :start_activity, :company_id,
          :dni_file, :cuil_file, :start_activity_file
        )
      end

      def serialize(p, with_files: false, with_pending: false)
        h = {
          id: p.id,
          file: p.file,
          name: p.name,
          last_name: p.last_name,
          fullname: p.fullname,
          dni: p.dni,
          tramit_number: p.tramit_number,
          cuil: p.cuil,
          email: p.email,
          birth_date: p.birth_date,
          nationality: p.nationality,
          direction: p.direction,
          phone: p.phone,
          start_activity: p.start_activity,
          active: p.active,
          in_process: p.in_process,
          # activo | activo_en_proceso | inactivo | inactivo_en_proceso
          status: p.status,
          company: ({ id: p.company_id, name: p.company.name } if p.company),
          created_at: p.created_at
        }
        if with_files
          h[:dni_file] = file_info(p.dni_file)
          h[:cuil_file] = file_info(p.cuil_file)
          h[:start_activity_file] = file_info(p.start_activity_file)
        end
        # Qué documentos faltan para cerrar el alta/baja en proceso. Igual que
        # with_files, sólo en el detalle: por fila sería un N+1.
        if with_pending && p.in_process?
          h[:pending_documents] = p.pending_process_documents.map { |d| { id: d.id, name: d.name, expires: d.expires } }
        end
        h
      end

      def file_info(attachment)
        return nil unless attachment.attached?

        { filename: attachment.filename.to_s, url: rails_blob_path(attachment, only_path: true) }
      end
    end
  end
end
