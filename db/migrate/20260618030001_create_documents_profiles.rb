class CreateDocumentsProfiles < ActiveRecord::Migration[8.1]
  def change
    create_table :documents_profiles do |t|
      t.integer :d_type, null: false          # 1=people, 2=vehicles
      t.references :profile,  null: false, foreign_key: true
      t.references :document, null: false, foreign_key: true
      t.date :start_date                       # desde cuándo se usa este documento en este perfil
      t.date :end_date                         # hasta cuándo se usó
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :documents_profiles, %i[profile_id document_id]
  end
end
