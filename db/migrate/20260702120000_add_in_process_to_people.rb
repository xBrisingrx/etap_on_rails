class AddInProcessToPeople < ActiveRecord::Migration[8.1]
  def change
    # Mismo estado que en vehículos (ver AddInProcessToVehicles): combinado con
    # `active` da Activo / Activo en proceso / Inactivo / Inactivo en proceso.
    # Arranca en false, así las personas ya dadas de alta no se ven afectadas.
    add_column :people, :in_process, :boolean, default: false, null: false
    add_index  :people, :in_process
  end
end
