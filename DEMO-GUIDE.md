# Twin 360 — Delivery Report & CMS Guide

---

## 1. What the client is getting

| Requirement (from the technical assessment) | Pilot status |
|---|---|
| Global map with project locations and first navigation | **Done** — Mapbox globe, country badges, one pin per published project |
| Project master plan with building selection, hover states and clip transitions | **Done** — still image + looping video, pulsing tower markers while nothing is selected, hover/selection outlines, filter chips, frame-sequence transitions |
| Tower page with facts, residences and exterior amenities | **Done** — hero, facts, description, one button per residence of the tower, and one per amenity the tower or its project defines |
| Exterior 360° panoramas (pool deck, promenade) | **Done** — Photo Sphere Viewer, drag/zoom, hotspot markers |
| Apartment 360° tour with room navigation | **Done** — room list, plan hotspots, floor-plan modal, "views in room" thumbnails, and an optional per-scene default camera |
| Unit facts, areas, views | **Done** — read from the same record the CMS edits |
| Content editable without a code release | **Done** — built-in CMS: 14 content collections (rooms are their own records), media upload, users/roles, audit log. Video transitions are content too: add/edit/disable a clip and the journey follows |

---

## 2. Architecture

```
                Browser (desktop / laptop / meeting-room touchscreen)
                                    │
                    ┌───────────────┴────────────────┐
                    │                                │
        Public experience                    Content studio
        /  /abu-dhabi/:slug                  /admin/*
        /towers/:id  /units/:id/tour/:scene  CRUD, editors, media,
                    │                        users, roles, audit
                    └───────────────┬────────────────┘
                                    │  HTTPS + JSON (one API)
                                    ▼
                        Fastify 5 REST API  (Node 22)
                        ├─ /v1/...          public, cacheable reads
                        ├─ /v1/admin/...    cookie session + CSRF + RBAC
                        ├─ Zod validation, OpenAPI at /docs
                        └─ Prisma 6
                                    │
                    ┌───────────────┼──────────────────┐
                    ▼               ▼                  ▼
              PostgreSQL      Vercel Blob        (later: CRM,
              (Neon)          private store      Google Places, CDN)
              content +
              admin tables
```

### Components

| Layer | Technology | Why |
|---|---|---|
| UI | React 19 + TypeScript + Vite 8 | Same stack as the technical assessment; one language end to end |
| Styling | Tailwind CSS 4 | Design tokens; retheming later is content, not restructuring |
| Routing | React Router 7 | Deep links to towers, amenities, rooms, and CMS records |
| Globe / maps | Mapbox GL JS 3 | Globe projection, hosted styles, Arabic-capable labels, 3D fill-extrusion massing |
| 360° viewer | Photo Sphere Viewer 5 | Maintained, WebGL, touch, scene markers |
| Video | Native MP4 (H.264) | Three short clips do not justify a player dependency |
| API | Fastify 5 + Prisma 6 + PostgreSQL | One typed API for site and studio; Zod validation; OpenAPI |
| Media | Vercel Blob (private store) | Browser uploads straight to storage; API proxies private reads |
| Hosting | Vercel — two projects (`frontend`, `backend`) | Independent deploys from one repository |
| Tests | Vitest (19 unit), Playwright (18 journeys), Vitest on the API (11) | Guards the data contract and the whole journey |

### How content drives the screens

```
Country ─┬─ Project ─┬─ Masterplan (image / video / poster)
         │           ├─ Tower ─── Unit ─── Room ─── Scene (360° panorama + hotspots)
         │           ├─ Amenity ─────────── Scene (entered from the master plan or a tower)
         │           ├─ ViewFilter (master-plan filter chips)
         │           └─ TransitionClip (video transitions, optional tower / amenity scope)
         ├─ SiteSettings (languages, default project)
         └─ Enquiry (sales leads)

Unit ─── UnitStatusHistory (automatic status/price log)
MediaAsset (uploads) · AdminUser / AdminRole / AdminAuditLog
```

### Public routes

| Route | Screen |
|---|---|
| `/` | Globe: countries, then projects |
| `/abu-dhabi/:projectSlug` | Master plan (hover, select, filters, video loop; *Exterior views* buttons for the project-wide 360°s it can animate, shown before a tower is picked) |
| `/towers/:towerId` | Tower hero, facts, and one button per amenity (tower-specific, then project-wide) |
| `/towers/:towerId/amenities/:amenityId` | Exterior 360° scene inside a tower (breadcrumb keeps the tower) |
| `/abu-dhabi/:projectSlug/amenities/:amenityId` | Project-wide exterior 360° (breadcrumb: project → amenity, back to the master plan) |
| `/units/:unitId` | Apartment tour (first scene) |
| `/units/:unitId/tour/:sceneId` | Apartment tour at a specific scene |

### API surface

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/health` | Liveness + database check |
| GET | `/v1/countries` | Globe countries (with `unassigned` bucket) |
| GET | `/v1/projects` | Globe project list |
| GET | `/v1/projects/:slug/bootstrap` | Project, master plan, towers, amenities, filters |
| GET | `/v1/projects/:slug/towers` | Towers of a project |
| GET | `/v1/towers/:id` · `/v1/towers/:id/units` | Tower + unit inventory |
| GET | `/v1/units/:id` · `/v1/units/:id/tour` | Unit facts · ordered 360° scenes |
| GET | `/v1/amenities/:id` | Exterior amenity + scene |
| POST | `/v1/enquiries` | Store a sales enquiry (API only, no form yet) |
| GET | `/docs` · `/openapi.json` | Swagger UI and the OpenAPI document |

Admin API: `/v1/admin/{schema, auth/*, users, roles, audit, options/:model, media/*, :collection, :collection/:id, :collection/:id/publish|unpublish}`.

### Security

| Concern | How it is handled |
|---|---|
| Sign-in | Email + password (scrypt hashes), 12-hour session |
| Session | `HttpOnly` cookie, `SameSite=None; Secure` in production (site and API are different hosts), `Lax` locally |
| CSRF | Every write requires an `X-CSRF-Token` header tied to the session |
| Permissions | Read / write / delete per collection per role; Administrator bypasses; `UnitStatusHistory` is read-only for everyone |
| Uploads | Short-lived HMAC bearer token (10 min) exchanged from the session; the Blob SDK cannot send cookies |
| Audit | Every create, update, publish, delete and upload is stored with actor, entity and before/after |

---

## 3. CMS guide

> Creating content — Country → Project → Masterplan → Scene → Amenity → Tower → Unit — is covered

### 3.1 Signing in

| Step | Detail |
|---|---|
| URL | `/admin/login` |
| Credentials | `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` |
| Session | 12 hours; "Sign out" in the header ends it |
| Password change | `/admin/users` → your user → reset password |

### 3.2 Navigation

Collection URLs are lowercase: `/admin/unit`, `/admin/unit-status-history`, `/admin/tower`. Older
`/admin/Unit/...` links still resolve.

| Collection | URL | Controls on the public site |
|---|---|---|
| Country | `/admin/country` | Globe: country badge, ISO code, camera centre and zoom |
| Project | `/admin/project` | Globe pin, breadcrumb, project name and city |
| Tower | `/admin/tower` | Master-plan hotspot and outline, tower hero, facts, views, description |
| Unit | `/admin/unit` | Apartment facts, areas, views, floor-plan image, rooms and their 360° scenes |
| Unit Status History | `/admin/unit-status-history` | **Read-only** sales log, written automatically |
| Scene | `/admin/scene` | A 360° panorama: image, title, caption, hotspot markers |
| Amenity | `/admin/amenity` | Exterior amenity card and its 360° scene |
| Masterplan | `/admin/masterplan` | Master-plan render, looping video and poster |
| Transition Clip | `/admin/transition-clip` | Video transitions between views; scope each one to a tower and/or an exterior 360° |
| View Filter | `/admin/view-filter` | The filter chips on the master plan |
| Site Settings | `/admin/site-settings` | Languages, default project |
| Media Asset | `/admin/media-asset` | Uploaded files and their library entries |
| Enquiry | `/admin/enquiry` | Sales leads captured by the API |
| Users / Roles / Activity log | `/admin/users`, `/admin/roles`, `/admin/audit` | Administration |

> `Unit Type` and `Floor Plan` are intentionally not in the menu: the `Unit` record already carries
> the plan image, the rooms and the areas the site renders. The tables remain for a later phase.

### 3.3 Publishing

Every content record has **Published** (`Published ✓` in the form, plus a Publish/Unpublish button).
The public API only returns published records, so unpublishing is the "take it offline" switch — no
delete, no deploy. Draft records are still visible in the CMS.

### 3.4 Fields that behave differently

| Field | Behaviour |
|---|---|
| Status, Currency, Enquiry status | Dropdowns filled from the backend, so a value the site cannot handle is impossible |
| Price | Typed with thousands separators (`1,250,000`); stored as a number |
| Unit views | Chips from a fixed list (`Sea view`, `Partial sea view`, `Pool view`, `Heritage Museum view`) |
| Tower views | Chips from the **View Filter** records — the same values the master-plan filter bar matches |
| Unit scenes | Checkbox list of the Scene collection, by title |
| Images and videos | Media picker: type a path, **Upload file**, or pick from the **Library** |
| Id / Slug | Filled from the name while creating; locked afterwards because they appear in URLs |

### 3.5 Visual editors

| Editor | Where | How it works |
|---|---|---|
| 360° hotspots | Scene → Hotspots | Click the panorama to place a marker, give it a target scene and a label, drag to reposition |
| Master-plan outline | Tower → Overlay | **Redraw shape** then click the corners on the plan (Enter finishes, Esc cancels); or drag the existing shape; or paste an exported SVG path |
| Unit rooms | Unit → Rooms | Fill the **New room** card (label, short label, scenes), press **Place a room**, click the plan; or click the plan first and complete the details |
| Media | Any image field | Upload (200 MB max through Blob), or reuse an existing asset from the Library |

### 3.6 Users, roles and history

| Role | Rights |
|---|---|
| Administrator | Everything, including users, roles and the audit log |
| Content Editor | Read/write content; read-only enquiries |
| Sales & Inventory | Read everything; write Unit and Enquiry; read-only everything else |
| Viewer | Read-only |

The **Activity log** answers "what changed and who changed it". **Unit Status History** answers
"what did this unit sell for, and when" — it is written by the API whenever a status or price changes
and cannot be edited or deleted by anyone.

### 3.7 Common tasks

**Add a tower to a project**
1. `/admin/tower` → **New**.
2. Choose the project, enter name, code, floors, handover, description.
3. Upload the hero image.
4. In **Overlay**, press **Redraw shape** and click the building outline on the plan.
5. Tick **Published** → Save.

**Add a 360° room**
1. `/admin/scene` → **New**: id (e.g. `2bhk-14`), title, caption, and the panorama file.
2. Open `/admin/unit/unit-2br-1a-1504`, add the new scene under **Scenes**.
3. In **Rooms**, either add it to an existing room or place a new room on the plan.

**Change a price or availability**
1. `/admin/unit/<id>` → **Status** (dropdown) and/or **Price**.
2. Save — a row is appended to `/admin/unit-status-history` with your email and the previous value.

**Take something offline**
1. Open the record → **Unpublish** (or untick Published → Save). It disappears from the public API
   immediately; the record stays in the CMS.

**Replace a hero image**
1. Open the record → image field → **Upload file** → pick the new file.
2. Save. The old asset stays in the Library for reuse.

---


### Appendix — where things are

| Concern | File |
|---|---|
| Public application, routes | `frontend/src/app/App.tsx` |
| CMS shell and pages | `frontend/src/admin/` |
| Visual editors | `frontend/src/admin/editors/` |
| API client / data adapter | `frontend/src/lib/api.ts`, `frontend/src/lib/adminApi.ts` |
| API routes | `backend/src/app-factory.ts` (public), `backend/src/admin/routes.ts` (admin) |
| Media and uploads | `backend/src/admin/media.ts` |
| Admin schema published to the CMS | `backend/src/admin/catalog.ts` |
| Database model | `backend/prisma/schema.prisma` |
| CMS documentation | [CONTENT-GUIDE.md](./CONTENT-GUIDE.md) |

---

## Master plan

The plan is the page: there is no project card. While nothing is selected each tower carries the brand
site's "tap one of these" marker (soft ring, two staggered pulses, bright core — `TowerPing` in
`features/masterplan/MasterPlanStage.tsx`), and once a tower is open the others drop back to quiet dots.

Amenities carry two extra fields: **group** (the sub-tab they appear under in the panel, e.g. `Promenade`)
and **hotspot** (`{ x, y }` in percent of the project aerial, plus an optional label). The
plan's pins belong to the amenities panel: collapsing its **Amenities** summary takes them off the plan
and expanding it puts them back (`amenitiesOpen` in `MasterPlanPage`). With a point, the amenity is
drawn as a labelled pin — clicking it plays the same masterplan → amenity clip as the panel's **View**
button — and its card is marked *On the plan*. Without one it stays panel-only.
Both are edited on the **Plan map** (`/admin/plan`, first entry under Content): pick the project, then
drag a tower footprint or an amenity pin on the aerial. Towers draw **what the public stage draws** —
the authored overlay when a tower has one, its hotspot polygon otherwise — so the editor and the site
never disagree about a building's shape. An amenity without a point lists a **Place** action: click it,
then click the plan, and the point is saved at that spot; **Remove point** takes it back off. Dropping writes to the record that owns the
coordinate — `Tower.hotspot` / `Amenity.hotspot` — so nothing is duplicated onto the project and the
panel and the plan can never disagree. The side column lists every tower and point; selecting an amenity
lets you edit its **label** and **group** there, then *Save point*. Every drop saves on its own (the
notice at the top confirms), so there is no separate publish step for a coordinate.

The left column is `lg:w-[288px]` from `top-20` (level with the nav) and holds the amenities accordion,
which stays put while a tower is open. Selecting a tower floats its card — **300 px wide** — in the slot
between that column and the tower, so the reading order is `(panel) (card) (tower)`, with the reference's
white pointer on the card's right edge facing the tower. Clearances: 22 px to the tower footprint, a few
px to the panel column. When the window is too narrow for that slot the card crosses to the tower's
right instead of covering the panel or the tower. `MasterPlanStage` reports the tower's screen position (`onAnchor`), and
the card follows the zoom/pan animation instead of jumping at the end of it. On a phone the card stays
inside the bottom sheet — a floating card beside a marker would cover the plan it points at. A
screen-reader `<h1>` keeps the page titled when no tower is open.

## Transitions

A journey between screens plays a **pre-rendered frame sequence**, the same model as the brand site:
`public/media/transitions/<clip>-frames/001.webp …` plus a `manifest.json` (`width`, `height`, `fps`,
`count`). A clip split in the CMS carries the same manifest on the record instead
(`framesManifest`, with the frame URLs), so nothing has to sit in a numbered folder. The player fetches
the frames in order while the visitor is still on the plan (hover, or selecting a tower), decodes them
a few ahead with `createImageBitmap`, and paints them on a canvas at the manifest's fps. Nothing seeks,
so nothing stalls; a frame that arrives late holds the last painted one instead of skipping.

- `npm run media -- --frames-only` regenerates the sequences from the encoded clips (1280 wide, WebP).
  `npm run media` does it as part of a full rebuild.
- **Timing is baked into the manifest.** The supplied clips run ~5 s. They are sampled at 15 fps and
  played back at 30 fps, so the move finishes in **~2.5 s** like the brand site, with one frame per
  display tick instead of two cheap redraws of the same bitmap — and half the assets (~20 MB of
  sequences instead of ~33 MB). Both numbers live at the top of `buildFrames()` in
  `scripts/build-media.mjs`: `FRAME_SAMPLE_FPS` and `FRAME_PLAYBACK_FPS`. `count / fps` is the real
  duration of the move.
- To retime without touching the assets, set `VITE_TRANSITION_SPEED` (e.g. `1.5` for a 1.7 s move,
  `0.75` for 3.3 s). The player scales the playback rate by it, grows its decode buffer to keep the
  same lead time, and the video fallback sets the same `playbackRate`.
- **One film per move.** A journey looks for a clip in its own direction first; if the CMS only has the
  other direction, that clip is played **backwards** (`resolveJourneyClip` in `lib/transitionClips.ts`).
  Author "Master plan → tower" and leaving the tower animates too — no second clip, no second encoding.
  The cover still is the clip's last frame, so the handoff is exact.
- An explicit reverse clip still wins when one is authored (`<clip>-reverse`, the seeded rows), and its
  frames are the forward sequence played backwards — there is no second sequence on disk. A backwards
  move with no frames falls back to a plain navigation rather than playing a forward video wrong.
- The player starts on the **first two frames**, not on a full buffer: the poster is already on screen,
  so anything it waits for is a moment where the click looks ignored (measured 850 ms with an 8-frame
  head plus a "main thread is quiet" gate; 95 ms without). It never advances more than two frames per
  paint, so a blocked main thread stretches the move instead of making it jump.
  Heavy destination work waits for the move — the 360° viewer builds its WebGL scene only after
  `html[data-transition-active]` clears (`whenTransitionIdle` in `lib/transitionState.ts`), because that
  build alone stalls the main thread for ~150 ms.
- **Uploading a clip in the CMS stores frames, never the video.** Pick a video in a transition clip's
  `Video Base` field and the admin decodes it in the browser first (`src/admin/frameSplit.ts`: 15 fps
  sampled, 30 fps playback, 1280 wide WebP), uploads the frames with the rest of the media, and writes
  the manifest into the clip's `framesManifest` column. The video file itself is **not** uploaded — the
  split happens before anything is stored, so a failed split leaves no dead clip: nothing is saved and
  the editor is told why. `Video Base` stays empty for such a clip; the frames are the clip.
- **Clip preview.** Nothing plays on open — the editor shows the still and a "Press play to preview"
  hint. The clip editor plays the manifest with the site's own player at the site's speed, forward
  *and* reversed — the reverse leg is what a return journey plays, so it is checked before
  saving. The still the move opens on is filled in from the first frame. It reads the manifest as an
  object or as the JSON string being typed, so editing the raw field does not blank the preview.
- **Frame size follows the clip.** A split renders at the video's own width, never upscaled and never
  wider than **1920** — a 1080p upload gives 1920×1080 frames, a 720p one gives 1280×720, an 8K master
  is pulled down to 1080p. Budget ≈ **8 MB per clip at 1280** and ≈ **15 MB at 1920** (76 frames, q0.7).
  The player caps its decode buffer by pixels, not frame count (48 MB ⇒ ~12 frames at 720p, ~5 at
  1080p), so measured pacing is identical at both sizes: 76 frames in 2.52 s, p95 34 ms, one late frame.
- **Frames are not library assets.** A split writes the frames to storage and keeps their URLs in the
  clip's manifest; no `MediaAsset` row is created, because 76 frames per clip bury the picker. The
  library hides any `…-frames-NNN-…` rows left over from earlier splits, and
  `npm run media:prune-frames` (in `backend/`) reports them — add `-- --apply` to delete them. Deleting
  the rows is safe: the frames stay in the store and the API proxy serves them by pathname.
- A clip with no sequence (an older upload, or a split that failed) still plays as video, so the CMS
  keeps working with plain uploads. Bundled clips are split by `npm run media` into `<base>-frames/`.
- **Storage details that bite.** The frames land wherever media already goes: with a private Blob store
  their URLs are `/v1/media/blob/…` paths, so `lib/api.ts` prefixes the API host when the bundle is
  read, and the admin preview does the same. The `framesManifest` column comes from
  `prisma/migrations/20261208231000_transition_clip_frames` — on any environment that has not run
  `prisma migrate deploy`, the field is dropped from saves **without an error**.
- The screen behind the move must be ready before the cover lifts. Project data is cached per project
  in `lib/projectData.tsx`, so moving plan → tower → unit re-uses the bundle instead of re-fetching it
  and flashing a full-screen "Loading project" behind (and then after) the transition.

The transition logs why it started, played and stopped. In development it is always on; on a built site
enable it once and reload:

```js
localStorage.setItem('transition-debug', '1')   // '0' turns it off again
```

Reproduce the click that looks wrong and copy every line that starts with `[transition]`:

| Reason in `finish` | Meaning |
|---|---|
| `ended` | The clip played to the end — normal |
| `stalled-freeze` | The video fallback really stopped advancing for 3 s |
| `never-started` | Nothing was playable 4.5 s after the click |
| `safety-timeout` | Backstop (clip duration + 0.8 s, max 10 s) |
| `video-error` | The browser rejected the video fallback — check the `code`/`message` in the log |
| `skip` | Someone pressed Skip |
| `unusable-base` | `Video Base` holds an image (e.g. a `.webp` poster), so the clip was replaced by an instant navigation — fix the clip in the CMS |
| `skip-no-picture` | The poster and clip both took over 2.5 s, so the visitor was moved on without the video (slow link) |
| `cover-shown` | The transition cover went up; `mode` is `frames` or `video` |

While the first frame is loading, the screen being left dims and softens
(`html[data-transition-pending] #root` in `index.css`, 220 ms) so the tap always has an answer,
however fast the clip arrives.

`start` also prints `skipped: true` when the OS asks for reduced motion or the network reports Save-Data —
in that case no clip plays on purpose. `dev: false` in the `start` line means the browser is running a
deployed build, so a local fix may simply not be in it yet.
