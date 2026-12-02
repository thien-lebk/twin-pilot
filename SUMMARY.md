# Twin 360 — Implementation Summary

**Status:** Pilot implemented and verified.
**Date:** 2026-12-02

---

## What was delivered

### 1. Master plan

- Full-screen The Artery master plan with the supplied aerial render and the new looping `Master Plan View Video.mp4` (image fallback/poster; video fades in when ready).
- Five building hotspots: the two supplied reference SVG outlines for Sunstone and Pixel District, plus normalized polygons for Towers 03–05.
- Hotspot outlines are invisible at rest, fill to 50% and show a 100% stroke on hover/focus/selection, with pulsing white location markers. Once a tower is selected, hovering another tower does not highlight it; the selected tower keeps the outline and label.
- Hover/focus turns a building brand red with a label.
- Click/tap selects the building and opens the left project panel.
- Panel shows project facts (5 towers, 612 available, handover 2027) and tower facts.
- View-filter chips (All, Sea view, Pool view, Partial sea view, Heritage museum) dim non-matching towers.
- “Explore tower” starts the master-plan-to-tower transition video.
- Pixel District has no tower 3D view; its panel links to `https://www.imkan.ae/projects/pixel` with a **Visit website** button instead of **Explore tower**.
- The tower **Master plan** back action plays the reversed master-plan-to-tower clip.
- “Walk the promenade” starts the master-plan-to-promenade transition.
- Selected tower is preserved in the URL (`/?tower=sunstone`) when returning from a tower.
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

- Responsive layouts at 390 × 844, 1440 × 900 and 1920 × 1080.
- Loading states for images, lazy routes and panoramas; retry state for a failed panorama.
- Poster-first transition overlay: the cached poster shows immediately and the video fades in when it can play, avoiding a black flash.
- Optional Skip control and progress bar on transition videos; both are off by default and enabled with the `showSkip` / `showProgress` props.
- 44 px panorama controls, keyboard-operable master-plan hotspots, Escape-to-close dialogs.
- Typed data layer and data-integrity tests.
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
| `npm test` | 10 data-integrity tests pass. |
| `npm run test:e2e` | 10 Playwright tests pass: full desktop journey, reduced-motion skip, transition controls hidden by default, reverse tower → master transition, mobile master-plan sheet, full-bleed master-plan framing, master-plan video/hover outline, selected-only tower hover, Pixel District website link, and maximum-zoom Unit Navigator. |
| Full desktop journey | Master plan → Sunstone → pool video → pool 360 → promenade → 2BHK tour → floor plan → master bedroom. |
| 360 interactions | Drag/zoom/reset/fullscreen render; pool ↔ promenade marker works; unit markers switch rooms; Unit Navigator switches rooms and the direction cone follows yaw. |
| Direct deep links | `/towers/sunstone`, `/towers/sunstone/amenities/pool`, `/units/unit-2br-1a-1504/tour/2bhk-09` load. |
| Responsive | No horizontal overflow at 390, 1440 or 1920. |
| Console/network | No console errors and no failed media requests in the tested journey. |
| Media weight | `public/media` is ~57 MB total, above the 40 MB planning target to preserve 1080p transition quality and include the reverse clip; initial route JS ~95 KB gzip; PSV chunk ~181 KB gzip. |

---

## Remaining limitations

These are documented in the README and should be resolved before a production launch:

1. **Tower inventory** — only Sunstone and Pixel District are evidenced; Towers 03–05 use placeholders.
2. **Hotspot calibration** — Sunstone/Pixel use the supplied reference outlines; the third supplied outline needs its parent x/y/viewBox, and Towers 03–05 remain best-effort polygons. All need client sign-off.
3. **Room mapping** — the 13 interior renders were unlabeled; the mapping follows Appendix A and needs confirmation.
4. **Missing assets** — Mini Golf Course, brochure PDF, furnished floor plan, balcony/laundry/maid renders.
5. **Brand assets** — logo is styled type; body font is Inter instead of the unknown brand font.
6. **Unit identity** — design inconsistency between Unit 1504 and 1404; the pilot uses 1504.
7. **Master-plan zoom/pan** — full-bleed 16:9 cover framing matches the transition video; geographic zoom/pan is a next step.
8. **Backend features** — favourites, register interest, CRM, auth, analytics and admin are out of scope.
9. **Visual sign-off** — layout/text follow the 23-page PDF and programme checks, but final aesthetic review should be against the Figma source.

---

## Suggested next steps

1. Confirm tower names, floor counts, availability and view tags; replace the placeholders.
2. Calibrate the master-plan hotspots (including positioning the third supplied outline) and the room-to-render mapping with the client.
3. Supply the missing Mini Golf panorama, brochure and furnished plan.
4. Replace the wordmark/font with the brand SVG and font files.
5. Add master-plan zoom/pan if the client wants map-style exploration.
6. Move media to object storage/CDN and add range-request caching for production.
7. Replace the local data modules with the planned TypeScript REST API when the backend is ready.
