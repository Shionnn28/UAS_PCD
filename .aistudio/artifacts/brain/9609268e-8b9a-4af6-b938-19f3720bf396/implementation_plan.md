# Bundled CCTV Asset & Directory Resolution Plan

Replace the authentication-gated external Stitch image URL with a locally bundled high-angle parking lot CCTV image so both the Auto-ROI Workbench and Model Evaluation views render reliably locally and on Vercel without Google account cookies.

## User Review & Critical Decisions

> [!IMPORTANT]
> **GitHub Repository Scope (`UAS_PCD`)**: Changes made here are applied directly to this project workspace. Because this assistant cannot push directly to external GitHub repositories, once you approve this plan and the updates are applied, you can commit/sync the updated workspace to your **`UAS_PCD`** repository (instead of `UAS_PCD_release`). No code references in the app hardcode `UAS_PCD_release`.

- **Default Stage Imagery (Recommended)**: Generate and bundle a realistic high-angle daylight parking lot CCTV image directly inside the application's static public assets rather than relying on the Google-authenticated external link.
- **Cross-Screen Consistency (Recommended)**: Point both the **Auto-ROI Workbench** (main stage + cropped slot thumbnails) and **Model Evaluation** (edge-case patch previews) to the bundled local image, and align slot coordinates to match the new frame.
- **Alternative**: If you already have your own `cam_07_daylight.jpg` photo on your computer, you can drop it into the repository's static public image folder after we create it.

---

## 1. Overview & Core Concept

- **What It Does**: Eliminates the broken external image dependency caused by Google Sign-In redirects (`accounts.google.com/ServiceLogin`), ensuring the default `CAM-07` parking lot scene and its cropped ROI patches render immediately for every visitor.
- **Target Audience**: Computer vision engineers, parking operations analysts, and stakeholders testing ParkSight Lab locally or via Vercel preview/production links.
- **Key Value**: Zero external auth failures, instant static asset delivery via Next.js, and 100% alignment between the CCTV backdrop and the overlaid bounding boxes.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. Opening **Workbench** loads the bundled daylight high-angle CCTV frame immediately inside the 16:9 stage with aligned `Vacant (0)` and `Occupied (1)` overlays.
  2. Clicking any slot on the canvas or in **Cropped ROI Patches** highlights the bay and crops directly from the bundled local image.
  3. Switching to **Model Evaluation** renders the edge-case misclassification thumbnails from the same reliable local asset.
  4. Uploading a custom CCTV frame continues to run live server-side Auto-ROI segmentation via Gemini Vision, with a one-click reset back to the bundled `CAM-07` frame.
- **Visual Identity & Theme**:
  - Preserves the ParkSight Lab warm stone canvas (`#FBF9F6`), crisp white elevated panels (`#FFFFFF`), cobalt primary accents (`#00288E`), and semantic binary status tokens (`#15803D` for Vacant, `#DC2626` for Occupied).
  - Keeps tabular monospace figures (`Space Mono`) paired with `Space Grotesk` headings and `Plus Jakarta Sans` UI copy.
- **Interactive Feedback & Motion**:
  - Instant zero-latency image rendering on initial load, smooth 120ms hover/selection transitions on ROI polygons, and a clean fallback state if a user-provided image fails to decode.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Bundled Local Image vs. Hotlinked External URL**
  - *Chosen Approach*: Bundle a generated high-angle parking lot CCTV image in the application's static public assets directory.
  - *Why*: External Stitch links redirect to Google login when requested by Next.js's server-side image optimizer or unauthenticated browsers. A static local asset works offline, locally, and across all Vercel deployments.
  - *Alternatives Considered*: Disabling Next.js image optimization on an `<img>` tag (still breaks for incognito users, Vercel visitors, or anyone not signed into the original Google account).

- **Decision 2: Re-aligning Default ROI Coordinates**
  - *Chosen Approach*: Generate the new high-angle parking lot image first, then calibrate the 13 default `CAM-07` slot bounding boxes and crop coordinates to match the actual vehicles and open spaces in that image.
  - *Why*: Ensures every green `Vacant (0)` and red `Occupied (1)` box, plus every cropped patch thumbnail, aligns accurately with the visible parking bays.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌──────────────────────────────────────────────────────────────────────┐
│                    Static Public Image Asset                         │
│            (Bundled CAM-07 Daylight CCTV Parking Frame)              │
└──────────────────────────┬───────────────────────┬───────────────────┘
                           │                       │
                           ▼                       ▼
┌───────────────────────────────┐     ┌────────────────────────────────┐
│   Shared Parking Dataset      │     │    Server-Side Vision Route    │
│  (Default Slots + Eval Data)  │     │  (Custom CCTV Upload Analysis) │
└──────────────┬────────────────┘     └───────────────┬────────────────┘
               │                                      │
       ┌───────┴────────┐                             │
       ▼                ▼                             │
┌─────────────┐  ┌─────────────────┐                  │
│  Workbench  │  │ Model Evaluation│◄─────────────────┘
│   Stage &   │  │  Edge-Case Log  │
│  Inspector  │  │   & Benchmarks  │
└─────────────┘  └─────────────────┘
```

- **Data Model & State**: A single default image constant and slot coordinate table power both the Workbench default view and the Model Evaluation patch previews; custom user uploads temporarily override the active image and slot list in client state with a reset action back to the bundled frame.
- **Interactive Component & State Mapping**: Stage visualization toggles (`Binary Composite`, `Auto-ROI Boxes`, `Original CCTV`), inspector filter chips (`All`, `Vacant (0)`, `Occupied (1)`), and slot selection remain synchronized across the SVG overlay and cropped thumbnail list.
