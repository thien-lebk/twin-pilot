# Twin 360 — Real Estate Interactive Experience (Pilot)

A client-only React pilot that demonstrates the four-step experience:

**Master plan → Tower selection → Exterior amenities → 360° virtual tour**

The app uses the supplied IMKAN/The Artery renders, floor plans, transition videos and 360° panoramas. Content lives in typed local data files; there is no backend, authentication, database or CMS.

---

## Quick start

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

The generated web media is already included in `public/media/`. The original 1.4 GB `Assets/` folder is not required to run the app, only to rebuild the media.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and build to `dist/`. |
| `npm run preview` | Serve the production build. |
| `npm run lint` | Run oxlint over `src/`. |
| `npm test` | Run Vitest data-integrity tests. |
| `npm run test:e2e` | Run the Playwright journey tests against Chrome. |
| `npm run media` | Regenerate every web image/poster/video from `Assets/` (slow). |
| `node scripts/build-media.mjs --videos-only --force` | Regenerate only the transition videos and posters. |

---

## Why these technologies

| Layer | Choice | Reason |
|---|---|---|
| UI | React 19 + TypeScript | Matches the technical assessment and keeps the code free of runtime type drift. |
| Build | Vite 8 | Fast development, simple static deployment, easy code splitting. |
| Styling | Tailwind CSS 4 | Design tokens and responsive utilities without a separate CSS system. |
| Routing | React Router 7 | Deep links to towers, amenities and individual 360 scenes. |
| 360 viewer | Photo Sphere Viewer 5 | Actively maintained, WebGL, touch/zoom, markers and scene transitions. Marzipano is effectively unmaintained; Three.js would require rebuilding a viewer. |
| Video | Native MP4 playback | Three short clips do not justify a video player dependency. |
| Media | `sharp` + `ffmpeg-static` | Converts the 8K HEVC clips and 9000 px panoramas into web-ready derivatives. |

The world map, city map, Mapbox/Google Places, PostgreSQL, CMS, CRM, auth and analytics rows from the Excel assessment are production-platform concerns. They are deliberately out of scope for the pilot; the data layer is isolated so they can replace local JSON later.

---

## Routes

| Route | Experience |
|---|---|
| `/` | Master plan. Hover a tower before selection; once selected, only that tower stays highlighted. Filter by view and open the project/tower panel. Pixel District shows its external website link instead of an Explore tower button. |
| `/?tower=:towerId` | Master plan with a tower preselected (used when returning from a tower). |
| `/towers/:towerId` | Tower hero, tower facts and amenity rail. |
| `/towers/:towerId/amenities/:amenityId` | Exterior 360° scene (pool deck or promenade). |
| `/units/:unitId` | 2BHK unit tour, opening on the first scene. |
| `/units/:unitId/tour/:sceneId` | Deep link to a specific 360° room scene. |

Transitions are visual overlays. The destination route changes immediately, so Back, refresh and deep links work as expected.

---

## Project structure

```text
src/
├─ app/                  # App shell and route table
├─ components/
│  ├─ layout/            # Top navigation, logo
│  ├─ transitions/       # Video transition provider and overlay
│  └─ ui/                # Buttons, chips, modal, feedback, icons
├─ data/
│  ├─ project.ts         # Project facts and view filters
│  ├─ towers.ts          # Tower records + master-plan hotspot polygons/overlays
│  ├─ masterPlanPaths.ts # Reference SVG building outlines for the two mapped towers
│  ├─ scenes.ts          # Exterior/interior panorama scenes, hotspots, amenities
│  ├─ unit.ts            # Unit facts, room groups and floor-plan hotspots
│  └─ types.ts           # Shared data types
├─ features/
│  ├─ masterplan/        # Stage, building panel and filter bar
│  ├─ tower/             # Tower hero, panel and amenity rail
│  ├─ amenities/         # Exterior 360 page and sidebar
│  ├─ unit/              # Unit panel, floor-plan modal, Unit Navigator and how-to hint
│  └─ tour/              # Photo Sphere Viewer wrapper and controls
├─ lib/                  # Preloading, environment checks, storage
└─ test/                 # Data-integrity tests
scripts/
└─ build-media.mjs       # sharp + ffmpeg media pipeline
public/media/
├─ masterplan/           # 1920 + 3840 WebP + looping video
├─ towers/               # 1920 + 3840 WebP
├─ panoramas/            # 4096 + preview WebP
├─ floorplans/           # 2048 + thumbnail WebP
├─ cards/                # Amenity card crops
├─ transitions/          # 1080p + 720p H.264 MP4, including the reverse tower → master clip
└─ posters/              # First-frame WebP posters
```

---

## Adding or changing content

### Add a tower

1. Add a `Tower` entry in `src/data/towers.ts`.
2. Set `hotspot` to polygon points in **normalized coordinates** (`0–1`) on the master plan. A quick way to calibrate is to open the app and compare the polygon with the rendered building.
3. Point `heroImage` at a derivative (reuse `/media/towers/tower-view-3840.webp` until a new render is supplied).
4. Add unit IDs if the tower has an interior tour.
5. Add view tags (`sea`, `pool`, `partial-sea`, `heritage`) to make it respond to the filter chips.
6. If the tower has no 3D experience, set `websiteUrl`. The panel then shows the external link and a **Visit website** button instead of **Explore tower**, and `/towers/:id` redirects back to the master plan.

### Add an exterior amenity

1. Generate the panorama derivative with the media script (or place a 2:1 equirectangular WebP in `public/media/panoramas`).
2. Add a `Scene` to `exteriorScenes` in `src/data/scenes.ts`.
3. Add an `Amenity` entry that points at the scene and a card thumbnail.
4. Add scene hotspots to link it to the other exterior scenes.
5. If it needs its own video transition, add the source clip to `scripts/build-media.mjs`, run the media script, and call `play(...)` from the tower/master-plan page. Reverse clips are generated with `buildReverseVideo`; the tower back action uses `master-to-tower-reverse`.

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

The transition source is 8K HEVC at roughly 500 Mbps with no audio; browsers cannot be expected to play it. `scripts/build-media.mjs` uses `ffmpeg-static` with H.264, `yuv420p`, `+faststart` and no audio track. The overlay paints the cached poster frame beneath the video and fades the video in only after it can play, so the first frame is never black.

Current `public/media` total: **~57 MB**. The initial route loads roughly **95 KB gzip of app JS**; the Photo Sphere Viewer chunk (~181 KB gzip) is lazy-loaded only when a 360 page opens. The master-plan page shows the still image first, then fades in the looping video once it can play; reduced-motion and save-data visitors keep the image.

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

- 10 data-integrity tests verify IDs, asset existence, unit/room consistency, hotspot targets, overlay bounds and transition/master-plan video files.
- 10 Playwright tests cover the complete desktop journey, reduced-motion behavior, hidden-by-default transition controls, the reverse tower → master transition, the mobile master-plan sheet, full-bleed master-plan framing, the looping master-plan video + reference hover outline, selected-only tower hover, the Pixel District website link, and the maximum-zoom Unit Navigator.
- Playwright uses the installed Google Chrome via `channel: 'chrome'`. If Chrome is unavailable, change `playwright.config.ts` to a bundled browser and run `npx playwright install chromium`.

Manual checks completed during development: desktop 1440 × 900 and 1920 × 1080, mobile 390 × 844, direct deep links, browser Back, no horizontal overflow, no console errors, and no failed media requests.

---

## Deployment

```bash
npm run build
```

Serve `dist/` with an SPA fallback to `index.html` for routes such as `/towers/sunstone`. Ensure the host supports HTTP range requests for MP4 delivery, and cache hashed `dist/assets/*` aggressively while keeping `public/media/*` on a stable, cacheable path.

For a production launch, move `public/media` to object storage/CDN and update the paths in `src/data` and the `media` helpers. The local pipeline is intentionally simple for the pilot.

---

## Known limitations and placeholders

These are deliberate, documented gaps rather than hidden assumptions:

1. **Tower inventory.** The design states 5 towers, 612 available units and a 2027 handover. Only “Sunstone” and “Pixel District” are evidenced. Towers 03–05 use placeholder names/floor counts and “On request” availability. Replace them in `src/data/towers.ts`.
2. **Master-plan hotspots.** Sunstone and Pixel District use the two reference SVG outlines that included parent coordinates (assuming a 3840 × 2160 overlay space). The third supplied outline had no parent x/y/viewBox and is kept in `src/data/masterPlanPaths.ts` for positioning. Towers 03–05 remain best-effort polygons and need calibration.
3. **Interior room mapping.** The 13 renders were unlabeled. The mapping in `src/data/scenes.ts` follows the proposed Appendix A in `PLAN.md` (living, kitchen/dining, master, bedroom 2, lobby, bathrooms) and should be confirmed by the client.
4. **Mini Golf Course.** The design lists it as an exterior amenity, but no asset was supplied, so it is omitted.
5. **Brochure.** No brochure PDF was supplied; the download action is omitted.
6. **Furnished floor plan.** The two supplied plans are the same drawing in two orientations. There is no furnished variant, so the toggle is omitted.
7. **Balcony / laundry / maid’s room.** These rooms appear on the floor plan but have no supplied render. They are shown as plan context in the floor-plan modal but are not navigable scenes.
8. **Brand assets.** No SVG logo or font files were supplied. The wordmark uses styled type and the body uses Inter; replace both when the brand assets arrive.
9. **Unit identity.** The design shows Unit 1504 in the information panel and Unit 1404 in the top bar. The pilot uses **Unit 1504** consistently.
10. **No backend.** Favourites, register-interest submission, CRM, analytics, auth and admin are intentionally out of scope.
11. **Master-plan zoom/pan.** The stage fills the viewport with a 16:9 cover crop that matches the transition-video framing, plus hover/selection, a looping video and pulsing tower markers; geographic zoom/pan is a next-step enhancement.
12. **Aesthetic sign-off.** The implementation follows the PDF and OCR-extracted layout/text, but final visual fidelity should be reviewed against the Figma source.

See [SUMMARY.md](./SUMMARY.md) for the implemented feature list, technical decisions and verification results, and [PLAN.md](./PLAN.md) for the original architecture plan and decision log.

---

## Asset credits

All renders, panoramas, floor plans and transition videos are client-supplied materials for The Artery / IMKAN. They are used only for this pilot.
