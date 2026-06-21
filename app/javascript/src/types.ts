export type Role = 'admin' | 'user'
export type DType = 'people' | 'vehicles'

export interface User {
  id: number
  name: string
  username: string
  email_address: string
  role: Role
  active: boolean
}

export interface Company {
  id: number
  name: string
  d_type: DType
  description: string | null
  active: boolean
  created_at: string
}

export interface FileInfo {
  filename: string
  url: string
}

export interface Person {
  id: number
  file: number
  name: string
  last_name: string
  fullname: string
  dni: string | null
  tramit_number: number | null
  cuil: string | null
  email: string | null
  birth_date: string | null
  nationality: string | null
  direction: string | null
  phone: string | null
  start_activity: string | null
  active: boolean
  company: { id: number; name: string } | null
  // Sólo presentes en el detalle (show/create/update)
  dni_file?: FileInfo | null
  cuil_file?: FileInfo | null
  start_activity_file?: FileInfo | null
  created_at: string
}

export interface Profile {
  id: number
  d_type: DType
  name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  active: boolean
  documents_count: number
  created_at: string
}

export interface Document {
  id: number
  d_type: DType
  name: string
  description: string | null
  expires: boolean
  days_of_validity: number | null
  observations: string | null
  renewal_methodology: string | null
  monthly_summary: boolean
  start_date: string | null
  end_date: string | null
  active: boolean
  document_category: { id: number; name: string } | null
  expiration_type: { id: number; name: string; days: number | null } | null
  created_at: string
}

export interface DocumentCategory {
  id: number
  name: string
  description: string | null
  active: boolean
  created_at: string
}

export interface ExpirationType {
  id: number
  name: string
  days: number | null
  description: string | null
  active: boolean
  created_at: string
}

export type ActivityKind = 'baja' | 'alta'

export interface ActivityReason {
  id: number
  d_type: DType
  kind: ActivityKind
  reason: string
  description: string | null
  active: boolean
  created_at: string
}

export interface ActivityHistory {
  id: number
  action: ActivityKind
  reason: string // snapshot del motivo
  reason_id: number
  description: string | null
  date: string
  user: string | null
  created_at: string
}

// Documento asignado a un perfil (documents_profiles)
export interface ProfileDocument {
  id: number
  document: { id: number; name: string }
  start_date: string | null
  end_date: string | null
  active: boolean
  created_at: string
}

// ----- Asignaciones -----
export type AssignatedType = 'Person' | 'Vehicle'

export interface AssignmentProfile {
  id: number
  profile: { id: number; name: string }
  start_date: string | null
  end_date: string | null
  active: boolean
  created_at: string
}

export interface RenovationFile {
  id: number
  filename: string
  url: string
}

export interface AssignmentDocument {
  id: number
  document: { id: number; name: string; expires: boolean; days_of_validity: number | null; category: string | null }
  custom: boolean
  start_date: string | null
  end_date: string | null
  active: boolean
  has_renovations: boolean
  last_renovation: {
    id: number
    renovation_date: string | null
    expiration_date: string | null
    files: RenovationFile[]
  } | null
  created_at: string
}

export interface DocumentRenovation {
  id: number
  renovation_date: string | null
  expiration_date: string | null
  comment: string | null
  active: boolean
  files: RenovationFile[]
  created_at: string
}

// ----- Calendario de vencimientos -----
export interface ExpirationItem {
  type: AssignatedType
  id: number
  label: string
}

export interface ExpirationEvent {
  date: string // YYYY-MM-DD
  document: { id: number; name: string }
  d_type: DType
  assignated_type: AssignatedType
  count: number
  items: ExpirationItem[]
}

// ----- Vehículos -----

export interface VehicleType {
  id: number
  name: string
  description: string | null
  active: boolean
  created_at: string
}

export type VehicleBrand = VehicleType
export type VehicleLocation = VehicleType

export interface VehicleModel {
  id: number
  name: string
  description: string | null
  active: boolean
  vehicle_brand: { id: number; name: string } | null
  created_at: string
}

export interface VehicleImage {
  id: number
  filename: string
  url: string
}

export interface Vehicle {
  id: number
  code: string
  domain: string | null
  chassis: string | null
  engine: string | null
  seats: string | null
  year: number | null
  observations: string | null
  active: boolean
  vehicle_type: { id: number; name: string } | null
  vehicle_model: { id: number; name: string } | null
  vehicle_brand: { id: number; name: string } | null
  vehicle_location: { id: number; name: string } | null
  company: { id: number; name: string } | null
  images: VehicleImage[]
  created_at: string
}

export type EventAction = 'create' | 'update'

export interface AuditEvent {
  id: number
  action: EventAction
  auditable_type: string
  auditable_id: number
  record_label: string | null
  changeset: Record<string, unknown>
  user: { id: number; name: string } | null
  created_at: string
}

export interface PagyMeta {
  count: number
  page: number
  limit: number
  next?: number | null
  prev?: number | null
  last?: number
  pages?: number
}

export interface Paginated<T> {
  data: T[]
  meta: PagyMeta & Record<string, unknown>
}
