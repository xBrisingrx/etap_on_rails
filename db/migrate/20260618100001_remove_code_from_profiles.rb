class RemoveCodeFromProfiles < ActiveRecord::Migration[8.1]
  def change
    remove_index :profiles, name: "index_profiles_on_code" if index_exists?(:profiles, :code, name: "index_profiles_on_code")
    remove_column :profiles, :code, :string, limit: 4
  end
end
