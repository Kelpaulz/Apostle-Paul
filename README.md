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
