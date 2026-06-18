class CreatePeople < ActiveRecord::Migration[8.1]
  def change
    create_table :people do |t|
      t.integer :file, null: false            # legajo
      t.string :name, null: false
      t.string :last_name, null: false
      t.string :dni
      t.string :cuil
      t.string :email
      t.date :birth_date
      t.string :nationality
      t.string :direction
      t.string :phone
      t.date :start_activity
      t.boolean :active, null: false, default: true
      t.references :company, null: false, foreign_key: true

      t.timestamps
    end

    add_index :people, :file
    add_index :people, :dni
    add_index :people, :last_name
  end
end
