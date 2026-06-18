class CreateEvents < ActiveRecord::Migration[8.1]
  def change
    create_table :events do |t|
      t.references :user, null: true, foreign_key: true   # quién (nil = sistema)
      t.string :action, null: false                       # create / update
      t.references :auditable, polymorphic: true, null: false
      t.text :changeset                                   # qué cambió (JSON serializado)
      t.string :record_label                              # snapshot legible

      t.datetime :created_at, null: false                 # log append-only
    end

    add_index :events, %i[auditable_type auditable_id]
    add_index :events, :action
    add_index :events, :created_at
  end
end
