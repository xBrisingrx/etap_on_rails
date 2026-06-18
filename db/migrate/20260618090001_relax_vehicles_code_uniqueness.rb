class RelaxVehiclesCodeUniqueness < ActiveRecord::Migration[8.1]
  # El legacy permite el mismo code en más de un vehículo (mismo vehículo cargado
  # dos veces). Conservamos los duplicados que tienen vencimientos, así que el
  # índice no puede ser único.
  def up
    remove_index :vehicles, name: "index_vehicles_on_code"
    add_index :vehicles, :code, name: "index_vehicles_on_code"
  end

  def down
    remove_index :vehicles, name: "index_vehicles_on_code"
    add_index :vehicles, :code, unique: true, name: "index_vehicles_on_code"
  end
end
