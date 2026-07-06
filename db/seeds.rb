# Datos de ejemplo. Idempotente: se puede correr varias veces.

puts "Creating users..."
User.find_or_create_by!(email_address: "admin@example.com") do |u|
  u.name     = "Administrador"
  u.username = "admin"
  u.password = "password123"
  u.role     = :admin
end

User.find_or_create_by!(email_address: "consulta@example.com") do |u|
  u.name     = "Usuario consulta"
  u.username = "consulta"
  u.password = "password123"
  u.role     = :user
end
puts "Created #{User.count} users"

puts "Creating companies..."
empresas = [
  ["Transporte del Sur S.A.", "Empresa de logística y transporte"],
  ["Constructora Andina",     "Obras civiles e infraestructura"],
  ["AgroPampa SRL",           "Producción agropecuaria"]
]
empresas.each do |name, description|
  Company.find_or_create_by!(name: name, d_type: :people) do |c|
    c.description = description
  end
end
puts "Created #{Company.d_type_people.count} companies"

puts "Creating profiles..."
["Operario de planta", "Chofer profesional", "Administrativo"].each do |name|
  Profile.find_or_create_by!(name: name, d_type: :people) do |p|
    p.start_date = Date.current
  end
end
puts "Created #{Profile.d_type_people.count} profiles"

puts "Creating document categories and expiration types..."
%w[General Personal Legal Seguridad Vehicular].each { |n| DocumentCategory.find_or_create_by!(name: n) }
{ "No vence" => 0, "30 días" => 30, "60 días" => 60, "6 meses" => 180, "1 año" => 365 }.each do |name, days|
  ExpirationType.find_or_create_by!(name: name) { |e| e.days = days }
end
general = DocumentCategory.find_by(name: "General")
anual   = ExpirationType.find_by(name: "1 año")
puts "Created #{DocumentCategory.count} categories, #{ExpirationType.count} expiration types"

puts "Creating documents..."
[
  { name: "DNI",                          expires: false },
  { name: "Licencia de conducir",         expires: true,  days_of_validity: 365 },
  { name: "Examen preocupacional",        expires: true,  days_of_validity: 180 },
  { name: "Curso de seguridad e higiene", expires: true,  days_of_validity: 365 }
].each do |attrs|
  Document.find_or_create_by!(name: attrs[:name], d_type: :people) do |d|
    d.expires           = attrs[:expires]
    d.days_of_validity  = attrs[:days_of_validity] || 1
    d.document_category = general
    d.expiration_type   = anual if attrs[:expires]
  end
end
# Backfill de documentos existentes (creados antes de tener estas FKs).
Document.where(document_category_id: nil).update_all(document_category_id: general.id)
Document.where(expires: true, expiration_type_id: nil).update_all(expiration_type_id: anual.id)
puts "Created #{Document.d_type_people.count} documents"

puts "Creating vehicle documents..."
vehicular = DocumentCategory.find_by(name: "Vehicular")
# expiration_type 5 = "Anual" en la base real; en una base nueva cae en "1 año".
anual_365 = ExpirationType.find_by(name: "Anual") || anual
# El Seguro va a todos los vehículos y está ligado a una aseguradora
# (requires_insurer marca el único documento que gestiona pólizas/aseguradora).
# Se impone la configuración aunque el documento ya exista (legacy).
Document.find_or_initialize_by(name: "Seguro", d_type: :vehicles).update!(
  expires:           true,
  days_of_validity:  365,
  applies_to_all:    true,
  requires_insurer:  true,
  document_category: vehicular,
  expiration_type:   anual_365
)
puts "Created #{Document.d_type_vehicles.count} vehicle documents"

if Person.count.zero?
  puts "Creating people..."
  company = Company.d_type_people.first
  data = [
    [1001, "Ana",      "García",    "30111222", "Argentina"],
    [1002, "Bruno",    "López",     "28999333", "Argentina"],
    [1003, "Carla",    "Martínez",  "32555111", "Argentina"],
    [1004, "Diego",    "Sánchez",   "31222999", "Argentina"],
    [1005, "Elena",    "Rodríguez", "29888777", "Uruguay"],
    [1006, "Federico", "Pérez",     "33444555", "Argentina"],
    [1007, "Gabriela", "Romero",    "27666444", "Chile"],
    [1008, "Hugo",     "Torres",    "34111888", "Argentina"]
  ]
  data.each do |file, name, last_name, dni, nationality|
    Person.create!(
      file: file, name: name, last_name: last_name, dni: dni,
      nationality: nationality, company: company, start_activity: Date.current
    )
  end
  puts "Created #{Person.count} people"
end

puts "Creating vehicle company..."
veh_company = Company.find_or_create_by!(name: "Flota Corporativa", d_type: :vehicles) do |c|
  c.description = "Vehículos de la empresa"
end

puts "Creating vehicle catalogs..."
{ "Toyota" => %w[Hilux Corolla], "Ford" => %w[Ranger Focus], "Volkswagen" => %w[Amarok Gol] }.each do |brand_name, models|
  brand = VehicleBrand.find_or_create_by!(name: brand_name)
  models.each { |m| VehicleModel.find_or_create_by!(name: m, vehicle_brand: brand) }
end
["Auto", "Camioneta", "Camión", "Utilitario"].each { |n| VehicleType.find_or_create_by!(name: n) }
["Buenos Aires", "Córdoba", "Mendoza"].each { |n| VehicleLocation.find_or_create_by!(name: n) }
puts "Created #{VehicleBrand.count} brands, #{VehicleModel.count} models, " \
     "#{VehicleType.count} types, #{VehicleLocation.count} locations"

if Vehicle.count.zero?
  puts "Creating vehicles..."
  tipo  = VehicleType.find_by(name: "Camioneta")
  loc   = VehicleLocation.first
  [
    ["V-001", "AB123CD", 2022, VehicleModel.find_by(name: "Hilux")],
    ["V-002", "AC456EF", 2021, VehicleModel.find_by(name: "Ranger")],
    ["V-003", "AD789GH", 2023, VehicleModel.find_by(name: "Amarok")]
  ].each do |code, domain, year, model|
    Vehicle.create!(
      code: code, domain: domain, year: year, vehicle_model: model,
      vehicle_type: tipo, vehicle_location: loc, company: veh_company
    )
  end
  puts "Created #{Vehicle.count} vehicles"
end

puts "Creating activity reasons (altas)..."
# Los motivos de baja vienen del legacy (rake legacy:import_activity_reasons).
# Los de alta no existen en el legacy, así que sembramos uno por tipo.
[
  [:people,   "Reingreso"],
  [:vehicles, "Reactivacion"]
].each do |d_type, reason|
  ActivityReason.find_or_create_by!(d_type: d_type, kind: :alta, reason: reason)
end
puts "Created #{ActivityReason.kind_alta.count} activity reasons (altas)"

puts "\nDone."
puts "Login: admin    / password123   (admin, CRUD completo)"
puts "       consulta / password123   (solo lectura)"
