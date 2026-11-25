# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_07_02_130001) do
  create_table "active_storage_attachments", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.string "name", null: false
    t.bigint "record_id", null: false
    t.string "record_type", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.string "content_type"
    t.datetime "created_at", null: false
    t.string "filename", null: false
    t.string "key", null: false
    t.text "metadata"
    t.string "service_name", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "activity_histories", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.integer "action", null: false
    t.bigint "activity_reason_id", null: false
    t.datetime "created_at", null: false
    t.date "date", null: false
    t.text "description"
    t.string "reason_snapshot", null: false
    t.bigint "record_id", null: false
    t.string "record_type", null: false
    t.datetime "updated_at", null: false
    t.bigint "user_id"
    t.index ["activity_reason_id"], name: "index_activity_histories_on_activity_reason_id"
    t.index ["record_type", "record_id"], name: "index_activity_histories_on_record"
    t.index ["user_id"], name: "index_activity_histories_on_user_id"
  end

  create_table "activity_reason_documents", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.bigint "activity_reason_id", null: false
    t.datetime "created_at", null: false
    t.bigint "document_id", null: false
    t.datetime "updated_at", null: false
    t.index ["activity_reason_id", "document_id"], name: "index_activity_reason_documents_uniqueness", unique: true
    t.index ["activity_reason_id"], name: "index_activity_reason_documents_on_activity_reason_id"
    t.index ["document_id"], name: "index_activity_reason_documents_on_document_id"
  end

  create_table "activity_reasons", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.integer "d_type", null: false
    t.string "description"
    t.integer "kind", null: false
    t.string "reason", null: false
    t.datetime "updated_at", null: false
    t.index ["d_type", "kind", "reason"], name: "index_activity_reasons_on_d_type_and_kind_and_reason", unique: true
  end

  create_table "aseguradoras", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_aseguradoras_on_name", unique: true
  end

  create_table "assignments_documents", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.bigint "aseguradora_id"
    t.bigint "assignated_id", null: false
    t.string "assignated_type", null: false
    t.datetime "created_at", null: false
    t.boolean "custom", default: false, null: false
    t.bigint "document_id", null: false
    t.date "end_date"
    t.date "start_date"
    t.datetime "updated_at", null: false
    t.index ["aseguradora_id"], name: "index_assignments_documents_on_aseguradora_id"
    t.index ["assignated_type", "assignated_id"], name: "idx_on_assignated_type_assignated_id_1d7bea6808"
    t.index ["document_id"], name: "index_assignments_documents_on_document_id"
  end

  create_table "assignments_profiles", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.bigint "assignated_id", null: false
    t.string "assignated_type", null: false
    t.datetime "created_at", null: false
    t.date "end_date"
    t.bigint "profile_id", null: false
    t.date "start_date"
    t.datetime "updated_at", null: false
    t.index ["assignated_type", "assignated_id"], name: "idx_on_assignated_type_assignated_id_2954043f56"
    t.index ["profile_id"], name: "index_assignments_profiles_on_profile_id"
  end

  create_table "companies", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.integer "d_type", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["d_type"], name: "index_companies_on_d_type"
    t.index ["name", "d_type"], name: "index_companies_on_name_and_d_type", unique: true
  end

  create_table "document_categories", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_document_categories_on_name", unique: true
  end

  create_table "document_renovations", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.bigint "assignments_document_id", null: false
    t.string "comment"
    t.datetime "created_at", null: false
    t.date "expiration_date"
    t.bigint "poliza_id"
    t.bigint "renovation_batch_id"
    t.date "renovation_date"
    t.datetime "updated_at", null: false
    t.index ["assignments_document_id"], name: "index_document_renovations_on_assignments_document_id"
    t.index ["poliza_id"], name: "index_document_renovations_on_poliza_id"
    t.index ["renovation_batch_id"], name: "index_document_renovations_on_renovation_batch_id"
  end

  create_table "documents", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.boolean "applies_to_all", default: false, null: false
    t.boolean "batch_loaded", default: false, null: false
    t.datetime "created_at", null: false
    t.integer "d_type", null: false
    t.integer "days_of_validity", default: 1
    t.string "description"
    t.bigint "document_category_id"
    t.date "end_date"
    t.bigint "expiration_type_id"
    t.boolean "expires", default: false, null: false
    t.boolean "monthly_summary", default: true, null: false
    t.string "name", null: false
    t.text "observations"
    t.text "renewal_methodology"
    t.boolean "required_for_alta", default: false, null: false
    t.boolean "requires_insurer", default: false, null: false
    t.date "start_date"
    t.datetime "updated_at", null: false
    t.index ["d_type"], name: "index_documents_on_d_type"
    t.index ["document_category_id"], name: "index_documents_on_document_category_id"
    t.index ["expiration_type_id"], name: "index_documents_on_expiration_type_id"
    t.index ["name", "d_type"], name: "index_documents_on_name_and_d_type", unique: true
  end

  create_table "documents_profiles", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.integer "d_type", null: false
    t.bigint "document_id", null: false
    t.date "end_date"
    t.bigint "profile_id", null: false
    t.date "start_date"
    t.datetime "updated_at", null: false
    t.index ["document_id"], name: "index_documents_profiles_on_document_id"
    t.index ["profile_id", "document_id"], name: "index_documents_profiles_on_profile_id_and_document_id"
    t.index ["profile_id"], name: "index_documents_profiles_on_profile_id"
  end

  create_table "events", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.string "action", null: false
    t.bigint "auditable_id", null: false
    t.string "auditable_type", null: false
    t.text "changeset", size: :long, collation: "utf8mb4_bin"
    t.datetime "created_at", null: false
    t.string "record_label"
    t.bigint "user_id"
    t.index ["action"], name: "index_events_on_action"
    t.index ["auditable_type", "auditable_id"], name: "index_events_on_auditable"
    t.index ["auditable_type", "auditable_id"], name: "index_events_on_auditable_type_and_auditable_id"
    t.index ["created_at"], name: "index_events_on_created_at"
    t.index ["user_id"], name: "index_events_on_user_id"
    t.check_constraint "json_valid(`changeset`)", name: "changeset"
  end

  create_table "expiration_types", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.integer "days"
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_expiration_types_on_name", unique: true
  end

  create_table "people", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.date "birth_date"
    t.bigint "company_id", null: false
    t.datetime "created_at", null: false
    t.string "cuil"
    t.string "direction"
    t.string "dni"
    t.string "email"
    t.integer "file", null: false
    t.boolean "in_process", default: false, null: false
    t.string "last_name", null: false
    t.string "name", null: false
    t.string "nationality"
    t.string "phone"
    t.date "start_activity"
    t.integer "tramit_number"
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_people_on_company_id"
    t.index ["dni"], name: "index_people_on_dni"
    t.index ["file"], name: "index_people_on_file"
    t.index ["in_process"], name: "index_people_on_in_process"
    t.index ["last_name"], name: "index_people_on_last_name"
  end

  create_table "polizas", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.bigint "aseguradora_id", null: false
    t.datetime "created_at", null: false
    t.date "expiration_date"
    t.string "number"
    t.date "renovation_date"
    t.datetime "updated_at", null: false
    t.index ["aseguradora_id"], name: "index_polizas_on_aseguradora_id"
  end

  create_table "profiles", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.integer "d_type", null: false
    t.string "description"
    t.date "end_date"
    t.string "name", null: false
    t.date "start_date"
    t.datetime "updated_at", null: false
    t.index ["d_type"], name: "index_profiles_on_d_type"
    t.index ["name", "d_type"], name: "index_profiles_on_name_and_d_type", unique: true
  end

  create_table "renovation_batches", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.bigint "document_id", null: false
    t.date "expiration_date"
    t.string "receipt_number"
    t.date "renovation_date"
    t.datetime "updated_at", null: false
    t.index ["document_id"], name: "index_renovation_batches_on_document_id"
  end

  create_table "sessions", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.string "ip_address"
    t.datetime "updated_at", null: false
    t.string "user_agent"
    t.bigint "user_id", null: false
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "users", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "email_address", null: false
    t.string "name", null: false
    t.string "password_digest", null: false
    t.integer "role", default: 0, null: false
    t.datetime "updated_at", null: false
    t.string "username", null: false
    t.index ["email_address"], name: "index_users_on_email_address", unique: true
    t.index ["role"], name: "index_users_on_role"
    t.index ["username"], name: "index_users_on_username", unique: true
  end

  create_table "vehicle_brands", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_vehicle_brands_on_name", unique: true
  end

  create_table "vehicle_locations", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_vehicle_locations_on_name", unique: true
  end

  create_table "vehicle_models", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.bigint "vehicle_brand_id", null: false
    t.index ["name", "vehicle_brand_id"], name: "index_vehicle_models_on_name_and_vehicle_brand_id", unique: true
    t.index ["vehicle_brand_id"], name: "index_vehicle_models_on_vehicle_brand_id"
  end

  create_table "vehicle_types", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.string "description"
    t.string "name", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_vehicle_types_on_name", unique: true
  end

  create_table "vehicles", charset: "utf8mb4", collation: "utf8mb4_uca1400_ai_ci", force: :cascade do |t|
    t.boolean "active", default: true, null: false
    t.string "chassis"
    t.string "code", null: false
    t.bigint "company_id", null: false
    t.datetime "created_at", null: false
    t.string "domain"
    t.string "engine"
    t.boolean "in_process", default: false, null: false
    t.text "observations"
    t.string "seats"
    t.datetime "updated_at", null: false
    t.bigint "vehicle_location_id", null: false
    t.bigint "vehicle_model_id", null: false
    t.bigint "vehicle_type_id", null: false
    t.integer "year"
    t.index ["code"], name: "index_vehicles_on_code"
    t.index ["company_id"], name: "index_vehicles_on_company_id"
    t.index ["domain"], name: "index_vehicles_on_domain"
    t.index ["in_process"], name: "index_vehicles_on_in_process"
    t.index ["vehicle_location_id"], name: "index_vehicles_on_vehicle_location_id"
    t.index ["vehicle_model_id"], name: "index_vehicles_on_vehicle_model_id"
    t.index ["vehicle_type_id"], name: "index_vehicles_on_vehicle_type_id"
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "activity_histories", "activity_reasons"
  add_foreign_key "activity_histories", "users"
  add_foreign_key "activity_reason_documents", "activity_reasons"
  add_foreign_key "activity_reason_documents", "documents"
  add_foreign_key "assignments_documents", "aseguradoras"
  add_foreign_key "assignments_documents", "documents"
  add_foreign_key "assignments_profiles", "profiles"
  add_foreign_key "document_renovations", "assignments_documents"
  add_foreign_key "document_renovations", "polizas"
  add_foreign_key "document_renovations", "renovation_batches"
  add_foreign_key "documents", "document_categories"
  add_foreign_key "documents", "expiration_types"
  add_foreign_key "documents_profiles", "documents"
  add_foreign_key "documents_profiles", "profiles"
  add_foreign_key "events", "users"
  add_foreign_key "people", "companies"
  add_foreign_key "polizas", "aseguradoras"
  add_foreign_key "renovation_batches", "documents"
  add_foreign_key "sessions", "users"
  add_foreign_key "vehicle_models", "vehicle_brands"
  add_foreign_key "vehicles", "companies"
  add_foreign_key "vehicles", "vehicle_locations"
  add_foreign_key "vehicles", "vehicle_models"
  add_foreign_key "vehicles", "vehicle_types"
end
