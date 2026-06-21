class CreateActivityHistories < ActiveRecord::Migration[8.1]
  def change
    create_table :activity_histories do |t|
      t.references :record, polymorphic: true, null: false   # Person / Vehicle
      t.integer :action, null: false                          # baja / alta
      t.references :activity_reason, null: false, foreign_key: true
      t.string :reason_snapshot, null: false                  # texto del motivo al momento del registro
      t.text :description                                     # detalle libre
      t.date :date, null: false                               # fecha efectiva del alta/baja
      t.references :user, null: true, foreign_key: true

      t.timestamps
    end
  end
end
