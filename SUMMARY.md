# Twin 360 — Implementation Summary

**Status:** Pilot implemented and verified.
**Date:** 2026-12-03

---

## What was delivered

### 0. Project discovery

- New full-screen Mapbox GL JS globe at `/`, centered on the UAE at a closer initial zoom that shows roughly three quarters of the globe.
- UAE flag marker and highlighted country fill.
- Clicking the UAE runs a two-stage camera flight from the globe to Abu Dhabi and then to a closer Makers District view (zoom `16.8`, pitch `58`, bearing `-24`).
- Makers District is marked at `54.41129199179293, 24.50458480971878` with a white `fill-extrusion` district placeholder (podiums, seven towers, roof caps and a spire) and a labelled project marker.
- Clicking the marker opens a responsive project popup with **Explore Project**, which navigates to `/abu-dhabi/makers-district?lang=en`.
- The globe header breadcrumb **Global projects → United Arab Emirates → Makers District** is clickable at every step for returning to the globe or re-selecting the project; the project header also links back to **Global projects**.
- The existing master plan is now the project route; the root route is the globe.
- Mapbox token comes from `VITE_MAPBOX_ACCESS_TOKEN`; a styled fallback is shown when it is missing or the map fails.

### 0.1 Backend vertical slice

- Added `backend/` with a Fastify 5 + Prisma 6 + PostgreSQL API.
- Added an initial Prisma migration and a seed script that imports the current typed pilot fixtures.
- Implemented project discovery, tower, unit, unit-tour, amenity and enquiry endpoints.
- Added Zod validation, CORS, enquiry rate limiting, cache headers and generated OpenAPI/Swagger documentation.
- Added eight backend API tests covering the serverless handler export, health, bootstrap, unit view filtering, tour, enquiry validation/storage and OpenAPI.

### 0.2 Directus CMS

- Added `cms/` with Directus 11 over the same PostgreSQL database as the Fastify API.
- Extended the Prisma schema with CMS-managed content: unit types, floor plans, transition clips, view filters, site settings, SEO and translations.
- Seeded the CMS content from the existing pilot fixtures, including the two towers, three amenities, unit records and 360 scenes.
- Provisioned all Prisma content tables as Directus collections with field interfaces, JSON editors and relations (Project → Towers/Amenities/Enquiries, Tower → Units, UnitType → Units/FloorPlans, Unit → Unit Type/History).
- Unit and enquiry statuses are editable select fields backed by text columns; inventory status is the single source of truth.
- Added Content Editor, Sales & Inventory and Viewer roles with collection permissions.
- `npm run cms:dev`, `cms:bootstrap`, `cms:provision` and `cms:roles` drive setup and repeatable provisioning.

### 0.3 Frontend API integration

- Added a typed adapter in `src/lib/api.ts` that maps Fastify responses to the existing `Project`, `Tower`, `Amenity`, `Scene` and `Unit` types.
- Added `VITE_DATA_SOURCE=api|fixtures` and `VITE_API_URL`; API mode is the local default, while Playwright explicitly uses fixtures.
- Added a project data layout that loads the bootstrap payload once and caches it across project routes, with loading, error, retry and back-to-globe states.
- Globe project name, address, coordinates and route, master-plan media and filters, tower content, amenity 360 scenes and unit tours now come from the API/CMS. The tower page resolves its residence through the API before enabling the unit CTA.
- Fixture mode remains available for offline development and keeps the original unit tests and browser journeys stable.

### 1. Master plan

- Full-screen The Artery master plan with the supplied aerial render and the new looping `Master Plan View Video.mp4` (image fallback/poster; video fades in when ready).
- Two active building hotspots using the supplied reference SVG outlines for Sunstone and Pixel District; Towers 03–05 remain as commented placeholders in the data until their schedules are supplied.
- Hotspot outlines are invisible at rest, fill to 50% and show a 100% stroke on hover/focus/selection, with pulsing white location markers. Once a tower is selected, hovering another tower does not highlight it; the selected tower keeps the outline and label.
- Hover/focus turns a building brand red with a label.
- Click/tap selects the building and opens the left project panel.
- Panel shows project facts (5 towers, 612 available, handover 2027) and tower facts.
- View-filter chips (All, Sea view, Pool view, Partial sea view, Heritage museum) dim non-matching towers.
- “Explore tower” starts the master-plan-to-tower transition video.
- Pixel District has no tower 3D view; its panel links to `https://www.imkan.ae/projects/pixel` with a **Visit website** button instead of **Explore tower**.
- The tower **Master plan** back action plays the reversed master-plan-to-tower clip.
- “Walk the promenade” starts the master-plan-to-promenade transition.
- Selected tower is preserved in the project URL (`/abu-dhabi/makers-district?lang=en&tower=sunstone`) when returning from a tower.
- Mobile: the panel becomes a collapsed bottom sheet and expands on selection.

### 2. Tower selection

- Full-bleed tower hero with tower name, project breadcrumb and facts.
- “Explore the 2BR residence” entry point.
- Pool deck and waterfront promenade entry points.
- Pool entry plays the tower-to-pool transition video.
- Back to master plan preserves the selected tower.
- Desktop amenity rail and mobile action panel.

### 3. Exterior amenities

- 360° pool deck and promenade scenes in Photo Sphere Viewer.
- Desktop amenity sidebar with Exterior/Interior groups and thumbnails.
- Mobile horizontal amenity strip.
- In-panorama hotspot from pool to promenade and back.
- Controls: zoom in/out, reset, autorotate, fullscreen.
- 360 pages are lazy-loaded.

### 4. 360° virtual tour

- 13 supplied 2BHK equirectangular renders mapped to six rooms:
  - Living (2 views)
  - Kitchen & dining
  - Master bedroom (2 views)
  - Bedroom 2 (2 views)
  - Lobby (3 views)
  - Bathrooms (3 views)
- Unit information: Unit 1504, 2BR Type 1A, F15, 2 baths, 2 parking, 95.73 m² saleable, 31.23 m² balcony, 126.96 m² BUA, sea/heritage views.
- Apartment navigator room tabs, variant thumbnails and URL deep links.
- Floor-plan modal using the supplied 2BR Type 1A plan, with six room hotspots placed from the plan’s OCR coordinates.
- In-panorama hotspots for adjacent rooms.
- “How to navigate” tutorial on first visit.
- Room views open at **maximum zoom-out** (PSV zoom level 0).
- **Unit Navigator** mini-map: floor plan, clickable room hotspots, active room, and an indicative 72° field-of-view wedge driven by the live camera yaw. It is bottom-left beside the info panel on desktop and top-left on phones, where the info panel becomes a bottom sheet.
- Mobile collapsible unit panel, with the panorama visible above it.
- Reduced-motion and save-data fallbacks.

### Supporting work

- Responsive layouts for the globe, project pages and 360 experiences at 390 × 844, 1440 × 900 and 1920 × 1080.
- Loading states for images, lazy routes and panoramas; retry state for a failed panorama.
- Poster-first transition overlay: the cached poster shows immediately and the video fades in when it can play, avoiding a black flash.
- Optional Skip control and progress bar on transition videos; both are off by default and enabled with the `showSkip` / `showProgress` props.
- 44 px panorama controls, keyboard-operable master-plan hotspots, Escape-to-close dialogs.
- Typed data layer, central project-route helper and data-integrity tests.
- Playwright end-to-end journey tests.
- Media build pipeline.
- README and this summary.

---

## Technical decisions

| Decision | Reason |
|---|---|
| **Photo Sphere Viewer 5** | Best maintained option with touch/zoom, markers and scene transitions. Marzipano is unmaintained; Pannellum is older; Three.js would mean rebuilding a viewer. |
| **Vite + React 19 + TypeScript + Tailwind 4** | Matches the Excel recommendation and keeps the UI/data typed. |
| **No backend** | The pilot is a static demonstration of four experiences. The data layer is isolated so a REST API can replace it later. |
| **Local JSON-style data** | Every tower, amenity, scene, hotspot and unit fact is editable in `src/data`. |
| **React Router + URL state** | Deep links and browser Back work for towers, amenities and individual rooms. |
| **Route changes before video playback** | The transition is an overlay, so the destination is already loaded and Back/refresh are never blocked by a video. |
| **H.264 transcodes** | The supplied 8K HEVC clips are ~300 MB each and not web-playable; 1080p/720p H.264 versions are 2.4–7.6 MB. |
| **WebP derivatives** | The 9000 px panoramas are reduced to 4096 px WebP (and a preview) to keep payloads practical. |
| **Lazy-loaded 360 chunk** | The initial app is ~95 KB gzip; the 181 KB gzip viewer chunk loads only when a 360 page opens. |
| **Master-plan video** | The 15 s, 1080p H.264 loop is only 4.1 MB (720p is 0.84 MB). The page uses the still render as poster/fallback and keeps the image for reduced-motion/save-data visitors. |
| **Reference hotspot outlines** | The supplied SVG paths are positioned in normalized space assuming a 3840 × 2160 reference overlay; the third path had no parent coordinates and is kept for a later pass. |
| **StrictMode-safe viewer lifecycle** | Photo Sphere Viewer is created one task after mount so React StrictMode’s development double-effect does not destroy the WebGL canvas mid-load. |
| **Marker yaw in degrees** | PSV interprets numeric yaw as radians. Scene data stores degrees and the viewer appends `deg` when creating markers. |

---

## Verification

| Check | Result |
|---|---|
| `npm run build` | Passes; Vite production build completes. |
| `npm run lint` | Passes. |
| `npm test` | 12 data-integrity tests pass. |
| `npm run backend:build` | Backend TypeScript build passes. |
| `npm run backend:test` | 8 backend API tests pass against PostgreSQL. |
| `npm run cms:provision` | Directus collections, fields and relations provisioned against Neon. |
| `npm run cms:roles` | Content Editor, Sales & Inventory and Viewer policies and permissions provisioned. |
| Directus admin | Project list/detail render; relationship labels and status selects load from the CMS metadata. |
| API-backed frontend | Master plan → Sunstone → residence → 2BHK tour → pool amenity loads from Fastify with `VITE_DATA_SOURCE=api`; direct deep links work. |
| CMS → frontend | Temporarily changed the Sunstone description in PostgreSQL; the API-backed tower page rendered the new text; the original description was restored. |
| `npm run test:e2e` | 13 Playwright tests pass in fixture mode: globe landing fallback, globe → UAE → Makers District popup → project journey and clickable breadcrumb when a token is configured, direct project URL and browser Back, full desktop journey, reduced-motion skip, transition controls hidden by default, reverse tower → master transition, mobile master-plan sheet, full-bleed master-plan framing, master-plan video/hover outline, selected-only tower hover, Pixel District website link, and maximum-zoom Unit Navigator. |
| Full desktop journey | Master plan → Sunstone → pool video → pool 360 → promenade → 2BHK tour → floor plan → master bedroom. |
| 360 interactions | Drag/zoom/reset/fullscreen render; pool ↔ promenade marker works; unit markers switch rooms; Unit Navigator switches rooms and the direction cone follows yaw. |
| Direct deep links | `/abu-dhabi/makers-district?lang=en`, `/towers/sunstone`, `/towers/sunstone/amenities/pool` and `/units/unit-2br-1a-1504/tour/2bhk-09` load. |
| Responsive | No horizontal overflow at 390, 1440 or 1920. |
| Console/network | No console errors and no failed media requests in the tested journey. |
| Bundle/Media | Project shell JS ~95 KB gzip; Mapbox globe chunk ~533 KB gzip; PSV chunk ~181 KB gzip; `public/media` ~57 MB. |

---

## Remaining limitations

These are documented in the README and should be resolved before a production launch:

1. **Mapbox token** — the globe needs `VITE_MAPBOX_ACCESS_TOKEN`; a public, URL-restricted token. The no-token fallback is implemented.
2. **3D building placeholder** — no Makers District GLB/GLTF was supplied; the marker uses a documented white multi-building `fill-extrusion` massing.
3. **Tower inventory** — only Sunstone and Pixel District are evidenced; Towers 03–05 are commented out until schedules are supplied.
4. **Hotspot calibration** — Sunstone/Pixel use the supplied reference outlines; the third supplied outline needs its parent x/y/viewBox. All need client sign-off.
5. **Room mapping** — the 13 interior renders were unlabeled; the mapping follows Appendix A and needs confirmation.
6. **Missing assets** — Mini Golf Course, brochure PDF, furnished floor plan, balcony/laundry/maid renders.
7. **Brand assets** — logo is styled type; body font is Inter instead of the unknown brand font.
8. **Unit identity** — design inconsistency between Unit 1504 and 1404; the pilot uses 1504.
9. **Master-plan zoom/pan** — full-bleed 16:9 cover framing matches the transition video; geographic zoom/pan is a next step.
10. **Backend features** — favourites, register interest, CRM, auth, analytics and admin are out of scope.
11. **Visual sign-off** — layout/text follow the 23-page PDF and programme checks, but final aesthetic review should be against the Figma source.

---

## Suggested next steps

1. Provide the final Makers District GLB/GLTF and replace the documented massing placeholder.
2. Confirm tower names, floor counts, availability and view tags; restore Towers 03–05 when the schedule arrives.
3. Calibrate the master-plan hotspots (including positioning the third supplied outline) and the room-to-render mapping with the client.
4. Supply the missing Mini Golf panorama, brochure and furnished plan.
5. Replace the wordmark/font with the brand SVG and font files.
5. Add master-plan zoom/pan if the client wants map-style exploration.
6. Move media to object storage/CDN and add range-request caching for production.
7. Replace the local data modules with the planned TypeScript REST API when the backend is ready.
