class CreateActivityReasonDocuments < ActiveRecord::Migration[8.1]
  def change
    # Documentos que exige un motivo de baja. Al dar de baja con ese motivo, el
    # registro queda "en proceso" hasta tenerlos al día.
    create_table :activity_reason_documents do |t|
      t.references :activity_reason, null: false, foreign_key: true
      t.references :document, null: false, foreign_key: true
      t.timestamps
    end

    add_index :activity_reason_documents, %i[activity_reason_id document_id],
              unique: true, name: "index_activity_reason_documents_uniqueness"
  end
end
