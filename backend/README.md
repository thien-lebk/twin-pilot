# Twin 360 backend

The API for the IMKAN pilot: a typed project discovery API, the content CRUD endpoints behind the
built-in CMS, media uploads and sales enquiries, all on PostgreSQL. The content is edited in the
admin at `/admin` in the frontend app (see [`CONTENT-GUIDE.md`](../CONTENT-GUIDE.md)).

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

Swagger UI is available at [`http://127.0.0.1:8787/docs`](http://127.0.0.1:8787/docs), and the generated OpenAPI document is at [`http://127.0.0.1:8787/openapi.json`](http://127.0.0.1:8787/openapi.json). The docs page loads the Swagger UI browser bundle from unpkg, so the backend does not bundle `@fastify/static`; this avoids the Vercel CommonJS/ESM conflict with `content-disposition`.

## Environment

```env
PORT=8787
HOST=127.0.0.1
DATABASE_URL=postgresql://postgres@localhost:5432/twin360?schema=public
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
MEDIA_BASE_URL=
BLOB_READ_WRITE_TOKEN=
```

`MEDIA_BASE_URL` is optional. Leave it empty while media is served from the Vite `public/media` folder. Set it to the CDN origin when media moves to object storage.

## Vercel deployment

Vercel's native Fastify integration detects an entrypoint named `src/app.ts`, `src/index.ts` or `src/server.ts` and expects it to create the Fastify instance and call `listen()`. The project is structured as:

- `src/app-factory.ts` — route registration and the reusable `buildApp()` factory.
- `src/app.ts` — Vercel entrypoint: creates the Fastify instance directly, passes it to `buildApp({ instance })`, and calls `fastify.listen()` so Vercel's Fastify detection can identify it. Do not `await` this call: Vercel temporarily stubs `http.Server.listen()` during entrypoint import, so awaiting would block initialization.
- `src/server.ts` — local development server with signal handling.

Do not put the custom Lambda adapter back into `app-factory.ts`; native Vercel Fastify integration manages the HTTP lifecycle. The direct `import Fastify from 'fastify'`, the `Fastify()` instance and the non-awaited `fastify.listen()` in `src/app.ts` are intentional: Vercel's framework detection uses them to discover the entrypoint, and its runtime intercepts `listen()` to capture the server.

Required Vercel environment variables:

- `DATABASE_URL` — PostgreSQL connection string with `sslmode=require`; use `pgbouncer=true` for Neon pooled connections.
- `CORS_ORIGIN` — the deployed frontend origin, comma-separated if there are several.
- `MEDIA_BASE_URL` — optional CDN origin for media.
- `BLOB_ACCESS` — `public` or `private`, matching how the Blob store was created. A private store rejects public uploads and anonymous reads, so files are uploaded as `private` and served through `GET /v1/media/blob/<pathname>`.
- `BLOB_READ_WRITE_TOKEN` — **strongly recommended.** Without it, media uploads are stored in the
  database and capped at 6 MB, which does not survive Vercel's 4.5 MB function body limit in
  practice. With it, the admin uploads straight to Vercel Blob (up to 200 MB) and the API only
  records the metadata. Create a Blob store in the Vercel project and copy its read-write token.

Vercel settings:

- Framework Preset: **Fastify**
- Root Directory: **backend**
- Build Command: from [`vercel.json`](vercel.json) — `npm run db:deploy && npm run build`
- Output Directory: empty
- Install Command: default

`postinstall` runs `prisma generate`, so the generated client and engine are available to the
function, and the build command applies pending migrations before compiling. Migrations go through
`npm run db:deploy` rather than a bare `prisma`: Vercel runs `buildCommand` as a plain shell command,
so `node_modules/.bin` is not on `PATH` and the binary would exit 127. Every `DATABASE_URL`
the project deploys against must therefore be reachable from the build: a deploy fails rather than
shipping code newer than its schema. A `500 {"error":"Internal server error"}` on `/v1/projects`,
`/v1/towers/:id` or `/v1/units/:id` with `/v1/health` still reporting `database: up` means the
deployed `DATABASE_URL` points at a database without the current schema — check the variable before
reaching for a code change. After changing the entrypoint, commit and redeploy.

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
- unit types and floor plans (not exposed in the CMS; `Unit` carries the plan and rooms the app renders)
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

The Vite app in [`frontend/`](../frontend) uses the typed adapter in [`frontend/src/lib/api.ts`](../frontend/src/lib/api.ts):

```env
VITE_API_URL=http://localhost:8787
VITE_DATA_SOURCE=api
```

It loads the project bootstrap for the master plan, the tower/unit endpoints for the tower page, the amenity endpoint for 360 exterior scenes and the unit-tour endpoint for interior scenes. `VITE_DATA_SOURCE=fixtures` keeps the local fixture path for tests.

Keep `VITE_DATA_SOURCE=fixtures` as the offline/test fallback. The adapter should map API responses into the existing `Project`, `Tower`, `Unit`, `Scene` and `Amenity` types so the current components and routes remain unchanged.

## Not included yet

The API, the content CRUD routes, the CMS auth/permissions layer and media uploads are
implemented (see [`CONTENT-GUIDE.md`](../CONTENT-GUIDE.md)). This slice intentionally does not include:

- CRM import and price workflows
- CDN purge and production caching policy

Those remain production-platform concerns.
