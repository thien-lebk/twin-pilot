# Project: Real Estate Interactive Experience – Pilot Implementation

## 1. Project Overview

We need to build a small but functional pilot version of an existing real-estate visualization application.

The purpose is to demonstrate the core user experience of navigating from an overall development master plan to individual towers, exterior amenities, and interactive 360° virtual tours.

The client will provide:
- UI/UX designs from an existing completed project.
- Master plan rendering.
- Individual tower renderings.
- Exterior amenity renderings.
- 360° exterior panorama images.
- 360° promenade panorama images.
- Existing application URL for reference, including its navigation tree and different branches.
- An Excel file containing the recommended technical stack and implementation technologies from the technical assessment.
bellow is exel data:
Platform component	Development scope	Development method (in one line)	Code language	Why this approach	Dependencies / required inputs (360 renders, images, UI design brief file type, etc.)

UI / UX	Design system, navigation and user journey	React and TypeScript, with Tailwind, built from the supplied Figma file.	TypeScript	A shared component set means the next project changes content and theme, not the navigation model.	Figma (or equivalent) for desktop and phone, including empty, loading and error states. Logo, colours and type.
UI / UX	Responsive layouts, touchscreen behaviour and accessibility	Responsive layout, large touch targets, portrait guidance on phones, then a keyboard and contrast pass.	TypeScript, CSS	The same build has to work on a phone, a laptop, and a meeting-room touchscreen.	Phone and touchscreen frames in the design file, plus the device list to test.
World map	Global map, project locations and initial navigation	Mapbox GL JS with a hosted map style and project coordinates.	TypeScript	Mapbox supports Arabic labels and is the same class of map the reference uses. We do not draw the base map.	A Mapbox account in the client's name. Project coordinates, names and thumbnails.
World map	Markers, search, filters and map interactions	Mapbox markers with client-side search and a short filter list.	TypeScript	Search can stay in the browser while the project list is small.	A list of which projects are internal, which are external links, and which filters sales wants on day one.
City map	City context, roads, districts and navigation	Mapbox GL city style. Roads and districts come from the map service.	TypeScript	We style the vendor map. An illustrated city drawn from scratch is an art task, not this row.	City centre, bounds, and any district highlight the brand wants emphasised.
City map	Points of interest, search and contextual overlays	Google Places for nearby categories, drawn as a Mapbox overlay, plus a directions link.	TypeScript	Place data stays with Google. We store the category list and the pin style only.	A Google Cloud billing account. The category list. Copy in English and Arabic.
Masterplan	Interactive masterplan rendering and navigation	Short web video (MP4 or HLS), a poster frame, preload of the next clip, and a hotspot layer.	TypeScript	Pre-rendered video is what makes the reference feel immediate. A live 3D scene in the browser is a different product.	Web-ready films, or masters approved for encoding. Poster stills. A storyboard of which clip plays between which views. Hotspot positions.
Masterplan	Plot and building selection, filters and status overlays	Hotspots bound to buildings. Filters and status colour come from one inventory record.	TypeScript	The masterplan, the floor plan and the home screen must read the same status.	The CRM status list, building hotspot positions, and the filters required for launch.
Masterplan	Unit availability, project data and content updates	Inventory from the API. Price and status change in the admin, without a new code release.	TypeScript	Sales status has to change on the day the CRM changes, without a developer.	A sample inventory export, and the rule for who may change a price.
Building	Building viewer, floor selection and spatial navigation	Floor-plan image, SVG outline per home, pan and zoom, floor switcher.	TypeScript	Supplied SVG outlines keep this row as engineering. Tracing outlines from a flat image is extra and is not included.	One image per floor, an aligned SVG outline per home, and the floor names.
Building	Unit stack, availability and building-level data	Floor-by-floor home list from the same API record as the floor plan.	TypeScript	One record feeds the stack, the plan and the home screen, so they cannot drift apart.	Inventory spreadsheet or CRM field list, with a stable id per home.
Apartment	Unit details, floor plans, gallery and specifications	Home screen for facts, gallery, brochure download and the unit floor plan.	TypeScript	A new home type is new content, not a new page design.	Gallery images, brochure PDFs, specification copy and payment-terms text, in English and Arabic.
Apartment	360° tour, 3D model, hotspots and media presentation	Embed the supplied tour link, or play an equirectangular panorama with hotspots.	TypeScript	We connect the tour we are given. Building a tour-authoring tool is a different product.	One sample tour in week 1, then the full set: either a URL, or panoramas plus a hotspot list. Room names in both languages.
Apartment	Comparison, favourites and enquiry capture	Shortlist kept on the device, compare up to three, enquiry form posted to the API.	TypeScript	The shortlist can stay on the device. The enquiry has to be stored on the server.	Final form fields, the consent text, and the sales inbox.
Backend	Application architecture and API layer	One TypeScript REST API, described with OpenAPI, used by the public site and the admin.	TypeScript	One language across the interface and the API keeps a two-person team in the same codebase.	Field list signed off in week 1.
Backend	Database structure, data model and migrations	PostgreSQL with versioned SQL migrations.	SQL, TypeScript	Relational data fits inventory, and migrations keep staging and production aligned.	A real sample export, including one home that has a tour and a gallery.
Backend	CMS / admin panel and content management	Custom admin in the same React app, behind staff login.	TypeScript	This hierarchy is a poor fit for a generic page builder. A focused admin is faster to finish and easier to reuse next month.	Who may edit, and who may only view. A short walkthrough of the edits the team does today.
Backend	Authentication, roles, permissions and security	Staff email login, roles, hashed passwords, rate limits and a bot check on the public enquiry form.	TypeScript	The form is checked on the server. A check that lives only in the browser does not count.	Staff list and roles. Privacy text for the form. How long a raw IP address may be kept.
Backend	CRM, enquiry, email and notification integrations	A replaceable CRM adapter, plus transactional email to the sales inbox.	TypeScript	Only the adapter knows the CRM. The next client can use a different sales system without a rewrite.	CRM sandbox, credentials and a field map before the integration week. A sending domain for email.
Backend	Analytics, tracking and user profiling	First-party events in PostgreSQL, a client visit list, and optional Google Tag Manager.	TypeScript	Our own record still works when a tag manager is blocked. City comes from the IP. The raw IP is deleted after the retention period you set.	The event list for launch, the retention period, and the privacy wording.
Backend	Media storage, asset pipeline, CDN and caching	Object storage, web-ready image variants, video renditions, and a CDN.	TypeScript	The speed of the film is mostly encoding and cache headers.	Source files, a maximum size per film, and the speed target: a preloaded transition starts within about a second on a normal 20 Mbps line.

We should use these materials as the primary reference for the pilot.

This is not intended to reproduce the entire existing application. Focus on delivering a polished, working demonstration of its core functionality.

## 2. Main Objectives

1. Understand the existing application's structure and user experience.
2. Review all provided assets and UI designs.
3. Review the technical recommendations in the Excel file.
4. Select suitable technologies for rendering 360° panoramas and interactive transitions.
5. Build a small, functional application that demonstrates the complete user journey.
6. Maintain clean, modular and extensible code so the pilot can evolve into a larger application.

## 3. Core Features and User Journey

The pilot should implement the following four main steps.

### Step 1: Master Plan

- Display the overall development master plan. (Assets/Exterior Views/Master Plan View.jpg)
- Use the provided master plan rendering.
- Allow users to explore the development.
- Make relevant towers or areas selectable. (when we hovering, that building will be red)
- Provide visual indicators or interactive hotspots where appropriate.

here is master plan with data (design/mastest plan with data.png)

- When we select a building, that building will be red and a popup in the left will show the detail and and explore project button (design/master plan - towner select.png)


### Step 2: Tower Selection

- Allow users to select an individual tower from the master plan. when user click explore project in the popup, we will use video (Assets/Exterior Views/Transition Videos/Master Plan to Tower View.mp4) for the transistion
- Display the selected tower's rendering. (Assets/Exterior Views/Tower View.jpg)
- Provide a clear way to navigate back to the master plan.

### Step 3: Exterior Amenities
assest: Assets/Exterior Views/Pool Amenity 360 View.jpg
- Display exterior amenities using the provided architectural renderings.
- Allow users to explore the relevant exterior spaces.
- Provide navigation between available amenity views.
- Maintain consistent navigation and visual presentation.

### Step 4: 360° Virtual Tour
We will have a list of rooms, when user select it we will go to virtual room render
here is room map (Assets/Interior Virtual Tour/2BHK Unit Plan for Hotspots)

here is list of virtual room render data Assets/Interior Virtual Tour/2BHK Virtual Tour Renders
- Implement interactive 360° panorama viewing.
- Use the provided 360° exterior and promenade images.
- Support mouse drag, touch gestures and zoom.
- Allow users to navigate between available panorama scenes.
- Add interactive hotspots where appropriate.
- Ensure the experience works on both desktop and mobile devices.

## 4. Technical Requirements

Treat the provided Excel technical assessment as the primary source of truth for the recommended technology stack.

Before implementation:

- Review every relevant technology recommendation.
- Verify that the suggested libraries are still maintained and suitable.
- Evaluate the best current 360° panorama rendering solution.
- Check compatibility with the recommended frontend framework.
- Avoid introducing unnecessary dependencies.
- Explain any proposed changes to the recommended stack before implementing them.

For the 360° viewer, evaluate suitable solutions such as Photo Sphere Viewer, Marzipano, Pannellum or Three.js.

Choose the simplest solution that satisfies the pilot's requirements without sacrificing performance or extensibility.

## 5. UI/UX Requirements

The application should feel like a professional real-estate visualization platform rather than a basic image gallery.

Priorities:
- Follow the provided UI design and existing application as references.
- Clean, modern and premium visual presentation.
- Smooth transitions between views.
- Consistent navigation.
- Minimal and intuitive controls.
- Proper loading states.
- Responsive desktop and mobile layouts.
- Good image quality and rendering performance.

Do not spend unnecessary time implementing complex animations or secondary features. Prioritize the core experience.

## 6. Implementation Approach

Work through the following phases.

### Phase 1: Investigation

- Inspect the provided source code, if available.
- Review the Excel technical assessment.
- Review all provided images, renders and UI designs.
- Explore the reference application and understand its navigation flow.
- Identify the required assets for each step.
- Identify technical risks and dependencies.

Deliverable: A short technical overview describing the proposed architecture, technology choices and implementation plan.

### Phase 2: Architecture and Setup

- Set up the application using the recommended stack.
- Establish the main application structure.
- Create reusable components for navigation, views, transitions and panorama rendering.
- Organize assets properly.
- Keep the implementation modular.

### Phase 3: Core Implementation

Implement the four main steps in order:

1. Master Plan.
2. Tower Selection.
3. Exterior Amenities.
4. 360° Virtual Tour.

Ensure navigation between these steps works as a complete experience, not just as separate static screens.

### Phase 4: Polish and Testing

- Test the complete user journey.
- Verify panorama interactions.
- Test desktop and mobile responsiveness.
- Optimize large images and loading performance.
- Fix navigation and rendering issues.
- Check browser compatibility.
- Ensure there are no major console errors.

## 7. Scope Restrictions

This is a pilot project, so avoid unnecessary complexity.

Do not implement:
- Authentication or user management.
- Backend services unless absolutely required.
- Admin dashboards.
- Database integration.
- Complex content management.
- Features unrelated to the four core steps.

Use local or static data where possible.

However, structure the code so backend integration and additional towers, amenities and panorama scenes can be added later.

## 8. Expected Deliverables

1. A working pilot application.
2. Complete navigation through the four core steps.
3. Interactive master plan and tower selection.
4. Exterior amenity visualization.
5. Functional 360° panorama viewer.
6. Responsive UI.
7. Clean and maintainable source code.
8. README explaining setup, architecture, dependencies and how to add new assets or panorama scenes.
9. A summary of implemented features, technical decisions and remaining limitations.

## 9. Important Instructions

- Do not start coding before understanding the supplied materials.
- Do not invent missing assets or assume functionality that has not been demonstrated in the reference application.
- Use the provided designs and reference application to guide the experience.
- Follow the technical recommendations in the Excel file unless there is a clear technical reason to change them.
- Keep the implementation focused on the four core features.
- Prioritize a complete, polished user journey over implementing many secondary features.
- If something is unclear or a critical asset is missing, document it and ask for clarification rather than making major assumptions.

## Final Goal

Deliver a small but realistic version of the existing real-estate visualization application that demonstrates the complete experience:

**Master Plan → Tower Selection → Exterior Amenities → 360° Virtual Tour**

The pilot should be polished enough to demonstrate to the client and technically structured well enough to serve as the foundation for future development.