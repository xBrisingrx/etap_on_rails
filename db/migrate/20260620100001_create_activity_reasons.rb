class CreateActivityReasons < ActiveRecord::Migration[8.1]
  def change
    create_table :activity_reasons do |t|
      t.integer :d_type, null: false      # people / vehicles
      t.integer :kind, null: false        # baja / alta
      t.string :reason, null: false
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :activity_reasons, %i[d_type kind reason], unique: true
  end
end
