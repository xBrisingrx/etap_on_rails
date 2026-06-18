class AddTramitNumberToPeople < ActiveRecord::Migration[8.1]
  def change
    add_column :people, :tramit_number, :integer
  end
end
