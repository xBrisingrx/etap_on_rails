class CreatePolizas < ActiveRecord::Migration[8.1]
  def change
    create_table :polizas do |t|
      t.references :aseguradora, null: false, foreign_key: true
      t.string  :number
      t.date    :renovation_date # vigencia desde
      t.date    :expiration_date # vigencia hasta
      t.boolean :active, null: false, default: true

      t.timestamps
    end
  end
end
