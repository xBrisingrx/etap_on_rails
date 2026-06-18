class CreateVehicleLocations < ActiveRecord::Migration[8.1]
  def change
    create_table :vehicle_locations do |t|
      t.string :name, null: false
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :vehicle_locations, :name, unique: true
  end
end
