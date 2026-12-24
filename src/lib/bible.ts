import { BIBLE_DATA, BIBLE_VERSIONS } from "@/data/bibles";
import { loadKvItem, saveKvItem } from "@/lib/mediaStorage";
import type {
  BiblePassageConfig,
  BibleVerseEntry,
  BibleVersionId,
  BibleVersionMeta,
  BuiltInBibleVersionId,
  CustomBibleDataset,
  ProjectedSlide,
} from "@/types/presenter";

export const CANONICAL_BOOKS: readonly string[] = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Numbers",
  "Deuteronomy",
  "Joshua",
  "Judges",
  "Ruth",
  "1 Samuel",
  "2 Samuel",
  "1 Kings",
  "2 Kings",
  "1 Chronicles",
  "2 Chronicles",
  "Ezra",
  "Nehemiah",
  "Esther",
  "Job",
  "Psalms",
  "Proverbs",
  "Ecclesiastes",
  "Song of Solomon",
  "Isaiah",
  "Jeremiah",
  "Lamentations",
  "Ezekiel",
  "Daniel",
  "Hosea",
  "Joel",
  "Amos",
  "Obadiah",
  "Jonah",
  "Micah",
  "Nahum",
  "Habakkuk",
  "Zephaniah",
  "Haggai",
  "Zechariah",
  "Malachi",
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Acts",
  "Romans",
  "1 Corinthians",
  "2 Corinthians",
  "Galatians",
  "Ephesians",
  "Philippians",
  "Colossians",
  "1 Thessalonians",
  "2 Thessalonians",
  "1 Timothy",
  "2 Timothy",
  "Titus",
  "Philemon",
  "Hebrews",
  "James",
  "1 Peter",
  "2 Peter",
  "1 John",
  "2 John",
  "3 John",
  "Jude",
  "Revelation",
] as const;

export const USFM_CODES_66: readonly string[] = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL",
  "MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH",
  "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS",
  "1PE", "2PE", "1JN", "2JN", "3JN", "JUD", "REV",
];

const OSIS_TO_CANONICAL_BOOK: Record<string, string> = {
  Gen: "Genesis",
  Exod: "Exodus",
  Lev: "Leviticus",
  Num: "Numbers",
  Deut: "Deuteronomy",
  Josh: "Joshua",
  Judg: "Judges",
  Ruth: "Ruth",
  "1Sam": "1 Samuel",
  "2Sam": "2 Samuel",
  "1Kgs": "1 Kings",
  "2Kgs": "2 Kings",
  "1Chr": "1 Chronicles",
  "2Chr": "2 Chronicles",
  Ezra: "Ezra",
  Neh: "Nehemiah",
  Esth: "Esther",
  Job: "Job",
  Ps: "Psalms",
  Prov: "Proverbs",
  Eccl: "Ecclesiastes",
  Song: "Song of Solomon",
  Isa: "Isaiah",
  Jer: "Jeremiah",
  Lam: "Lamentations",
  Ezek: "Ezekiel",
  Dan: "Daniel",
  Hos: "Hosea",
  Joel: "Joel",
  Amos: "Amos",
  Obad: "Obadiah",
  Jonah: "Jonah",
  Mic: "Micah",
  Nah: "Nahum",
  Hab: "Habakkuk",
  Zeph: "Zephaniah",
  Hag: "Haggai",
  Zech: "Zechariah",
  Mal: "Malachi",
  Matt: "Matthew",
  Mark: "Mark",
  Luke: "Luke",
  John: "John",
  Acts: "Acts",
  Rom: "Romans",
  "1Cor": "1 Corinthians",
  "2Cor": "2 Corinthians",
  Gal: "Galatians",
  Eph: "Ephesians",
  Phil: "Philippians",
  Col: "Colossians",
  "1Thess": "1 Thessalonians",
  "2Thess": "2 Thessalonians",
  "1Tim": "1 Timothy",
  "2Tim": "2 Timothy",
  Titus: "Titus",
  Phlm: "Philemon",
  Heb: "Hebrews",
  Jas: "James",
  "1Pet": "1 Peter",
  "2Pet": "2 Peter",
  "1John": "1 John",
  "2John": "2 John",
  "3John": "3 John",
  Jude: "Jude",
  Rev: "Revelation",
};

const BOOK_ALIASES: Record<string, string> = {
  // English + Spanish + French (Louis Segond) 66-book coverage
  gen: "Genesis",
  gn: "Genesis",
  genesis: "Genesis",
  genese: "Genesis",
  ex: "Exodus",
  exod: "Exodus",
  exodo: "Exodus",
  exode: "Exodus",
  lev: "Leviticus",
  levitique: "Leviticus",
  num: "Numbers",
  nombres: "Numbers",
  deut: "Deuteronomy",
  dt: "Deuteronomy",
  deuteronome: "Deuteronomy",
  josh: "Joshua",
  josue: "Joshua",
  judg: "Judges",
  juges: "Judges",
  rt: "Ruth",
  "1sam": "1 Samuel",
  "1 sam": "1 Samuel",
  "2sam": "2 Samuel",
  "2 sam": "2 Samuel",
  "1kgs": "1 Kings",
  "1 kgs": "1 Kings",
  "1kings": "1 Kings",
  "1 rois": "1 Kings",
  "1rois": "1 Kings",
  "2kgs": "2 Kings",
  "2 kgs": "2 Kings",
  "2kings": "2 Kings",
  "2 rois": "2 Kings",
  "2rois": "2 Kings",
  "1chr": "1 Chronicles",
  "1 chr": "1 Chronicles",
  "1 chroniques": "1 Chronicles",
  "2chr": "2 Chronicles",
  "2 chr": "2 Chronicles",
  "2 chroniques": "2 Chronicles",
  esdras: "Ezra",
  neh: "Nehemiah",
  nehemie: "Nehemiah",
  esth: "Esther",
  ps: "Psalms",
  psa: "Psalms",
  psalm: "Psalms",
  psalms: "Psalms",
  psaume: "Psalms",
  psaumes: "Psalms",
  salmos: "Psalms",
  salmo: "Psalms",
  pr: "Proverbs",
  prov: "Proverbs",
  proverb: "Proverbs",
  proverbs: "Proverbs",
  proverbes: "Proverbs",
  proverbios: "Proverbs",
  eccl: "Ecclesiastes",
  ecc: "Ecclesiastes",
  ecclesiaste: "Ecclesiastes",
  song: "Song of Solomon",
  sos: "Song of Solomon",
  canticles: "Song of Solomon",
  "song of songs": "Song of Solomon",
  "cantique des cantiques": "Song of Solomon",
  cantique: "Song of Solomon",
  isa: "Isaiah",
  isaiah: "Isaiah",
  isaias: "Isaiah",
  esaie: "Isaiah",
  jer: "Jeremiah",
  jeremie: "Jeremiah",
  lam: "Lamentations",
  ezek: "Ezekiel",
  ezechiel: "Ezekiel",
  dan: "Daniel",
  hos: "Hosea",
  osee: "Hosea",
  joel: "Joel",
  obad: "Obadiah",
  abdias: "Obadiah",
  jonas: "Jonah",
  mic: "Micah",
  michee: "Micah",
  hab: "Habakkuk",
  habacuc: "Habakkuk",
  zeph: "Zephaniah",
  sophonie: "Zephaniah",
  hag: "Haggai",
  aggee: "Haggai",
  zech: "Zechariah",
  zacharie: "Zechariah",
  mal: "Malachi",
  malachie: "Malachi",
  mt: "Matthew",
  mat: "Matthew",
  matt: "Matthew",
  matthew: "Matthew",
  matthieu: "Matthew",
  mateo: "Matthew",
  mk: "Mark",
  mrk: "Mark",
  marc: "Mark",
  marcos: "Mark",
  lk: "Luke",
  luk: "Luke",
  luc: "Luke",
  lucas: "Luke",
  jn: "John",
  joh: "John",
  jhn: "John",
  john: "John",
  jean: "John",
  juan: "John",
  acts: "Acts",
  actes: "Acts",
  "actes des apotres": "Acts",
  hechos: "Acts",
  rm: "Romans",
  rom: "Romans",
  romans: "Romans",
  romains: "Romans",
  romanos: "Romans",
  "1cor": "1 Corinthians",
  "1 cor": "1 Corinthians",
  "1corinthians": "1 Corinthians",
  "1 corinthians": "1 Corinthians",
  "1 corinthiens": "1 Corinthians",
  "1 corintios": "1 Corinthians",
  "2cor": "2 Corinthians",
  "2 cor": "2 Corinthians",
  "2 corinthians": "2 Corinthians",
  "2 corinthiens": "2 Corinthians",
  gal: "Galatians",
  galates: "Galatians",
  galatas: "Galatians",
  eph: "Ephesians",
  ephesians: "Ephesians",
  ephesiens: "Ephesians",
  efesios: "Ephesians",
  phil: "Philippians",
  php: "Philippians",
  philippians: "Philippians",
  philippiens: "Philippians",
  filipenses: "Philippians",
  col: "Colossians",
  colossiens: "Colossians",
  "1thess": "1 Thessalonians",
  "1 thess": "1 Thessalonians",
  "1 thessaloniciens": "1 Thessalonians",
  "2thess": "2 Thessalonians",
  "2 thess": "2 Thessalonians",
  "2 thessaloniciens": "2 Thessalonians",
  "1tim": "1 Timothy",
  "1 tim": "1 Timothy",
  "1 timothee": "1 Timothy",
  "2tim": "2 Timothy",
  "2 tim": "2 Timothy",
  "2 timothee": "2 Timothy",
  tit: "Titus",
  tite: "Titus",
  phlm: "Philemon",
  heb: "Hebrews",
  hebreux: "Hebrews",
  hebreos: "Hebrews",
  jas: "James",
  jacques: "James",
  santiago: "James",
  "1pet": "1 Peter",
  "1 pet": "1 Peter",
  "1 pierre": "1 Peter",
  "2pet": "2 Peter",
  "2 pet": "2 Peter",
  "2 pierre": "2 Peter",
  "1jn": "1 John",
  "1 jn": "1 John",
  "1john": "1 John",
  "1 jean": "1 John",
  "2jn": "2 John",
  "2 jn": "2 John",
  "2 jean": "2 John",
  "3jn": "3 John",
  "3 jn": "3 John",
  "3 jean": "3 John",
  jud: "Jude",
  rev: "Revelation",
  revelation: "Revelation",
  apoc: "Revelation",
  apocalypse: "Revelation",
  apocalipsis: "Revelation",
};

function stripAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function getBookOsisCode(canonicalBook: string): string {
  const idx = CANONICAL_BOOKS.indexOf(canonicalBook);
  return idx >= 0 ? USFM_CODES_66[idx] : "GEN";
}

export function canonicalBookFromNumber(nr: number): string | null {
  if (!Number.isFinite(nr) || nr < 1 || nr > CANONICAL_BOOKS.length) {
    return null;
  }
  return CANONICAL_BOOKS[nr - 1];
}

const fullBundledRegistry = new Map<string, BibleVerseEntry[]>();
const customBibleRegistry = new Map<string, CustomBibleDataset>();
const inFlightBundleLoads = new Map<string, Promise<boolean>>();

const BUNDLED_JSON_PATHS: Record<string, string> = {
  KJV: "/bibles/kjv.json",
  LSG1910: "/bibles/lsg1910.json",
};

interface CompactBibleJson {
  id: string;
  books: string[];
  verses: [number, number, number, string][];
}

function decodeCompactBible(data: CompactBibleJson): BibleVerseEntry[] {
  const { books, verses } = data;
  const out = new Array<BibleVerseEntry>(verses.length);
  for (let i = 0; i < verses.length; i++) {
    const [bIdx, chapter, verse, text] = verses[i];
    out[i] = {
      book: books[bIdx] ?? CANONICAL_BOOKS[bIdx] ?? "Genesis",
      chapter,
      verse,
      text,
    };
  }
  return out;
}

export function isFullBibleLoaded(versionId: BibleVersionId): boolean {
  return (
    fullBundledRegistry.has(versionId) || customBibleRegistry.has(versionId)
  );
}

export async function ensureBundledBibleLoaded(
  versionId: BibleVersionId
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (fullBundledRegistry.has(versionId)) return true;

  const url = BUNDLED_JSON_PATHS[versionId];
  if (!url) return false;

  const existing = inFlightBundleLoads.get(versionId);
  if (existing) return existing;

  const job = (async () => {
    try {
      const kvKey = `full-bible:${versionId}:v1`;
      const cached = await loadKvItem<CompactBibleJson>(kvKey);
      if (cached && Array.isArray(cached.verses) && cached.verses.length > 0) {
        fullBundledRegistry.set(versionId, decodeCompactBible(cached));
        return true;
      }

      const res = await fetch(url);
      if (!res.ok) return false;
      const json = (await res.json()) as CompactBibleJson;
      if (!json || !Array.isArray(json.verses) || json.verses.length === 0) {
        return false;
      }
      fullBundledRegistry.set(versionId, decodeCompactBible(json));
      void saveKvItem(kvKey, json);
      return true;
    } catch {
      return false;
    } finally {
      inFlightBundleLoads.delete(versionId);
    }
  })();

  inFlightBundleLoads.set(versionId, job);
  return job;
}

export function registerCustomBibles(datasets: CustomBibleDataset[]): void {
  customBibleRegistry.clear();
  for (const ds of datasets) {
    if (ds?.meta?.id && Array.isArray(ds.verses)) {
      customBibleRegistry.set(ds.meta.id, ds);
    }
  }
}

export function getAllBibleVersions(): BibleVersionMeta[] {
  const customMetas = Array.from(customBibleRegistry.values()).map(
    (d) => d.meta
  );
  return [...BIBLE_VERSIONS, ...customMetas];
}

export function getVersesForVersion(
  versionId: BibleVersionId
): BibleVerseEntry[] {
  const custom = customBibleRegistry.get(versionId);
  if (custom) return custom.verses;
  const full = fullBundledRegistry.get(versionId);
  if (full) return full;
  return BIBLE_DATA[versionId as BuiltInBibleVersionId] ?? [];
}

export function normalizeBookName(
  input: string,
  versionId?: BibleVersionId
): string | null {
  const cleaned = stripAccents(input).trim().toLowerCase().replace(/\s+/g, " ");
  if (BOOK_ALIASES[cleaned]) {
    return BOOK_ALIASES[cleaned];
  }
  const compact = cleaned.replace(/\s+/g, "");
  if (BOOK_ALIASES[compact]) {
    return BOOK_ALIASES[compact];
  }

  for (const [osisKey, canonical] of Object.entries(OSIS_TO_CANONICAL_BOOK)) {
    if (osisKey.toLowerCase() === compact) return canonical;
  }

  const usfmIdx = USFM_CODES_66.findIndex((c) => c.toLowerCase() === compact);
  if (usfmIdx >= 0) {
    return CANONICAL_BOOKS[usfmIdx];
  }

  const poolBooks = versionId
    ? Array.from(new Set(getVersesForVersion(versionId).map((v) => v.book)))
    : [];

  const exactCanonical = CANONICAL_BOOKS.find(
    (b) => stripAccents(b).toLowerCase() === cleaned
  );
  if (exactCanonical) return exactCanonical;

  const exactPool = poolBooks.find(
    (b) => stripAccents(b).toLowerCase() === cleaned
  );
  if (exactPool) return exactPool;

  const prefixPool = poolBooks.find((b) =>
    stripAccents(b).toLowerCase().startsWith(cleaned)
  );
  if (prefixPool) return prefixPool;

  return (
    CANONICAL_BOOKS.find((b) =>
      stripAccents(b).toLowerCase().startsWith(cleaned)
    ) ?? null
  );
}

export interface ParsedBibleReference {
  book: string;
  chapter: number;
  startVerse?: number;
  endVerse?: number;
}

export function parseBibleReference(
  rawQuery: string,
  versionId?: BibleVersionId
): ParsedBibleReference | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /^([1-3]?\s*[a-zA-ZÀ-ÿ]+(?:\s+[a-zA-ZÀ-ÿ]+)*)\s+(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+))?)?$/i
  );
  if (!match) return null;

  const [, bookPart, chapterStr, startStr, endStr] = match;
  const book = normalizeBookName(bookPart, versionId);
  if (!book) return null;

  const chapter = Number(chapterStr);
  const startVerse = startStr ? Number(startStr) : undefined;
  const endVerse = endStr ? Number(endStr) : startVerse;

  if (Number.isNaN(chapter)) return null;

  return {
    book,
    chapter,
    startVerse,
    endVerse,
  };
}

export function toApiBiblePassageId(ref: ParsedBibleReference): string {
  const code = getBookOsisCode(ref.book);
  if (ref.startVerse === undefined) {
    return `${code}.${ref.chapter}`;
  }
  const end =
    ref.endVerse !== undefined && ref.endVerse >= ref.startVerse
      ? ref.endVerse
      : ref.startVerse;
  if (end === ref.startVerse) {
    return `${code}.${ref.chapter}.${ref.startVerse}`;
  }
  return `${code}.${ref.chapter}.${ref.startVerse}-${code}.${ref.chapter}.${end}`;
}

export function getAvailableBooksForVersion(versionId: BibleVersionId): string[] {
  const verses = getVersesForVersion(versionId);
  if (verses.length === 0) {
    return [...CANONICAL_BOOKS];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of verses) {
    if (!seen.has(entry.book)) {
      seen.add(entry.book);
      out.push(entry.book);
    }
  }
  return out;
}

export function getChaptersForBook(
  versionId: BibleVersionId,
  book: string
): number[] {
  const verses = getVersesForVersion(versionId);
  const set = new Set<number>();
  for (const entry of verses) {
    if (entry.book === book) {
      set.add(entry.chapter);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function getVerseNumbersForChapter(
  versionId: BibleVersionId,
  book: string,
  chapter: number
): number[] {
  return getVersesForVersion(versionId)
    .filter((e) => e.book === book && e.chapter === chapter)
    .map((e) => e.verse)
    .sort((a, b) => a - b);
}

export function getVersesForPassage(
  versionId: BibleVersionId,
  book: string,
  chapter: number,
  startVerse?: number,
  endVerse?: number
): BibleVerseEntry[] {
  const verses = getVersesForVersion(versionId).filter(
    (entry) => entry.book === book && entry.chapter === chapter
  );
  if (verses.length === 0) return [];
  if (startVerse === undefined) return verses;

  const upper =
    endVerse !== undefined && endVerse >= startVerse ? endVerse : startVerse;
  return verses.filter((v) => v.verse >= startVerse && v.verse <= upper);
}

export function searchBibleVerses(
  versionId: BibleVersionId,
  query: string
): BibleVerseEntry[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const parsed = parseBibleReference(trimmed, versionId);
  if (parsed) {
    return getVersesForPassage(
      versionId,
      parsed.book,
      parsed.chapter,
      parsed.startVerse,
      parsed.endVerse
    );
  }

  const lower = stripAccents(trimmed).toLowerCase();
  return getVersesForVersion(versionId)
    .filter(
      (entry) =>
        stripAccents(entry.text).toLowerCase().includes(lower) ||
        `${entry.book} ${entry.chapter}:${entry.verse}`
          .toLowerCase()
          .includes(lower)
    )
    .slice(0, 24);
}

export function buildPassageConfigFromEntries(
  entries: BibleVerseEntry[],
  versionId: BibleVersionId,
  parallelVersionId: BibleVersionId | null = null,
  versesPerSlide: 1 | 2 | 3 = 2,
  extra?: {
    cachedVerses?: BibleVerseEntry[];
    cachedParallelVerses?: BibleVerseEntry[];
    cachedFooter?: string;
  }
): BiblePassageConfig | null {
  if (entries.length === 0) return null;
  const first = entries[0];
  const last = entries[entries.length - 1];
  const reference =
    first.verse === last.verse
      ? `${first.book} ${first.chapter}:${first.verse}`
      : `${first.book} ${first.chapter}:${first.verse}-${last.verse}`;

  return {
    reference,
    book: first.book,
    chapter: first.chapter,
    startVerse: first.verse,
    endVerse: last.verse,
    versionId,
    parallelVersionId,
    versesPerSlide,
    cachedVerses: extra?.cachedVerses,
    cachedParallelVerses: extra?.cachedParallelVerses,
    cachedFooter: extra?.cachedFooter,
  };
}

export function getVersionMeta(versionId: BibleVersionId): BibleVersionMeta {
  return (
    getAllBibleVersions().find((v) => v.id === versionId) ?? BIBLE_VERSIONS[0]
  );
}

export function buildBibleSlides(
  passage: BiblePassageConfig,
  itemId: string,
  themeOverrideId?: string | null,
  isAdhoc = false
): ProjectedSlide[] {
  const localVerses = getVersesForPassage(
    passage.versionId,
    passage.book,
    passage.chapter,
    passage.startVerse,
    passage.endVerse
  );
  const primaryVerses =
    localVerses.length > 0 ? localVerses : (passage.cachedVerses ?? []);

  if (primaryVerses.length === 0) {
    return [
      {
        id: `${itemId}-empty`,
        itemId,
        itemTitle: passage.reference,
        itemType: isAdhoc ? "adhoc-bible" : "bible",
        heading: passage.reference,
        rawText: "No verses matched this range.",
        text: "No verses matched this range.",
        reference: `${passage.reference} · ${passage.versionId}`,
        themeOverrideId,
      },
    ];
  }

  let parallelVerses: BibleVerseEntry[] = [];
  if (passage.parallelVersionId) {
    const localParallel = getVersesForPassage(
      passage.parallelVersionId,
      passage.book,
      passage.chapter,
      passage.startVerse,
      passage.endVerse
    );
    parallelVerses =
      localParallel.length > 0
        ? localParallel
        : (passage.cachedParallelVerses ?? []);
  }

  const chunkSize = passage.parallelVersionId ? 1 : passage.versesPerSlide;
  const maxLines = passage.linesPerSlide;
  const slides: ProjectedSlide[] = [];
  const primaryMeta = getVersionMeta(passage.versionId);
  const parallelMeta = passage.parallelVersionId
    ? getVersionMeta(passage.parallelVersionId)
    : null;

  const wrapIntoLines = (text: string, charsPerLine: number): string[] => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      if (!current) {
        current = w;
      } else if ((current + " " + w).length <= charsPerLine) {
        current += " " + w;
      } else {
        lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  for (let i = 0; i < primaryVerses.length; i += chunkSize) {
    const chunk = primaryVerses.slice(i, i + chunkSize);
    const firstVerse = chunk[0].verse;
    const lastVerse = chunk[chunk.length - 1].verse;
    const slideRef =
      firstVerse === lastVerse
        ? `${passage.book} ${passage.chapter}:${firstVerse}`
        : `${passage.book} ${passage.chapter}:${firstVerse}-${lastVerse}`;

    const primaryText = chunk
      .map((v) =>
        chunk.length > 1 || primaryVerses.length > 1
          ? `${v.verse} ${v.text}`
          : v.text
      )
      .join("\n\n");

    let secondaryText: string | undefined;
    if (parallelMeta && parallelVerses.length > 0) {
      const parallelChunk = parallelVerses.filter(
        (pv) => pv.verse >= firstVerse && pv.verse <= lastVerse
      );
      if (parallelChunk.length > 0) {
        secondaryText = parallelChunk
          .map((v) =>
            parallelChunk.length > 1 ? `${v.verse} ${v.text}` : v.text
          )
          .join("\n\n");
      }
    }

    const versionLabel = parallelMeta
      ? `${primaryMeta.name} / ${parallelMeta.name}`
      : primaryMeta.name;

    const textChunks: string[] =
      !secondaryText && maxLines && maxLines > 0
        ? (() => {
            const wrapped = wrapIntoLines(primaryText.replace(/\n+/g, " "), 46);
            if (wrapped.length <= maxLines) return [primaryText];
            const parts: string[] = [];
            for (let li = 0; li < wrapped.length; li += maxLines) {
              parts.push(wrapped.slice(li, li + maxLines).join("\n"));
            }
            return parts;
          })()
        : [primaryText];

    textChunks.forEach((chunkText, partIdx) => {
      slides.push({
        id: `${itemId}-v-${firstVerse}-${lastVerse}-${passage.versionId}-${passage.parallelVersionId ?? "single"}-${partIdx}`,
        itemId,
        itemTitle: `${passage.reference} (${versionLabel})`,
        itemType: isAdhoc ? "adhoc-bible" : "bible",
        sectionLabel:
          textChunks.length > 1
            ? `${slideRef} (${partIdx + 1}/${textChunks.length})`
            : slideRef,
        sectionShortLabel:
          textChunks.length > 1
            ? `v.${firstVerse}.${partIdx + 1}`
            : `v.${firstVerse}`,
        rawText: chunkText,
        text: chunkText,
        secondaryText,
        secondaryLabel: parallelMeta?.name,
        secondaryLayout: passage.secondaryLayout ?? "stacked",
        reference: `${slideRef} · ${primaryMeta.name}`,
        footer:
          passage.cachedFooter ||
          (parallelMeta
            ? `${primaryMeta.fullName} (${primaryMeta.copyright}) · ${parallelMeta.fullName}`
            : `${primaryMeta.fullName} · ${primaryMeta.copyright}`),
        themeOverrideId,
      });
    });
  }

  return slides;
}

/**
 * Parses an imported offline Bible dataset from JSON (multiple common community schemas), OSIS XML, or pipe/tab delimited text.
 */
export function parseBibleDatasetFile(
  rawText: string,
  fileName: string
): CustomBibleDataset {
  const baseName = fileName.replace(/\.[^.]+$/, "").trim() || "CUSTOM";
  const shortId =
    baseName
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .toUpperCase()
      .slice(0, 14) || `BIBLE${Date.now().toString().slice(-4)}`;

  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  const verses: BibleVerseEntry[] = [];
  let customFullName = baseName;

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const json = JSON.parse(trimmed) as unknown;
    if (Array.isArray(json)) {
      // Schema A: [{ book, chapter, verse, text }] OR thiagobodruk [{ abbrev, name, chapters: [[text]] }]
      for (let bIdx = 0; bIdx < json.length; bIdx++) {
        const row = json[bIdx];
        if (!row || typeof row !== "object") continue;
        const r = row as Record<string, unknown>;
        if ("chapters" in r && Array.isArray(r.chapters)) {
          const book =
            normalizeBookName(String(r.name ?? r.abbrev ?? "")) ??
            CANONICAL_BOOKS[bIdx] ??
            String(r.name ?? "Genesis");
          const chaps = r.chapters as unknown[][];
          for (let cIdx = 0; cIdx < chaps.length; cIdx++) {
            const vArr = chaps[cIdx];
            if (!Array.isArray(vArr)) continue;
            for (let vIdx = 0; vIdx < vArr.length; vIdx++) {
              const txt = String(vArr[vIdx] ?? "").trim();
              if (txt) {
                verses.push({
                  book,
                  chapter: cIdx + 1,
                  verse: vIdx + 1,
                  text: txt,
                });
              }
            }
          }
        } else if (
          "book" in r &&
          "chapter" in r &&
          "verse" in r &&
          "text" in r
        ) {
          const book =
            normalizeBookName(String(r.book)) ?? String(r.book).trim();
          const chapter = Number(r.chapter);
          const verse = Number(r.verse);
          const text = String(r.text).trim();
          if (book && chapter > 0 && verse > 0 && text) {
            verses.push({ book, chapter, verse, text });
          }
        }
      }
    } else if (json && typeof json === "object") {
      const obj = json as Record<string, unknown>;
      if (typeof obj.translation === "string" && obj.translation.trim()) {
        customFullName = obj.translation.trim();
      } else if (typeof obj.fullName === "string" && obj.fullName.trim()) {
        customFullName = obj.fullName.trim();
      } else if (typeof obj.name === "string" && obj.name.trim()) {
        customFullName = obj.name.trim();
      }

      if (Array.isArray(obj.verses)) {
        for (const row of obj.verses) {
          if (row && typeof row === "object") {
            const r = row as Record<string, unknown>;
            const book =
              normalizeBookName(String(r.book ?? "")) ??
              String(r.book ?? "").trim();
            const chapter = Number(r.chapter);
            const verse = Number(r.verse);
            const text = String(r.text ?? "").trim();
            if (book && chapter > 0 && verse > 0 && text) {
              verses.push({ book, chapter, verse, text });
            }
          }
        }
      } else if (Array.isArray(obj.books)) {
        // GetBible schema: { books: [{ nr, name, chapters: [{ chapter, verses: [{ verse, text }] }] }] }
        for (const b of obj.books as Record<string, unknown>[]) {
          const nr = Number(b.nr);
          const book =
            (nr >= 1 ? canonicalBookFromNumber(nr) : null) ??
            normalizeBookName(String(b.name ?? "")) ??
            String(b.name ?? "");
          if (!book || !Array.isArray(b.chapters)) continue;
          for (const c of b.chapters as Record<string, unknown>[]) {
            const chapter = Number(c.chapter);
            if (!chapter || !Array.isArray(c.verses)) continue;
            for (const v of c.verses as Record<string, unknown>[]) {
              const verse = Number(v.verse);
              const text = String(v.text ?? "").trim();
              if (verse > 0 && text) {
                verses.push({ book, chapter, verse, text });
              }
            }
          }
        }
      } else {
        const bookTree =
          obj.books && typeof obj.books === "object"
            ? (obj.books as Record<string, unknown>)
            : obj;
        for (const [bookKey, chapObj] of Object.entries(bookTree)) {
          if (!chapObj || typeof chapObj !== "object" || Array.isArray(chapObj)) {
            continue;
          }
          const canonicalBook = normalizeBookName(bookKey) ?? bookKey.trim();
          for (const [chapKey, verseObj] of Object.entries(
            chapObj as Record<string, unknown>
          )) {
            const chapter = Number(chapKey);
            if (!chapter || !verseObj || typeof verseObj !== "object") continue;
            for (const [verseKey, textVal] of Object.entries(
              verseObj as Record<string, unknown>
            )) {
              const verse = Number(verseKey);
              const text = String(textVal ?? "").trim();
              if (verse > 0 && text) {
                verses.push({ book: canonicalBook, chapter, verse, text });
              }
            }
          }
        }
      }
    }
  } else if (trimmed.startsWith("<")) {
    const verseTagRegex =
      /<verse[^>]*osisID=["']([^"']+)["'][^>]*>([\s\S]*?)<\/verse>/gi;
    let match: RegExpExecArray | null;
    while ((match = verseTagRegex.exec(trimmed)) !== null) {
      const osisParts = match[1].split(".");
      if (osisParts.length >= 3) {
        const book = normalizeBookName(osisParts[0]) ?? osisParts[0];
        const chapter = Number(osisParts[1]);
        const verse = Number(osisParts[2]);
        const text = match[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        if (book && chapter > 0 && verse > 0 && text) {
          verses.push({ book, chapter, verse, text });
        }
      }
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      const cleaned = line.trim();
      if (!cleaned || cleaned.startsWith("#")) continue;
      const parts = cleaned.includes("|")
        ? cleaned.split("|")
        : cleaned.includes("\t")
          ? cleaned.split("\t")
          : null;
      if (parts && parts.length >= 4) {
        const book = normalizeBookName(parts[0]) ?? parts[0].trim();
        const chapter = Number(parts[1]);
        const verse = Number(parts[2]);
        const text = parts.slice(3).join(" ").trim();
        if (book && chapter > 0 && verse > 0 && text) {
          verses.push({ book, chapter, verse, text });
        }
      }
    }
  }

  if (verses.length === 0) {
    throw new Error(
      "Could not parse Bible verses. Supported formats: JSON (array, chapters, GetBible), OSIS XML (<verse osisID=...>), or Book|Chapter|Verse|Text."
    );
  }

  return {
    meta: {
      id: shortId,
      name: shortId,
      fullName: customFullName,
      language: "en",
      copyright: "Local Offline Import",
      description: `Imported offline Bible (${verses.length.toLocaleString()} verses)`,
      isCustom: true,
      isFullOffline: true,
      sourceMode: "offline",
    },
    verses,
  };
}
