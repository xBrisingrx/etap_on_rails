class CreateAssignmentsProfiles < ActiveRecord::Migration[8.1]
  def change
    create_table :assignments_profiles do |t|
      t.string :assignated_type, null: false       # "Person" | "Vehicle"
      t.bigint :assignated_id, null: false
      t.references :profile, null: false, foreign_key: true
      t.date :start_date
      t.date :end_date
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :assignments_profiles, %i[assignated_type assignated_id]
  end
end
