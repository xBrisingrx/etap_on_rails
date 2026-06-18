class CreateExpirationTypes < ActiveRecord::Migration[8.1]
  def change
    create_table :expiration_types do |t|
      t.string :name, null: false
      t.integer :days
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :expiration_types, :name, unique: true
  end
end
