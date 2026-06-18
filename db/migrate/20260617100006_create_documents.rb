class CreateDocuments < ActiveRecord::Migration[8.1]
  def change
    create_table :documents do |t|
      t.integer :d_type, null: false          # 1=people, 2=vehicles
      t.string :name, null: false
      t.string :description
      t.boolean :expires, null: false, default: false
      t.integer :days_of_validity, default: 1
      t.text :observations
      t.text :renewal_methodology
      t.boolean :monthly_summary, null: false, default: true
      t.date :start_date
      t.date :end_date
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :documents, %i[name d_type], unique: true
    add_index :documents, :d_type
  end
end
