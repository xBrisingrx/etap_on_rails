# Auditoría de seguridad — etap_on_rails

> Relevamiento del 2026-07-06. Incluye código commiteado y cambios sin commitear.
> Herramientas: **Brakeman 8.0.4** (0 warnings), **bundler-audit 0.9.x**, más revisión
> manual de autenticación, autorización, uploads, configuración y manejo de secretos.
>
> **Contexto de amenaza — importante:** la app es **single-tenant**. El modelo `User` no
> tiene `company_id`; solo `role` (`user` / `admin`). "Company" es una agrupación interna
> de personas/vehículos (ej. "Flota Corporativa"), **no** una frontera de tenant. Todos los
> usuarios logueados son personal de ETAP que legítimamente ve toda la información. Esto
> descarta varios hallazgos "críticos" de tipo IDOR multi-empresa (ver sección de falsos
> positivos).

---

## ✅ Lo que está bien (verificado)

- **Autenticación:** login propio con `has_secure_password` (bcrypt). Todas las requests
  pasan por `before_action :require_authentication` (concern `Authentication` incluido en
  `ApplicationController`); un endpoint solo queda público con `allow_unauthenticated_access`.
- **Sesión:** cookie `session_id` firmada, `httponly: true`, `same_site: :lax`, respaldada por
  registros `Session` en DB (revocables).
- **Brute force:** `rate_limit to: 10, within: 3.minutes` en `sessions#create`
  (`sessions_controller.rb:3`) y `passwords#create` (`passwords_controller.rb:4`).
- **Autorización (RBAC):** Pundit con `ApplicationPolicy` sensata — `index?/show?` = cualquier
  usuario logueado; `create?/update?/destroy?` = **solo admin**. `UserPolicy` restringe toda la
  gestión de usuarios a admin. Un `user` común es efectivamente de solo lectura.
- **Producción endurecida:** `force_ssl = true`, `assume_ssl = true`,
  `consider_all_requests_local = false` (`production.rb:31,28,13`).
- **Secretos:** `config/credentials.yml.enc` **encriptado**; `config/master.key` **ignorado** por
  `/config/*.key` en `.gitignore` (verificado con `git check-ignore`) y nunca commiteado.
- **CSRF:** SPA same-origin con cookies `SameSite=Lax` (mitiga CSRF cross-site); documentado en
  `base_controller.rb`.
- **Brakeman:** 0 warnings (sin SQLi, XSS ni mass-assignment detectados; los scopes `search` usan
  `sanitize_sql_like` + binds nombrados).

---

## 🟠 Hallazgos reales — Media prioridad

### 1. `nokogiri 1.19.3` con 5 CVEs abiertos
**Qué pasa:** bundler-audit reporta 5 advisories (use-after-free / lectura inválida de memoria) en
Nokogiri 1.19.3, dependencia transitiva (Rails / caxlsx del reporte xlsx).
**Evidencia:** GHSA-g9g8-vgvw-g3vf, GHSA-p67v-3w7g-wjg7, GHSA-phwj-rprq-35pp, GHSA-wfpw-mmfh-qq69,
GHSA-wjv4-x9w8-wm3h.
**Solución:** `bundle update nokogiri` → `>= 1.19.4`. Correr bundler-audit en CI.

### 2. Adjuntos sin validación de tipo ni tamaño
**Qué pasa:** ningún modelo valida content-type ni tamaño de los archivos subidos → se puede subir
un ejecutable disfrazado o un archivo enorme (llenar disco).
**Evidencia (todos sin `validates`):**
- `app/models/person.rb:7-9` — `dni_file`, `cuil_file`, `start_activity_file`
- `app/models/vehicle.rb` — `has_many_attached :images`
- `app/models/poliza.rb:7` — `has_many_attached :files`
- `app/models/document_renovation.rb` — `has_many_attached :files`
- `grep validates.*content_type app/models/` → 0 resultados.
**Solución:** validar con `content_type:` (PDF/JPEG/PNG) y `size: { less_than: 10.megabytes }`
(gem `active_storage_validations` o validación propia). Servir adjuntos siempre como attachment
(descarga forzada), nunca inline.

### 3. Seed crea admin con contraseña fija sin guard de entorno
**Qué pasa:** `db/seeds.rb:7,14` setean `password = "password123"` para `admin@example.com` y
`consulta@example.com`, sin `Rails.env.production?` guard. Si se corren seeds en prod, queda un
admin con credencial conocida.
**Evidencia:** `db/seeds.rb:4-14`.
**Solución:** generar `SecureRandom.base58(16)` e imprimirla una vez, o envolver la creación de
usuarios con `unless Rails.env.production?`.

### 4. PII (DNI / CUIL) no filtrada en logs
**Qué pasa:** `filter_parameter_logging.rb` filtra password, token, etc., pero **no** `:dni` ni
`:cuil`. Un request con esos campos los deja en texto plano en los logs.
**Evidencia:** `config/initializers/filter_parameter_logging.rb` (sin `:dni`, `:cuil`).
**Solución:** agregar `:dni, :cuil` (y `:domain` si aplica) a `config.filter_parameters`.

### 5. Sin `verify_authorized` / `verify_policy_scoped` (defensa en profundidad)
**Qué pasa:** `BaseController` no fuerza que cada acción pase por Pundit. Hoy los controllers de
escritura llaman `authorize` manualmente, pero una acción nueva que olvide hacerlo quedaría
accesible a cualquier usuario logueado (incl. `user` de solo lectura mutando datos).
**Evidencia:** `app/controllers/api/v1/base_controller.rb` (sin `after_action :verify_authorized`).
**Solución:**
```ruby
after_action :verify_authorized,     unless: :devise_or_public_action
after_action :verify_policy_scoped,  only: :index
```
(exceptuando acciones deliberadamente públicas). Convierte un olvido en error de test/500 en vez de
en un bypass silencioso.

---

## 🟡 Hallazgos reales — Baja prioridad

### 6. Content Security Policy deshabilitada
`config/initializers/content_security_policy.rb` está 100% comentado (default de Rails). Sin CSP no
hay mitigación de XSS a nivel navegador. Riesgo acotado porque la SPA no interpola HTML crudo, pero
conviene activarla (`default_src :self`, `script/style_src :self :nonce`).

### 7. Endpoint de reporte xlsx sin rate limit
`reports#matriz` (`reports_controller.rb:7-9`) **sí** exige login y llama `authorize ..., :index?`,
pero genera un Excel potencialmente grande sin límite de frecuencia → un usuario logueado podría
abusarlo (DoS por CPU). **Solución:** `rate_limit to: 5, within: 1.hour, only: :matriz`.

### 8. Endpoints de calendario fuera de Pundit (inconsistencia)
`ExpirationsController#index` y el nuevo `#summary` no llaman `authorize`/`policy_scope`. **No es una
fuga**: la autenticación global sigue aplicando y son de solo lectura sobre datos que todo usuario
puede ver. Es una inconsistencia de estilo — conviene agregar `authorize`/`skip_authorization` para
que el futuro `verify_authorized` (punto 5) no falle.

### 9. `rack-cors` en el Gemfile pero sin configurar
No hay `config/initializers/cors.rb`. Hoy la SPA es same-origin, así que no molesta; si el front pasa
a otro dominio habrá que configurar orígenes permitidos explícitos (no `*`).

### 10. `host: "example.com"` en producción (cambio sin commitear)
`production.rb:61` → los links de los emails (reporte matriz) apuntarían a example.com. Más funcional
que de seguridad, pero conviene `ENV.fetch("MAILER_HOST")` + `protocol: "https"`.

---

## ❌ Falsos positivos detectados (descartados tras verificación)

Los análisis automáticos marcaron varios "críticos" que **no** aplican a este sistema:

- **"IDOR multi-tenant masivo" por `scope.all` en las policies** → **Falso.** No hay multi-tenancy:
  `User` no tiene `company_id`. `scope.all` es correcto por diseño (staff interno ve todo). La
  separación de privilegios real (lectura vs escritura) sí existe vía `role`.
- **"ExpirationsController sin autenticación"** → **Falso.** Hereda
  `before_action :require_authentication`; ningún endpoint `/api/v1` es público.
- **"TOCTOU en EventsController#show"** → **Falso.** `find` + `authorize` es el patrón estándar de
  Pundit dentro de un mismo request; no hay ventana de carrera.
- **"master.key no está en `.gitignore`"** → **Falso.** La cubre `/config/*.key`
  (`git check-ignore` confirma); nunca fue commiteada.
- **"Contraseña SMTP en texto plano en git"** → **Falso.** Está en credentials encriptadas y en
  `config/local_env.yml` (ignorado por git). `git diff` la desencripta solo localmente.

---

## 🔧 Plan de acción sugerido

| # | Acción | Esfuerzo | Prioridad |
|---|--------|----------|-----------|
| 1 | `bundle update nokogiri` (≥ 1.19.4) | 5 min | Media |
| 2 | Validar content-type + size en los 4 modelos con adjuntos | 30 min | Media |
| 3 | Guard de entorno / password aleatoria en `seeds.rb` | 15 min | Media |
| 4 | Agregar `:dni, :cuil` a `filter_parameters` | 5 min | Media |
| 5 | `verify_authorized` / `verify_policy_scoped` en `BaseController` | 30 min | Media |
| 6 | Activar CSP | 30 min | Baja |
| 7 | `rate_limit` en `reports#matriz` | 10 min | Baja |
| 8 | `authorize`/`skip_authorization` en `ExpirationsController` | 10 min | Baja |
| 9 | `MAILER_HOST` por ENV en producción | 10 min | Baja |
| 10 | bundler-audit + brakeman en CI | 30 min | Baja |

**Conclusión:** la postura de seguridad base es **sólida** (auth, RBAC, SSL, secretos, brute-force,
Brakeman limpio). No hay vulnerabilidades críticas explotables. La deuda real es de *hardening*:
actualizar Nokogiri, validar uploads, blindar la autorización con `verify_authorized` y no filtrar
PII en logs.
