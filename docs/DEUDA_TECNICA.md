# Deuda técnica — etap_on_rails

> Relevamiento del 2026-07-06. Se analizaron backend (Rails), frontend (React/TS) e
> infraestructura/tooling, incluyendo el código commiteado y los cambios sin commitear
> del working tree (features: aseguradoras/pólizas, matriz semanal por email, barra de
> progreso de renovaciones, `applies_to_all`).

---

## ✅ Falsa alarma verificada: la contraseña SMTP NO está filtrada

El análisis automático marcó `password: "mauro01David"` como "texto plano en git". **No es correcto.**
Está guardada en `config/credentials.yml.enc` (encriptada); `git diff` la muestra desencriptada
**solo localmente** por el diff driver `rails_credentials` (`.gitattributes:1-2`). El blob commiteado
está cifrado — es la forma correcta de guardar secretos en Rails. Verificado: `config/master.key`
no está trackeada ni aparece en el historial.

**Corrección (verificado 2026-07-06):** `config/master.key` **sí está ignorada** por la regla
`/config/*.key` en `.gitignore` (confirmado con `git check-ignore`) y nunca fue commiteada. No hay
acción pendiente acá. Ver `docs/AUDITORIA_SEGURIDAD.md` para el detalle.

---

## 🔴 Alta prioridad

### 1. Callbacks síncronos que bloquean requests
- `app/models/document.rb:51-58` — `after_save` dispara `assign_to_all_records` (fan-out de un
  documento "aplica a todos" hacia todas las personas/vehículos) dentro del request.
- `app/models/person.rb:17`, `app/models/vehicle.rb:17` — `after_create` corre
  `AssignmentsDocument.assign_globals_to` sincrónico.
- **Impacto:** marcar un documento como global, o un alta masiva, puede timeoutear.
- **Recomendación:** mover a un `ActiveJob` en background.

### 2. N+1 en los índices nuevos
- `app/controllers/api/v1/polizas_controller.rb:61` — `p.document_renovations.count` por fila.
- `app/controllers/api/v1/aseguradoras_controller.rb:101-110` — `fleet_count(r)` por fila.
- **Recomendación:** `left_outer_joins` + `COUNT(...)` o `counter_cache`.

### 3. Sin CI ni tests corriendo automáticamente
- Existe `bin/ci` (brakeman + bundler-audit) pero es **manual**; no hay `.github/workflows/`.
- Con 4 features sin commitear, cualquier regresión pasa silenciosa.
- **Recomendación:** `.github/workflows/ci.yml` que corra `bin/ci` + `bin/rails test`.

### 4. Cobertura de tests muy baja en lo nuevo
- Modelos 5/26 · **Controllers API 0/25** · Services 1/3 · Jobs 0/1 · Mailers 1/1.
- Sin tests: `PolizaLoader`, `WeeklyMatrixReportJob`, `AseguradorasController`, `PolizasController`.

---

## 🟠 Media prioridad

### Backend
- **Bug real:** `app/controllers/api/v1/documents_controller.rb:62-65` — los strong params **no permiten
  `requires_insurer`**, así que el flag nunca se guarda.
- `app/models/poliza.rb:9` — falta validación de unicidad de `number` (scope `aseguradora_id`) y de
  `expiration_date > renovation_date`; falta índice único en `polizas [aseguradora_id, number]`.
- `app/policies/aseguradora_policy.rb`, `app/policies/poliza_policy.rb` — `Scope#resolve` sin filtro
  por empresa/usuario.
- `app/services/poliza_loader.rb:40-44` — `Document.find_by(requires_insurer: true)` dentro del loop;
  cachearlo antes.
- `app/controllers/api/v1/base_controller.rb` — sin rate limiting (Rack::Attack).

### Frontend
- **16 usos de `catch (err: any)`** en los FormModals + `zodResolver(...) as any`
  (`app/javascript/src/features/usuarios/UserFormModal.tsx:86`).
  → Tipo `ApiError` compartido + helper `parseApiErrors()`.
- Invalidación de cache incompleta tras disable/enable: `useVehicleBrands.ts:69,79`,
  `useExpirationTypes.ts:69,79`, y hooks similares no invalidan las queries `*-options` → los selects
  quedan con datos stale.
- **Lógica de colores de vencimiento duplicada:** `features/assignments/ExpirationBadge.tsx:9-15`
  vs `features/calendar/RenovationProgress.tsx:9-13` (y ya estaba replicada en el backend en
  `MatrixReport#color_for`). → Centralizar en un único helper.

### Infra
- `config/environments/production.rb:61` — `default_url_options host: "example.com"` → los links de
  los emails apuntan a example.com.
- `config/environments/development.rb:4` — host de ngrok hardcodeado (efímero) → usar
  `*.ngrok-free.app` o variable de entorno.
- `config/recurring.yml` — el job semanal solo dispara si Solid Queue corre (`SOLID_QUEUE_IN_PUMA=1`
  o `bin/jobs` en proceso aparte). Sin garantía documentada → puede no ejecutarse nunca en producción.

---

## 🟡 Baja prioridad
- Sin linters: no hay `.rubocop.yml`, ni ESLint/Prettier, ni `strict: true` en `tsconfig.json`.
- Sin Dependabot / bundler-audit en CI.
- FormModals de 280-340 líneas (`VehicleFormModal`, `DocumentFormModal`, `PersonFormModal`) mezclan
  fetching + UI + validación → difíciles de testear.
- `README.md` no cubre deploy (ENV vars, Solid Queue, seeds); `docs/ARCHITECTURE.md` sí está al día.
- **Higiene de git:** 4 features mezcladas en el mismo working tree sin commitear → difícil de
  revertir/debuggear por separado.

---

## Orden recomendado
1. **Rápido y con impacto:** bug de `requires_insurer` en strong params + invalidación de cache en el
   front + centralizar colores de vencimiento.
2. **Antes de deploy:** mover callbacks a jobs, arreglar N+1, corregir `host` de producción.
3. **Estructural:** separar las 4 features en commits limpios → agregar CI → tests de
   controllers/services/job.

---

## Resumen de cobertura de tests

| Área          | Cobertura   |
|---------------|-------------|
| Modelos       | 5/26 (19%)  |
| Controllers   | 0/25 (0%)   |
| Services      | 1/3 (33%)   |
| Jobs          | 0/1 (0%)    |
| Mailers       | 1/1 (100%)  |
