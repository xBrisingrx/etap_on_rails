class CreateVehicles < ActiveRecord::Migration[8.1]
  def change
    create_table :vehicles do |t|
      t.string :code, null: false          # código interno único
      t.string :domain                     # patente / dominio
      t.string :chassis                    # nº de chasis
      t.string :engine                     # nº de motor
      t.string :seats                      # cantidad de asientos
      t.integer :year
      t.text :observations
      t.boolean :active, null: false, default: true
      t.references :vehicle_type,     null: false, foreign_key: true
      t.references :vehicle_model,    null: false, foreign_key: true
      t.references :vehicle_location, null: false, foreign_key: true
      t.references :company,          null: false, foreign_key: true

      t.timestamps
    end

    add_index :vehicles, :code, unique: true
    add_index :vehicles, :domain
  end
end
