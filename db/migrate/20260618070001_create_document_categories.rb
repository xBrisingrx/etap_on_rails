class CreateDocumentCategories < ActiveRecord::Migration[8.1]
  def change
    create_table :document_categories do |t|
      t.string :name, null: false
      t.string :description
      t.boolean :active, null: false, default: true

      t.timestamps
    end

    add_index :document_categories, :name, unique: true
  end
end
