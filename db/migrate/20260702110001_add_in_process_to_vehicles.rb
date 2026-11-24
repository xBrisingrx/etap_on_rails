class AddInProcessToVehicles < ActiveRecord::Migration[8.1]
  def change
    # Combinado con `active` da los cuatro estados:
    #   active && !in_process -> Activo
    #   active &&  in_process -> Activo en proceso
    #  !active && !in_process -> Inactivo
    #  !active &&  in_process -> Inactivo en proceso
    #
    # Se guarda y no se deriva a propósito: el requisito rige desde el día en
    # que se marca el documento, así que los vehículos ya dados de alta no
    # tienen que verse afectados. Arranca en false para todos los existentes.
    add_column :vehicles, :in_process, :boolean, default: false, null: false
    add_index  :vehicles, :in_process
  end
end
