class CreateVehicleModels < ActiveRecord::Migration[8.1]
  def change
    create_table :vehicle_models do |t|
      t.string :name, null: false
      t.string :description
      t.boolean :active, null: false, default: true
      t.references :vehicle_brand, null: false, foreign_key: true

      t.timestamps
    end

    # Un mismo nombre de modelo puede repetirse en marcas distintas, pero no dentro de la misma marca.
    add_index :vehicle_models, %i[name vehicle_brand_id], unique: true
  end
end
