class AddAseguradoraToAssignmentsDocuments < ActiveRecord::Migration[8.1]
  def change
    # Aseguradora actual del vehículo para su documento de Seguro. Nullable:
    # sólo tiene valor en las asignaciones del documento con requires_insurer.
    add_reference :assignments_documents, :aseguradora, null: true, foreign_key: true
  end
end
