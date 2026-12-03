Ran terminal command: find src/data -maxdepth 2 -type f -print && printf '\n--- types ---\n' && sed -n '1,240p' src/data/types.ts 2>/dev/null || true

Ran terminal command: sed -n '1,220p' src/data/project.ts && printf '\n--- towers keys ---\n' && sed -n '1,160p' src/data/towers.ts && printf '\n--- unit ---\n' && sed -n '1,180p' src/data/unit.ts

Ran terminal command: sed -n '1,140p' src/data/scenes.ts && sed -n '1,90p' src/data/masterPlanPaths.ts

Ran terminal command: cat package.json

Ran terminal command: grep -Rni "enquir\|favourite\|compare\|form" src | head -40

# Backend Implementation Plan

> **Status:** Phase 1/2 backend vertical slice implemented in [`backend/`](backend/README.md). The Directus CMS is implemented in [`cms/`](cms/README.md), and the frontend API adapter is implemented behind `VITE_DATA_SOURCE=api`. Visual hotspot editors and production media storage remain next.

## 1. Recommended architecture

For this project, I recommend a **CMS-first TypeScript backend**:

- **Payload CMS 3+** for the admin/CMS, authentication, drafts, publishing, localization and media library.
- **PostgreSQL** as the database.
- **Azure Blob Storage + CDN** for images, panoramas, floor plans and videos.
- A small **custom API layer** for the public journey, inventory rules, CRM import and enquiries.
- **OpenAPI** contract for the public API with a generated TypeScript client.

This fits the content-heavy nature of the product: projects, towers, units, scenes, panoramas, hotspots and translations need an editor, not only database tables.

> If the client treats OpenAPI-first as mandatory for every endpoint or needs complex custom workflows, use **Fastify/NestJS + Prisma + PostgreSQL** instead, with a React admin. That gives more control but adds roughly 2–3 weeks of admin work.

### Suggested repository layout

```text
/
├── src/                    # existing Vite public experience
├── backend/                # Payload CMS + custom endpoints
├── packages/
│   ├── contracts/          # shared Zod schemas + generated OpenAPI types
│   └── api-client/         # generated typed client
└── infra/                  # deployment, migrations, seed scripts
```

The existing frontend should stay intact. The backend is added as a separate service so the current pilot and tests keep working during migration.

---

## 2. Backend scope

### Content and inventory entities

| Entity | Key fields |
|---|---|
| `projects` | slug, name, city, country, coordinates, handover, totals, status |
| `project_translations` | locale, name, description, SEO fields |
| `towers` | project, slug, code, floors, handover, website URL, sort order |
| `tower_translations` | locale, name, description, views |
| `masterplans` | project, image/video media, poster, coordinate system |
| `masterplan_hotspots` | tower, normalized x/y polygon, overlay SVG, status |
| `unit_types` | code, bedrooms, bathrooms, area, floor-plan media, room template |
| `units` | tower, unit type, code, floor, status, price, views, published |
| `unit_status_history` | unit, previous/new status, price, actor, timestamp |
| `floor_plans` | unit type/floor, image, aspect ratio, SVG outline per home |
| `rooms` | unit type, labels, room order, plan hotspot |
| `scenes` | panorama media, preview, title, caption, room |
| `scene_hotspots` | scene, yaw/pitch, label, target scene |
| `amenities` | project, name, category, scene, thumbnail, description |
| `media_assets` | storage key, type, dimensions, duration, variants, alt text |
| `enquiries` | project, unit, name, contact, message, consent, language, status |
| `users` / `roles` | admin users, editor, sales, viewer |
| `audit_logs` | actor, action, entity, before/after summary |
| `crm_sync_runs` | source, started/finished, imported/updated/failed counts |

Use `JSONB` for geometry-like data that changes shape:

- Master-plan hotspot polygons
- Tower overlay coordinates and SVG paths
- Room plan hotspots
- Scene hotspot yaw/pitch

Validate those with Zod at the API boundary, but keep them flexible in PostgreSQL.

### Important modelling rule

**One inventory record must feed all views.**

The same unit record should power:

- Master-plan availability
- Tower floor stack
- Floor-plan unit status
- Unit detail page
- Filters and search

This prevents the master plan, floor plan and home screen from drifting apart.

---

## 3. Public API surface

Recommended endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /v1/projects` | Project list for the globe |
| `GET /v1/projects/:slug/bootstrap?lang=en` | Aggregated project, master plan, towers, amenities and filters |
| `GET /v1/projects/:slug/towers` | Tower list for the project |
| `GET /v1/towers/:id` | Tower data, floor plans and unit summaries |
| `GET /v1/towers/:id/units` | Filterable unit list |
| `GET /v1/units/:id` | Unit details, rooms, scenes and tour data |
| `GET /v1/amenities/:id` | Amenity detail |
| `POST /v1/enquiries` | Submit an enquiry |
| `POST /v1/events` | Optional analytics events |
| `GET /v1/health` | Health check |
| `GET /openapi.json` | Public API contract |

Common query parameters:

```text
lang=en|ar
status=available|reserved|sold|coming-soon
view=sea|pool|partial-sea|heritage
type=2BR
floor=15
```

Add caching headers:

- `ETag`
- `Cache-Control: public, s-maxage=..., stale-while-revalidate=...`
- CDN purge after publish

The aggregated bootstrap endpoint matters because the SPA needs project, master plan, towers and amenities together. It avoids a waterfall of requests on first load.

---

## 4. Admin/CMS requirements

The admin should include:

- Project tree: project → towers → unit types → units → scenes
- Master-plan hotspot editor
- 360 scene hotspot editor using yaw/pitch
- Floor-plan outline editor
- Unit inventory grid with status and price
- Bulk CSV import for inventory
- Draft, preview, publish and scheduled publishing
- English/Arabic side-by-side translation editing
- Media library with image derivatives
- Enquiry inbox
- User roles and audit log

### Roles

| Role | Access |
|---|---|
| Admin | Everything, users, settings |
| Content editor | Projects, towers, scenes, media, translations |
| Sales/inventory | Unit status, price, availability, enquiry viewing |
| Viewer | Read-only access |

Price changes and public publishing should create audit entries.

### Integration rule

The CMS should not become an inventory spreadsheet. Inventory should have explicit rules:

- Stable unit IDs
- Status transitions
- Optional price
- Source/CRM reference
- Import validation
- Conflict reporting
- Audit history

---

## 5. Media strategy

Media is a major part of this project because of panoramas, videos and large renders.

Required storage:

- Original uploads
- Web-ready image variants
- 360 panorama variants
- Floor plans and SVG outlines
- Transition videos
- Brochures

Recommended approach:

- Store media in Azure Blob Storage or S3-compatible storage.
- Serve through a CDN.
- Generate image variants during upload.
- Accept only web-ready video assets initially; add a transcoding worker later if needed.
- Keep video range requests enabled.
- Store alt text and captions in the CMS.

Do not store large media in PostgreSQL. Store only metadata and storage keys.

---

## 6. Frontend integration plan

The frontend should not be rewritten around the backend. Introduce a data adapter:

```text
src/data/          # current fixtures, kept for fallback/tests
src/lib/api/       # generated client + fetch helpers
src/lib/adapters/  # map API responses into current Tower/Unit/Scene types
```

Add:

```env
VITE_API_URL=https://api.example.com
VITE_DATA_SOURCE=api
```

Use `VITE_DATA_SOURCE=fixtures` for offline development and Playwright tests.

Recommended frontend changes:

1. Add a typed API client generated from OpenAPI.
2. Add TanStack Query for caching and retries.
3. Keep the existing component props and route structure unchanged.
4. Add loading, empty and error states for API data.
5. Replace `/media/...` paths with CDN URLs returned by the API.
6. Add the enquiry form and submit flow.
7. Keep favourites and comparison local to the device.

The first vertical slice should be:

```text
PostgreSQL
  → projects + towers + units API
  → frontend adapter
  → existing master plan, tower and unit pages
```

Once that works, add CMS editing and inventory.

---

## 7. Delivery phases

Assuming two developers and part-time design/QA:

### Phase 0 — Decisions and sign-off · 2–3 days

Confirm:

- CMS vs custom API approach
- Cloud target: Azure or alternative
- English/Arabic launch scope
- CRM/inventory source
- Who may change status and price
- Enquiry destination and consent text
- Media storage and CDN budget

### Phase 1 — Foundation · 4–5 days

- Backend repository/service
- PostgreSQL and Docker Compose
- Environment configuration
- Database schema and migrations
- Seed script from existing `src/data`
- Health endpoint, logging and CI

### Phase 2 — Read API and frontend slice · 5 days

- Projects, towers, units, scenes and amenities read endpoints
- OpenAPI contract
- Generated client
- Frontend adapter and query hooks
- Display the existing pilot from API data instead of local fixtures
- Preserve current routes and UI

### Phase 3 — CMS/admin · 5 days

- Payload collections or custom admin screens
- Authentication and roles
- Draft/publish/versioning
- Media uploads
- Project/tower/unit editing
- Master-plan and 360 hotspot editors
- Preview links

### Phase 4 — Inventory and enquiries · 5 days

- Inventory import
- Status and price workflows
- Audit history
- Unit filters
- Enquiry form and storage
- Spam protection, consent and rate limiting
- CRM webhook or export

### Phase 5 — Media, security and launch · 5 days

- CDN integration
- Image variants
- Caching and publish invalidation
- API validation and CORS
- Admin security and backups
- Integration tests against seeded PostgreSQL
- Staging UAT
- Production deployment and runbook

**Estimated total:** 5–6 weeks for the CMS-first version.

Add **2–3 weeks** if a fully custom OpenAPI-first API and custom admin are required.

---

## 8. Testing and quality gates

Backend testing should include:

- Unit tests for validation and inventory rules
- Integration tests with a real PostgreSQL container
- Migration tests
- API contract tests
- Seeded end-to-end tests for the public journey
- Permission tests for each admin role
- Import tests for malformed CRM data
- Load tests for the public bootstrap endpoint

Frontend quality gates:

- Existing Playwright journey remains green
- API-backed journey runs against a seeded database
- Fixture-backed tests remain available for offline CI
- No route or interaction regressions

---

## 9. Security and operations

- Admin authentication via CMS auth, optionally Microsoft Entra ID SSO
- Role-based access control
- Rate limiting on public read and enquiry endpoints
- Zod validation on all inputs
- Restrictive CORS
- Signed/limited upload access
- Secrets in Key Vault or the platform secret store
- PII excluded from logs
- Audit trail for price, status and publish changes
- Automated PostgreSQL backups
- Uptime and error alerts
- CDN and media access logs

---

## 10. Recommended first step

Start with the **read-only vertical slice**, not the full admin:

1. Create the PostgreSQL schema.
2. Seed the current project, tower, unit, scene and amenity data.
3. Implement `GET /v1/projects/:slug/bootstrap` and `GET /v1/units/:id`.
4. Connect the existing frontend through an adapter.
5. Keep the current static data as a fallback.
6. Then add the CMS/admin and inventory editing.

This proves the data contract and migration path before investing in the full admin UI.

The key decision before implementation is: **CMS-first Payload path or OpenAPI-first Fastify/NestJS + Prisma path**. My recommendation is Payload for this content-heavy pilot, with a thin custom API layer for inventory and enquiries.