class AddProcessRequirementFlagsToDocuments < ActiveRecord::Migration[8.1]
  def change
    # Documentos que hacen falta para completar un alta o una baja. Mientras no
    # estén al día, el registro queda "en proceso".
    add_column :documents, :required_for_alta, :boolean, default: false, null: false
    add_column :documents, :required_for_baja, :boolean, default: false, null: false
  end
end
