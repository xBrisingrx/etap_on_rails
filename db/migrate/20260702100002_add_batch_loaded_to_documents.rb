class AddBatchLoadedToDocuments < ActiveRecord::Migration[8.1]
  def change
    # Marca los documentos que se cargan en lote desde su propio módulo. Deja
    # el modal de vencimientos en sólo lectura, igual que requires_insurer
    # hace con el Seguro.
    add_column :documents, :batch_loaded, :boolean, default: false, null: false
  end
end
