class CreateVehicleTypes < ActiveRecord::Migration[8.1]
  def change
    create_table :vehicle_types do |t|
      t.string :name, null: false
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :vehicle_types, :name, unique: true
  end
end
