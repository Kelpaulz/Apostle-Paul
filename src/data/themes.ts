import type { DisplaySettings, ThemePreset } from "@/types/presenter";

export const THEME_PRESETS: ThemePreset[] = [
  // Live Motion Themes
  {
    id: "live-aurora-worship",
    name: "Aurora Sanctuary",
    description: "Drifting teal, indigo & amber northern light ribbons",
    backgroundCss:
      "radial-gradient(ellipse at 50% 25%, #0f172a 0%, #061224 55%, #020617 100%)",
    backgroundStyle: "aurora",
    liveEffect: "aurora",
    textColor: "#f8fafc",
    accentColor: "#5eead4",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-ember-glow",
    name: "Candlelight Embers",
    description: "Warm cathedral amber glow with softly rising bokeh embers",
    backgroundCss:
      "radial-gradient(circle at 50% 75%, rgba(180, 83, 9, 0.36) 0%, #1c1008 55%, #090503 100%)",
    backgroundStyle: "aurora",
    liveEffect: "embers",
    textColor: "#fffbeb",
    accentColor: "#fbbf24",
    secondaryColor: "#fde68a",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-starlight-drift",
    name: "Starlight Night",
    description: "Deep midnight sky with gently twinkling stars and nebula",
    backgroundCss:
      "radial-gradient(ellipse at 50% 20%, rgba(59, 130, 246, 0.2) 0%, #090d1f 55%, #02040a 100%)",
    backgroundStyle: "aurora",
    liveEffect: "stars",
    textColor: "#f8fafc",
    accentColor: "#93c5fd",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-radiant-beams",
    name: "Radiant Beams",
    description: "Slow golden light rays sweeping softly across deep indigo",
    backgroundCss:
      "linear-gradient(160deg, #0f172a 0%, #1e1b4b 55%, #09090b 100%)",
    backgroundStyle: "aurora",
    liveEffect: "beams",
    textColor: "#ffffff",
    accentColor: "#fcd34d",
    secondaryColor: "#e2e8f0",
    fontFamily: "sans",
    textShadow: true,
    scrimOpacity: 0.18,
  },
  {
    id: "live-still-waters",
    name: "Living Waters",
    description: "Calm ocean cyan ripples pulsing gently in the sanctuary",
    backgroundCss:
      "radial-gradient(circle at 50% 50%, #0c4a6e 0%, #082f49 48%, #020617 100%)",
    backgroundStyle: "aurora",
    liveEffect: "ripples",
    textColor: "#f0f9ff",
    accentColor: "#38bdf8",
    secondaryColor: "#bae6fd",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.18,
  },
  {
    id: "live-pentecost-flame",
    name: "Pentecost Flame",
    description: "Deep crimson-ember backdrop with warm rising sparks",
    backgroundCss:
      "radial-gradient(circle at 50% 80%, #7f1d1d 0%, #2a0a0a 52%, #0a0404 100%)",
    backgroundStyle: "aurora",
    liveEffect: "embers",
    textColor: "#fff7ed",
    accentColor: "#fb923c",
    secondaryColor: "#fed7aa",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.16,
  },
  {
    id: "live-emerald-mist",
    name: "Emerald Mist",
    description: "Peaceful evergreen forest tones with drifting morning mist",
    backgroundCss:
      "radial-gradient(ellipse at 45% 28%, #065f46 0%, #062f26 55%, #02120e 100%)",
    backgroundStyle: "aurora",
    liveEffect: "aurora",
    textColor: "#ecfdf5",
    accentColor: "#34d399",
    secondaryColor: "#a7f3d0",
    fontFamily: "sans",
    textShadow: true,
    scrimOpacity: 0.18,
  },
  {
    id: "live-royal-glory",
    name: "Royal Glory",
    description: "Regal deep violet cathedral with slow sweeping light rays",
    backgroundCss:
      "linear-gradient(160deg, #2e1065 0%, #1e1b4b 52%, #090514 100%)",
    backgroundStyle: "aurora",
    liveEffect: "beams",
    textColor: "#f5f3ff",
    accentColor: "#c4b5fd",
    secondaryColor: "#ddd6fe",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.18,
  },
  {
    id: "live-peaceful-dusk",
    name: "Peaceful Dusk",
    description: "Twilight plum-indigo horizon gently breathing behind lyrics",
    backgroundCss:
      "linear-gradient(180deg, #17153b 0%, #3b1c4a 65%, #12091a 100%)",
    backgroundStyle: "aurora",
    liveEffect: "horizon",
    textColor: "#fdf4ff",
    accentColor: "#f472b6",
    secondaryColor: "#fbcfe8",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-heavenly-dust",
    name: "Golden Glory Dust",
    description: "Warm sanctuary slate with floating golden dust motes",
    backgroundCss:
      "radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 58%, #030712 100%)",
    backgroundStyle: "aurora",
    liveEffect: "dust",
    textColor: "#fefce8",
    accentColor: "#facc15",
    secondaryColor: "#fef08a",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.18,
  },
  {
    id: "live-snowfall-grace",
    name: "Silent Night Grace",
    description: "Winter midnight sapphire with peaceful drifting snow light",
    backgroundCss:
      "linear-gradient(180deg, #0c1938 0%, #091229 55%, #020617 100%)",
    backgroundStyle: "aurora",
    liveEffect: "snow",
    textColor: "#f8fafc",
    accentColor: "#7dd3fc",
    secondaryColor: "#bae6fd",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.16,
  },

  // Static & Classic Themes
  {
    id: "sanctuary-indigo",
    name: "Sanctuary Indigo",
    description: "Deep midnight navy with a subtle warm amber glow",
    backgroundCss:
      "radial-gradient(ellipse at 50% 18%, rgba(217, 119, 6, 0.22) 0%, rgba(15, 23, 42, 0.94) 48%, #020617 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#f8fafc",
    accentColor: "#fbbf24",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.2,
  },
  {
    id: "cathedral-amber",
    name: "Cathedral Amber",
    description: "Rich espresso and golden tones suited for classic hymns",
    backgroundCss:
      "radial-gradient(circle at 50% 25%, rgba(180, 83, 9, 0.34) 0%, rgba(41, 24, 14, 0.96) 55%, #120905 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#fffbeb",
    accentColor: "#fcd34d",
    secondaryColor: "#fde68a",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.25,
  },
  {
    id: "velvet-crimson",
    name: "Communion Crimson",
    description: "Deep burgundy charcoal suited for reflection and communion",
    backgroundCss:
      "radial-gradient(ellipse at 50% 20%, rgba(159, 18, 57, 0.30) 0%, rgba(24, 12, 20, 0.96) 58%, #090509 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#fff1f2",
    accentColor: "#fda4af",
    secondaryColor: "#fecdd3",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.25,
  },
  {
    id: "obsidian-clean",
    name: "Obsidian Clean",
    description: "Ultra-high-contrast charcoal slate for bright rooms",
    backgroundCss: "linear-gradient(180deg, #0f172a 0%, #020617 100%)",
    backgroundStyle: "solid",
    liveEffect: "none",
    textColor: "#ffffff",
    accentColor: "#38bdf8",
    secondaryColor: "#94a3b8",
    fontFamily: "sans",
    textShadow: false,
    scrimOpacity: 0,
  },
  {
    id: "dawn-light",
    name: "Morning Light",
    description: "Warm sunlit cream canvas with crisp dark ink text",
    backgroundCss:
      "radial-gradient(circle at 50% 15%, #fffbeb 0%, #f5f0e6 55%, #e7dfd1 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#1c1917",
    accentColor: "#b45309",
    secondaryColor: "#57534e",
    fontFamily: "serif",
    textShadow: false,
    scrimOpacity: 0,
  },
  {
    id: "custom-backdrop",
    name: "Custom Image Backdrop",
    description: "Displays your custom image URL behind a readable dark scrim",
    backgroundCss: "linear-gradient(180deg, #090d16 0%, #030712 100%)",
    backgroundStyle: "image",
    liveEffect: "none",
    textColor: "#ffffff",
    accentColor: "#fbbf24",
    secondaryColor: "#e2e8f0",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.56,
  },
];

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  themeId: "live-aurora-worship",
  customThemes: [],
  fontScale: 1,
  textAlign: "center",
  overscanPadding: true,
  showFooter: true,
  churchName: "Grace Community Church",
  churchSubtitle: "Sunday Morning Worship · Welcome Home",
  customLogoUrl: "",
  customBackgroundUrl:
    "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=1920&q=80",
  transitionStyle: "fade",
  lowerThirdBg: "transparent",
  lowerThirdPosition: "bottom",
};

export function getAllThemes(customThemes: ThemePreset[] = []): ThemePreset[] {
  return [...customThemes, ...THEME_PRESETS];
}

export function getThemePreset(
  themeId?: string | null,
  customThemes: ThemePreset[] = []
): ThemePreset {
  const all = getAllThemes(customThemes);
  return all.find((t) => t.id === themeId) ?? THEME_PRESETS[0];
}

export function isLiveTheme(theme: ThemePreset): boolean {
  return (
    theme.backgroundStyle === "video" ||
    (Boolean(theme.liveEffect) && theme.liveEffect !== "none")
  );
}
