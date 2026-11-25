export type Role = 'admin' | 'user' | 'portero'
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
  // Estado de proceso: le faltan documentos para cerrar el alta o la baja.
  in_process: boolean
  status: ProcessStatus
  // Sólo en el detalle y cuando está en proceso: qué documentos faltan.
  pending_documents?: PendingDocument[]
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
  applies_to_all: boolean // se asigna automáticamente a todas las personas/vehículos del tipo
  // Requisito para cerrar un alta. Los de la baja los define el motivo.
  required_for_alta: boolean
  start_date: string | null
  end_date: string | null
  active: boolean
  document_category: { id: number; name: string } | null
  expiration_type: { id: number; name: string; days: number | null } | null
  // Sólo presente en el detalle (show): perfiles activos donde está asignado el documento.
  profiles?: { id: number; name: string }[]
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

// Documento que exige un motivo de baja.
export interface ReasonDocument {
  id: number
  document: { id: number; name: string; expires: boolean }
  created_at: string
}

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
  document: {
    id: number
    name: string
    expires: boolean
    days_of_validity: number | null
    category: string | null
    // Documento de Seguro: se carga desde la póliza de la aseguradora.
    requires_insurer: boolean
    // Documento que se carga en lote desde su propio módulo (Patente).
    batch_loaded: boolean
  }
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

// Datos de la póliza que generó una renovación de Seguro (el archivo vive acá).
export interface RenovationPoliza {
  id: number
  number: string | null
  aseguradora: string | null
  files: RenovationFile[]
}

// Carga en lote que generó una renovación (Patente): el comprobante vive acá.
export interface RenovationBatchRef {
  id: number
  receipt_number: string | null
  files: RenovationFile[]
}

export interface DocumentRenovation {
  id: number
  renovation_date: string | null
  expiration_date: string | null
  comment: string | null
  active: boolean
  files: RenovationFile[]
  poliza: RenovationPoliza | null
  renovation_batch: RenovationBatchRef | null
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

// Estado de renovaciones (sólo documentos que vencen): vigentes / asignados.
export interface RenovationDocumentStat {
  id: number
  name: string
  total: number // documentos asignados
  valid: number // con vencimiento vigente
  percentage: number
}

export interface RenovationStat {
  total: number
  valid: number
  percentage: number
  documents: RenovationDocumentStat[]
}

export interface RenovationSummary {
  people: RenovationStat
  vehicles: RenovationStat
}

// ----- Carga en lote de vencimientos (Patente y otros) -----

// Documento marcado para cargarse en lote desde su propio módulo.
export interface BatchDocument {
  id: number
  name: string
  d_type: DType
  expires: boolean
  days_of_validity: number | null
}

// Vehículo seleccionable: tiene el documento asignado y está activo.
export interface BatchTarget {
  id: number
  code: string
  domain: string | null
  model: string | null
  location: string | null
}

export interface RenovationBatch {
  id: number
  document: { id: number; name: string }
  receipt_number: string | null
  renovation_date: string | null
  expiration_date: string | null
  active: boolean
  renovations_count: number
  files: RenovationFile[]
  created_at: string
}

// ----- Control de acceso (QR de aptitud) -----

// Candidato devuelto por el lookup de DNI / dominio, con su token firmado.
export interface ComplianceCandidate {
  type: AssignatedType
  id: number
  label: string
  detail: string | null
  token: string
}

export interface ComplianceLookupResult {
  data: ComplianceCandidate[]
  expires_in: number // segundos de validez del token
}

export interface ComplianceExpiredDoc {
  name: string
  expiration_date: string
}

export interface ComplianceResult {
  type: AssignatedType
  id: number
  label: string
  detail: string | null
  apto: boolean
  total: number
  valid: number
  expired: ComplianceExpiredDoc[]
  missing: { name: string }[]
  checked_at: string
}

// ----- Novedades (documentos vencidos por persona / vehículo) -----

export interface ExpiredNewsRow {
  id: number
  label: string
  expired: number // cantidad de documentos vencidos
}

export interface ExpiredNews {
  people: ExpiredNewsRow[]
  vehicles: ExpiredNewsRow[]
}

// ----- Recursos (habilitados / inhabilitados) -----

export interface ResourceStat {
  total: number
  enabled: number
  disabled: number
}

export interface ResourcesSummary {
  people: ResourceStat
  vehicles: ResourceStat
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

// Cuatro estados: el alta/baja queda "en proceso" hasta tener al día los
// documentos marcados como requeridos para esa acción. Aplica a personas y
// vehículos por igual.
export type ProcessStatus = 'activo' | 'activo_en_proceso' | 'inactivo' | 'inactivo_en_proceso'

export const PROCESS_STATUS_LABELS: Record<ProcessStatus, string> = {
  activo: 'Activo',
  activo_en_proceso: 'Activo en proceso',
  inactivo: 'Inactivo',
  inactivo_en_proceso: 'Inactivo en proceso',
}

// Documento que falta para cerrar un alta o una baja.
export interface PendingDocument {
  id: number
  name: string
  expires: boolean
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
  // Estado de proceso: le faltan documentos para cerrar el alta o la baja.
  in_process: boolean
  status: ProcessStatus
  // Sólo en el detalle y cuando está en proceso: qué documentos faltan.
  pending_documents?: PendingDocument[]
  vehicle_type: { id: number; name: string } | null
  vehicle_model: { id: number; name: string } | null
  vehicle_brand: { id: number; name: string } | null
  vehicle_location: { id: number; name: string } | null
  company: { id: number; name: string } | null
  images: VehicleImage[]
  created_at: string
}

// --- Aseguradoras / pólizas ---

export interface Aseguradora {
  id: number
  name: string
  description: string | null
  active: boolean
  fleet_count: number
  created_at: string
}

// Vehículo de la flota de una aseguradora (GET /aseguradoras/:id/vehicles).
export interface FleetVehicle {
  id: number
  code: string
  domain: string | null
  model: string | null
}

// Vehículo candidato de flota (GET /aseguradoras/fleet_pool): tiene el Seguro
// asignado, con su aseguradora actual si ya pertenece a una.
export interface FleetPoolVehicle extends FleetVehicle {
  aseguradora: { id: number; name: string } | null
}

export interface PolizaFile {
  id: number
  filename: string
  url: string
}

export interface Poliza {
  id: number
  number: string | null
  renovation_date: string | null
  expiration_date: string | null
  active: boolean
  renovations_count: number
  aseguradora: { id: number; name: string }
  files: PolizaFile[]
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
