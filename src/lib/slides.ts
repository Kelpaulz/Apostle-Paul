import { buildBibleSlides } from "@/lib/bible";
import { buildSongSlides } from "@/lib/songs";
import type {
  CustomSlideDeck,
  ProjectedSlide,
  ServiceLeafItem,
  Song,
} from "@/types/presenter";

export function buildCustomSlides(
  deck: CustomSlideDeck,
  itemId: string,
  themeOverrideId?: string | null
): ProjectedSlide[] {
  return deck.slides.map((page, index) => ({
    id: `${itemId}-slide-${page.id}-${index}`,
    itemId,
    itemTitle: deck.title,
    itemType: "custom",
    sectionLabel: `${deck.kind === "sermon" ? "Point" : "Slide"} ${index + 1}`,
    sectionShortLabel: `S${index + 1}`,
    heading: page.heading,
    rawText: page.body,
    text: page.body,
    notes: page.notes,
    imageUrl: page.imageUrl,
    richLayout: page.richLayout,
    footer: deck.kind === "sermon" ? deck.title : undefined,
    themeOverrideId,
  }));
}

export function buildSlidesForServiceItem(
  item: ServiceLeafItem,
  songs: Song[],
  inheritedThemeId?: string | null
): ProjectedSlide[] {
  const effectiveThemeId = item.themeOverrideId ?? inheritedThemeId ?? null;
  if (item.type === "song") {
    const song = songs.find((s) => s.id === item.songId);
    if (!song) return [];
    return buildSongSlides(song, item.id, effectiveThemeId);
  }
  if (item.type === "bible") {
    return buildBibleSlides(item.passage, item.id, effectiveThemeId, false);
  }
  return buildCustomSlides(item.deck, item.id, effectiveThemeId);
}

export function getServiceItemTitle(
  item: ServiceLeafItem,
  songs: Song[]
): string {
  if (item.type === "song") {
    return songs.find((s) => s.id === item.songId)?.title ?? "Missing Song";
  }
  if (item.type === "bible") {
    const ver = item.passage.parallelVersionId
      ? `${item.passage.versionId}/${item.passage.parallelVersionId}`
      : item.passage.versionId;
    return `${item.passage.reference} (${ver})`;
  }
  return item.deck.title;
}
