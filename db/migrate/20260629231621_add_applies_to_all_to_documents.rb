class AddAppliesToAllToDocuments < ActiveRecord::Migration[8.1]
  def change
    add_column :documents, :applies_to_all, :boolean, default: false, null: false
  end
end
