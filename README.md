# Etap on Rails

Gestión de documentación (personas / vehículos) reconstruida sobre **Rails 8 (API JSON) + React 19 + TypeScript + Vite + Tailwind 4 (shadcn)**.

Modelos iniciales: **Company**, **Person**, **Profile**, **Document** (+ **User** y autenticación).

## Convenciones del dominio

- **Baja lógica**: nada se borra. Todos los registros tienen un campo `active`; al "eliminar" pasa a `false` (`DELETE` lo desactiva, `PATCH /:id/enable` lo reactiva). Scopes `actives` / `inactives`.
- **`d_type`**: cada entidad distingue `people` (1) / `vehicles` (2). Por ahora se usa solo `people`.
- **Registro de eventos (auditoría)**: el concern `Auditable` registra automáticamente un `Event` en cada alta y edición, guardando **quién** (`Current.user`), **qué acción** (`create` / `update`) y **qué cambió** (`changeset`). Visible en `/eventos` (solo admin).

## Stack

- Rails 8.1, MySQL/MariaDB (`mysql2`), Puma
- Pundit (autorización), Pagy (paginación), `has_secure_password` + cookies firmadas (`Current`)
- React 19, React Router 7, TanStack Query, react-hook-form + zod, shadcn/Radix, lucide-react, sonner
- Color primario: `#a663cc`
- Tests: **Minitest** (`bin/rails test`)

## Variables de entorno

Las credenciales de base se leen de `config/local_env.yml` (NO versionado, ver `.gitignore`),
cargado en `config/application.rb` antes de `database.yml`:

```yaml
DB_USERNAME_DEVELOPMENT: tu_usuario
DB_PASSWORD_DEVELOPMENT: tu_password
```

## Reporte por email (matriz de vencimientos)

La **matriz de vencimientos** (personas + vehículos) se envía por email automáticamente
**todos los lunes a las 8am** a una lista fija de destinatarios. Reutiliza el mismo Excel
que la descarga del sistema (`MatrixReport`).

Piezas:

- `app/mailers/matrix_report_mailer.rb` — arma el mail con un `.xlsx` adjunto por tipo. Los
  destinatarios van en **BCC** (no se ven entre ellos).
- `app/jobs/weekly_matrix_report_job.rb` — lee los destinatarios de credentials y envía.
- `config/recurring.yml` — agenda el job semanal (clave `weekly_matrix_report`, solo en `production`).
- `lib/tasks/reports.rake` — envío manual.

### Configuración (producción)

1. Cargar SMTP y destinatarios con `bin/rails credentials:edit`:

   ```yaml
   smtp:
     address: smtp.tu-dominio.com    # hostname del SMTP (NO incluir "://")
     port: 587
     user_name: notificaciones@tu-dominio.com
     password: "***"
     domain: tu-dominio.com
     from: notificaciones@tu-dominio.com
   matrix_report:
     recipients:
       - juan@empresa.com
       - maria@empresa.com
   ```

2. Ajustar `config.action_mailer.default_url_options` (`host`) en `config/environments/production.rb`.

3. **Solid Queue debe estar corriendo** para que dispare el agendado: con `SOLID_QUEUE_IN_PUMA=1`
   (plugin en `config/puma.rb`) o como proceso aparte (`bin/jobs`).

> En **development** el SMTP se configura en `config/environments/development.rb` (`smtp_settings`),
> usando `SMTP_USERNAME` / `SMTP_PASSWORD`. El `address` debe ser un host resoluble
> (ej. `smtp.tu-dominio.com`), no una URL.

### Envío manual

```bash
bin/rails reports:matriz                   # a los destinatarios de credentials
bin/rails reports:matriz[mauro@etap.com]   # a un destinatario puntual
```

O desde consola, sin enviar (para inspeccionar el armado):

```ruby
mail = MatrixReportMailer.weekly(recipients: ["tu@mail.com"])
mail.attachments.map(&:filename)   # => ["vencimientos_personas.xlsx", "vencimientos_vehiculos.xlsx"]
```

## Puesta en marcha

```bash
bundle install
npm install
bin/rails db:create db:migrate db:seed
bin/dev          # levanta Rails + Vite (ver Procfile.dev)
```

### Usuarios de prueba

- `admin` / `password123` — admin, CRUD completo
- `consulta` / `password123` — solo lectura

## Estructura

- `app/controllers/api/v1/` — API REST (`/api/v1/...`), serialización manual
- `app/models/` — modelos + `concerns/auditable.rb`
- `app/policies/` — Pundit
- `app/javascript/src/` — SPA React
  - `features/<entidad>/` — hooks de Query + form modal
  - `pages/` — páginas
  - `components/ui/` — shadcn
  - `lib/` — `api.ts` (axios), `auth.tsx`, `queryClient.ts`
