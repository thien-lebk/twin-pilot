# Twin 360 CMS

Directus is the content administration layer for the Twin 360 pilot. It reads and writes the same PostgreSQL database used by the Fastify public API, so editors change content in the CMS and the public API serves it without a code release.

```
Directus admin  ──┐
                  ├── PostgreSQL (Neon or local)
Fastify public ───┘
```

## Requirements

- Node.js 22.x. Directus 11 does not support Node 24; use `nvm use 22` before running any CMS command.
- A PostgreSQL database. The pilot uses the owner-provided Neon test database.
- The backend migrations and seed must have run first so the content tables and sample records exist.

## Environment

```bash
cd cms
cp .env.example .env
```

Fill in `DB_CONNECTION_STRING`, `KEY`, `SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Keep `.env` local; it is gitignored. The database URL is the same one used by `backend/.env`.

`PUBLIC_URL` must match the URL used to open the admin, because Directus uses it for links and CORS.

## Install and bootstrap

```bash
source ~/.nvm/nvm.sh
nvm use 22
npm install

# First run only: creates the Directus system tables and the first admin user.
npm run bootstrap

# Registers the Prisma content tables as Directus collections and fields.
npm run provision

# Optional: creates Content Editor, Sales & Inventory and Viewer roles.
npm run roles
```

Restart Directus after `provision` so it reloads its collection/field cache.

## Run

```bash
npm run dev
```

Open <http://127.0.0.1:8055> and sign in with the admin credentials from `.env`.

The CMS can run at the same time as the public API. They do not share a process, only the database.

## Content model

| Collection | Used for |
| --- | --- |
| Project | Project facts, coordinates, route slug, SEO and translations |
| Tower | Tower copy, master-plan hotspot JSON, views and optional website URL |
| Masterplan | Master-plan media, loop video, hotspots and filters |
| Amenity | Exterior/interior amenity content and gallery |
| UnitType | Reusable unit layout, floor plans and room template |
| FloorPlan | Floor image and per-room hotspot JSON |
| Unit | Inventory record: status, price, views, scenes and tour assignment |
| UnitStatusHistory | Status/price audit trail |
| Scene | 360 panorama, caption and hotspot targets |
| TransitionClip | Pre-rendered transition videos and posters |
| ViewFilter | Master-plan filter labels and order |
| SiteSettings | Language defaults, discovery copy and enquiry consent |
| MediaAsset | Media metadata and public URL |
| Enquiry | Sales enquiry inbox |

Relations are managed in Directus:

- Project → Towers, Amenities, Enquiries
- Tower → Units
- UnitType → Units, Floor Plans
- Unit → Status History
- Unit → Unit Type

## Editorial workflow

1. Edit and publish a record in Directus.
2. The public API returns the new value on its next request; bootstrap responses are cached for 30 seconds.
3. Hotspot, room, SEO and translation fields are JSON. They are editable in the CMS as structured JSON until the visual editors are added.
4. Unit status and price are the inventory source of truth. Status choices are Available, Reserved, Sold and Coming Soon.

## Roles

`npm run roles` provisions:

- **Content Editor** — project, tower, masterplan, amenity, unit type, floor plan, scene and transition content.
- **Sales & Inventory** — unit status/price, status history and enquiry handling.
- **Viewer** — read-only access.

Create user accounts in Settings → Users and assign the appropriate role. The bootstrap admin remains the only administrator until a real owner account is configured.

## Media

Directus local uploads are stored in `cms/uploads/`. The public frontend still uses paths under `public/media`; the CMS `MediaAsset` collection stores the same path/URL values. Uploading the full media library and switching the frontend to Directus file URLs is a later integration step.

## Provisioning notes

`scripts/provision.mjs` writes Directus metadata directly to `directus_collections`, `directus_fields` and `directus_relations`. It is idempotent for the managed content tables: it deletes and recreates their metadata each run.

Do not run `prisma migrate dev` against a database that already contains Directus tables. Prisma treats those tables as drift and may offer to reset the database. Generate migration SQL with a shadow database and apply it with `prisma migrate deploy` instead.

## Verification

```bash
# CMS API
curl -s http://127.0.0.1:8055/items/Project

# Public API (from the repository root)
npm run backend:dev
curl -s http://127.0.0.1:3000/v1/projects/makers-district/bootstrap
```

## Current limitations

- The master-plan, floor-plan and 360 hotspot fields are JSON editors, not visual drag-and-drop editors.
- Media files are not yet migrated into Directus storage.
- The public frontend reads from the API when `VITE_DATA_SOURCE=api`; `VITE_DATA_SOURCE=fixtures` keeps the offline/test path.
- Directus license/owner onboarding must be completed by the project owner.
