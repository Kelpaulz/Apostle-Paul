import type { ServicePlan } from "@/types/presenter";

export const INITIAL_SERVICES: ServicePlan[] = [
  {
    id: "svc-sunday-morning",
    title: "Sunday Morning Worship",
    dateLabel: "This Sunday · 10:00 AM",
    items: [
      {
        id: "folder-preservice",
        type: "folder",
        name: "Pre-Service & Announcements",
        color: "emerald",
        collapsed: false,
        notes: "Loop before 10:00 AM start with countdown timer.",
        children: [
          {
            id: "item-welcome",
            type: "custom",
            deck: {
              id: "deck-welcome",
              title: "Pre-Service Welcome & Announcements",
              kind: "announcement",
              autoAdvanceSeconds: 8,
              slides: [
                {
                  id: "w-1",
                  heading: "Welcome to Worship",
                  body: "We're so glad you're here today.\nService begins shortly — feel free to connect and grab coffee in the foyer.",
                  notes: "Run with Pre-Service Countdown timer enabled.",
                },
                {
                  id: "w-2",
                  heading: "Wednesday Prayer & Fellowship",
                  body: "Join us Wednesday at 6:30 PM in the Fellowship Hall.\nChildcare & Youth Group meet upstairs.",
                  notes: "Announcement loop slide 2",
                },
                {
                  id: "w-3",
                  heading: "Community Food Pantry Drive",
                  body: "Drop off non-perishable items in the lobby baskets throughout this month.\nThank you for serving our neighbors!",
                  notes: "Announcement loop slide 3",
                },
              ],
            },
          },
        ],
      },
      {
        id: "folder-song-service",
        type: "folder",
        name: "Song Service",
        color: "amber",
        collapsed: false,
        notes: "Opening worship set",
        children: [
          {
            id: "item-song-holy",
            type: "song",
            songId: "song-holy-holy-holy",
          },
          {
            id: "item-song-amazing-grace",
            type: "song",
            songId: "song-amazing-grace",
          },
          {
            id: "item-song-it-is-well",
            type: "song",
            songId: "song-it-is-well",
          },
        ],
      },
      {
        id: "folder-scripture-sermon",
        type: "folder",
        name: "Scripture & Sermon",
        color: "sky",
        collapsed: false,
        notes: "Pastor Daniel · Philippians 4",
        children: [
          {
            id: "item-bible-psalm23",
            type: "bible",
            passage: {
              reference: "Psalms 23:1-6",
              book: "Psalms",
              chapter: 23,
              startVerse: 1,
              endVerse: 6,
              versionId: "WEB",
              parallelVersionId: null,
              versesPerSlide: 2,
            },
          },
          {
            id: "item-sermon-notes",
            type: "custom",
            deck: {
              id: "deck-sermon",
              title: "Sermon: Walking in Steady Peace",
              kind: "sermon",
              slides: [
                {
                  id: "s-1",
                  heading: "Walking in Steady Peace",
                  body: "Philippians 4:4-9 · Pastor Daniel\n\n1. Rejoice in who God is, not just your circumstances.",
                  notes: "Wait for Pastor Daniel's intro cue before advancing to Point 2.",
                },
                {
                  id: "s-2",
                  heading: "Walking in Steady Peace",
                  body: "2. Trade anxious carrying for thankful prayer.\n\n\"In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.\"",
                  notes: "Point 2",
                },
                {
                  id: "s-3",
                  heading: "Walking in Steady Peace",
                  body: "3. Guard your mind with what is true, honorable, and lovely.\n\nThe peace of God guards our hearts and thoughts in Christ Jesus.",
                  notes: "Transition into Communion / Closing Song",
                },
              ],
            },
          },
          {
            id: "item-bible-phil4",
            type: "bible",
            passage: {
              reference: "Philippians 4:4-7",
              book: "Philippians",
              chapter: 4,
              startVerse: 4,
              endVerse: 7,
              versionId: "WEB",
              parallelVersionId: "RVR1909",
              versesPerSlide: 1,
            },
          },
        ],
      },
      {
        id: "folder-closing",
        type: "folder",
        name: "Closing & Benediction",
        color: "violet",
        collapsed: false,
        children: [
          {
            id: "item-song-doxology",
            type: "song",
            songId: "song-doxology",
          },
        ],
      },
    ],
  },
  {
    id: "svc-midweek-prayer",
    title: "Midweek Prayer Night",
    dateLabel: "Wednesday · 6:30 PM",
    items: [
      {
        id: "mw-folder-worship",
        type: "folder",
        name: "Worship & Hymns",
        color: "amber",
        collapsed: false,
        children: [
          {
            id: "mw-song-be-thou",
            type: "song",
            songId: "song-be-thou-my-vision",
          },
          {
            id: "mw-song-come-thou",
            type: "song",
            songId: "song-come-thou-fount",
          },
        ],
      },
      {
        id: "mw-folder-word",
        type: "folder",
        name: "Prayer & Devotional",
        color: "sky",
        collapsed: false,
        children: [
          {
            id: "mw-bible-isa40",
            type: "bible",
            passage: {
              reference: "Isaiah 40:28-31",
              book: "Isaiah",
              chapter: 40,
              startVerse: 28,
              endVerse: 31,
              versionId: "KJV",
              parallelVersionId: null,
              versesPerSlide: 2,
            },
          },
        ],
      },
    ],
  },
];
