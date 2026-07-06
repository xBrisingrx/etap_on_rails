class CreateAseguradoras < ActiveRecord::Migration[8.1]
  def change
    create_table :aseguradoras do |t|
      t.string  :name, null: false
      t.string  :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end
    add_index :aseguradoras, :name, unique: true
  end
end
