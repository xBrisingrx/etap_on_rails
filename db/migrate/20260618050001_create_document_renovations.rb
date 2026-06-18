class CreateDocumentRenovations < ActiveRecord::Migration[8.1]
  def change
    create_table :document_renovations do |t|
      t.references :assignments_document, null: false, foreign_key: true
      t.date :renovation_date
      t.date :expiration_date
      t.string :comment
      t.boolean :active, null: false, default: true

      t.timestamps
    end
  end
end
