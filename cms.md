# CMS Implementation Plan

> **Status:** Base CMS implemented in [`cms/`](cms/README.md) with Directus 11, seeded content, relationships, editorial roles, CMS→API verification and a typed frontend API adapter. Visual hotspot editors and Directus file migration remain next.

## 1. Key decision: use the existing database or replace it

We now have a working **Fastify + Prisma + PostgreSQL** backend. That changes the CMS recommendation.

### Recommended path: Directus CMS on the existing PostgreSQL schema

- Keep Fastify as the public read API.
- Add **Directus** as the CMS/admin site over the same PostgreSQL database.
- Use Directus for authentication, roles, content editing, media, revisions and publishing.
- Add custom Directus extensions for the master-plan, 360 and floor-plan hotspot editors.

Why this path:

- We already have the tables, seed data and API.
- Directus can manage the existing Prisma tables instead of creating a second data model.
- It provides a CMS admin, file manager, roles, revisions, REST/GraphQL and OpenAPI.
- It avoids rebuilding the backend before the frontend adapter is even connected.

### Alternative: Payload CMS

Payload has a stronger TypeScript/custom-admin developer experience, but it expects to own its own database schema. Choosing Payload now means replacing the Fastify/Prisma backend rather than layering a CMS onto it. That is possible, but it adds roughly 1–2 weeks and removes the work already completed.

**Recommendation:** use Directus unless the team specifically wants a React/TypeScript custom admin. Do not run Payload and Fastify as two content systems.

---

## 2. Mock content that must move to the backend

The current seed already covers:

- 1 project
- 1 master plan
- 2 active towers
- 1 unit
- 15 scenes
- 3 amenities

Still missing or only partially modelled:

| Current source | What needs to move |
|---|---|
| `src/data/project.ts` | Project facts, view filters |
| `src/data/towers.ts` | Active towers, descriptions, views, website URLs, sort order |
| Commented towers 03–05 | Only add when the client supplies real schedules; do not migrate placeholders as published content |
| `src/data/unit.ts` | Unit type, floor plan, rooms, room hotspots and scene assignment |
| `src/data/scenes.ts` | 13 interior scenes, 2 exterior scenes, labels, captions, hotspots |
| `src/data/masterPlanPaths.ts` | Tower overlays and hotspot geometry |
| `src/features/discovery/discoveryData.ts` | Global project list, UAE discovery point, coordinates, camera settings and 3D massing configuration |
| Transition video mappings | Four transition clips: master-to-tower, reverse, tower-to-pool and master-to-promenade |
| `public/media` | Images, posters, panoramas, floor plans and videos |
| Component copy | Project-specific SEO, captions, amenity copy and enquiry/consent text |
| Language content | English and Arabic fields |

### Content boundary

Not every string should become CMS content. Keep in code:

- Layout and animation behaviour
- Camera curves and 3D rendering logic
- Component structure
- Structural labels and accessibility text

Move to CMS:

- Project, tower, unit and amenity facts
- Marketing copy, captions and SEO
- Media references
- Hotspots, overlays and coordinates
- Inventory status, price and availability
- Translations
- Transition clips and their labels
- Global discovery configuration

---

## 3. Data model additions

Before configuring the CMS, extend the schema with the missing content structures:

- `unit_types`
  - Reuse unit layouts, floor plans and room templates across units.
- `floor_plans`
  - Image, aspect ratio, floor name and room hotspot geometry.
- `media_assets`
  - Prefer Directus Files as the media system; store file IDs or resolved URLs in content records.
- `transition_clips`
  - Source, destination, video base, poster, label and caption.
- `site_settings`
  - Languages, default camera views, map configuration, enquiry consent and global UI configuration.
- `view_filters`
  - Sea, pool, partial sea and heritage filters.
- `translations`
  - Explicit per-locale fields or translation tables.
- `seo`
  - Title, description, social image and canonical route.
- `publish_status`
  - Draft, scheduled, published and archived fields on all public content.
- `audit/revisions`
  - Use Directus revisions plus custom audit entries for inventory changes.

The existing `Project`, `Tower`, `Unit`, `Scene`, `Amenity`, `Masterplan` and `Enquiry` tables remain the base.

---

## 4. CMS admin site scope

### Core screens

- Login and user profile
- Dashboard with content and inventory health
- Projects list and project detail
- Project tree: project → towers → unit types → units → scenes
- Towers and unit inventory
- Unit detail with rooms, floor plan and scene assignment
- Scenes and 360 hotspots
- Amenities
- Media library
- Translations
- Enquiries inbox
- Users, roles and audit

### Specialty editors

These are the highest-effort custom pieces:

1. **Master-plan hotspot editor**
   - Load the master-plan image.
   - Draw, move and resize tower polygons.
   - Assign tower IDs.
   - Save normalized coordinates and SVG overlays.

2. **360 scene hotspot editor**
   - Preview the equirectangular panorama.
   - Place yaw/pitch hotspots.
   - Select the target scene.
   - Edit labels in English and Arabic.

3. **Floor-plan room editor**
   - Upload the floor plan.
   - Place room hotspots.
   - Link rooms to scene IDs.

4. **Inventory grid**
   - Filter by tower, floor, type and status.
   - Bulk update status/price.
   - CSV import.
   - Show audit history.

### Roles

| Role | Permissions |
|---|---|
| Admin | Everything, users, settings |
| Content editor | Projects, towers, units, scenes, media, translations |
| Sales/inventory | Unit status, price, availability, enquiries |
| Viewer | Read-only |

### Publishing workflow

- Save draft
- Preview the public page with a draft token
- Publish or schedule
- Revision history
- Optional approval for price and public status changes
- Cache invalidation or 30-second API cache expiry

---

## 5. Bulk migration plan

### Stable identifiers

Preserve existing IDs and routes:

- `the-artery`
- `makers-district`
- `sunstone`
- `pixel-district`
- `unit-2br-1a-1504`
- All 15 scene IDs
- All three amenity IDs

This avoids breaking deep links and frontend fixtures.

### Migration steps

1. Export the current typed data into a migration manifest.
2. Extend the Prisma schema for missing entities.
3. Create the Directus collections over the existing PostgreSQL tables.
4. Import content into the new tables.
5. Upload all `/public/media` assets into Directus Files.
6. Replace media paths with file references or CDN URLs.
7. Validate record counts, relations and media availability.
8. Run the public API against migrated data.
9. Keep fixtures only as an offline/test fallback.

### Important migration rule

The frontend must not be switched to API data until the migrated content passes a comparison check:

- Same project name and coordinates
- Same two active towers
- Same unit number and facts
- Same 13 interior scenes
- Same 2 exterior scenes
- Same amenities
- Same hotspot counts
- Same routes
- All media files resolve

---

## 6. Frontend integration

Add the API adapter after the CMS content model is stable:

```env
VITE_API_URL=http://127.0.0.1:8787
VITE_DATA_SOURCE=api
```

Plan:

1. Add a typed API client.
2. Map API responses into the existing `Project`, `Tower`, `Unit`, `Scene` and `Amenity` types.
3. Add loading, error and empty states.
4. Replace static imports page by page.
5. Keep `VITE_DATA_SOURCE=fixtures` for tests.
6. Add an API-backed Playwright journey against a seeded database.
7. Add draft preview support with a preview token.

---

## 7. Delivery phases

| Phase | Work | Estimate |
|---|---|---|
| 0 | CMS spike and content inventory | 2–3 days |
| 1 | Schema extensions and Directus setup | 3–4 days |
| 2 | Bulk content and media migration | 3–5 days |
| 3 | CMS MVP: collections, roles, media, publishing | 4–5 days |
| 4 | Specialty hotspot, floor-plan and inventory editors | 5–8 days |
| 5 | Frontend API adapter | 4–5 days |
| 6 | QA, preview, security and launch | 3–4 days |

**Total:** roughly 4–6 weeks for the Directus path.

Add **1–2 weeks** if Payload replaces the Fastify backend.

---

## 8. Acceptance criteria

- Every current project, tower, unit, scene, room, amenity, hotspot and media reference is stored in the backend.
- Content editors can create and publish a new scene or tower without a code deploy.
- Unit status and price changes propagate to the master plan, tower page and unit page.
- Master-plan, 360 and floor-plan hotspots are editable in the CMS.
- Media is managed in the CMS and served from storage/CDN.
- English and Arabic content can be managed independently.
- Draft preview works.
- Roles and audit history are enforced.
- The public frontend runs from the API, with fixtures only as fallback.
- Existing routes and interactions remain unchanged.

---

## 9. Risks

- **Hotspot editors:** the custom visual editors are the main scope risk.
- **Media volume:** panoramas and videos need storage, caching and possibly transcoding.
- **Localization:** Arabic copy and RTL preview need content sign-off.
- **Directus/Prisma compatibility:** validate the existing tables and relations in a short spike before committing.
- **Inventory/CRM:** this is separate from editorial CMS work and may need its own rules.
- **Publishing:** Directus revisions and Fastify’s published-field filtering must be consistent.

---

## 10. Recommended next step

Start with a **2–3 day Directus spike**:

1. Point Directus at a copy of the PostgreSQL database.
2. Map Projects, Towers, Units, Scenes and Amenities.
3. Test roles, media upload and JSON hotspot editing.
4. Verify Fastify still reads the same records.
5. Then extend the schema and run the bulk content/media migration.

If that spike fails, switch to Payload and replace the backend schema before doing any further frontend work.