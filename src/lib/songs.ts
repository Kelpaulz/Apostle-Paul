import type { ProjectedSlide, SectionType, Song, SongSection } from "@/types/presenter";

export interface ChordToken {
  chord?: string;
  text: string;
}

const CHORD_REGEX = /\[([^\]]+)\]/g;

/**
 * Strips inline ChordPro tokens like [G], [Am7], [D/F#] while preserving clean spacing.
 */
export function stripChords(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(CHORD_REGEX, "").replace(/  +/g, " ").trimEnd())
    .join("\n");
}

/**
 * Parses a single lyric line containing inline [Chord] tags into aligned chord + text tokens.
 */
export function parseChordLine(line: string): ChordToken[] {
  const tokens: ChordToken[] = [];
  let lastIndex = 0;
  let pendingChord: string | undefined;

  const regex = new RegExp(CHORD_REGEX.source, "g");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    const chunk = line.slice(lastIndex, match.index);
    if (chunk.length > 0 || pendingChord) {
      tokens.push({ chord: pendingChord, text: chunk });
    }
    pendingChord = match[1];
    lastIndex = match.index + match[0].length;
  }

  const remaining = line.slice(lastIndex);
  if (remaining.length > 0 || pendingChord) {
    tokens.push({ chord: pendingChord, text: remaining });
  }

  return tokens.length > 0 ? tokens : [{ text: line }];
}

export function hasInlineChords(text: string): boolean {
  return /\[[^\]]+\]/.test(text);
}

export function inferSectionMeta(
  header: string,
  index: number
): { type: SectionType; label: string; shortLabel: string } {
  const cleaned = header.replace(/^\[|\]$/g, "").replace(/:$/, "").trim();
  const lower = cleaned.toLowerCase();

  if (lower.startsWith("pre-chorus") || lower.startsWith("prechorus")) {
    return { type: "pre-chorus", label: cleaned || "Pre-Chorus", shortLabel: "PC" };
  }
  if (lower.startsWith("chorus")) {
    const num = cleaned.match(/\d+/)?.[0] ?? "";
    return { type: "chorus", label: cleaned || "Chorus", shortLabel: `C${num}` };
  }
  if (lower.startsWith("bridge")) {
    const num = cleaned.match(/\d+/)?.[0] ?? "";
    return { type: "bridge", label: cleaned || "Bridge", shortLabel: `B${num}` };
  }
  if (lower.startsWith("tag")) {
    return { type: "tag", label: cleaned || "Tag", shortLabel: "Tag" };
  }
  if (lower.startsWith("intro")) {
    return { type: "intro", label: cleaned || "Intro", shortLabel: "In" };
  }
  if (lower.startsWith("outro") || lower.startsWith("ending")) {
    return { type: "ending", label: cleaned || "Ending", shortLabel: "End" };
  }
  if (lower.startsWith("verse") || /^v\d+$/i.test(lower)) {
    const num = cleaned.match(/\d+/)?.[0] ?? String(index + 1);
    return {
      type: "verse",
      label: `Verse ${num}`,
      shortLabel: `V${num}`,
    };
  }

  const fallbackNum = index + 1;
  return {
    type: "verse",
    label: cleaned || `Verse ${fallbackNum}`,
    shortLabel: `V${fallbackNum}`,
  };
}

/**
 * Parses pasted lyrics (supports [Verse 1], Verse 1:, blank lines, and inline [G] chords)
 * into structured SongSection[] and arrangement IDs.
 */
export function parseLyricsToSections(rawText: string): {
  sections: SongSection[];
  arrangement: string[];
} {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    const id = `sec-${Date.now()}`;
    return {
      sections: [
        {
          id,
          type: "verse",
          label: "Verse 1",
          shortLabel: "V1",
          lyrics: "",
        },
      ],
      arrangement: [id],
    };
  }

  const lines = normalized.split("\n");
  const blocks: { header?: string; lines: string[] }[] = [];
  let current: { header?: string; lines: string[] } = { lines: [] };

  const headerLineRegex =
    /^\[?(verse|chorus|pre-chorus|prechorus|bridge|tag|intro|outro|ending)(?:\s*\d+)?\]?:?$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    if (headerLineRegex.test(trimmed)) {
      if (current.lines.length > 0 || current.header) {
        blocks.push(current);
      }
      current = { header: trimmed, lines: [] };
    } else if (trimmed === "") {
      if (current.lines.length > 0) {
        blocks.push(current);
        current = { lines: [] };
      }
    } else {
      current.lines.push(line);
    }
  }

  if (current.lines.length > 0 || current.header) {
    blocks.push(current);
  }

  const nonEmptyBlocks = blocks.filter((b) => b.lines.join("").trim().length > 0);
  const stamp = Date.now();
  const sections: SongSection[] = nonEmptyBlocks.map((block, index) => {
    const meta = inferSectionMeta(block.header ?? "", index);
    return {
      id: `sec-${stamp}-${index}`,
      type: meta.type,
      label: meta.label,
      shortLabel: meta.shortLabel,
      lyrics: block.lines.join("\n"),
    };
  });

  return {
    sections,
    arrangement: sections.map((s) => s.id),
  };
}

export function buildSongSlides(
  song: Song,
  itemId: string,
  themeOverrideId?: string | null
): ProjectedSlide[] {
  const sectionMap = new Map(song.sections.map((s) => [s.id, s]));
  const orderedIds =
    song.arrangement.length > 0
      ? song.arrangement
      : song.sections.map((s) => s.id);

  const footerParts = [
    song.author,
    song.ccli ? `CCLI #${song.ccli}` : null,
    song.copyright || null,
  ].filter(Boolean);
  const footer = footerParts.join(" · ");

  const slides: ProjectedSlide[] = [];

  orderedIds.forEach((secId, arrIdx) => {
    const section = sectionMap.get(secId);
    if (!section) return;

    const rawChunks = section.lyrics
      .split(/\n\s*---\s*\n/g)
      .map((chunk) => chunk.trim())
      .filter(Boolean);

    const chunks = rawChunks.length > 0 ? rawChunks : [""];

    chunks.forEach((chunk, chunkIdx) => {
      const slideSuffix = chunks.length > 1 ? ` (${chunkIdx + 1}/${chunks.length})` : "";
      slides.push({
        id: `${itemId}-${arrIdx}-${secId}-${chunkIdx}`,
        itemId,
        itemTitle: song.title,
        itemType: "song",
        sectionId: section.id,
        sectionLabel: `${section.label}${slideSuffix}`,
        sectionShortLabel:
          chunks.length > 1
            ? `${section.shortLabel}.${chunkIdx + 1}`
            : section.shortLabel,
        rawText: chunk,
        text: stripChords(chunk),
        footer,
        notes: song.notes,
        themeOverrideId,
      });
    });
  });

  return slides;
}

const SHARP_SCALE = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

const FLAT_SCALE = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  "E#": 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

function keyPrefersFlats(key?: string): boolean {
  if (!key) return false;
  return /^(F|Bb|Eb|Ab|Db|Gb|Dm|Gm|Cm|Fm|Bbm|Ebm)\b/.test(key.trim());
}

export function transposeNote(
  note: string,
  semitones: number,
  preferFlats = false
): string {
  const normalized = note.charAt(0).toUpperCase() + note.slice(1);
  const idx = NOTE_INDEX[normalized];
  if (idx === undefined) return note;
  const shifted = ((idx + semitones) % 12 + 12) % 12;
  return preferFlats ? FLAT_SCALE[shifted] : SHARP_SCALE[shifted];
}

export function transposeChord(
  chord: string,
  semitones: number,
  preferFlats = false
): string {
  if (semitones === 0) return chord;
  return chord
    .split("/")
    .map((part) => {
      const m = part.trim().match(/^([A-Ga-g][#b]?)(.*)$/);
      if (!m) return part;
      return `${transposeNote(m[1], semitones, preferFlats)}${m[2]}`;
    })
    .join("/");
}

export function transposeLyrics(
  text: string,
  semitones: number,
  preferFlats = false
): string {
  if (semitones === 0) return text;
  return text.replace(CHORD_REGEX, (_full, chord) => {
    return `[${transposeChord(chord, semitones, preferFlats)}]`;
  });
}

export function transposeSong(song: Song, semitones: number): Song {
  if (semitones === 0) return song;
  const targetKey = song.key
    ? transposeChord(song.key, semitones, keyPrefersFlats(song.key))
    : undefined;
  const preferFlats = keyPrefersFlats(targetKey);
  return {
    ...song,
    key: targetKey,
    sections: song.sections.map((sec) => ({
      ...sec,
      lyrics: transposeLyrics(sec.lyrics, semitones, preferFlats),
    })),
    updatedAt: new Date().toISOString(),
  };
}

export function autoSplitLyricsText(text: string, maxLinesPerSlide = 4): string {
  const cleanChunks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*---\s*\n/g)
    .map((c) => c.trim())
    .filter(Boolean);

  const outputSlides: string[] = [];
  for (const chunk of cleanChunks) {
    const lines = chunk
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (lines.length <= maxLinesPerSlide) {
      outputSlides.push(lines.join("\n"));
      continue;
    }
    for (let i = 0; i < lines.length; i += maxLinesPerSlide) {
      outputSlides.push(lines.slice(i, i + maxLinesPerSlide).join("\n"));
    }
  }
  return outputSlides.join("\n---\n");
}

export function parseChordProOrTextSong(
  rawContent: string,
  fileName?: string
): Song {
  const lines = rawContent.replace(/\r\n/g, "\n").split("\n");
  let title = fileName ? fileName.replace(/\.[^.]+$/, "") : "";
  let author = "";
  let key = "";
  let tempo: number | undefined;
  let ccli = "";
  let copyright = "";
  let notes = "";

  const normalizedLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const directive = trimmed.match(/^\{([a-z_]+)(?::\s*(.*?))?\}$/i);
    if (directive) {
      const cmd = directive[1].toLowerCase();
      const val = (directive[2] ?? "").trim();
      if (cmd === "title" || cmd === "t") {
        if (val) title = val;
      } else if (cmd === "artist" || cmd === "a" || cmd === "subtitle" || cmd === "st") {
        if (val && !author) author = val;
      } else if (cmd === "key" || cmd === "k") {
        if (val) key = val;
      } else if (cmd === "tempo" || cmd === "bpm") {
        const parsed = Number(val);
        if (Number.isFinite(parsed) && parsed > 0) tempo = parsed;
      } else if (cmd === "ccli" || cmd === "ccli_song_number") {
        if (val) ccli = val.replace(/^#/, "").trim();
      } else if (cmd === "copyright" || cmd === "c") {
        if (val) copyright = val;
      } else if (cmd === "comment" || cmd === "ci") {
        if (val) notes = notes ? `${notes}; ${val}` : val;
      } else if (cmd === "start_of_chorus" || cmd === "soc") {
        normalizedLines.push(val ? `[${val}]` : "[Chorus]");
      } else if (cmd === "start_of_verse" || cmd === "sov") {
        normalizedLines.push(val ? `[${val}]` : "[Verse]");
      } else if (cmd === "start_of_bridge" || cmd === "sob") {
        normalizedLines.push(val ? `[${val}]` : "[Bridge]");
      } else if (
        cmd === "end_of_chorus" ||
        cmd === "eoc" ||
        cmd === "end_of_verse" ||
        cmd === "eov" ||
        cmd === "end_of_bridge" ||
        cmd === "eob"
      ) {
        normalizedLines.push("");
      }
      continue;
    }

    const ccliMatch = trimmed.match(/^CCLI\s+Song\s+#\s*(\d+)/i);
    if (ccliMatch) {
      ccli = ccliMatch[1];
      continue;
    }

    normalizedLines.push(rawLine);
  }

  const parsed = parseLyricsToSections(normalizedLines.join("\n"));

  return {
    id: `song-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || "Imported Song",
    author: author.trim() || "Unknown Author",
    ccli: ccli.trim() || undefined,
    key: key.trim() || undefined,
    tempo,
    copyright: copyright.trim() || "Public Domain",
    notes: notes.trim() || undefined,
    sections: parsed.sections,
    arrangement: parsed.arrangement,
    updatedAt: new Date().toISOString(),
  };
}
