# Twin 360 backend

The first backend vertical slice for the IMKAN pilot. It exposes a typed, read-only project discovery API and stores sales enquiries in PostgreSQL. The same database is edited through the Directus CMS in [`cms/`](../cms/README.md).

The public Vite application reads project content from this API when `VITE_DATA_SOURCE=api`; it can still switch to local fixtures with `VITE_DATA_SOURCE=fixtures`.

## Stack

- Node.js + TypeScript
- Fastify 5
- Zod validation
- Prisma ORM
- PostgreSQL
- OpenAPI / Swagger UI

## Local setup

Start PostgreSQL, create a database, then:

```bash
cd backend
docker compose up -d db
cp .env.example .env
# The example DATABASE_URL points at localhost:5432/twin360.
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

If PostgreSQL already runs elsewhere, update `DATABASE_URL` and skip the Docker command.

The API runs at `http://127.0.0.1:8787`.

Swagger UI is available at [`http://127.0.0.1:8787/docs`](http://127.0.0.1:8787/docs), and the generated OpenAPI document is at [`http://127.0.0.1:8787/openapi.json`](http://127.0.0.1:8787/openapi.json).

## Environment

```env
PORT=8787
HOST=127.0.0.1
DATABASE_URL=postgresql://postgres@localhost:5432/twin360?schema=public
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
MEDIA_BASE_URL=
```

`MEDIA_BASE_URL` is optional. Leave it empty while media is served from the Vite `public/media` folder. Set it to the CDN origin when media moves to object storage.

## Vercel deployment

Deploy the Fastify app as a Vercel Node function using `src/app.ts` (or its compiled `dist/app.js`) as the function entry. Do **not** point the function at `src/server.ts`: that file calls `app.listen()` and is only for the local/container server.

`src/app.ts` now has a default export that adapts the raw Vercel/Lambda request and response into the same Fastify instance used by the local server. `buildApp` remains a named export for tests and local development.

Required Vercel environment variables:

- `DATABASE_URL` — PostgreSQL connection string with `sslmode=require`; use `pgbouncer=true` for Neon pooled connections.
- `CORS_ORIGIN` — the deployed frontend origin, comma-separated if there are several.
- `MEDIA_BASE_URL` — optional CDN origin for media.

Build command: `npm run build`. The `postinstall` script runs `prisma generate`, so the generated client and engine are available to the function. The default handler keeps one Fastify instance warm across invocations.

After changing the function entry or this handler, redeploy the function. The Lambda error `The default export must be a function or server` means the selected entry module did not expose a default handler; it was previously `src/app.js`, which now exports one.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/v1/health` | Database health |
| `GET` | `/v1/projects` | Projects for the globe |
| `GET` | `/v1/projects/:slug/bootstrap?lang=en` | Project, master plan, towers, amenities and filters |
| `GET` | `/v1/projects/:slug/towers` | Project towers |
| `GET` | `/v1/towers/:id` | Tower and project |
| `GET` | `/v1/towers/:id/units` | Units, with optional `status`, `view`, `type` and `floor` filters |
| `GET` | `/v1/units/:id` | Unit, tower and project |
| `GET` | `/v1/units/:id/tour` | Unit and ordered 360 scenes |
| `GET` | `/v1/amenities/:id` | Amenity and scene |
| `POST` | `/v1/enquiries` | Store a sales enquiry |

The enquiry endpoint is rate-limited to five requests per minute per client and validates consent, name and at least one contact method.

## Database schema

The Prisma schema is in [`prisma/schema.prisma`](./prisma/schema.prisma). It includes:

- projects and master plans
- towers and unit inventory
- unit types and floor plans
- unit status history
- 360 scenes and hotspots
- amenities
- transition clips and view filters
- site settings, SEO and translations
- media metadata
- sales enquiries

The seed script imports the current typed fixture data from `src/data` so the API starts from exactly the pilot content:

```bash
npm run db:seed
```

## Validation

```bash
npm run build
npm test
```

The API tests use the configured PostgreSQL database and cover health, bootstrap, unit tours, enquiry validation/storage and OpenAPI. They allow a longer timeout because the pilot database may be remote.

## Frontend connection

The Vite app uses the typed adapter in [`src/lib/api.ts`](../src/lib/api.ts):

```env
VITE_API_URL=http://127.0.0.1:8787
VITE_DATA_SOURCE=api
```

It loads the project bootstrap for the master plan, the tower/unit endpoints for the tower page, the amenity endpoint for 360 exterior scenes and the unit-tour endpoint for interior scenes. `VITE_DATA_SOURCE=fixtures` keeps the local fixture path for tests.

Keep `VITE_DATA_SOURCE=fixtures` as the offline/test fallback. The adapter should map API responses into the existing `Project`, `Tower`, `Unit`, `Scene` and `Amenity` types so the current components and routes remain unchanged.

## Not included yet

This slice intentionally does not include:

- CMS/admin authentication and editorial screens
- CRM import and price workflows
- media upload and image/video transcoding
- CDN purge and production caching policy
- Azure deployment and monitoring

Those map to phases 3–5 in [`backend.md`](../backend.md).
