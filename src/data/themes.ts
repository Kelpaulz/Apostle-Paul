import type { DisplaySettings, ThemePreset } from "@/types/presenter";

export const THEME_PRESETS: ThemePreset[] = [
  // Broadcast Motion Presets
  {
    id: "live-ember-glow",
    name: "Warm Amber Particles",
    description: "Subtle amber particles over dark espresso backdrop",
    backgroundCss:
      "radial-gradient(circle at 50% 78%, rgba(217, 119, 6, 0.42) 0%, #1d1208 55%, #090603 100%)",
    backgroundStyle: "aurora",
    liveEffect: "embers",
    textColor: "#fafafa",
    accentColor: "#f59e0b",
    secondaryColor: "#e5e5e5",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-aurora-worship",
    name: "Deep Indigo Flow",
    description: "Slow drifting deep indigo gradient flow",
    backgroundCss:
      "radial-gradient(ellipse at 50% 25%, #172554 0%, #0f172a 55%, #030712 100%)",
    backgroundStyle: "aurora",
    liveEffect: "aurora",
    textColor: "#fafafa",
    accentColor: "#6366f1",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-radiant-beams",
    name: "Soft Daylight Rays",
    description: "Subtle diagonal light rays over neutral slate",
    backgroundCss:
      "linear-gradient(160deg, #1f2937 0%, #1e293b 55%, #09090b 100%)",
    backgroundStyle: "aurora",
    liveEffect: "beams",
    textColor: "#ffffff",
    accentColor: "#fde68a",
    secondaryColor: "#e4e4e7",
    fontFamily: "sans",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  {
    id: "live-still-waters",
    name: "Still Water Loop",
    description: "Gentle ripple motion over dark slate blue",
    backgroundCss:
      "radial-gradient(circle at 50% 50%, #0c4a6e 0%, #082f49 48%, #020617 100%)",
    backgroundStyle: "aurora",
    liveEffect: "ripples",
    textColor: "#f4f4f5",
    accentColor: "#38bdf8",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.15,
  },
  // Clean Static & Broadcast Presets
  {
    id: "pure-black-oled",
    name: "Pure Black OLED",
    description: "True #000000 matte background for high-contrast projection",
    backgroundCss: "#000000",
    backgroundStyle: "solid",
    liveEffect: "none",
    textColor: "#ffffff",
    accentColor: "#d4d4d8",
    secondaryColor: "#a1a1aa",
    fontFamily: "sans",
    textShadow: false,
    scrimOpacity: 0,
  },
  {
    id: "obsidian-clean",
    name: "Warm Charcoal",
    description: "Matte charcoal neutral surface for bright auditoriums",
    backgroundCss: "linear-gradient(180deg, #1c1917 0%, #0c0a09 100%)",
    backgroundStyle: "solid",
    liveEffect: "none",
    textColor: "#fafaf9",
    accentColor: "#d6d3d1",
    secondaryColor: "#a8a29e",
    fontFamily: "sans",
    textShadow: false,
    scrimOpacity: 0,
  },
  {
    id: "sanctuary-indigo",
    name: "Sanctuary Navy",
    description: "Deep matte navy radial gradient for classic legibility",
    backgroundCss:
      "radial-gradient(ellipse at 50% 20%, #172033 0%, #0b1120 55%, #05080f 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#f8fafc",
    accentColor: "#e2e8f0",
    secondaryColor: "#cbd5e1",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.2,
  },
  {
    id: "dawn-light",
    name: "Parchment Light",
    description: "Warm light parchment canvas with crisp dark ink text",
    backgroundCss:
      "radial-gradient(circle at 50% 15%, #fafaf9 0%, #f1efe9 55%, #e5e0d6 100%)",
    backgroundStyle: "gradient",
    liveEffect: "none",
    textColor: "#1c1917",
    accentColor: "#44403c",
    secondaryColor: "#57534e",
    fontFamily: "serif",
    textShadow: false,
    scrimOpacity: 0,
  },
  {
    id: "lower-thirds-transparent",
    name: "Lower-Thirds Transparent",
    description: "Broadcast overlay layout suited for OBS / livestream keying",
    backgroundCss: "linear-gradient(180deg, #09090b 0%, #18181b 100%)",
    backgroundStyle: "solid",
    liveEffect: "none",
    textColor: "#ffffff",
    accentColor: "#e4e4e7",
    secondaryColor: "#d4d4d8",
    fontFamily: "sans",
    textShadow: true,
    scrimOpacity: 0.55,
  },
  {
    id: "side-bar-scripture",
    name: "Side-Bar Scripture",
    description: "Left-aligned editorial framing optimized for scripture passages",
    backgroundCss: "linear-gradient(135deg, #111317 0%, #090a0d 100%)",
    backgroundStyle: "solid",
    liveEffect: "none",
    textColor: "#f4f4f5",
    accentColor: "#d4d4d8",
    secondaryColor: "#a1a1aa",
    fontFamily: "serif",
    textShadow: true,
    scrimOpacity: 0.25,
  },
  {
    id: "custom-backdrop",
    name: "Custom Image Backdrop",
    description: "Displays your custom image URL behind a readable dark scrim",
    backgroundCss: "linear-gradient(180deg, #09090b 0%, #050506 100%)",
    backgroundStyle: "image",
    liveEffect: "none",
    textColor: "#ffffff",
    accentColor: "#e4e4e7",
    secondaryColor: "#d4d4d8",
    fontFamily: "display",
    textShadow: true,
    scrimOpacity: 0.56,
  },
];

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  themeId: "live-ember-glow",
  customThemes: [],
  fontScale: 1,
  textAlign: "center",
  overscanPadding: true,
  safeMarginPercent: 5,
  scrimOpacity: 0.15,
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
