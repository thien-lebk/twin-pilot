# Twin 360 — Pilot Implementation Plan

**Status:** Implemented (2026-12-02). See `SUMMARY.md` for the delivered feature set and verification results. This document is retained as the original plan and decision log.
**Prepared:** 2026-12-02
**Reviewed:** `promp.md`, all files under `Assets/`, the two `design/` screenshots, the 23-page `UI Design (Figma).pdf`, and the Excel technical assessment pasted into the prompt.

---

## 1. Executive summary

Build a client-only React + TypeScript single-page application that demonstrates the complete journey:

**Master Plan → Tower Selection → Exterior Amenities → 360° Virtual Tour**

The implementation will:

- Use the Excel-recommended stack: **React + TypeScript + Tailwind**, built with **Vite**.
- Render 360° scenes with **Photo Sphere Viewer 5** (the best-maintained, lowest-effort option that supports drag, touch, zoom, scene markers and scene transitions).
- Use the supplied **pre-rendered MP4 transitions** between views, compressed for the web.
- Keep all content in typed local JSON config. No backend, database, authentication or admin.
- Be structured so real API data, more towers, more amenities and more tour scenes can be added without re-architecting.
- Ship with a README and a short implementation summary, as requested.

No code will start until the blockers in section 3 and the questions in section 4 are resolved or explicitly deferred.

---

## 2. What the supplied material contains

### 2.1 Media inventory

| Asset | Dimensions | Size | Role | Observation |
|---|---:|---:|---|---|
| `Assets/Exterior Views/Master Plan View.jpg` | 7680 × 4320 | 24.5 MB | Step 1 master plan | Very large; needs web derivatives. |
| `Assets/Exterior Views/Tower View.jpg` | 7680 × 4320 | 23.3 MB | Step 2 tower hero | Very large; needs web derivatives. |
| `Assets/Exterior Views/Pool Amenity 360 View.jpg` | 9000 × 4500 | 30.3 MB | Step 3 pool panorama | Likely true 2:1 equirectangular; seam continuity is consistent. Verify in PSV. |
| `Assets/Exterior Views/Promenade View 360.jpg` | 9000 × 4500 | 19.1 MB | Step 3 promenade panorama | Likely true 2:1 equirectangular; seam continuity check passed. |
| `Assets/Exterior Views/Transition Videos/Master Plan to Tower View.mp4` | 7680 × 4320, HEVC, 24 fps, 5.04 s | 325.4 MB | Step 1 → 2 transition | 8K HEVC at ~541 Mbps, no audio. Not web-safe as-is. |
| `Assets/Exterior Views/Transition Videos/Tower View to Pool Amenity View.mp4` | 7680 × 4320, HEVC, 24 fps, 5.04 s | 290.3 MB | Step 2 → 3 transition | 8K HEVC at ~483 Mbps, no audio. Not web-safe as-is. |
| `Assets/Exterior Views/Transition Videos/Master Plan to Promenade View.mp4` | 7680 × 4320, HEVC, 24 fps, 5.04 s | 328.9 MB | Master plan → promenade transition | 8K HEVC at ~547 Mbps, no audio. Not web-safe as-is. |
| `Assets/Interior Virtual Tour/2BHK Virtual Tour Renders/2BHK_01…13.jpg` | 9000 × 4500 each | ~19–26 MB each | Step 4 interior panoramas | 13 unlabeled 2:1 equirectangular renders. |
| `Assets/Interior Virtual Tour/2BHK Unit Plan for Hotspots/2 BR Type 1A.png` | 7017 × 9933 | 27.1 MB | Unit floor plan | Portrait orientation. Text labels are readable. |
| `Assets/Interior Virtual Tour/2BHK Unit Plan for Hotspots/2 BR Type 1A D.png` | 9933 × 7017 | 15.2 MB | Unit floor plan | Same plan rotated 90° (landscape), not a furnished variant. |
| `UI Design (Figma).pdf` | 23 pages, 1600 × 983 pt | 81.6 MB | UI reference | Rasterised screens, not an editable Figma file. |
| `design/mastest plan with data.png` | 1928 × 1178 | 4.7 MB | Master plan reference | Full UI screenshot. |
| `design/master plan - towner select.png` | 1930 × 1176 | 4.6 MB | Selected-tower reference | Shows the left detail panel and “Enter project”. |

**Total supplied material: ~1.46 GB.** Originals will stay outside the shipped bundle; only compressed derivatives will be served.

### 2.2 Design screens (PDF page map)

| Pages | Screen | Relevance to pilot |
|---|---|---|
| 1–3 | World map, country/project hover | **Out of scope** (not one of the four steps). |
| 4 | City map with district/POI labels | **Out of scope**; confirms visual language only. |
| 5–6 | Project panel (“The Artery”, Al Reem Island, 5 towers, 612 available, handover 2027, Enter project) | Reference for the master-plan detail panel. |
| 7–10 | Tower/project detail (“Sunstone”, “Pixel District”, download brochure) | Reference for Step 2 tower view. |
| 11 | Master plan with bottom view filters (“Sea View”, “Partial Sea View”, “Pool View”, “Mini Golf Course”, “Heritage Museum”) and a selected building label | Core Step 1 reference. |
| 12–15 | Unit Finder (floors, bedrooms, corner unit) | **Out of scope** for the pilot. |
| 16 | Amenities sidebar: “Interior / Exterior”, “Pool Viewing”, “Mini Golf Course”, “Promenade” | Core Step 3 reference. |
| 17–21 | Unit Information + 360 apartment navigator + “How to Navigate” | Core Step 4 reference. |
| 22 | AI Unit Finder / similar units | **Out of scope** (optional “Similar units” card only). |
| 23 | Register Interest form | **Out of scope** (no backend/auth). |

### 2.3 Facts extracted from the design

- Brand accent red: approximately **`#B3121B`**.
- Dark UI base: approximately **`#232937`**.
- The unit shown is **2BR Type 1A**, “The Artery • Unit 1504”, floor **F15**, **2 bathrooms**, **2 parking**, saleable **95.73 m²**, balcony **31.23 m²**, total BUA **126.96 m²**, views “Sea View” and “Heritage Museum View”.
- The apartment navigator room tabs are **DINING, KITCHEN, MASTER, LIVING, LOBBY, BATH**, plus an “EXPLORE REAL BALCONY VIEW” action.
- The “How to Navigate” tutorial specifies **Swipe, Select, Scroll, Move Around, Move Up/Down**.
- Design inconsistency: the unit page’s left panel says **Unit 1504**, while the top bar says **Unit 1404**. This must be resolved before content is finalised.
- The design uses a brand font that is embedded as subset fonts (`F1`, `F2`, `F3`); the actual family cannot be identified from the PDF. No font files or SVG logo were supplied.

### 2.4 What is *not* in the supplied material

- No application source code.
- No reference application URL (the prompt says one will be provided).
- No Figma file, only rasterised PDF pages.
- No tower inventory (names, unit counts, availability by tower, view filters per tower).
- No master-plan hotspot polygons or coordinates.
- No labels mapping the 13 interior renders to rooms.
- No in-panorama hotspot yaw/pitch values or room adjacency graph.
- No “Mini Golf Course” image/panorama, although the design lists it as an exterior amenity.
- No brochure PDF, although the design has a “Download Brochure” action.
- No furnished floor-plan variant, although the design has a “Floor plan / Furnished” toggle.
- No SVG logo or brand font files.

---

## 3. Blockers and how I propose to handle them

| ID | Blocker | Impact | Proposed handling if no input |
|---|---|---|---|
| **B1** | Tower inventory and exact names/counts for the 5 towers are missing. The design states 5 towers, but only “Sunstone” and “Pixel District” appear in it. | The master plan cannot show truthful tower names/availability. | **Approved 2026-12-02:** use best-effort placeholders and draw configurable hotspots. Use “Sunstone” and “Pixel District” where evidenced, and `Tower 03–05` placeholders clearly marked in `README`. |
| **B2** | Master-plan building hotspot polygons are missing. | Hover/select cannot be guaranteed to align with the rendered buildings. | Draw normalized polygon hotspots over the 5 buildings in the supplied master plan and expose them in `src/data/towers.ts` for one-minute adjustment. Need client sign-off on the shapes. |
| **B3** | The 13 interior renders are unlabeled. | Room list and floor-plan navigation cannot be final. | Use the proposed mapping in Appendix A, based on image classification and the room list in the design. Client confirms or corrects. |
| **B4** | In-panorama hotspot positions are missing. | Directional arrows may point at walls. | Build the hotspot system with configurable `yaw`/`pitch`; use a first-pass layout; calibrate with the client in the browser. Alternatively ship room navigation via the floor plan and room tabs first, with in-scene markers as a second pass. |
| **B5** | “Mini Golf Course” amenity has no image/panorama. | Exterior amenity list would contain a dead item. | Omit it and document the gap, or show it disabled with “Asset pending”. Recommend omit for the pilot. |
| **B6** | No brochure PDF. | “Download Brochure” cannot work. | Omit the action for the pilot. |
| **B7** | Only two floor-plan images, and they are the same plan in two orientations. No furnished variant. | The design’s “Floor plan / Furnished” toggle cannot be truthful. | Ship a single “Floor plan” view; keep the toggle code-ready. |
| **B8** | Logo and brand fonts are not supplied as vectors. | Visual fidelity will be approximate. | Crop the IMKAN wordmark from the high-resolution PDF for the pilot and use a close grotesk (Inter/Manrope) with CSS variables so the real font can be dropped in later. Request SVG logo + font. |
| **B9** | The three transition videos are 8K HEVC, ~300 MB each, and need transcoding. | They cannot be shipped or played reliably as-is. | Install `ffmpeg` via Homebrew and generate 1080p/720p H.264 MP4s plus posters. If installation is not allowed, fall back to AVFoundation export. |
| **B10** | Design shows Unit 1504 in one place and Unit 1404 in another. | Confusing content. | Use **Unit 1504** consistently (matching the detailed info panel) unless corrected. |
| **B11** | Arabic/English toggle appears in every design, but the pilot scope is English content only. | Scope ambiguity. | Ship English only, with strings centralised for future Arabic. |
| **B12** | The design includes world map, city map, unit finder, favourites, register interest and “Ask AI”. | Scope creep. | Exclude all of them from the pilot; keep the visual language. |
| **B13** | I cannot visually inspect images in this environment (only programmatic checks). | Final aesthetic/marker calibration needs human eyes. | Use the design PDF, OCR, colour sampling and automated checks; ask for a short visual review of the running build before sign-off. |

> **If any blocker prevents a faithful implementation, I will not invent data silently. Placeholders will be explicit in the UI/config and listed in the README and final summary.**

---

## 4. Decisions needed before kickoff

1. **Tower data (B1/B2):** Can you provide the 5 tower names, per-tower availability and hotspot outlines — or approve placeholders and a best-effort hotspot pass over the supplied master plan?
2. **Room mapping (B3):** Can you confirm/correct the proposed render-to-room mapping in Appendix A? A simple list (“01 Living, 02 Living alt, 03 Kitchen…”) is enough.
3. **Missing amenity (B5):** Should “Mini Golf Course” be omitted, or will an asset be supplied?
4. **Video transcoding (B9):** May I install `ffmpeg` with Homebrew and generate compressed web versions of the three transitions?
5. **Brand assets (B8):** Can you supply the IMKAN logo as SVG and the brand font? If not, I will use a close substitute and document it.
6. **Language (B11):** Confirm English-only for the pilot, or ask for the AR/EN shell.
7. **Reference app (prompt):** The reference application URL was not included. Please share it if the navigation model should be mirrored more closely.
8. **Unit identity (B10):** Unit 1504 or Unit 1404?

If the answer to 1–4 is “use your best judgement for the pilot”, I can proceed without blocking, with the gaps documented.

### Decision log

| Date | Decision |
|---|---|
| 2026-12-02 | **D1 — Tower data:** use best-effort placeholders and configurable master-plan hotspots; only “Sunstone” and “Pixel District” are evidenced. |
| 2026-12-02 | **D2 — Room mapping:** use the proposed Appendix A mapping, corrected later if needed. |

---

## 5. Pilot scope

### In scope

- The four-step journey, fully connected.
- Master plan with hover, selection, detail panel and “Enter project”.
- Tower view with back navigation and amenity entry points.
- Exterior amenities: Pool View and Promenade 360°.
- 2BHK interior tour: floor plan, room list, 360° viewer, scene switching, hotspots.
- Pre-rendered video transitions between master plan, tower and pool/promenade.
- Responsive desktop/tablet/mobile layouts.
- Loading, empty and error states.
- Keyboard/touch accessibility pass.
- README + implementation summary.

### Out of scope (explicitly)

- Authentication, user accounts, favourites sync, register-interest submission.
- Backend, database, CMS, CRM, email, analytics.
- World map, city map, Mapbox, Google Places.
- Unit Finder, AI assistant, payment terms, brochures.
- Arabic localisation.
- Admin dashboards and content editing.

---

## 6. Technology decisions

### 6.1 Verified stack (checked against npm on 2026-12-02)

| Layer | Choice | Version | Why |
|---|---|---|---|
| UI | React | 19.3.1 | Excel recommendation; component reuse. |
| Language | TypeScript | 7.0.2 | Excel recommendation; typed scene/config data. |
| Build | Vite | 8.4.0 | Fast dev server, static build, simple asset handling. |
| Styling | Tailwind CSS + `@tailwindcss/vite` | 4.3.5 | Excel recommendation; design tokens via CSS variables. |
| Routing | React Router | 7.18.7 | Deep links to tower/amenity/unit/scene; browser back works. |
| 360° viewer | `@photo-sphere-viewer/core` + `markers-plugin` | 5.15.1 | Maintained, WebGL, touch/zoom, markers, scene transitions, framework-agnostic. |
| Video | Native `<video>` + MP4 (H.264) | — | No player dependency needed for three short clips. |
| Icons | Inline SVG + Lucide React (only if needed) | latest | Avoid an icon font; keep bundle small. |
| Tests | Vitest + Testing Library, Playwright | latest | Unit/data integrity + one end-to-end journey. |
| Media pipeline | `sharp` + `ffmpeg` | latest | Resize/convert images; transcode 8K HEVC to web MP4. |

No state-management library is planned. The app has one route-derived selection plus a few local UI states; React context + URL state is enough. This avoids an unnecessary dependency, per the brief.

### 6.2 360° viewer evaluation

| Option | Maintenance | Touch/zoom | Hotspots | Scene transitions | Verdict |
|---|---|---|---|---|---|
| **Photo Sphere Viewer 5** | Active (5.15.1, Aug 2026) | Yes | Yes, markers plugin | Yes, built-in transition | **Selected.** Least custom code, closest to the design’s controls. |
| Marzipano | Last release 0.10.2 (2022) | Yes | Manual | Manual | Rejected: effectively unmaintained. |
| Pannellum | 2.5.7 (Feb 2026) | Yes | Yes | Limited | Viable fallback, but older API and weaker React integration. |
| Three.js | Active (0.187) | Manual | Manual | Manual | Rejected for the pilot: we would rebuild a viewer. |

### 6.3 Transition video strategy

- Convert each 5.04 s, 8K HEVC clip to:
  - **1080p H.264 MP4**, CRF ~21, `yuv420p`, `+faststart`, no audio (~4–10 MB expected).
  - **720p H.264 MP4** for mobile/slow connections (~2–5 MB expected).
- Extract a **poster frame** (first frame) and a **final frame** for each clip.
- Preload a clip only on intent (hover/focus of “Enter project”) or immediately before playback.
- If playback fails, autoplay is blocked, `prefers-reduced-motion` is set, or `navigator.connection.saveData` is true, navigate directly with a 250 ms crossfade.
- Always show a **Skip** control. Never trap the user behind a video.

### 6.4 Image strategy

- Master plan / tower hero: 3840 px and 1920 px wide WebP (JPEG fallback), quality ~82.
- Panoramas: 4096 × 2048 WebP (main) + 2048 × 1024 preview; keep originals untouched.
- Floor plans: 2048 px wide WebP + 1024 px thumbnail.
- All derivatives generated by `scripts/build-media.mjs`; source assets remain in `Assets/`.
- Target shipped media budget: **≤ 40 MB total**, initial route payload **≤ 3 MB** excluding the first panorama.

### 6.5 Why not the rest of the Excel stack now

The Excel rows for Mapbox, Google Places, PostgreSQL, CMS, CRM, auth, analytics and CDN describe the production platform, not the pilot. The pilot is a static demonstration; including them would add accounts, keys and services that the four core steps do not need. The data layer is typed and isolated so those integrations can replace local JSON later.

---

## 7. Architecture

### 7.1 Route map

| Route | Screen |
|---|---|
| `/` | Master plan (project intro panel, tower hotspots, view filters) |
| `/towers/:towerId` | Tower view + amenity rail |
| `/towers/:towerId/amenities/:amenityId` | Exterior 360° amenity (pool / promenade) |
| `/units/:unitId` | Unit information + 2BHK floor plan + 360° tour |
| `/units/:unitId/tour/:sceneId` | Full-screen 360° scene (deep-linkable) |

Transitions are rendered as an overlay above the destination route. The route changes immediately so the browser Back button, refresh and deep links behave correctly.

### 7.2 Proposed folder structure

```text
twin-360/
├─ Assets/                     # supplied originals (not shipped)
├─ design/                     # supplied reference screenshots
├─ public/
│  └─ media/                   # generated, web-ready derivatives
│     ├─ masterplan/
│     ├─ towers/
│     ├─ panoramas/
│     ├─ floorplans/
│     ├─ transitions/
│     └─ posters/
├─ scripts/
│  ├─ build-media.mjs          # sharp: images → responsive WebP
│  └─ build-videos.sh          # ffmpeg: 8K HEVC → 1080p/720p MP4 + posters
├─ src/
│  ├─ app/                     # App, router, providers
│  ├─ components/
│  │  ├─ layout/               # AppShell, TopNav, Breadcrumbs, Footer
│  │  ├─ ui/                   # Button, Chip, Sheet, Modal, Skeleton, ErrorState
│  │  └─ transitions/          # VideoTransition, FadeTransition
│  ├─ features/
│  │  ├─ masterplan/           # MasterPlanStage, BuildingHotspot, BuildingPanel, ViewFilters
│  │  ├─ tower/                # TowerHero, AmenityRail, TowerInfoPanel
│  │  ├─ amenities/            # AmenitySidebar, AmenityScene
│  │  ├─ unit/                 # UnitPanel, ApartmentNavigator, FloorPlanOverlay, SimilarUnits
│  │  └─ tour/                 # PanoramaViewer (PSV wrapper), SceneMarkers, TourControls
│  ├─ data/                    # project.ts, towers.ts, amenities.ts, units.ts, scenes.ts
│  ├─ lib/                     # assetUrl, hotspot geometry, storage, preload
│  ├─ styles/                  # index.css, design tokens
│  └─ test/                    # data-integrity tests
├─ tests/e2e/journey.spec.ts
├─ README.md
├─ PLAN.md
└─ SUMMARY.md
```

### 7.3 Data model (typed, backend-ready)

```ts
type Project = {
  id: string; name: string; location: string;
  towers: TowerRef[]; availableUnits: number; handover: string;
};

type Tower = {
  id: string; projectId: string; name: string;
  heroImage: string;
  hotspot: NormalizedPolygon;        // 0..1 coordinates on the master plan
  availableUnits: number;
  views: ViewTag[];                  // Sea, Pool, Heritage, Partial Sea
  amenities: AmenityRef[];
  unitIds: string[];
};

type Scene = {
  id: string; kind: 'panorama' | 'image';
  src: string; preview?: string;
  title: string; roomId?: string;
  initialYaw?: number; initialPitch?: number;
  hotspots: SceneHotspot[];
};

type SceneHotspot = {
  id: string; targetSceneId?: string;
  yaw: number; pitch: number;
  label: string; icon?: 'arrow' | 'info' | 'room';
};

type Amenity = {
  id: string; name: string; category: 'exterior' | 'interior';
  sceneId: string; thumbnail: string;
};

type Unit = {
  id: string; code: string; type: string; floor: string;
  bedrooms: number; bathrooms: number; parking: number;
  areas: { saleable: number; balcony: number; total: number };
  views: string[];
  floorPlan: { image: string; aspect: number; rooms: PlanHotspot[] };
  rooms: RoomRef[];                  // navigator tabs
  scenes: string[];
};
```

Data-integrity tests will assert: every referenced scene/asset exists, IDs are unique, every hotspot target resolves, every unit room has at least one scene, and every master-plan hotspot stays inside the stage.

### 7.4 Component responsibilities

- **`AppShell`** — top navigation, breadcrumbs, favourites button (local-only if kept), responsive safe areas.
- **`MasterPlanStage`** — fixed-aspect stage, image, SVG polygon layer, pointer/touch pan-zoom, keyboard focus order.
- **`BuildingHotspot`** — hover/selected red fill, label, ARIA button semantics.
- **`BuildingPanel`** — project facts and “Enter project”; bottom sheet on mobile.
- **`VideoTransition`** — preload, play, skip, reduced-motion/data-saver fallback, error fallback.
- **`TowerHero` / `AmenityRail`** — tower hero and amenity entry points.
- **`AmenitySidebar`** — interior/exterior groups, thumbnails, active state.
- **`PanoramaViewer`** — one PSV instance per scene; resize, dispose, loading/error, markers, controls.
- **`ApartmentNavigator`** — room tabs and balcony action.
- **`FloorPlanOverlay`** — plan image + room hotspots; click to switch scene.
- **`HowToNavigate`** — first-run hint matching the design copy.
- **`SimilarUnits`** — optional static cards if data is supplied.

---

## 8. Interaction specification

### Step 1 — Master plan

- Full-bleed master plan with a subtle dark gradient for legibility.
- Five building hotspots rendered as SVG polygons over the image (normalized coordinates, so they scale).
- Hover/focus: building fills brand red at ~25% opacity with a 2 px red stroke.
- Click/tap: building turns solid red, label appears, left panel slides in with project/tower data and “Enter project”.
- Bottom view-filter chips (Sea View, Partial Sea View, Pool View, Mini Golf, Heritage Museum) filter/highlight matching towers. Data-driven; hidden if data is unavailable.
- Pan/zoom: wheel and pinch zoom, drag to pan, reset control. Disabled when the whole plan fits.
- Mobile: panel becomes a bottom sheet; hotspots remain tappable at ≥ 44 px.
- Keyboard: Tab cycles buildings; Enter selects; Escape closes the panel.

### Step 2 — Tower

- Transition video plays over the destination route, then fades out; skip always available.
- Tower hero image fills the viewport with the tower name, project breadcrumb and back-to-master-plan control.
- Left/top panel: tower facts.
- Right/bottom rail: “Amenities” with Pool View and Promenade (Mini Golf only if asset supplied).
- Back returns to the master plan with the selected tower still selected.

### Step 3 — Exterior amenities

- Sidebar groups “Interior” and “Exterior”.
- Exterior: Pool Viewing, Promenade.
- Selecting Pool from the tower plays `Tower View to Pool Amenity View.mp4`, then opens the pool panorama.
- Selecting Promenade from the master plan uses `Master Plan to Promenade View.mp4`; from the tower it uses a crossfade (or the master→promenade clip if approved).
- 360° viewer: drag, touch swipe, wheel/pinch zoom, fullscreen, reset, autorotate toggle, scene markers.
- Sidebar shows thumbnails and active state.

### Step 4 — 360° virtual tour (2BHK)

- Unit panel: type, unit, floor, bedrooms, bathrooms, parking, areas, views.
- “Apartment Navigator”: LIVING, DINING, KITCHEN, MASTER, LOBBY, BATH, plus “Explore real balcony view” when a balcony scene exists.
- Selecting a room switches the panorama with a short crossfade and updates the URL.
- Floor-plan overlay: 2BR Type 1A plan with room hotspots; clicking a room switches the scene.
- In-panorama hotspot markers for adjacent rooms, configurable yaw/pitch.
- Controls: drag/swipe, zoom, fullscreen, reset, autorotate; “How to navigate” shown once (localStorage) and reachable from Help.
- “Floor plan / Furnished” toggle only if a furnished asset is supplied; otherwise omit.
- Mobile: full-screen viewer, portrait hint, large controls, safe-area padding.
- Loading: poster/preview first, then the 4096 panorama; error state with retry.

### Global

- Loading skeletons for images/panoramas; never a blank screen.
- Error boundary + per-scene error states.
- `prefers-reduced-motion`: no video transitions, no autorotate, crossfades only.
- Touch targets ≥ 44 px; visible focus rings; contrast-checked text.
- No console errors or unhandled promise rejections.

---

## 9. Media build plan

### 9.1 Images

`scripts/build-media.mjs` using `sharp`:

| Source | Outputs |
|---|---|
| Master Plan View | `masterplan-3840.webp`, `masterplan-1920.webp`, JPEG fallback |
| Tower View | `tower-3840.webp`, `tower-1920.webp`, JPEG fallback |
| Pool / Promenade | `*-4096.webp`, `*-2048.webp` (preview) |
| 13 interior renders | `*-4096.webp`, `*-1024.webp` (thumbnail/preview) |
| 2BHK plan | `unit-2br-plan-2048.webp`, `-1024.webp` |

Expected reduction: **~1.46 GB → under 40 MB** of shipped media.

### 9.2 Videos

```bash
ffmpeg -i "Master Plan to Tower View.mp4" \
  -vf "scale=1920:-2" -c:v libx264 -preset slow -crf 21 \
  -pix_fmt yuv420p -movflags +faststart -an \
  public/media/transitions/master-to-tower-1080.mp4
```

Repeat at `scale=1280:-2` for the mobile variant, and extract posters with `-ss 0 -frames:v 1` / final frame.

`ffmpeg` is **not currently installed**; Homebrew is available. Installing it is blocker B9.

---

## 10. Implementation phases

### Phase 0 — Approval and data lockdown

- [ ] Resolve section 3 blockers (or approve defaults).
- [ ] Confirm unit identity (1504 vs 1404).
- [ ] Confirm room mapping (Appendix A).

**Exit:** written approval to start and a confirmed data sheet.

### Phase 1 — Scaffold

- [ ] Initialise Vite + React + TypeScript.
- [ ] Add Tailwind 4, design tokens (colours, type scale, spacing, radii).
- [ ] Add React Router, base AppShell, 404 and error boundary.
- [ ] Add ESLint/Prettier and strict TypeScript.
- [ ] Add Vitest + Playwright configuration.

**Exit:** `npm run dev` shows a branded shell; `npm run build` passes.

### Phase 2 — Asset pipeline

- [ ] Install `sharp` and `ffmpeg`.
- [ ] Write image and video build scripts.
- [ ] Generate derivatives and posters.
- [ ] Verify sizes, dimensions and playback in Chrome/Safari/Firefox.
- [ ] Add a manifest check that all referenced assets exist.

**Exit:** media budget met; all clips play in target browsers.

### Phase 3 — Data layer and test harness

- [ ] Type the project/tower/amenity/unit/scene models.
- [ ] Populate known content (The Artery, 5 towers, 2BHK, pool, promenade, 13 scenes).
- [ ] Add data-integrity tests.
- [ ] Add asset preload helpers and reduced-motion/data-saver detection.

**Exit:** `npm test` passes; broken references fail the build.

### Phase 4 — Master plan

- [ ] Build fixed-aspect stage with responsive image.
- [ ] Draw five polygon hotspots from config.
- [ ] Implement hover/focus red state, selection, label and detail panel.
- [ ] Implement bottom filter chips.
- [ ] Implement pan/zoom/reset and keyboard navigation.
- [ ] Implement mobile bottom sheet.
- [ ] Add loading/error states.

**Exit:** all five towers are hoverable/selectable; panel data matches config; works at 390 px, 768 px, 1440 px, 1920 px.

### Phase 5 — Transitions

- [ ] Build `VideoTransition` overlay with skip and fallbacks.
- [ ] Wire master → tower, tower → pool, master → promenade.
- [ ] Preload on intent; cancel on navigation away.
- [ ] Test autoplay policies on iOS Safari and Chrome.
- [ ] Add reduced-motion and save-data behavior.

**Exit:** each transition lands on the correct route; failures degrade to a fade.

### Phase 6 — Tower view

- [ ] Tower hero with title, breadcrumb, back to master plan.
- [ ] Tower facts panel.
- [ ] Amenity rail with interior/exterior entries.
- [ ] Preserve selected tower when returning.
- [ ] Mobile layout.

**Exit:** Step 2 is reachable from Step 1 and returns correctly.

### Phase 7 — Exterior amenities

- [ ] Amenity sidebar with groups and thumbnails.
- [ ] Pool and Promenade scenes in PSV.
- [ ] Wire tower → pool transition.
- [ ] Scene markers and controls.
- [ ] Mobile full-screen layout.

**Exit:** both panoramas are interactive and navigable on desktop and phone.

### Phase 8 — Unit 360 tour

- [ ] Unit info panel.
- [ ] Apartment navigator tabs.
- [ ] Floor-plan overlay with room hotspots.
- [ ] Scene switching with crossfade and URL updates.
- [ ] In-panorama hotspots.
- [ ] “How to navigate” hint.
- [ ] Loading/preview/error handling.
- [ ] Optional similar-units cards if data exists.

**Exit:** all mapped rooms reachable via tabs, floor plan and hotspots; deep links work.

### Phase 9 — Polish, responsive and accessibility

- [ ] Typography, spacing and motion pass against the PDF.
- [ ] Keyboard pass, focus management, ARIA labels.
- [ ] Contrast and reduced-motion pass.
- [ ] Image `srcset`/`sizes`, lazy loading, preload of first panorama.
- [ ] Cross-browser check (Chrome, Safari, Firefox; iOS Safari and Android Chrome if available).
- [ ] Console/network error sweep.

**Exit:** no console errors; Lighthouse performance/accessibility targets met (see section 11).

### Phase 10 — Verification and documentation

- [ ] Playwright end-to-end journey on desktop and mobile viewports.
- [ ] Data-integrity tests.
- [ ] README: setup, architecture, data model, how to add a tower/amenity/scene, media pipeline, limitations.
- [ ] `SUMMARY.md`: implemented features, technical decisions, known gaps.

**Exit:** clean install → build → test → run works from the README.

---

## 11. Acceptance criteria

1. `npm install && npm run dev` starts the app; `npm run build` succeeds.
2. The master plan shows all 5 towers; hover/focus turns a building red; click opens the detail panel.
3. “Enter project” plays the transition and lands on the correct tower.
4. Back navigation returns to the master plan with the tower still selected.
5. The tower view exposes Pool and Promenade; the pool transition plays and lands on the pool panorama.
6. The 360° viewer supports drag, touch swipe, wheel/pinch zoom, fullscreen and reset.
7. Room navigation works from the apartment tabs, the floor plan and at least one in-panorama hotspot.
8. Deep links to tower, amenity and scene routes work on refresh.
9. Layouts work at 390 × 844, 768 × 1024, 1440 × 900 and 1920 × 1080 without horizontal scroll.
10. `prefers-reduced-motion` skips video transitions and autorotate.
11. No console errors or failed asset requests during the full journey.
12. Initial JS ≤ 250 KB gzip (excluding PSV chunk), first route media ≤ 3 MB, shipped media ≤ 40 MB.
13. README explains how to add a tower, an amenity and a panorama scene.
14. No invented tower names, counts or views are presented as real; placeholders are documented.

---

## 12. Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Hotspot polygons do not align with buildings | High | Normalized config + a calibration overlay (`?debug=hotspots`) to adjust points visually. |
| Interior renders are not true 360° | Low | Seam-continuity check passed for 12/13; visually verify in PSV during Phase 8. |
| 8K HEVC transcoding is slow/fails | Medium | Test one clip first; fall back to AVFoundation; keep 1080p H.264 as the baseline. |
| Mobile autoplay blocks transition videos | Medium | Muted, `playsInline`, preload on intent, skip button, direct-navigation fallback. |
| Brand font mismatch | High | Use CSS variables and a close grotesk; swap when the font is supplied. |
| Scope creep from the full design PDF | High | Section 5 out-of-scope list; park extra screens in the README backlog. |
| Aesthetic fidelity cannot be self-verified | Medium | Design-token extraction + automated checks + client visual review checkpoint after Phase 9. |
| Large panorama decode on low-end phones | Medium | 4096 main / 2048 preview, device-memory check, poster-first loading. |

---

## 13. Deliverables

1. `twin-360` Vite application.
2. Connected four-step user journey.
3. Master plan with selectable towers.
4. Tower and exterior-amenity views.
5. Photo Sphere Viewer 360° tour with room and floor-plan navigation.
6. Responsive desktop/mobile UI.
7. Typed, modular source and media pipeline scripts.
8. `README.md` with setup, architecture, dependencies, and how to add assets/scenes.
9. `SUMMARY.md` with implemented features, technical decisions and remaining limitations.
10. This plan, kept up to date as decisions are made.

---

## 14. First execution step after approval

1. Scaffold the app and media scripts.
2. Convert one transition + one panorama to prove the pipeline.
3. Build the master plan and tower flow first, then the amenity and unit tour.
4. Checkpoint with you after Step 2 is working, before polishing Step 4.

---

## Appendix A — Proposed interior render mapping (needs confirmation)

Derived from Apple Vision image classification, the floor-plan room labels (BALCONY, LIVING+DINING, OPEN KITCHEN, BEDROOM ×2, BATH ×2, CORRIDOR, FOYER, LAUNDRY, POWDER, MAID ROOM) and the design’s room tabs.

| File | Classifier evidence | Proposed room | Confidence |
|---|---|---|---|
| `2BHK_01.jpg` | sofa, pillow, living_room | LIVING | High |
| `2BHK_02.jpg` | living_room, interior_room | LIVING (alternate angle) | High |
| `2BHK_03.jpg` | cabinet, table, dining_room | DINING / KITCHEN | High |
| `2BHK_04.jpg` | bathroom, shower, toilet | BATH 1 | High |
| `2BHK_05.jpg` | bathroom, washbasin, shower | BATH 2 | Medium |
| `2BHK_06.jpg` | door, portal, corridor | LOBBY / CORRIDOR | Medium |
| `2BHK_07.jpg` | door, portal | LOBBY (alternate) | Medium |
| `2BHK_08.jpg` | door, portal | LOBBY / BALCONY access | Low |
| `2BHK_09.jpg` | bedroom, window | MASTER BEDROOM | Medium |
| `2BHK_10.jpg` | bedroom, crib | SECOND BEDROOM / NURSERY | Medium |
| `2BHK_11.jpg` | bathroom, shower | BATH 3 / POWDER | Medium |
| `2BHK_12.jpg` | bedroom, wood, door | MASTER BEDROOM (alternate) | Low |
| `2BHK_13.jpg` | bedroom, window, door | SECOND BEDROOM (alternate) | Low |

**Please correct any line.** The mapping lives in one data file, so changing it later is a five-minute edit, not a refactor.

## Appendix B — Design tokens observed

| Token | Value |
|---|---|
| Accent red | `#B3121B` |
| Dark base | `#232937` |
| Text on dark | `#FFFFFF` / warm off-white |
| Surface | Dark translucent panel with backdrop blur |
| Control shape | Pill buttons, large tap targets |
| Typography | Modern grotesk; exact family unknown (PDF uses subset fonts) |

## Appendix C — Naming conventions

- Routes: kebab-case paths, camelCase params (`/towers/:towerId`).
- Data IDs: `tower-sunstone`, `amenity-pool`, `unit-2br-1a-1504`, `scene-living-01`.
- Media files: lowercase kebab-case with width suffix (`masterplan-3840.webp`, `pool-4096.webp`, `master-to-tower-1080.mp4`).
- Scene IDs map 1:1 to media basenames, so adding a scene is: drop file → add entry → reference from a room.
