# etap_on_rails — Arquitectura del proyecto

> Documento de referencia técnica. Describe **qué hace** el sistema, **cómo está construido** y **qué decisiones de diseño** se tomaron.
> Última actualización: 2026-07-04.

---

## 1. Qué es el proyecto

**etap_on_rails** es una aplicación de **gestión de documentación y control de vencimientos** para dos dominios de negocio:

- **Personas** (empleados / contactos) — `d_type = people`
- **Vehículos** (parque vehicular) — `d_type = vehicles`

El sistema modela qué documentos requiere cada persona o vehículo, registra las renovaciones/vencimientos de esos documentos y avisa (calendario, matriz Excel, reporte semanal por mail) qué está vencido o por vencer. Incorpora además gestión de **seguros** (aseguradoras y pólizas) que generan vencimientos en la flota de vehículos.

Es un **rewrite del sistema legacy `docs_on_rails`**; incluye tareas de importación que migran los datos históricos preservando IDs (ver §9).

### Conceptos clave del dominio

- **Documento** (`Document`): plantilla de un tipo de documento (ej. "Licencia de conducir", "VTV"). Define si vence, cada cuántos días y de qué tipo/entidad es.
- **Asignación** (`AssignmentsDocument`): vincula un documento concreto a una persona o vehículo.
- **Renovación** (`DocumentRenovation`): cada vez que se carga/renueva un documento asignado, con su fecha de vencimiento. El vencimiento **vigente** es la renovación activa con mayor `expiration_date`.
- **Perfil** (`Profile`): conjunto de documentos que se asignan en bloque (cascada) a una persona/vehículo.
- **Aseguradora / Póliza**: una póliza genera automáticamente renovaciones del documento de seguro para los vehículos de esa aseguradora.

---

## 2. Stack tecnológico

### Backend
| Componente | Versión / Elección | Notas |
|---|---|---|
| Ruby | 3.4.1 | `.ruby-version` |
| Rails | 8.1.3 | **Full-stack** (no API-only), pero la UI se sirve como SPA |
| Base de datos | **MySQL** (`mysql2 ~> 0.5`) | `utf8mb4`, colación case-insensitive |
| Asset pipeline | **Propshaft** | reemplaza a Sprockets |
| Bundler JS | **Vite** vía `vite_rails` | |
| Jobs | **Solid Queue** | persistente en BD (base `queue`) |
| Cache | **Solid Cache** | persistente en BD (base `cache`), 256 MB en prod |
| Autorización | **Pundit** | roles `user` / `admin` |
| Passwords | **bcrypt** (`has_secure_password`) | |
| Paginación | **Pagy** | metadata en la respuesta JSON |
| Excel | **caxlsx** / **caxlsx_rails** | matriz de vencimientos |
| Adjuntos | **Active Storage** | disco local (S3/GCS preparados pero inactivos) |
| Servidor | **Puma** + **Thruster** | Thruster hace asset caching y X-Sendfile |
| Seguridad (CI) | **brakeman**, **bundler-audit** | |

### Frontend
| Componente | Versión | Notas |
|---|---|---|
| React | 19.2 | + ReactDOM |
| TypeScript | 6.0 | |
| Vite | 8.0 | + `vite-plugin-ruby` (integración Rails) |
| Tailwind CSS | **v4.3** | vía `@tailwindcss/vite`, **sin PostCSS** |
| Data fetching | **TanStack Query v5** | `@tanstack/react-query` |
| Tablas | **TanStack Table v8** | headless |
| Router | **react-router-dom v7** | |
| HTTP | **axios** | cliente propio con interceptor CSRF |
| Forms | **react-hook-form** + **zod** | validación runtime + tipos |
| UI primitives | **Radix UI** + custom | dialog, sheet, navigation-menu, etc. |
| Iconos | **lucide-react** | |
| Toasts | **sonner** | |
| Utilidades CSS | `clsx`, `tailwind-merge`, `class-variance-authority` | helper `cn()` |

### Infra / deploy
- **Docker** multi-stage (base `ruby:3.4.1-slim`, usuario no-root `rails`, jemalloc + libvips). Entrypoint corre `db:prepare` antes de levantar el server.
- Comando por defecto: `./bin/thrust ./bin/rails server` (puerto 80).
- **Sin Kamal** (`config/deploy.yml` no existe) — deploy manual u orquestación externa.
- Localización: `time_zone = America/Argentina/Buenos_Aires`, `i18n.default_locale = :es`.
- `config/local_env.yml` (no versionado) se carga como ENV antes de evaluar `database.yml`.

---

## 3. Arquitectura general

```
┌─────────────────────────────────────────────────────────────┐
│  Navegador                                                    │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  SPA React (Vite)                                        │  │
│  │  pages/ → features/ (hooks + modales) → components/ui/   │  │
│  │  TanStack Query (server state) · axios (/api/v1)         │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────┬──────────────────────────────┘
                               │  JSON, cookie de sesión + CSRF
┌──────────────────────────────▼──────────────────────────────┐
│  Rails 8.1                                                    │
│  Api::V1::* controllers  ──►  Pundit policies                 │
│         │                                                     │
│         ├─► Models (dominio + concerns Auditable/Activity)    │
│         ├─► Services (MatrixReport, RenovationSummary,        │
│         │            PolizaLoader)                            │
│         └─► Jobs/Mailers (Solid Queue → reporte semanal)      │
│                                                               │
│  HomeController → layout "spa" (catch-all no-/api)            │
│  MySQL · Solid Queue · Solid Cache · Active Storage           │
└─────────────────────────────────────────────────────────────┘
```

- Todo lo que **no** empiece con `/api`, `/rails` o `/vite-dev` cae en `get "*path" => home#index`, que renderiza el layout `spa.html.erb` y deja el routing al cliente.
- El backend expone una **API JSON REST** bajo `/api/v1`. No usa serializers: cada controller define un método `serialize(record)` que devuelve un Hash.

---

## 4. Modelo de dominio (backend)

### 4.1 Segregación por `d_type`
El enum `d_type` (`people` / `vehicles`) aparece en `Document`, `Profile`, `Company`, `ActivityReason` y `DocumentsProfile`. Permite que personas y vehículos compartan la misma maquinaria (documentos, perfiles, asignaciones) diferenciándose por tipo, tanto en queries como en la URL del frontend.

### 4.2 Entidades principales

- **Person** — legajo (`file`), datos personales, pertenece a `Company`. Adjuntos: DNI, CUIL, inicio de actividad. Incluye `Auditable` y `HasActivityHistory`.
- **Vehicle** — `code`, `domain` (patente), año; relaciona `VehicleType`, `VehicleModel` (→ `VehicleBrand` vía `has_one through`), `VehicleLocation`, `Company`. Imágenes múltiples. El legacy admite códigos duplicados.
- **Document** — plantilla. Campos clave:
  - `expires` (¿vence?), `days_of_validity`, `expiration_type` (Anual, Mensual, "Otro"…).
  - `applies_to_all` — si está activo, se asigna automáticamente a **todo** el catálogo de su tipo (y a los nuevos registros que se creen).
  - `requires_insurer` — marca el documento de **Seguro** (el que las pólizas renuevan).
- **Profile** — colección de documentos (vía `DocumentsProfile`) que se asignan en bloque.

### 4.3 Polimorfismo de asignaciones (el corazón del sistema)

`Person` y `Vehicle` son "asignables" polimórficos. Dos uniones:

- **`AssignmentsProfile`** — `(assignated_type, assignated_id, profile_id)`. Al crearse, propaga en cascada todos los documentos del perfil.
- **`AssignmentsDocument`** — `(assignated_type, assignated_id, document_id)`. Es el vínculo persona/vehículo ↔ documento. Campos importantes:
  - `custom: boolean` — **distingue el origen de la asignación**:
    - `custom: false` → gestionada por el sistema (vino de un perfil o de `applies_to_all`); las cascadas pueden reactivarla o darla de baja.
    - `custom: true` → asignación/baja **manual**; las cascadas automáticas **no la tocan**.
  - `aseguradora_id` — opcional, solo para documentos de seguro.
  - `last_active_renovation` — la renovación vigente (mayor `expiration_date` entre las activas).

**Cascadas inteligentes** (métodos en los modelos):
- Asignar un perfil → propaga sus documentos.
- Agregar un documento a un perfil → se propaga a quienes ya tienen ese perfil.
- Marcar `applies_to_all` en un documento → se asigna a todos los registros activos del tipo.
- Desactivar un perfil → baja sus documentos, **respetando** los `custom` y los compartidos con otro perfil (`shared_with_other_profile?`).

### 4.4 Vencimientos y renovaciones

- **`DocumentRenovation`** — `renovation_date`, `expiration_date`, adjuntos, `comment`. Pertenece a `AssignmentsDocument`. Opcionalmente a una `Poliza` (`poliza_id`) cuando la generó una póliza de seguro.
- El vencimiento **vigente** de un documento asignado = la renovación **activa** con `expiration_date` más alta.

### 4.5 Seguros (feature reciente)

- **`Aseguradora`** — catálogo. `has_many :polizas` (con `restrict_with_error`) y `has_many :assignments_documents` (los vehículos que tiene asignados).
- **`Poliza`** — pertenece a una aseguradora; `number`, `renovation_date`, `expiration_date`, adjuntos. `has_many :document_renovations`. Al darse de baja, desactiva sus renovaciones en transacción.
- Flujo: cargar una póliza → `PolizaLoader` crea **1 póliza + 1 renovación del documento de seguro por cada vehículo** de la aseguradora (opcionalmente filtrado por `vehicle_ids`).

### 4.6 Estados de vencimiento (lógica de colores)

Definida en `MatrixReport#color_for` y replicada en el frontend (`ExpirationBadge`). Según `diff = expiration_date − hoy`:

| Estado | Condición | Color |
|---|---|---|
| Vencido / sin cargar | `diff < 0` o sin renovación | Rojo |
| Por vencer (crítico) | `diff ≤ 15` | Naranja |
| Por vencer | `diff ≤ 30` | Amarillo |
| Vigente | `diff > 30` | Verde |
| No asignado | — | Blanco/vacío |

Caso especial — documento que **no vence**: solo importa si hay renovación cargada (cargado = verde, no cargado = rojo).

### 4.7 Auditoría (dos mecanismos)

1. **`Auditable`** (concern) → tabla `events`: registra cada `create`/`update` con el diff (`changeset` JSON), quién (`Current.user`) y cuándo. Log append-only, sin borrado. Filtra columnas sensibles (`password_digest`, timestamps).
2. **`HasActivityHistory`** (concern) → tabla `activity_histories`: altas/bajas de personas/vehículos con **motivo** (`ActivityReason`) y descripción. Método `change_status!` hace la baja lógica + el registro histórico en transacción.

`Current` (`ActiveSupport::CurrentAttributes`) mantiene la sesión/usuario del request para que ambos mecanismos sepan quién actuó.

---

## 5. Servicios

- **`MatrixReport`** — genera el Excel de la matriz (entidades × documentos), con celdas coloreadas por estado, encabezados y columnas de identidad **congelados**. Filtros: `document_ids`, `start_date`, `end_date`, `include_non_expiring`. **Optimizado: máximo 3 queries** (documentos, índice de asignaciones, renovaciones) y toda la lógica de celdas se resuelve **en memoria** (sin N+1).
- **`RenovationSummary`** — calcula el % de documentos renovados (vigentes) para las barras del calendario. Solo documentos que vencen. Devuelve `{ total, valid, percentage, documents: [...] }` por tipo. También ≤ 3 queries.
- **`PolizaLoader`** — carga una póliza y la propaga a la flota (ver §4.5). Transaccional (todo o nada); devuelve `Result(poliza:, renovations:)`.

---

## 6. Jobs, mailers y tareas

- **`WeeklyMatrixReportJob`** — recurrente (Solid Queue). Toma los destinatarios de `credentials.matrix_report.recipients` y delega en el mailer.
- **`MatrixReportMailer#weekly`** — genera un Excel por tipo (Person / Vehicle) y los adjunta; destinatarios en **BCC**. Asunto "Matriz de vencimientos · [fecha]".
- **`config/recurring.yml`** (solo producción):
  - `weekly_matrix_report` → **cada lunes a las 8am**.
  - `clear_solid_queue_finished_jobs` → limpieza cada hora.
- **`lib/tasks/reports.rake`** → `reports:matriz` envía la matriz por mail a demanda.

---

## 7. Capa API / HTTP

### 7.1 Rutas
- Namespace `api/v1` con ~25 `resources` REST.
- **Concern `:activable`** — agrega `PATCH :enable` a casi todos los recursos (reactivar tras baja lógica).
- Anidamientos: `people/:id/activity_histories`, `vehicles/:id/activity_histories`, `aseguradoras/:id/polizas`, `assignments_documents/:id/document_renovations`.
- Custom: `aseguradoras/:id/vehicles` (GET/PATCH flota), `reports/matriz` (Excel), `expirations/summary` (barras de progreso).
- Catch-all SPA: `get "*path" => home#index`.

### 7.2 Autenticación y autorización
- **Sesión con cookie firmada** (`signed[:session_id]`, `httponly`, `same_site: :lax`, permanente). Sin JWT.
- `User` con `has_secure_password`; `find_for_login` acepta **email o username** case-insensitive. Usuarios inactivos → 401.
- **CSRF deshabilitado en la API** (`skip_before_action :verify_authenticity_token` en `BaseController`): la SPA es same-origin y `SameSite=Lax` cubre el caso. El frontend igual manda `X-CSRF-Token` desde el meta tag (listo por si el frontend migra de dominio).
- **Pundit**: `ApplicationPolicy` base → `index?`/`show?` requieren usuario logueado; `create?`/`update?`/`destroy?` requieren **admin**. `policy_scope` filtra listados por permisos.
- Rate limiting (`10 / 3 min`) en el login HTML.

### 7.3 Formato de respuestas
- Sin serializers; cada controller tiene su `serialize(record)`.
- Listados: `{ data: [...], meta: { page, items, count, pages } }` (Pagy).
- Detalle: `{ data: { ... } }`. El **show** incluye relaciones; el **index** las omite (estrategia anti-N+1).
- Errores: `{ errors: [...] }` (422), `{ error: "No autenticado" }` (401), `{ error: "No autorizado" }` (403), `{ error: "No encontrado" }` (404).
- Adjuntos: `{ id, filename, url }` con `rails_blob_path(only_path: true)`; upload multipart `campo[files][]`.

### 7.4 Controllers destacados
- `SessionsController` — `GET /me`, `POST /session`, `DELETE /session`.
- `DocumentsController`, `ProfilesController`, `People/VehiclesController` — CRUD + baja lógica con motivo + `enable`.
- `AssignmentsProfilesController` / `AssignmentsDocumentsController` — asignaciones con cascada; reactivan si existe inactivo, crean si no.
- `AseguradorasController` (+ acción `vehicles` para sincronizar flota) y `PolizasController` (usa `PolizaLoader`).
- `ExpirationsController` — `index` (calendario) y `summary` (barras).
- `ReportsController#matriz` — `send_data` del Excel.
- `EventsController` / `ActivityHistoriesController` — auditoría (solo lectura; events solo admin).

---

## 8. Frontend (SPA React)

### 8.1 Estructura
```
app/javascript/
├── entrypoints/application.tsx        # createRoot → <App/>
└── src/
    ├── App.tsx                        # Router + QueryClient + AuthProvider + Toaster
    ├── types.ts                       # tipos de dominio
    ├── pages/                         # una página por ruta
    ├── features/<feature>/            # useX.ts (hooks) + modales/sheets
    ├── components/ui/                 # primitivos (Button, Input, Dialog, Sheet, Table…)
    ├── components/layout/AppLayout.tsx
    ├── lib/{api,auth,queryClient,utils}.ts
    └── styles/application.css
```
Rails monta el bundle desde `layouts/spa.html.erb` con los helpers `vite_*_tag`.

### 8.2 Routing y guards
- `d_type` va **en la URL** (`/personas/...` vs `/vehiculos/...`) en lugar de por query param, evitando rutas duplicadas y permitiendo bookmarks.
- `PrivateRoute` (redirige a `/login` sin usuario) y `AdminOnly` (redirige a `/personas` si no es admin).
- `AppLayout` = header con `NavigationMenu` + `<Outlet/>`.

### 8.3 Data fetching
- **TanStack Query v5**: `retry: 1`, `refetchOnWindowFocus: false`, `staleTime: 30s`.
- Cliente axios (`lib/api.ts`): `baseURL: '/api/v1'`, `withCredentials`, interceptor que inyecta el `X-CSRF-Token` del meta tag.
- **Patrón de hooks por feature**: `useX` (lista), `useX(id)` (detalle), `useXOptions` (selects), `useSaveX`, `useDisableX`, `useEnableX`. Las mutaciones invalidan por `queryKey`.

### 8.4 Forms
- **react-hook-form + zod** (`zodResolver`). Validaciones condicionales con `.refine()` (ej. si "vence" → `days_of_validity` y `expiration_type_id` obligatorios).
- Errores del server se vuelcan a `root.serverError`.

### 8.5 Convención UI: Dialog vs Sheet
- **Dialog** (modal centrado) → **acción**: crear / editar / confirmar.
- **Sheet** (drawer lateral) → **inspección**: ver detalle sin salir de la página.

### 8.6 Features principales
- **calendar** — `CalendarPage` (grilla mensual, filtro por `d_type`, modal con los ítems que vencen) + `RenovationProgress` (tarjetas Personas/Vehículos con % renovado y sheet de detalle por documento). Hooks: `useExpirations`, `useRenovationSummary`.
- **documents** — `DocumentsPage` (tabla + búsqueda + paginación), `DocumentFormModal` (con sincronización automática de `days_of_validity` según el tipo de vencimiento elegido; se bloquea el campo si el período es fijo), `DocumentDetailSheet` (detalle + perfiles donde está asignado).
- **people / vehicles** — misma estructura: listado, asignación de perfiles, asignación de documentos, vencimientos.
- **catálogos** — categorías, tipos de vencimiento, tipos/marcas/modelos/ubicaciones de vehículos.
- **admin** — usuarios y eventos (auditoría), protegidos por `AdminOnly`.

---

## 9. Migración desde el legacy

`lib/tasks/legacy.rake` importa `docs_on_rails` desde una **conexión secundaria** (BD legacy vía ENV), **preservando IDs** con `insert_all` (sin callbacks/validaciones) para mantener el histórico. Tareas encadenadas: empresas → personas → vehículos (+catálogos) → documentos/perfiles → asignaciones → renovaciones → motivos e histórico de actividad. Deduplica por nombre, remapea IDs de duplicados y reajusta el `AUTO_INCREMENT`.

---

## 10. Base de datos (tablas principales)

- **Auth**: `users`, `sessions`.
- **Negocio**: `companies`, `people`, `vehicles` (+ `vehicle_brands/models/types/locations`), `aseguradoras`*, `polizas`*.
- **Documentación**: `documents` (con `requires_insurer`*, `applies_to_all`*), `document_categories`, `expiration_types`, `document_renovations` (con `poliza_id`*).
- **Asignaciones**: `assignments_documents` (con `aseguradora_id`*), `assignments_profiles`, `profiles`, `documents_profiles`.
- **Auditoría**: `events`, `activity_histories`, `activity_reasons`.
- **Active Storage**: `active_storage_blobs / attachments / variant_records`.

(*) Tablas/columnas del trabajo reciente de seguros y `applies_to_all`.

Todas las tablas de negocio usan **baja lógica** (`active: boolean`, y `end_date` donde aplica); nunca borrado físico.

---

## 11. Testing

- **Minitest** (default de Rails) con `parallelize` y `fixtures :all`.
- Cobertura en `test/models/` (renovaciones, cascada de asignaciones, auditable, `applies_to_all`), `test/services/` (`renovation_summary`) y `test/mailers/` (`matrix_report_mailer`).
- Sin system tests (`config.generators.system_tests = nil`).

---

## 12. Decisiones de diseño (resumen)

| Decisión | Motivo |
|---|---|
| **Baja lógica** (`active`) en todo | Auditoría e historial completos, sin pérdida de datos |
| **`custom` en asignaciones** | Separa lo gestionado por el sistema (cascadas) de lo manual |
| **Polimorfismo Person/Vehicle** | Reutiliza documentos/perfiles/asignaciones para ambos dominios |
| **`d_type` en enum y en URL** | Segrega dominios sin duplicar código ni rutas |
| **Servicios de reporte con ≤ 3 queries** | Evitar N+1; lógica en memoria |
| **Sesión con cookie, sin JWT** | SPA same-origin; `SameSite=Lax` cubre CSRF |
| **Pundit con roles admin/user** | Autorización simple y extensible |
| **Sin serializers (Hash en controller)** | Control fino, sin overhead; respuestas mínimas |
| **Solid Queue / Solid Cache** | Persistencia en la misma BD, sin Redis |
| **Dialog = acción / Sheet = inspección** | Intención UX consistente en toda la app |
| **Auditoría dual** (events + activity_histories) | Diff genérico de cambios + altas/bajas con motivo |
```
