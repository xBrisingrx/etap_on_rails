class CreateCompanies < ActiveRecord::Migration[8.1]
  def change
    create_table :companies do |t|
      t.string :name, null: false
      t.integer :d_type, null: false          # 1=people, 2=vehicles
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :companies, %i[name d_type], unique: true
    add_index :companies, :d_type
  end
end
