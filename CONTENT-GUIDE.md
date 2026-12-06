# Content Guide — creating and connecting everything in the CMS

**Audience:** whoever sets up project content in `/admin`
**Companion:** [DEMO-GUIDE.md](./DEMO-GUIDE.md) (architecture, demo script, transition diagnostics)

This document answers two questions: **how do I create each record**, and **how do the records relate
to each other** so the public site renders correctly.

---

## 1. How the content fits together

```
                        ┌──────────────┐
                        │   Country    │  UAE, Saudi Arabia…
                        └──────┬───────┘
                               │ countryId
                        ┌──────▼───────┐        ┌──────────────┐
                        │   Project    │───────▶│  Masterplan  │  render + loop video + poster
                        └──────┬───────┘        └──────────────┘
                               │ projectId      ┌──────────────┐
                               ├───────────────▶│   Amenity    │──┐
                               │                └──────────────┘  │ sceneId
                               │                ┌──────────────┐  │
                               ├───────────────▶│TransitionClips│ │
                               │                └──────────────┘  │
                        ┌──────▼───────┐                          │
                        │    Tower     │  outline on the plan,    │
                        │  (building)  │  hero, facts, views      │
                        └──────┬───────┘                          │
                               │ towerId                          │
                        ┌──────▼───────┐                          │
                        │     Unit     │  plan image, rooms[],    │
                        │ (apartment)  │  scenes[]                │
                        └──────┬───────┘                          │
                               │ scene ids                        │
                        ┌──────▼───────┐◀─────────────────────────┘
                        │    Scene     │  360° panorama + hotspot markers
                        └──────────────┘

  Amenity ─────▶ projectId (always) + towerId (optional: that tower only, empty = every tower)
  TransitionClip ▶ projectId + towerId + amenityId (all optional: empty = every tower / every 360°)
  ViewFilter ──▶ the filter chips on the master plan (Tower.views stores their ids)
  MediaAsset ──▶ the upload library every image/video field can pick from
  SiteSettings ─▶ languages and the default project (one record, id = "default")
  Enquiry ─────▶ sales leads (projectId / unitId optional)
```

In words:

1. A **Country** groups projects on the globe.
2. A **Project** owns one **Masterplan**, several **Amenities**, its **Transition Clips**, and its
   **Towers**.
3. A **Tower** is a building inside the project. Its **Overlay** is the plot outline drawn on the
   master plan — that is the shape a visitor hovers and clicks.
4. A **Unit** belongs to a tower. It owns its floor-plan image, its **Rooms** (their own records, each
   with a marker on that plan) and its **Scenes** (the 360° panoramas of the apartment).
5. A **Scene** is one 360° panorama. Its **Hotspots** are the arrows inside the panorama that move
   the visitor to another scene.
6. An **Amenity** is an exterior attraction (pool deck, promenade) and points at one **Scene**. It can
   belong to a project (every tower) or to a single tower.

**Two different "hotspots" — do not confuse them**

| Where | What it is | What it does |
|---|---|---|
| Tower → **Overlay** | A polygon drawn on the **master plan** | The building outline a visitor hovers/selects to enter the tower |
| Unit → **Rooms** → plan hotspot | A point on the **unit floor plan** | A pin on the plan that opens that room's first scene |
| Scene → **Hotspots** | Markers inside a **360° panorama** | Click a marker to walk into another scene |

---

## 2. Build order

Work top-down; a record can only reference records that already exist.

- [ ] 1. **Country** — the globe needs at least one
- [ ] 2. **Project** — assigned to the country, with coordinates
- [ ] 3. **Masterplan** — the render the project page shows
- [ ] 4. **Scenes** — every exterior and interior panorama
- [ ] 5. **Amenities** — pool deck, promenade… each pointing at a Scene
- [ ] 6. **Towers** — with the overlay outline drawn on the master plan
- [ ] 7. **Units** — plan image, rooms, scene list, price/status
- [ ] 8. **View Filters** — the filter chips (needed before Tower views make sense)
- [ ] 9. **Transition Clips** — only if you add new video transitions
- [ ] 10. Publish everything and check the public page

---

## 3. Record reference

Legend: **R** = required. Fields marked with a dash in "Required" can stay empty.
`translations` and `seo` exist in the database but are hidden in the form until those phases start.

### 3.1 Country — `/admin/country`

Groups projects on the globe and draws the country badge.

| Field | R | What it does |
|---|---|---|
| Id | R | Key used by projects (`countryId`). Auto-filled from the name; locked after saving |
| Slug | R | URL-safe name, auto-filled from the name |
| Name | R | Shown in the globe's country list and the breadcrumb |
| Iso Code | R | Two-letter ISO code (`AE`). Drives the flag badge |
| Latitude / Longitude | R | Where the camera flies when the country is chosen |
| Zoom | – | Camera zoom when the country has no projects yet (default 5.6) |
| Sort Order | – | Order in the country list |
| Published | – | Unpublished countries are not returned by the API |

### 3.2 Project — `/admin/project`

| Field | R | What it does |
|---|---|---|
| Id / Slug | R | Slug is the URL: `/abu-dhabi/<slug>` |
| Name | R | Breadcrumb, globe pin label, page title |
| Location | R | Short line under the name (`Saadiyat Island`) |
| City / District / Country | R | Address lines and pin grouping (plain text) |
| Country Id | – | Links the project to a Country. **Without it the project appears in the "unassigned" globe bucket** |
| Latitude / Longitude | R | Globe pin position |
| Handover | R | `2027` — shown in the project facts |
| Total Towers / Available Units | R | Head-line numbers on the project page |
| Hero Image | – | Globe pin thumbnail / share image |
| Published | – | Draft projects are invisible to the public API |

### 3.3 Masterplan — `/admin/masterplan`

One record per project. `projectId` links it; the project page loads it automatically.

| Field | R | What it does |
|---|---|---|
| Id | R | Any stable id, e.g. `makers-district-plan` |
| Project Id | R | Which project this plan belongs to |
| Image | R | The render shown first (and used when video is skipped) |
| Video | – | Looping MP4 layered over the image |
| Poster | – | Frame shown before the video can play |
| Published | – | – |

### 3.4 Scene — `/admin/scene`

The 360° panoramas. A scene is used by a Unit (interior) or an Amenity (exterior).

| Field | R | What it does |
|---|---|---|
| Id | R | Referenced by `Unit.scenes`, `Unit.firstSceneId`, `Amenity.sceneId` and hotspot targets. Use something stable: `2bhk-01`, `pool-deck` |
| Kind | – | `panorama` (default) |
| Src | R | The equirectangular image used by the viewer |
| Preview | R | Smaller image used in lists and thumbnails |
| Title | R | Name shown in the room list and the tour header |
| Room Id | hidden | Legacy hint. The room owns its scene list, so this is no longer edited |
| Caption | R | One sentence shown under the tour |
| Hotspots | R | The arrows inside the panorama — see §4.1 |
| Default view | – | Where the 360° opens (and where **Reset view** returns). Authored with the panorama editor — see §4.4 |
| Published | – | Unpublished scenes disappear from units and amenities |

### 3.5 Amenity — `/admin/amenity`

An exterior attraction (pool deck, promenade) and the 360° scene it opens.

**How an amenity reaches a tower**

| Tower Id | Result |
|---|---|
| empty | Available to **every tower of that project** (e.g. pool and promenade) |
| set to a tower | Available **only on that tower** — useful for a clubhouse, a private deck, a tower-specific courtyard |

The tower page lists the tower's own amenities first, then the project-wide ones, each as a button
("Pool deck in 360°"). The **master plan** has an *Exterior views* block under the tower list with a
*Walk the …* button per exterior amenity, and the same buttons stay on screen once a tower is selected
— so a visitor can enter a 360° without picking a tower first.

The block is **clip-gated** — it never offers a journey that would jump without its video (§3.10):

| Panel state | A 360° is listed when a clip exists for | Film that plays |
|---|---|---|
| No tower selected | `masterplan → amenity` | the plan-level clip |
| Tower selected | `masterplan → amenity` **or** that tower's `tower → amenity` | the plan-level clip, else the tower's |

So publishing a 360° means: the amenity, the clip that enters it, and — to also offer it from a
building — that tower's `tower → amenity` clip. The tower page is unaffected: it lists every exterior
amenity of the tower.

Where a 360° opens follows the film that entered it: the plan-level clip keeps the amenity's own
ownership — a **tower-bound** amenity opens at `/towers/<tower>/amenities/<id>` (breadcrumb *Project /
Tower / Amenity*, *Tower* back button) and a **project-wide** one at
`/abu-dhabi/<project>/amenities/<id>` (breadcrumb *Project / Amenity*, *Master plan* back button). A
view entered with a tower's own clip opens under that tower, so the visitor can walk back into it.

| Field | R | What it does |
|---|---|---|
| Id | R | Used in the URL: `/towers/<tower>/amenities/<id>` when it belongs to a tower, `/abu-dhabi/<project>/amenities/<id>` when it is project-wide |
| Project Id | R | Which project's towers offer it |
| Tower Id | – | Empty = all towers of the project; set = only that tower |
| Name | R | Button label, page heading and card title |
| Category | R | Dropdown: `exterior` or `interior`. Only exterior amenities become tower buttons; an interior one redirects to the tower's unit tour |
| Scene Id | R | The 360° scene opened by the card. **Plain text reference — deleting the scene leaves this dangling** |
| Thumbnail | R | Card image |
| Description | R | Card subtitle |
| Sort Order | – | Order on the rail |
| Published | – | – |

### 3.6 Tower — `/admin/tower`

| Field | R | What it does |
|---|---|---|
| Id / Slug | R | URL: `/towers/<id>`; code uses the id |
| Project Id | R | Which project the tower belongs to |
| Name | R | Panel heading |
| Code | R | `Tower 01` |
| Hero Image | R | Tower page background |
| Overlay | – | **The plot outline on the master plan** — see §4.2 |
| Hotspot | hidden | Legacy polygon; new towers get `[]` automatically. Use Overlay |
| Website Url | – | If set, the master plan links out to the developer's page instead of opening the tower |
| Floors | R | Facts row |
| Available Units | – | Facts row (`On request` when empty) |
| Handover | R | Facts row |
| Views | R | Chips taken from **View Filter** ids. Used by the master-plan filter bar |
| Description | R | Paragraph under the facts |
| Sort Order | – | Order in lists |
| Published | – | – |

### 3.7 Unit — `/admin/unit`

The apartment. This is where most of the tour content lives.

Every published unit of a tower becomes one button on the tower page — *Explore 2BR Type 1A · F15* — so adding a unit in the CMS is all it takes for it to appear. The 360° button opens `/units/<id>/tour/<First Scene Id>`.

| Field | R | What it does |
|---|---|---|
| Id | R | URL: `/units/<id>/tour/<scene>` |
| Tower Id | R | Which tower it belongs to |
| Unit Type Id | hidden | Kept for a later phase; not used by the site |
| Code | R | `Unit 1504` — the heading on the apartment panel |
| Type | R | `2BR Type 1A` |
| Floor | R | `F15` |
| Bedrooms / Bathrooms / Parking | R | Facts row |
| Saleable / Balcony / Total Area | R | Area row (m²) |
| Views | – | Chips from a fixed list; shown as tags on the apartment panel |
| Plan Image | R | **The floor plan the rooms are placed on** |
| Plan Aspect | R | Plan width ÷ height (e.g. `0.7064` for 7017 × 9933). Only reserves the box before the image loads — the plan and the room markers always follow the image's real ratio |
| Rooms | – | The plan editor on this form — every marker is a **Room** record (§3.8, §4.3) |
| Scenes | – | Checkbox list: which 360° scenes belong to this apartment |
| First Scene Id | R | Dropdown of **this unit's** scenes: the one the 360° tour opens on. Empty until you tick a scene; if it points at a scene you later remove, the tour falls back to the first scene in the list |
| Status | – | `available`, `reserved`, `sold`, `coming_soon` — badge on the apartment panel |
| Price / Currency | – | `AED 2,450,000` on the apartment panel; empty price reads "Price on request" |
| Published | – | – |

Changing **Status** or **Price** automatically appends a row to **Unit Status History**.

### 3.8 Room — `/admin/room`

The rooms of an apartment. Rooms are **their own records**: every row belongs to one unit and carries
its plan position, its labels and the 360° scenes that belong to it — so a room can be listed, searched
and edited on its own, and the apartment plan, the navigator and the "views in this room" thumbnails all
read the same row.

Rooms are still **drawn** on the unit form (§4.3) — that is the fastest way to place them — and every
marker on that plan is a row of this collection.

| Field | R | What it does |
|---|---|---|
| Id | R | `<unit id>--<slug>` (e.g. `unit-2br-1a-1504--living`). Generated from the label when you place a room; never edit it — the room's scene links depend on it |
| Unit Id | R | Which apartment the room belongs to |
| Label | R | `Master bedroom` — the name in the apartment panel and the plan tooltip |
| Short Label | R | `Master` — the label drawn on the plan marker |
| Plan X / Plan Y | R | Position on the plan image, 0–1 (0.5 / 0.5 = centre). Same frame the public plan uses |
| Plan Label | R | Longer tooltip on the public plan ("Master bedroom, 12.4 m²") |
| Scene Ids | – | Checkbox list: the 360° scenes of this room, in order. The first one is what the room button opens |
| Sort Order | – | Row order in `/admin/room` |
| Published | – | Unpublished rooms disappear from the apartment |

**Rooms vs scenes.** The room owns the list of scenes (§3.4); the scene's own `Room Id` is a legacy hint
and is hidden in the CMS. Deleting a room never deletes its scenes — remove the scene from the unit's
**Scenes** list instead.

### 3.9 View Filter — `/admin/view-filter`

The chips under "Filter by view" on the master plan.

| Field | R | What it does |
|---|---|---|
| Id | R | The value stored in `Tower.views`: `sea`, `pool`, `partial-sea`, `heritage`, plus `all` |
| Label | R | The chip text: `Sea view` |
| Sort Order | – | Chip order |
| Published | – | – |

`Tower.views` must contain **ids**, not labels. `Unit.views` uses **labels** — that is intentional:
the tower filter matches ids, the apartment panel displays labels.

### 3.10 Transition Clip — `/admin/transition-clip`

The video that plays while the app moves between two screens. A journey **only animates when a
matching clip exists** — with no clip it navigates straight away.

| Field | R | What it does |
|---|---|---|
| Id | R | Referenced in code when a transition plays |
| Project Id | – | Which project it belongs to (empty = every project) |
| Tower Id | – | Ties the clip to **one tower**: a film authored for Sunstone never plays when CMC Tower is selected. Empty = the clip serves every tower |
| Amenity Id | – | Ties the clip to **one exterior 360°** (pool deck, promenade…). Empty = every amenity of that journey |
| From View / To View | R | Dropdown: `masterplan`, `tower`, `amenity`, `unit` |
| Video Base | R | The clip. Either the path of an encoded pair **without extension** — `/media/transitions/master-to-tower` (the player appends `-1080.mp4` / `-720.mp4`) — or a single uploaded `.mp4`. **Never a poster:** the form only offers video files and the API rejects an image with *"Video Base must be the clip path without an image extension"* |
| Poster | R | First-frame image |
| Label / Caption | R | Shown under the video while it plays |
| Sort Order | – | – |
| Published | – | – |

#### Which clip plays

Each journey asks for a clip by *From View → To View* plus the tower and the amenity it carries, and
the **most specific** match wins. A clip bound to a tower or an amenity is never borrowed by another one:

1. tower **and** amenity match
2. amenity match — a pool-deck film
3. tower match — a building entry film
4. both empty — a project-wide film

| Journey | Scope it carries | Clip that plays |
|---|---|---|
| Master plan → tower (selected) | tower | that tower's clip → any-tower clip → bundled `master-to-tower` |
| Master plan → exterior 360° | amenity + the tower the 360° belongs to | amenity+tower clip → amenity clip → tower clip → project-wide clip → no clip |
| Tower → exterior 360° | amenity + tower | as above |
| Exterior 360° → tower / master plan | amenity + tower | as above |

**One film or one per view?** Leave *Tower Id* and *Amenity Id* empty when the same film works
everywhere; fill them in when each building or each 360° has its own film. Anything unmatched simply
navigates without a video, so a half-authored set never shows the wrong building.

The six clips the pilot ships with — every journey has a return leg:

| Journey | Clip | Tower | Amenity |
|---|---|---|---|
| Master plan → tower | `master-to-tower` | – | – |
| Tower → master plan | `master-to-tower-reverse` | – | – |
| Master plan → promenade 360° | `master-to-promenade` | – | `promenade` |
| 360° → master plan | `master-to-promenade-reverse` | – | – |
| Tower → pool deck | `tower-to-pool` | `sunstone` | `pool` |
| Pool deck → tower | `tower-to-pool-reverse` | `sunstone` | `pool` |

Because the master plan only offers exterior views it can animate (§3.5), the shipped data shows
**Walk the Promenade** before a tower is picked — only `master-to-promenade` enters a 360° from the
plan — and adds **Walk the Pool deck** once Sunstone is selected, because `tower-to-pool` is scoped to
that tower. Selecting a tower therefore never invents a journey; it only unlocks the ones that tower
owns.

A **return** clip should stay unbound: `master-to-promenade-reverse` has no tower and no amenity, so
every exterior 360° can walk back to the plan with it. Bind its *Amenity Id* and the pool deck loses
its return video — only the promenade would match.

The reverse renders come from the media pipeline (`npm run media` reverses every forward clip).

The transitions never block the visitor: a clip that cannot start within ~4.5 s is skipped, and one that
freezes mid-play is closed 3 s after the freeze. Buffering alone never shortens a clip that is still
playing, so the same click always shows the whole video.

### 3.11 Media Asset — `/admin/media-asset`

The upload library. You rarely create records here — **uploading from any image field registers one
automatically**.

| Field | R | What it does |
|---|---|---|
| Key | R | Storage key (unique), used by `/v1/media/...` |
| Url | R | Public path returned to the site |
| Mime Type | R | `image/webp`, `video/mp4`… |
| Width / Height / Duration | – | Optional metadata |
| Alt | – | Screen-reader text |

### 3.12 Site Settings — `/admin/site-settings`

One record, `id = default`.

| Field | R | What it does |
|---|---|---|
| Default Language | – | `en` |
| Languages | – | JSON list of language codes |
| Default Project Slug | – | Project opened when no slug is given |
| Discovery | – | JSON used by the globe |
| Enquiry Consent | – | Consent copy for the enquiry endpoint |

### 3.13 Enquiry — `/admin/enquiry`

Written by `POST /v1/enquiries`. Read-only in practice (no public form yet).

---

## 4. The visual editors

### 4.1 Scene hotspots — `/admin/scene/<id>` → **Hotspots**

1. Open the scene; the panorama loads inside the form.
2. Leave **Click panorama to add hotspot** on, then click the spot in the picture where the arrow should be.
3. In the row that appears: **Label** ("Kitchen & dining"), **Goes to scene** (pick the target from all scenes), **Yaw**, **Pitch**.
4. Repeat per doorway. **Remove** deletes one.
5. Save. Markers with no target are outlined in amber as a warning.

The public tour renders these markers inside the panorama; clicking one plays the scene change.

### 4.2 Tower overlay — `/admin/tower/<id>` → **Overlay**

This is the plot on the master plan.

1. **Redraw shape** → click the corners of the building on the plan; **Enter** finishes, **Esc** cancels.
2. Drag the shape to move it. **Left / Top / Width / Height (%)** fine-tune its box.
3. **View box** and **SVG path** are the exact geometry the public page renders — paste them if design hands you an exported shape.
4. **Remove overlay** clears it, and the tower falls back to the legacy hotspot polygon.

Without an overlay the master plan falls back to the legacy **Hotspot** polygon; with neither, the
building cannot be hovered or selected.

### 4.3 Unit rooms — `/admin/unit/<id>` → **Rooms**

Rooms are markers on the **unit plan image**, each linked to one or more scenes.

1. Make sure **Plan Image** is set first — the editor draws on it.
2. Fill the **New room** card: **Label** (`Living`), **Short label** (`Living`), and tick the **scenes** that belong to it.
3. Press **Place a room**, then click the room on the plan. The click is measured against the image itself — the
   same 0–1 frame the public navigator, floor-plan modal and apartment panel use — so a marker lands in the
   same spot everywhere.
4. Or click the plan directly for a quick room and complete its details afterwards.
5. Click a marker on the plan to open its row — the room list scrolls to that room, so the fields on
   screen are always the ones you clicked. Drag a marker to reposition it; `Repeat` and the delete
   button sit on each room row.

Each marker is a **Room** record (§3.8): saving the unit stores `label`, `shortLabel`, `sceneIds` and
the plan position (`planX` / `planY`, fractions of the plan 0–1). New rooms get an id from their label,
namespaced by unit (`unit-2br-1a-1504--living`), and the room rows are synced on every save — adding,
moving or removing a marker in this editor does the same to the collection.

The apartment panel builds its **Apartment navigator** from these rooms. A unit with no rooms still
loads, but shows no room list and no plan markers.

### 4.4 Default 360° view — `/admin/scene/<id>` → **Default 360° view**

Where the panorama starts for the visitor.

1. Open the scene; the panorama in this panel is independent of the hotspot editor's.
2. Drag (and scroll) until the framing is what a visitor should see first.
3. Press **Use this view as the default** — the Yaw / Pitch / Zoom boxes fill in.
4. **Preview the default** animates back to it; **Clear** removes it.

The public viewer opens the scene here and **Reset view** returns to it. Without a default the viewer
picks its own framing. A good default shows the room's defining feature (the balcony, the view) rather
than a blank wall.

---

## 5. Where each field appears

| Public element | Comes from |
|---|---|
| Globe country badge and camera | `Country.name`, `isoCode`, `latitude`, `longitude`, `zoom` |
| Globe project pin | `Project.name`, `latitude`, `longitude`, `heroImage` |
| Breadcrumb and page title | `Project.name`, `Unit.code`, `Unit.floor` |
| Master-plan render | `Masterplan.image`, `video`, `poster` |
| Building outline on the plan | `Tower.overlay` |
| Filter chips | `ViewFilter.label` (ids matched against `Tower.views`) |
| Tower page hero and facts | `Tower.heroImage`, `name`, `code`, `floors`, `availableUnits`, `handover`, `description` |
| Tower page residence buttons | one button per published unit of the tower, labelled `<Unit.type> · <Unit.floor>` (see §3.7) |
| Master plan *Exterior views* | every published exterior `Amenity` of the project that has a matching `masterplan → amenity` clip, with the tower it opens under |
| Tower page amenity buttons | `Amenity.name` of the tower's own amenities plus the project-wide ones (see §3.5) |
| Exterior 360° page | `Amenity.sceneId` → `Scene.src`, `title`, `caption`, `hotspots` |
| Apartment panel | `Unit.code`, `type`, `floor`, `bedrooms`, `bathrooms`, `parking`, areas, `views`, `price`, `currency`, `status` |
| Apartment navigator and room list | `Room` rows of the unit, ordered by `sortOrder` |
| Floor-plan modal | `Unit.planImage`, `planAspect`, and the `Room` plan positions |
| 360° tour | `Unit.scenes`, `Unit.firstSceneId` and every scene a room lists → `Scene` records; opens at `Scene` default view |
| "Views in <room>" thumbnails | the room's `Scene Ids` in their stored order |
| Transition videos | `TransitionClip` rows: `videoBase`, `poster`, `label`, matched by From/To View + Tower Id + Amenity Id (§3.10) |

---

## 6. Recipes

### Recipe A — a new country with a project

1. `/admin/country` → **New**: Name `Saudi Arabia`, ISO `SA`, lat/lng of Riyadh, Zoom `5.5` → **Published** → Save.
2. `/admin/project` → **New**: choose **Country Id** = `saudi-arabia`, fill name, slug, location, city, district, country, coordinates, handover, tower/unit counts → Save.
3. `/admin/masterplan` → **New**: Project Id = the new project, upload **Image**, optional **Video**/**Poster** → Save.
4. The globe now shows the country badge and, after the master plan exists, the project page loads.

### Recipe B — a tower on the master plan

1. Upload the tower render with **Hero Image → Upload file**.
2. `/admin/tower` → **New**: Project Id, Name, Code, Floors, Handover, Description.
3. **Overlay → Redraw shape**, click the building's corners on the plan, **Enter**.
4. Tick the **Views** chips that apply (they must exist as View Filters first).
5. **Published** → Save. Hover the building on the public master plan to confirm.

### Recipe C — an apartment tour

1. Upload the panoramas: `/admin/scene` → **New** per room (`2bhk-01` Living room, `2bhk-03` Kitchen…), each with **Src** (the panorama), **Preview**, **Title**, **Caption**.
2. In each scene, add **Hotspots** that point at the adjacent rooms (§4.1).
3. `/admin/unit` → **New**: Tower Id, Code, Type, Floor, bedrooms/baths/parking, areas, **Plan Image**, **Plan Aspect**.
4. Tick the **Scenes** that belong to the apartment; set **First Scene Id** to the one the tour opens on.
5. **Rooms**: add each room, tick its scenes, place it on the plan (§4.3).
6. Status, Price, Currency → **Published** → Save.
7. Open `/units/<id>/tour/<firstSceneId>` and walk the tour.

### Recipe D — an exterior amenity

1. `/admin/scene` → **New**: the exterior panorama (`pool-deck`), title and caption.
2. `/admin/amenity` → **New**: Project Id, **Tower Id** (empty for every tower of the project), Name `Pool deck`, Category `exterior`, **Scene Id** = `pool-deck`, thumbnail, description.
3. Save. The tower page (and the master plan's *Walk the …* button) picks it up within 30 seconds; open `/towers/<tower>/amenities/<amenity id>` to check the 360° itself.

### Recipe E — take content offline

Open the record → **Unpublish** (or untick **Published** → Save). The public API stops returning it
within 30 seconds; nothing is deleted.

---

## 7. Rules and gotchas

| Rule | Why |
|---|---|
| **Id and Slug are locked after saving** | They appear in URLs and in cross-references; renaming breaks links |
| **`Unit.firstSceneId` must exist in `Unit.scenes`** | The dropdown only offers that unit's scenes; if the scene is later removed the tour opens the first remaining scene |
| **A unit with no scenes shows "No 360° tour yet"** | The tower page still lists the residence; tick **Scenes** and pick a **First Scene Id** to make the tour play |
| **A room keeps working even if its scene is not ticked in `Scenes`** | The tour endpoint adds every scene a room lists, so the room button never sends the visitor to another room |
| **`Scene.roomId` is only a legacy hint** | Hidden in the CMS. The apartment panel and navigator match the current room by the room's own scene list, so a stale Room Id cannot highlight the wrong room |
| **`Plan Aspect` = image width ÷ height** | A wrong value stretches the room markers |
| **Tower views store View Filter *ids*, Unit views store *labels*** | The filter bar matches ids; the apartment panel prints labels |
| **A tower-specific amenity disappears from the other towers** | `Amenity.towerId` scopes it; clear the field to share it across the project |
| **Slugs are case-sensitive** | A project saved with slug `Dubai-project` is only reachable at `/abu-dhabi/Dubai-project`; prefer lowercase slugs |
| **Scene ids are plain strings in units and amenities** | Deleting a scene leaves those references dangling — fix the unit and amenity that pointed at it |
| **Deleting a tower deletes its units**; deleting a project deletes its towers, master plan and amenities | Cascades are on; unpublish instead of delete while in doubt |
| **Deleting a country only unlinks its projects** | They move to the "unassigned" globe bucket |
| **Overlay is fractions of the plan** | The editor writes x/y/width/height as percentages of the image, so it survives a re-export at another resolution |
| **Edits take up to 30 s to appear publicly** | The public API is cached for 30 s (`stale-while-revalidate` up to 5 min); hard-refresh while reviewing |
| **Images: upload or paste a path** | `/media/...` are the pre-generated design assets; `/v1/media/...` are uploads. Uploads are limited to 200 MB and PNG/JPEG/WebP/AVIF/GIF/SVG/MP4/WebM |
| **`translations` and `seo` are hidden** | Columns kept for the Arabic and SEO phases |
| **Deleting a Media Asset removes its database copy, not the Blob file** | Bytes stored in PostgreSQL are deleted with the asset; a file uploaded to Vercel Blob stays in the store |

---

## 8. Admin URL reference

| Collection | URL |
|---|---|
| Country | `/admin/country` |
| Project | `/admin/project` |
| Masterplan | `/admin/masterplan` |
| Tower | `/admin/tower` |
| Unit | `/admin/unit` |
| Unit Status History (read-only) | `/admin/unit-status-history` |
| Scene | `/admin/scene` |
| Amenity | `/admin/amenity` |
| Transition Clip | `/admin/transition-clip` |
| View Filter | `/admin/view-filter` |
| Site Settings | `/admin/site-settings` |
| Media Asset | `/admin/media-asset` |
| Enquiry | `/admin/enquiry` |
| Users · Roles · Activity log | `/admin/users` · `/admin/roles` · `/admin/audit` |

All URLs are lowercase; older `/admin/Unit/...` links still resolve.
