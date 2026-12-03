# Twin 360 — Real Estate Interactive Experience (Pilot)

A React pilot with a Fastify/PostgreSQL API and a built-in content studio that demonstrates the project discovery and four-step experience:

**Mapbox globe → Master plan → Tower selection → Exterior amenities → 360° virtual tour**

The app uses the supplied IMKAN/The Artery renders, floor plans, transition videos and 360° panoramas. Project, tower, amenity and 360 content is read from the PostgreSQL/Fastify API in [`backend/`](backend/README.md) and edited through the CMS at `/admin` (see [`cms.md`](cms.md)). The typed fixtures remain available for offline development and the Playwright suite.

---

## Quick start

Requirements: Node.js 22+ and npm.

The repository holds two packages: [`frontend/`](frontend) (the React app and its CMS) and
[`backend/`](backend) (the Fastify API). All commands below run from the repository root, which
delegates to the matching package.

```bash
npm run install:all          # installs the frontend/ and backend/ dependencies

cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env
# add a public Mapbox token to frontend/.env and DATABASE_URL to backend/.env

# terminal 1: API
npm run backend:dev

# terminal 2: frontend
npm run dev
```

Open `http://localhost:5173`. The root route is the Mapbox globe. The globe project list and all project routes load their content from the API at `VITE_API_URL` (default `http://localhost:8787`, matching the dev-server host so the admin session cookie is sent). Set `VITE_DATA_SOURCE=fixtures` to run without the backend. Without `VITE_MAPBOX_ACCESS_TOKEN` the globe shows a configuration fallback with a direct link to the project experience.

### Content source

```env
VITE_API_URL=http://localhost:8787
VITE_DATA_SOURCE=api
```

`api` loads project, tower, amenity and tour data from Fastify. `fixtures` keeps the original local content modules and is used by Playwright. `VITE_API_URL` is a public base URL; the API must allow the frontend origin through `CORS_ORIGIN`.

The generated web media is already included in `frontend/public/media/`. The original 1.4 GB `Assets/` folder is not required to run the app, only to rebuild the media.

### Scripts

Every command runs from the repository root and delegates to `frontend/` or `backend/`.

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and build to `frontend/dist/`. |
| `npm run install:all` | Install the frontend and backend dependencies. |
| `npm run preview` | Serve the production build. |
| `npm run lint` | Run oxlint over `frontend/src`. |
| `npm test` | Run Vitest data-integrity tests. |
| `npm run test:e2e` | Run the Playwright journey tests against Chrome. |
| `npm run backend:dev` | Start the Fastify API on `http://127.0.0.1:8787`. |
| `npm run backend:db:seed` | Seed PostgreSQL from the current typed fixture data. |
| `npm run backend:db:seed-admin` | Create the CMS roles and the first administrator from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. |
| `npm run backend:db:deploy` | Apply pending Prisma migrations to the database in `backend/.env`. |
| `npm run backend:test` | Run the backend API tests. |
| `npm run backend:build` | Type-check the backend. |
| `npm run cms:dev` | Start the legacy Directus admin on `http://127.0.0.1:8055` (no longer required). |
| `npm run cms:bootstrap` | Bootstrap Directus against the database (legacy). |
| `npm run cms:provision` | Register the Prisma content tables as Directus collections (legacy). |
| `npm run cms:roles` | Create the Directus roles (legacy). |
| `npm run media` | Regenerate every web image/poster/video from `Assets/` (slow). |
| `node frontend/scripts/build-media.mjs --videos-only --force` | Regenerate only the transition videos and posters. |

---

## Why these technologies

| Layer | Choice | Reason |
|---|---|---|
| UI | React 19 + TypeScript | Matches the technical assessment and keeps the code free of runtime type drift. |
| Build | Vite 8 | Fast development, simple static deployment, easy code splitting. |
| Styling | Tailwind CSS 4 | Design tokens and responsive utilities without a separate CSS system. |
| Routing | React Router 7 | Deep links to towers, amenities and individual 360 scenes. |
| Globe/map | Mapbox GL JS 3 | Native globe projection, smooth camera flights, 3D fill-extrusion layers and a hosted satellite style. Country/project markers are drawn from the CMS records. |
| 360 viewer | Photo Sphere Viewer 5 | Actively maintained, WebGL, touch/zoom, markers and scene transitions. Marzipano is effectively unmaintained; Three.js would require rebuilding a viewer. |
| Video | Native MP4 playback | Three short clips do not justify a video player dependency. |
| Media | `sharp` + `ffmpeg-static` | Converts the 8K HEVC clips and 9000 px panoramas into web-ready derivatives. |
| Backend | Fastify + Prisma + PostgreSQL | One TypeScript API with Zod validation and OpenAPI; the first read-only vertical slice is in `backend/`. |
| CMS | Built-in content studio (`/admin`) | The admin lives in the same React app so editors review content in the real UI. Fastify serves the CMS API, session cookies, RBAC and audit log; content writes go straight to the same tables the public site reads. |
| Media | Media library with upload | Uploaded images and short clips are stored with their metadata and served by the API; design media stays in `frontend/public/media`. |

The globe and Abu Dhabi project discovery are implemented in the pilot. The backend API, PostgreSQL schema, seed, enquiry endpoint and content studio (visual 360 / master plan / floor-plan editors, media uploads, users, roles, activity log) are implemented. City-map overlays, Google Places search/filters, CRM and analytics remain production-platform concerns.

---

## Routes

| Route | Experience |
|---|---|
| `/` | Mapbox globe landing page. Click the UAE flag to fly to the country, then pick a project from the list or its building marker. |
| `/:city/:projectSlug` | Project experience. The slug selects which project's API payload is loaded (`/abu-dhabi/makers-district` by default). |
| `/abu-dhabi/makers-district?lang=en` | Project master plan. Hover a tower before selection; once selected, only that tower stays highlighted. Pixel District shows its external website link instead of an Explore tower button. |
| `/abu-dhabi/makers-district?lang=en&tower=:towerId` | Project master plan with a tower preselected. |
| `/towers/:towerId?lang=en` | Tower hero, tower facts and amenity rail. |
| `/towers/:towerId/amenities/:amenityId?lang=en` | Exterior 360° scene (pool deck or promenade). |
| `/units/:unitId/tour/:sceneId?lang=en` | Deep link to a specific 360° room scene. |

Transitions are visual overlays. The destination route changes immediately, so Back, refresh and deep links work as expected.

---

## Project structure

```text
frontend/
├─ src/
│  ├─ app/               # App shell and route table
│  ├─ admin/             # Built-in content studio (/admin): pages, editors, media picker
│  ├─ components/
│  │  ├─ layout/         # Top navigation, logo
│  │  ├─ transitions/    # Video transition provider and overlay
│  │  └─ ui/             # Buttons, chips, modal, feedback, icons
│  ├─ data/
│  │  ├─ project.ts      # Project facts and view filters
│  │  ├─ towers.ts       # Tower records + master-plan hotspot polygons/overlays
│  │  ├─ masterPlanPaths.ts # Reference SVG building outlines for the two mapped towers
│  │  ├─ scenes.ts       # Exterior/interior panorama scenes, hotspots, amenities
│  │  ├─ unit.ts         # Unit facts, room groups and floor-plan hotspots
│  │  └─ types.ts        # Shared data types
│  ├─ features/
│  │  ├─ discovery/      # Mapbox globe, markers and project popup
│  │  ├─ masterplan/     # Stage, building panel and filter bar
│  │  ├─ tower/          # Tower hero, panel and amenity rail
│  │  ├─ amenities/      # Exterior 360 page and sidebar
│  │  ├─ unit/           # Unit panel, floor-plan modal, Unit Navigator and how-to hint
│  │  └─ tour/           # Photo Sphere Viewer wrapper and controls
│  ├─ lib/               # API adapter, admin client, data-source switch, loaders, routes
│  └─ test/              # Data-integrity tests
├─ scripts/
│  └─ build-media.mjs    # sharp + ffmpeg media pipeline
├─ public/media/
│  ├─ masterplan/        # 1920 + 3840 WebP + looping video
│  ├─ towers/            # 1920 + 3840 WebP
│  ├─ panoramas/         # 4096 + preview WebP
│  ├─ floorplans/        # 2048 + thumbnail WebP
│  ├─ cards/             # Amenity card crops
│  ├─ transitions/       # 1080p + 720p H.264 MP4, including the reverse tower → master clip
│  └─ posters/           # First-frame WebP posters
└─ tests/e2e/            # Playwright journey tests

backend/
├─ prisma/               # PostgreSQL schema, migrations and seed
├─ src/                  # Fastify API, serializers and schemas
└─ test/                 # API tests

cms/
├─ scripts/              # Directus provisioning and roles (legacy)
└─ uploads/              # Local Directus uploads (gitignored)
```

---

## Mapbox globe and project discovery

The root route is a full-screen Mapbox GL JS globe.

- **Token:** set `VITE_MAPBOX_ACCESS_TOKEN` in `frontend/.env`. Use a public token restricted to your local and deployed domains. It is a Vite client variable and will be present in the browser bundle; do not use a secret token. `.env` is ignored by git.
- **Style:** `mapbox://styles/mapbox/satellite-streets-v12` with `projection: 'globe'`.
- **Initial camera:** centred on the UAE at zoom `3.1`, showing roughly three quarters of the globe rather than the whole sphere.
- **Countries first:** `GET /v1/countries` returns every published `Country` with its projects nested, so the globe level 1 is a country map: a flag badge per country at the country's own `latitude`/`longitude`, labelled with its project count. Countries are managed in the CMS like any other content (`/admin/Country`), and each project points at one through `Project.countryId`. Fixture mode falls back to the single UAE entry in `discoveryData.ts`.
- **Country → project:** selecting a country moves the camera to frame its projects and reveals their pins; the country fill highlight follows the selected country's ISO code instead of a hardcoded one.
- **Projects come from the API:** each project is placed at its own `latitude`/`longitude` from the `Project` record. A project with no country yet is still shown as a standalone pin, so nothing silently disappears from the globe.
- **Project focus:** the final camera is closer at zoom `16.8`, pitch `58` and bearing `-24`, so the district massing reads as a built cluster rather than a distant block.
- **Project markers:** one building marker per project, shown from zoom `5.5`. The active project is highlighted, and clicking a marker or its 3D massing opens the React popup with **Explore Project**.
- **Project list:** with more than one published project the globe shows a project switcher along the bottom edge (name + city). Selecting one flies the camera there and opens its popup.
- **Breadcrumb:** the globe header trail is **Global projects → United Arab Emirates → &lt;project&gt;**. Each step is clickable, so users can return to the globe, re-fly to the UAE, or go straight back to the selected project marker. The project page header also starts with **Global projects**, linking back to `/`.
- **Project route:** `projectHref()` in `frontend/src/lib/projectRoutes.ts` builds `/abu-dhabi/<slug>?lang=en`, and the experience route is `/abu-dhabi/:projectSlug`, so each project loads its own `/v1/projects/:slug/bootstrap` payload. Pages use `useProjectHref()` so their internal links stay inside the project they were opened from.

The globe, map lifecycle, markers and layers live in `frontend/src/features/discovery/MapboxGlobe.tsx`; the page shell and fallback live in `GlobeLandingPage.tsx`; the popup is in `ProjectPopup.tsx`.

### Replace the placeholder 3D building

No Makers District GLB/GLTF model was supplied, so the current building is a **clearly isolated placeholder**: a white `fill-extrusion` district cluster made from podiums, seven towers, roof caps and a spire around the exact supplied coordinates. It is generated by `projectMassing()` in `frontend/src/features/discovery/discoveryData.ts`. The white massing is intentionally generic and covers more of the project block so the camera move reads at the closer zoom.

To replace it with the final architectural model:

1. Add the optimised `.glb` to `public/models/`.
2. Replace the `project-buildings` GeoJSON source and `fill-extrusion` layer in `addProjectMassing()` in `MapboxGlobe.tsx` with a Mapbox `model` layer (or a custom layer if the model needs more control).
3. Keep the marker at `makersDistrict.coordinates` and update its label/route in `discoveryData.ts`.
4. Keep the popup and `projectHref()` route unchanged.

This keeps the placeholder explicitly separate from the actual project marker and easy to swap.

---

## Adding or changing content

### Add a tower

1. Add a `Tower` entry in `frontend/src/data/towers.ts`.
2. Set `hotspot` to polygon points in **normalized coordinates** (`0–1`) on the master plan. A quick way to calibrate is to open the app and compare the polygon with the rendered building.
3. Point `heroImage` at a derivative (reuse `/media/towers/tower-view-3840.webp` until a new render is supplied).
4. Add unit IDs if the tower has an interior tour.
5. Add view tags (`sea`, `pool`, `partial-sea`, `heritage`) to make it respond to the filter chips.
6. If the tower has no 3D experience, set `websiteUrl`. The panel then shows the external link and a **Visit website** button instead of **Explore tower**, and `/towers/:id` redirects back to the master plan.

### Add an exterior amenity

1. Generate the panorama derivative with the media script (or place a 2:1 equirectangular WebP in `frontend/public/media/panoramas`).
2. Add a `Scene` to `exteriorScenes` in `frontend/src/data/scenes.ts`.
3. Add an `Amenity` entry that points at the scene and a card thumbnail.
4. Add scene hotspots to link it to the other exterior scenes.
5. If it needs its own video transition, add the source clip to `frontend/scripts/build-media.mjs`, run the media script, and call `play(...)` from the tower/master-plan page. Reverse clips are generated with `buildReverseVideo`; the tower back action uses `master-to-tower-reverse`.

### Add a room or 360 scene

1. Add the render derivative with a 2:1 equirectangular image.
2. Add a `Scene` with `roomId` in `interiorScenes`.
3. Add the scene ID to `unit2br.scenes` and to the matching room in `unit2br.rooms`.
4. Add the room's floor-plan hotspot in `unit.ts` (normalized `x`/`y`).
5. Add scene hotspots for the adjacent rooms. `yaw` is in **degrees**; keep it within roughly ±14° of the initial view so the marker stays visible on phones.
6. Run `npm test`; the data tests check that every scene, asset and hotspot target resolves.

### Change the master plan image or loop

Replace `Assets/Exterior Views/Master Plan View.jpg` and/or `Assets/Exterior Views/Master Plan View Video.mp4`, run `npm run media`, and update the hotspot polygons in `towers.ts`. The video is expected to be a subtle loop with a stable camera, so the hotspots remain aligned. The page keeps the still image as a fallback and poster.

---

## Media pipeline

The supplied media is very large:

| Source | Supplied | Shipped derivative |
|---|---|---|
| Master plan / tower | 7680 × 4320 JPEG, ~24 MB | 3840 + 1920 WebP, ~1.2–1.5 MB each |
| Master plan loop video | 1920 × 1080 H.264, 15 s, 4.1 MB | 1080p + 720p MP4 (4.1 MB / 0.84 MB) with poster fallback |
| Panoramas | 9000 × 4500 JPEG, ~20–30 MB | 4096 + preview WebP, ~0.4–1.1 MB each |
| Floor plan | 7017 × 9933 PNG, ~27 MB | 2048 + 1024 WebP, ~0.3 MB total |
| Transitions | 8K HEVC, ~300 MB each, 5.04 s | 1080p + 720p H.264, 2.4–7.6 MB each |

The transition source is 8K HEVC at roughly 500 Mbps with no audio; browsers cannot be expected to play it. `frontend/scripts/build-media.mjs` uses `ffmpeg-static` with H.264, `yuv420p`, `+faststart` and no audio track. The overlay paints the cached poster frame beneath the video and fades the video in only after it can play, so the first frame is never black.

Current `frontend/public/media` total: **~57 MB**. The initial route loads roughly **95 KB gzip of app JS**; the Photo Sphere Viewer chunk (~181 KB gzip) is lazy-loaded only when a 360 page opens. The master-plan page shows the still image first, then fades in the looping video once it can play; reduced-motion and save-data visitors keep the image.

---

## Responsive and accessibility behavior

- Desktop: master-plan panel on the left, amenity rail on the right, unit panel on the left.
- Phone: the master-plan panel is a collapsed bottom sheet; the unit panel collapses to a header; the amenity list becomes a horizontal strip.
- 360 controls are 44 px targets. PSV supports mouse drag, touch swipe, wheel/pinch zoom and fullscreen.
- Room views open at maximum zoom-out and include a Unit Navigator mini-map: room hotspots plus an indicative 72° field-of-view wedge driven by the camera yaw. It sits bottom-left beside the info panel on desktop and moves to the top-left on phones so it does not cover the bottom-sheet panel.
- `prefers-reduced-motion` skips video transitions and autorotate. `navigator.connection.saveData` also skips transitions.
- The 360 pages are keyboard reachable through the visible room tabs and floor-plan hotspots.
- Escape closes dialogs. Transition Skip and progress controls are opt-in using the `showSkip` and `showProgress` props on `TransitionProvider`; both are hidden by default.

---

## Testing and verification

```bash
npm run lint
npm test
npm run test:e2e
npm run build
```

- 12 data-integrity tests verify IDs, asset existence, unit/room consistency, hotspot targets, overlay bounds, the Makers District route/coordinates and white massing, and transition/master-plan video files.
- 13 Playwright tests cover the globe landing fallback, the globe → UAE → Makers District popup → project journey (when a token is configured), the clickable globe breadcrumb, direct project URL and browser Back, the complete desktop journey, reduced-motion behavior, hidden-by-default transition controls, the reverse tower → master transition, the mobile master-plan sheet, full-bleed master-plan framing, the looping master-plan video + reference hover outline, selected-only tower hover, the Pixel District website link, and the maximum-zoom Unit Navigator.
- Playwright uses the installed Google Chrome via `channel: 'chrome'`. If Chrome is unavailable, change `playwright.config.ts` to a bundled browser and run `npx playwright install chromium`.

Manual checks completed during development: desktop 1440 × 900 and 1920 × 1080, mobile 390 × 844, direct deep links, browser Back, no horizontal overflow, no console errors, and no failed media requests.

---

## Deployment

```bash
npm run build
```

Set `VITE_MAPBOX_ACCESS_TOKEN`, `VITE_API_URL` and `VITE_DATA_SOURCE=api` in the build environment, then serve `frontend/dist/` with an SPA fallback to `index.html` for routes such as `/admin/login`, `/abu-dhabi/makers-district` and `/towers/sunstone`; without it the host answers those deep links with its own 404. Ensure the host supports HTTP range requests for MP4 delivery, and cache hashed `frontend/dist/assets/*` aggressively while keeping `public/media/*` on a stable, cacheable path.

### Vercel

The frontend and the API are two Vercel projects that both deploy from this repository, the frontend with **Root Directory** `frontend` and the API with **Root Directory** `backend`.

- [`frontend/vercel.json`](frontend/vercel.json) rewrites every unmatched path to `/index.html`, so `/admin/login`, `/abu-dhabi/:projectSlug` and the other client routes survive a refresh or a direct link. Static files (`/assets/*`, `/media/*`) are still served by the filesystem first. If the frontend project's Root Directory is the repository root instead, move the same file there.
- Frontend environment: `VITE_MAPBOX_ACCESS_TOKEN`, `VITE_API_URL=https://<api-project>.vercel.app`, `VITE_DATA_SOURCE=api`.
- API build: [`backend/vercel.json`](backend/vercel.json) runs `npm run db:deploy && npm run build`, so the deployed schema matches the code. The script is invoked through npm because a bare `prisma` is not on the build's `PATH`.
- API environment: `DATABASE_URL`, `CORS_ORIGIN=https://twin-pilot.vercel.app` (the exact frontend origin, including any preview origin used for testing), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `BLOB_READ_WRITE_TOKEN`.
- The admin UI and the API are on different sites, so the session cookie is issued `Secure; SameSite=None` in production. Preview origins are not covered by `CORS_ORIGIN` unless you add them, and cross-site cookies require both hosts to be HTTPS.

The backend deploys to Vercel with Vercel's native Fastify integration. Vercel detects `backend/src/app.ts`, which creates the Fastify instance and calls `listen()`; `backend/src/server.ts` is only the local development server. See [`backend/README.md`](backend/README.md#vercel-deployment).

For a production launch, move `frontend/public/media` to object storage/CDN and update the paths in `frontend/src/data` and the `media` helpers. The local pipeline is intentionally simple for the pilot.

---

## Known limitations and placeholders

These are deliberate, documented gaps rather than hidden assumptions:

1. **Mapbox token.** The globe requires `VITE_MAPBOX_ACCESS_TOKEN`. Without it, the landing page shows a configuration fallback and a direct project link. Use a public, URL-restricted token; Vite exposes client variables in the bundle.
2. **3D building placeholder.** No Makers District GLB/GLTF was supplied. The current marker is a documented `fill-extrusion` massing at the exact coordinates. Replace it with the final model as described above.
3. **Tower inventory.** The design states 5 towers, 612 available units and a 2027 handover. Only “Sunstone” and “Pixel District” are evidenced. Towers 03–05 are commented out in `frontend/src/data/towers.ts` until their schedules are supplied.
4. **Master-plan hotspots.** Sunstone and Pixel District use the two reference SVG outlines that included parent coordinates (assuming a 3840 × 2160 overlay space). The third supplied outline had no parent x/y/viewBox and is kept in `frontend/src/data/masterPlanPaths.ts` for positioning.
5. **Interior room mapping.** The 13 renders were unlabeled. The mapping in `frontend/src/data/scenes.ts` groups them as living, kitchen/dining, master, bedroom 2, lobby and bathrooms, following the render order of the supplied tour, and should be confirmed by the client.
6. **Mini Golf Course.** The design lists it as an exterior amenity, but no asset was supplied, so it is omitted.
7. **Brochure.** No brochure PDF was supplied; the download action is omitted.
8. **Furnished floor plan.** The two supplied plans are the same drawing in two orientations. There is no furnished variant, so the toggle is omitted.
9. **Balcony / laundry / maid’s room.** These rooms appear on the floor plan but have no supplied render. They are shown as plan context in the floor-plan modal but are not navigable scenes.
10. **Brand assets.** No SVG logo or font files were supplied. The wordmark uses styled type and the body uses Inter; replace both when the brand assets arrive.
11. **Unit identity.** The design shows Unit 1504 in the information panel and Unit 1404 in the top bar. The pilot uses **Unit 1504** consistently.
12. **Backend, CMS and API adapter are a first slice.** The Fastify/Prisma/PostgreSQL API, seed, enquiry endpoint, built-in CMS (see [`cms.md`](cms.md)) and frontend API adapter are implemented. CRM, analytics and end-user auth are still pending.
13. **Master-plan zoom/pan.** The stage fills the viewport with a 16:9 cover crop that matches the transition-video framing, plus hover/selection, a looping video and pulsing tower markers; geographic zoom/pan is a next-step enhancement.
14. **Aesthetic sign-off.** The implementation follows the PDF and OCR-extracted layout/text, but final visual fidelity should be reviewed against the Figma source.

---

## Asset credits

All renders, panoramas, floor plans and transition videos are client-supplied materials for The Artery / IMKAN. They are used only for this pilot.
