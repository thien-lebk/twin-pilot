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

Directus is no longer required, and its tooling has been removed from the repository.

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

Frontend environment (`frontend/.env`):

```env
VITE_API_URL=http://localhost:8787
VITE_DATA_SOURCE=api
```

Both values must use the **same host spelling** (`localhost` for both, or `127.0.0.1` for both).
The admin session is an `HttpOnly` cookie, so mixing the two spellings means the browser will not
send it and every write fails with “Authentication required”.

### Deployed cookie

On the two Vercel projects the admin UI and the API are different sites, so the session cookie is
issued with `Secure; SameSite=None` when `NODE_ENV=production`. That requires HTTPS on both hosts and
`CORS_ORIGIN` on the API set to the exact frontend origin. When the admin UI and the API are served
from one site instead, set `ADMIN_COOKIE_SAMESITE=lax` on the API.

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
| Country | `/admin/country` | Name, ISO code, centre lat/lng, zoom, sort order, published. Drives the country layer on the globe. |
| Project, Tower, Unit, Amenity, Scene, Masterplan, Transition Clip, View Filter, Site Settings, Media Asset, Enquiry, Unit Status History | `/admin/<collection>` | Search, publish-state filter, pagination, create/edit/delete. |
| 360 scenes | `/admin/scene/<id>` | Visual hotspot editor on the panorama. |
| Tower master-plan outline | `/admin/tower/<id>` | Click-to-place polygon on the master plan; SVG overlay preview with drag and numeric controls. |
| Unit floor plan | `/admin/unit/<id>` | Room hotspots on the unit plan, each with its 360 scenes. |
| Unit price and status | `/admin/unit/<id>` | Shown on the apartment screen: the price in AED (or “Price on request” when empty) and a status badge — available, reserved, sold, coming soon. |
| Unit status history | `/admin/unit-status-history` | Read-only log. A row is written automatically whenever a unit's status or price changes: previous status, new status, price, admin email and time. |
| Media | `/admin/media-asset` | Uploads create the asset and store the file. |
| Users | `/admin/users` | Create, rename, change role, deactivate, reset password. |
| Roles | `/admin/roles` | Read / write / delete matrix per collection. |
| Activity log | `/admin/audit` | Every create, update, publish, delete and upload. |

Collection URLs are lowercase slugs derived from the model name — `/admin/unit`,
`/admin/unit-status-history`, `/admin/transition-clip` — and the older
`/admin/Unit/...` spelling still resolves.

Fields with a fixed set of values render as a select instead of a free text box. The API publishes
the options in the admin schema, taken from the Prisma enums, so `Unit.status`
(`available`, `reserved`, `sold`, `coming_soon`) and `Enquiry.status`
(`received`, `contacted`, `closed`) cannot drift from the database. `Unit.currency` offers the
short list in [`catalog.ts`](backend/src/admin/catalog.ts). `Unit.price` is marked `format: money`
and is edited with a thousands separator (`1,250,000`) while the stored value stays a number.

JSON columns that hold a plain list of strings are picked, not typed:

| Field | Widget | Options from |
|---|---|---|
| `Unit.views` | chips | the unit view labels in the catalogue (`Sea view`, `Partial sea view`, `Pool view`, `Heritage Museum view`) |
| `Tower.views` | chips | `ViewFilter` records (`sea`, `pool`, `partial-sea`, `heritage`), which is what the master-plan filter bar matches; the `all` filter is excluded |
| `Unit.scenes` | checkbox list | the `Scene` collection |

A value that is stored but missing from the option list still appears, marked *not in the list*, so
saving never silently drops content. `translations` and `seo` stay in the schema but are hidden in
every form until the Arabic and SEO phases start.

`UnitStatusHistory` is **append-only and read-only**. It is written by the API, not by editors: a
`Unit` save that changes `status` or `price` inserts a row with the previous status, the new status,
the price, the admin's email and a timestamp. The CMS lists it, and the record view, the collection's
New button and the write/delete ticks in Roles are all disabled — the API answers 403 to any
create, update or delete on it. It is the sales-facing counterpart to the technical Activity log:
one answers "why does this unit read sold at 1.2M", the other "which record changed at 14:32".

`UnitType` and `FloorPlan` are deliberately **not** exposed in the CMS. Everything the public app
renders — plan image, room positions, 360 scenes, bedrooms, bathrooms and areas — is stored on the
`Unit` record itself, so a unit type record would only duplicate it. The two tables stay in the
Prisma schema with their data, and `Unit.unitTypeId` is hidden from the form rather than deleted, so
exposing them later (once a type is shared by many units, or one type spans several floor plans) is
two lines in [`backend/src/admin/catalog.ts`](backend/src/admin/catalog.ts) plus a roles pass.

### Countries and the globe

`Country` is the top level of the globe. Each country has a name, an ISO 3166-1 alpha-2 code (which
draws the flag badge and the country boundary highlight), a centre latitude/longitude and a zoom
level used when the country has no projects yet.

A project joins a country through the **Country Id** dropdown on the project record. Projects that
have not been assigned yet still appear on the globe as standalone pins so nothing is hidden, and
they are listed separately in `GET /v1/countries` under `unassigned`.

### Creating records

Content tables use readable string ids (`sunstone`, `2bhk-01`, `makers-district`) because those ids
appear in URLs and in cross-record references. On a new record the id is filled in from the display
field (name, code, title…) until you edit it yourself, and it is locked once the record exists.
Records that use a generated id (`Media Asset`) hide the field entirely.

### Visual editors

- **360 hotspots** (`Scene.hotspots`): click the panorama to drop a hotspot at that yaw/pitch, pick
  the destination scene, and the label is filled from the scene name. Markers without a destination
  are outlined in amber. “Look here” animates the viewer to a hotspot.
- **Tower overlay** (`Tower.overlay`): the shape the public master plan actually uses. There are two
  ways to author it:
  - **Draw shape** — click the plan to place corners, `Enter` finishes and `Esc` cancels. The drawn
    polygon is converted to the stored shape: its bounding box becomes `x`/`y`/`width`/`height`
    (fractions of the plan) and the outline becomes a `0 0 1000 1000` path inside that box.
  - **Design hand-off** — paste the exported SVG `path` and `viewBox`, then drag the shape or tune
    left/top/width/height (shown as percentages of the plan) until it sits on the render.

  `Tower.hotspot` is a legacy fallback for towers without an overlay and is no longer edited here —
  the field is kept in the payload untouched and defaults to `[]` for new towers.
- **Unit rooms** (`Unit.rooms`): the editor draws the room pins on the unit plan (`Unit.planImage`).
  Two ways to add a room:
  - fill in the **New room** card first (label, short label, 360 scenes), press **Place a room**, then
    click the plan — the room is created with exactly those values at that position;
  - or just click the plan for a quick room, then complete its details in the list.

  Each room stores its plan position (`planHotspot.x/y`), the three labels (room, short, plan) and the
  scenes it links to, and the marker can be dragged to reposition it.

Every visual editor also exposes the underlying JSON under “Raw JSON”, so nothing is locked behind
the UI.

### Media uploads

`GET /v1/admin/media/config` tells the admin which storage is active, and the picker adapts:

| Storage | When | How |
|---|---|---|
| `blob` | `BLOB_READ_WRITE_TOKEN` is set | The browser uploads straight to Vercel Blob, so the file never passes through the API and serverless body limits do not apply (200 MB cap). The API only mints the upload token and records the metadata. `BLOB_ACCESS` must match the store: `public` (default) stores the blob URL directly, `private` stores `/v1/media/blob/<pathname>` and the API streams the bytes, because a private store answers 403 to anyone else. |
| `database` | No token (local development) | `POST /v1/admin/media/upload` takes a base64 data URL, capped at 6 MB, stores the bytes in `MediaBlob` and serves them from `/v1/media/<key>`. |

Both paths reject anything that is not PNG/JPEG/WebP/AVIF/GIF/SVG/MP4/WebM and write a `MediaAsset`
row so the upload appears in the picker’s library.

**Why the blink-and-you-miss-it bearer token:** the Blob SDK posts its token request without cookies,
so `POST /v1/admin/media/upload-session` (cookie + CSRF) exchanges the admin session for a
10-minute HMAC token that the upload route accepts as `Authorization: Bearer`. The session is
re-checked on every mint, so a revoked user cannot upload.

`/v1/media/*` is public and unauthenticated by design — the assets are marketing imagery. Blob
pathnames carry a random suffix, so a private-store file is not guessable even though its proxy
route is open. Media stored in a record (`heroImage`, `planImage`, `src`) is either a `/media/...`
design asset or a `/v1/media/...` upload; the public adapter in `frontend/src/lib/api.ts` turns the
latter into an absolute API URL, which is what makes an uploaded file render on the site.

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
