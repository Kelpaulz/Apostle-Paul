# Church Presenter (Working Title)

A browser-based presentation app for projecting scriptures, hymns, and worship lyrics cleanly and reliably during church services.

## Initial Vision
- **Zero-install web app:** Open in any modern browser, drag the Audience window to the projector/TV, and run the service.
- **Offline-first reliability:** Service orders, hymns, and bundled Bible translations cached locally so Sunday service never depends on unstable Wi-Fi.
- **Calm live-operator UX:** Built for volunteers—keyboard shortcuts, instant scripture lookup, non-linear song section jumps (`V1`, `C`, `V2`, `B`), and emergency panic buttons (`Black`, `Clear`, `Logo`).

## Brainstorming Checklist (To Decide)
- [ ] **Project Name:** (currently `church-presenter`)
- [ ] **Bible Translations:** Public-domain offline translations (KJV, WEB, ASV) vs. licensed API translations (NIV, ESV, NKJV, NLT)
- [ ] **Hymn & Song Format:** Built-in classic hymnal, custom paste/editor, ChordPro/OpenLyrics import, CCLI footer support
- [ ] **Screen Modes:** Operator + Main Projector (MVP) vs. Stage/Confidence Monitor
- [ ] **Sync Model:** Single-computer dual window (`BroadcastChannel` + `IndexedDB`) vs. multi-device remote control (WebSockets / Supabase Realtime)
- [ ] **Extra Media (v1 vs. v2):** Announcement slides, sermon outlines, pre-service countdown timer, image/video backgrounds

## Proposed Tech Stack (TBD)
- Next.js (React + TypeScript) + Tailwind CSS + shadcn/ui
- Local persistence via IndexedDB + PWA offline support
- Optional cloud sync via Supabase / Firebase

## OBS Lower-3rds Setup
The `/lower-thirds` view renders live lyrics, scripture, and alerts as a livestream overlay designed for OBS Studio's **Browser Source**.

1. In OBS Studio, go to **Sources** → **`+` → Browser**.
2. Name it (e.g., `Apostle Paul Lower-3rds`) and click **OK**.
3. Configure the source:
   - **URL**: `http://localhost:3001/lower-thirds` *(or your machine's LAN IP if OBS runs on another PC, e.g., `http://<LAN-IP>:3001/lower-thirds`)*
   - **Width**: `1920`
   - **Height**: `1080`
4. Place the Browser Source **above** your camera/video source in the OBS Sources list.

### Background Modes
Configure in **Settings & Themes → Lower-Thirds (OBS)** or via the hover controls inside `/lower-thirds` *(in OBS, right-click the source → **Interact**)*:
- **`transparent`** *(recommended for OBS Browser Source)*: Clear background with no chroma key filter needed.
- **`chroma` (`#00FF00`)**: Green screen background for window/HDMI/NDI capture — add **Filters → Effect Filters → Chroma Key** in OBS.
- **`dark`**: Solid dark background for standalone testing or picture-in-picture use.

### Position & Live Sync
- **Position (`bottom` / `top`)**: Displays the overlay bar at the bottom (default lower-third) or top of the frame.
- **Automatic Sync**: Updates in real time via `BroadcastChannel` (same browser) and `/api/sync` (OBS / other devices on LAN) whenever you change slides, Bible translations, alerts, or override modes.
- **Overrides**: Activating **Black**, **Clear**, or **Logo** automatically hides the lyric/scripture lower-third so the camera feed stays clean.
