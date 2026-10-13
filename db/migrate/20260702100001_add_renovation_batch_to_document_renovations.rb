class AddRenovationBatchToDocumentRenovations < ActiveRecord::Migration[8.1]
  def change
    add_reference :document_renovations, :renovation_batch, foreign_key: true
  end
end
