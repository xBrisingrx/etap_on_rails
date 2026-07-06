class AddRequiresInsurerToDocuments < ActiveRecord::Migration[8.1]
  def change
    add_column :documents, :requires_insurer, :boolean, default: false, null: false
  end
end
