# Content studio (built-in CMS)

The CMS is part of the same React application as the public experience. Editors sign in at
`/admin`, change content, and see it in the real interface — no separate admin product, no
duplicated content model.

## Why it lives in the frontend

- **The preview is the product.** A 360 hotspot, a master-plan outline and a floor-plan room are
  only meaningful next to the real viewer and the real artwork, so the editors render the actual
  panoramas and plans instead of raw JSON boxes.
- **One content model.** The admin API and the public API read and write the same Prisma tables.
- **Smaller footprint.** One deployment, one design system, one TypeScript codebase.
- **Arabic-ready.** `translations` and `seo` JSON columns stay editable per record, so a second
  language does not require a second admin.

Directus is no longer required. The `cms/` folder and `cms:*` scripts remain in the repository for
comparison only.

## Setup

```bash
# 1. Database schema
npm --prefix backend run db:push   # or: npx prisma migrate deploy

# 2. Content
npm run backend:db:seed

# 3. First administrator (reads ADMIN_* from backend/.env)
npm run backend:db:seed-admin
```

Backend environment (`backend/.env`):

```env
DATABASE_URL=postgresql://...
CORS_ORIGIN=http://localhost:5173
ADMIN_EMAIL=admin@twin360.local
ADMIN_PASSWORD=change-me-please
ADMIN_NAME=CMS Administrator
```

Frontend environment (`.env`):

```env
VITE_API_URL=http://localhost:8787
VITE_DATA_SOURCE=api
```

Both values must use the **same host spelling** (`localhost` for both, or `127.0.0.1` for both).
The admin session is an `HttpOnly` cookie, so mixing the two spellings means the browser will not
send it and every write fails with “Authentication required”.

## Signing in

1. Run the API (`npm run backend:dev`) and the app (`npm run dev`).
2. Open `http://localhost:5173/admin`.
3. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Sessions are opaque tokens stored as a hash in `AdminSession`, expire after 12 hours, and are paired
with a CSRF token (`X-CSRF-Token`) that the admin client keeps in memory/local storage.

## What can be managed

| Area | Route | Notes |
|---|---|---|
| Dashboard | `/admin` | Record counts per collection. |
| Project, Tower, Unit, Unit Type, Amenity, Scene, Masterplan, Floor Plan, Transition Clip, View Filter, Site Settings, Media Asset, Enquiry, Unit Status History | `/admin/<Collection>` | Search, publish-state filter, pagination, create/edit/delete. |
| 360 scenes | `/admin/Scene/<id>` | Visual hotspot editor on the panorama. |
| Tower master-plan outline | `/admin/Tower/<id>` | Click-to-place polygon on the master plan; SVG overlay preview with drag and numeric controls. |
| Floor plans | `/admin/FloorPlan/<id>` | Room hotspots on the plan, each with its 360 scenes. |
| Media | `/admin/MediaAsset` | Uploads create the asset and store the file. |
| Users | `/admin/users` | Create, rename, change role, deactivate, reset password. |
| Roles | `/admin/roles` | Read / write / delete matrix per collection. |
| Activity log | `/admin/audit` | Every create, update, publish, delete and upload. |

### Visual editors

- **360 hotspots** (`Scene.hotspots`): click the panorama to drop a hotspot at that yaw/pitch, pick
  the destination scene, and the label is filled from the scene name. Markers without a destination
  are outlined in amber. “Look here” animates the viewer to a hotspot.
- **Master-plan outline** (`Tower.hotspot`): click the master plan to add a corner, drag handles to
  move them, then save. The polygon is shown on the same render the public site uses.
- **Tower overlay** (`Tower.overlay`): the stored SVG path is drawn over the master plan so it can be
  reviewed in place; drag to reposition, and edit size, view box or path in the side panel.
- **Floor-plan rooms** (`FloorPlan.rooms`): click the plan to add a room, drag to reposition, set the
  labels, and tick the 360 scenes that belong to it.

Every visual editor also exposes the underlying JSON under “Raw JSON”, so nothing is locked behind
the UI.

### Media uploads

`POST /v1/admin/media/upload` accepts a base64 data URL, rejects anything that is not a
PNG/JPEG/WebP/AVIF/GIF/SVG/MP4/WebM file, and caps uploads at 6 MB. Files are stored in
`MediaBlob` and served from `/v1/media/<key>` with an immutable cache header; the matching
`MediaAsset` row is created at the same time, so uploads appear in the picker’s library.

`/v1/media/*` is public and unauthenticated by design — the assets are marketing imagery. Replace
the blob table with object storage (S3/R2) before large video or 4K panorama uploads; the API
surface stays the same.

## Permissions

`AdminRole.permissions` is `{ "<Collection>": ["read", "write", "delete"] }`, with `"*"` allowed both
as a collection key and as an action. `Administrator` bypasses every check. User and role management
is restricted to `Administrator`.

The seeded roles are:

| Role | Intent |
|---|---|
| Administrator | Full access, manages users and roles. |
| Content Editor | Project, tower, scene, amenity, master plan and floor-plan content. |
| Sales & Inventory | Units, unit status, enquiries; no destructive access to design content. |
| Viewer | Read-only. |

## Notes and limits

- Unit price/status changes through the CMS also append a `UnitStatusHistory` row.
- Audit writes never fail a content write.
- Upload storage is the database; move to object storage before production-scale video.
- Draft/publish previews of unpublished records on the public site are not wired yet; the public API
  only returns published content.
