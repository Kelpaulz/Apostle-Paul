export type BuiltInBibleVersionId = "KJV" | "WEB" | "ASV" | "RVR1909" | "LSG1910";
export type BibleVersionId = BuiltInBibleVersionId | "ESV" | "AMP" | (string & {});

export interface BibleVersionMeta {
  id: BibleVersionId;
  name: string;
  fullName: string;
  language: "en" | "es" | "fr" | string;
  copyright: string;
  description: string;
  isCustom?: boolean;
  isFullOffline?: boolean;
  sourceMode?: "offline" | "esv-api" | "apibible-api";
}

export interface BibleVerseEntry {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface CustomBibleDataset {
  meta: BibleVersionMeta;
  verses: BibleVerseEntry[];
}

export interface BiblePassageConfig {
  reference: string;
  book: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  versionId: BibleVersionId;
  parallelVersionId?: BibleVersionId | null;
  secondaryLayout?: "stacked" | "side-by-side";
  linesPerSlide?: 2 | 4 | 6;
  versesPerSlide: 1 | 2 | 3;
  cachedVerses?: BibleVerseEntry[];
  cachedParallelVerses?: BibleVerseEntry[];
  cachedFooter?: string;
}

export type SectionType =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "tag"
  | "ending";

export interface SongSection {
  id: string;
  type: SectionType;
  label: string;
  shortLabel: string;
  lyrics: string;
}

export interface Song {
  id: string;
  songNumber?: number;
  title: string;
  author: string;
  ccli?: string;
  key?: string;
  tempo?: number;
  copyright: string;
  sections: SongSection[];
  arrangement: string[];
  notes?: string;
  updatedAt: string;
}

export interface RichTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  fontSizePt?: number;
  fontFamily?: string;
}

export interface RichParagraph {
  align?: "left" | "center" | "right" | "justify";
  runs: RichTextRun[];
  isHeading?: boolean;
  bullet?: boolean;
  backgroundCss?: string;
  spaceAfterPt?: number;
}

export interface RichSlideElement {
  id: string;
  kind: "text" | "image" | "shape";
  x: number;
  y: number;
  w: number;
  h: number;
  backgroundCss?: string;
  borderColor?: string;
  borderWidthPx?: number;
  borderRadiusPx?: number;
  imageUrl?: string;
  objectFit?: "contain" | "cover";
  paragraphs?: RichParagraph[];
  verticalAlign?: "top" | "middle" | "bottom";
  opacity?: number;
}

export interface RichSlideLayout {
  slideWidthPt: number;
  slideHeightPt: number;
  backgroundCss?: string;
  backgroundImageUrl?: string;
  elements: RichSlideElement[];
  sourceFormat?: "pptx" | "docx";
}

export interface CustomSlidePage {
  id: string;
  heading?: string;
  body: string;
  notes?: string;
  imageUrl?: string;
  richLayout?: RichSlideLayout;
}

export interface CustomSlideDeck {
  id: string;
  title: string;
  kind: "announcement" | "sermon" | "welcome";
  slides: CustomSlidePage[];
  autoAdvanceSeconds?: number;
  autoAdvanceLoop?: boolean;
  sourceFileName?: string;
}

export type FolderColor =
  | "amber"
  | "sky"
  | "emerald"
  | "rose"
  | "violet"
  | "slate";

export type ServiceLeafItem =
  | {
      id: string;
      type: "song";
      songId: string;
      themeOverrideId?: string | null;
    }
  | {
      id: string;
      type: "bible";
      passage: BiblePassageConfig;
      themeOverrideId?: string | null;
    }
  | {
      id: string;
      type: "custom";
      deck: CustomSlideDeck;
      themeOverrideId?: string | null;
    };

export interface ServiceFolderNode {
  id: string;
  type: "folder";
  name: string;
  color: FolderColor;
  collapsed?: boolean;
  themeOverrideId?: string | null;
  notes?: string;
  children: ServiceNode[];
}

export type ServiceNode = ServiceFolderNode | ServiceLeafItem;

/** @deprecated Alias kept for leaf item clarity */
export type ServiceItem = ServiceLeafItem;

export interface ServicePlan {
  id: string;
  title: string;
  dateLabel: string;
  items: ServiceNode[];
}

export interface ProjectedSlide {
  id: string;
  itemId: string;
  itemTitle: string;
  itemType: "song" | "bible" | "custom" | "adhoc-bible";
  sectionId?: string;
  sectionLabel?: string;
  sectionShortLabel?: string;
  heading?: string;
  rawText: string;
  text: string;
  secondaryText?: string;
  secondaryLabel?: string;
  secondaryLayout?: "stacked" | "side-by-side";
  reference?: string;
  footer?: string;
  notes?: string;
  imageUrl?: string;
  richLayout?: RichSlideLayout;
  themeOverrideId?: string | null;
}

export type LiveThemeEffect =
  | "none"
  | "embers"
  | "aurora"
  | "stars"
  | "beams"
  | "ripples"
  | "dust"
  | "snow"
  | "horizon";

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  backgroundCss: string;
  backgroundStyle: "gradient" | "solid" | "aurora" | "image" | "video";
  liveEffect?: LiveThemeEffect;
  mediaUrl?: string;
  isCustom?: boolean;
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  fontFamily: "sans" | "serif" | "display";
  textShadow: boolean;
  scrimOpacity: number;
}

export type TransitionStyle = "none" | "fade" | "slide";

export interface DisplaySettings {
  themeId: string;
  customThemes: ThemePreset[];
  fontScale: number;
  textAlign: "center" | "left";
  overscanPadding: boolean;
  safeMarginPercent?: number;
  scrimOpacity?: number;
  showFooter: boolean;
  churchName: string;
  churchSubtitle: string;
  customLogoUrl?: string;
  customBackgroundUrl: string;
  transitionStyle?: TransitionStyle;
  lowerThirdBg: "transparent" | "chroma" | "dark";
  lowerThirdPosition?: "bottom" | "top";
}

export type PanicMode = "none" | "black" | "clear" | "logo";

export interface CountdownState {
  active: boolean;
  running: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  label: string;
  showOnProjector: boolean;
  updatedAt: number;
}

export interface AlertBannerState {
  active: boolean;
  message: string;
  tone: "subtle" | "urgent";
  autoClearSeconds?: number | null;
  activatedAt?: number;
}

export type RemoteCommand =
  | { action: "next"; clientId?: string; sentAt: number }
  | { action: "prev"; clientId?: string; sentAt: number }
  | { action: "gotoSlide"; index: number; clientId?: string; sentAt: number }
  | { action: "panic"; mode: PanicMode; clientId?: string; sentAt: number };

export interface LiveSyncState {
  activeItemId: string | null;
  activeSlideIndex: number;
  currentSlide: ProjectedSlide | null;
  nextSlide: ProjectedSlide | null;
  itemSlides: ProjectedSlide[];
  panicMode: PanicMode;
  display: DisplaySettings;
  countdown: CountdownState;
  alert: AlertBannerState;
  stageShowChords: boolean;
  instantLive: boolean;
  sourceClientId?: string;
  remoteMeta?: {
    serviceTitle?: string;
    folderName?: string;
    slideCount?: number;
  };
  updatedAt: number;
}

export interface PresenterWorkspaceBackup {
  version: 2;
  exportedAt: string;
  songs: Song[];
  services: ServicePlan[];
  activeServiceId: string;
  display: DisplaySettings;
  media?: Record<string, string>;
}
