class AddCategoryAndExpirationToDocuments < ActiveRecord::Migration[8.1]
  def change
    # Nullable en DB para no romper documentos existentes; la categoría es
    # obligatoria a nivel modelo (se backfillea por seeds).
    add_reference :documents, :document_category, null: true, foreign_key: true
    add_reference :documents, :expiration_type,   null: true, foreign_key: true
  end
end
