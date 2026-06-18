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
