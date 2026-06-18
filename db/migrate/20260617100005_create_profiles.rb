class CreateProfiles < ActiveRecord::Migration[8.1]
  def change
    create_table :profiles do |t|
      t.integer :d_type, null: false          # 1=people, 2=vehicles
      t.string :name, null: false
      t.date :start_date
      t.date :end_date
      t.string :description
      t.string :code, limit: 4                # código numérico único
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :profiles, %i[name d_type], unique: true
    add_index :profiles, :code, unique: true
    add_index :profiles, :d_type
  end
end
