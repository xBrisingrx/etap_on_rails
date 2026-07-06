class AddPolizaToDocumentRenovations < ActiveRecord::Migration[8.1]
  def change
    # Renovación generada por una póliza (histórico). La aseguradora se obtiene
    # vía poliza → aseguradora. Nullable: sólo las renovaciones de Seguro la usan.
    add_reference :document_renovations, :poliza, null: true, foreign_key: true
  end
end
