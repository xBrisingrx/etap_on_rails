class RemoveRequiredForBajaFromDocuments < ActiveRecord::Migration[8.1]
  # Los documentos que hacen falta para una baja ahora los define el motivo de
  # baja (activity_reason_documents), no un flag global del documento.
  # Ningún documento tenía el flag puesto, así que no hay datos que migrar.
  def change
    remove_column :documents, :required_for_baja, :boolean, default: false, null: false
  end
end
