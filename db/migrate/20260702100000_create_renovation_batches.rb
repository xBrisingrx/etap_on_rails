class CreateRenovationBatches < ActiveRecord::Migration[8.1]
  def change
    # Carga en lote de un vencimiento: se registra una vez y se propaga como
    # renovación a cada registro seleccionado. Primer uso: Patente.
    create_table :renovation_batches do |t|
      t.references :document, null: false, foreign_key: true
      t.string  :receipt_number           # número de comprobante
      t.date    :renovation_date          # fecha de pago / renovación
      t.date    :expiration_date          # vence
      t.boolean :active, null: false, default: true
      t.timestamps
    end
  end
end
