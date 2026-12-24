import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { INITIAL_SERVICES } from "@/data/services";
import { INITIAL_SONGS } from "@/data/songs";
import {
  buildBibleSlides,
  getAllBibleVersions,
  getVersesForPassage,
  parseBibleDatasetFile,
  parseBibleReference,
  registerCustomBibles,
  toApiBiblePassageId,
} from "@/lib/bible";
import {
  flattenLeafItems,
  insertNodeIntoFolder,
  listFolders,
  removeNodeById,
} from "@/lib/serviceTree";
import {
  autoSplitLyricsText,
  parseChordProOrTextSong,
  stripChords,
  transposeChord,
  transposeSong,
} from "@/lib/songs";
import type { ServiceFolderNode } from "@/types/presenter";

test("parseBibleReference parses standard, abbreviated, and Spanish references", () => {
  assert.deepEqual(parseBibleReference("Ps 23:1-6"), {
    book: "Psalms",
    chapter: 23,
    startVerse: 1,
    endVerse: 6,
  });
  assert.deepEqual(parseBibleReference("1 Cor 13:4-8"), {
    book: "1 Corinthians",
    chapter: 13,
    startVerse: 4,
    endVerse: 8,
  });
  assert.deepEqual(parseBibleReference("Salmos 100:1-5"), {
    book: "Psalms",
    chapter: 100,
    startVerse: 1,
    endVerse: 5,
  });
  assert.equal(parseBibleReference("grace and peace"), null);
  assert.deepEqual(parseBibleReference("Jean 3:16-18"), {
    book: "John",
    chapter: 3,
    startVerse: 16,
    endVerse: 18,
  });
  assert.deepEqual(parseBibleReference("Ésaïe 40:31"), {
    book: "Isaiah",
    chapter: 40,
    startVerse: 31,
    endVerse: 31,
  });
  assert.deepEqual(parseBibleReference("Apocalypse 21:1-5"), {
    book: "Revelation",
    chapter: 21,
    startVerse: 1,
    endVerse: 5,
  });
  assert.equal(
    toApiBiblePassageId({ book: "John", chapter: 3, startVerse: 16, endVerse: 18 }),
    "JHN.3.16-JHN.3.18"
  );
});

test("bundled KJV and French LSG1910 JSON files contain full 66-book datasets", () => {
  for (const rel of ["public/bibles/kjv.json", "public/bibles/lsg1910.json"]) {
    const abs = path.join(process.cwd(), rel);
    const data = JSON.parse(fs.readFileSync(abs, "utf8")) as {
      books: string[];
      verses: [number, number, number, string][];
    };
    assert.equal(data.books.length, 66);
    assert.ok(data.verses.length > 31000, `${rel} should have >31,000 verses`);
    const uniqueBookIds = new Set(data.verses.map((v) => v[0]));
    assert.equal(uniqueBookIds.size, 66, `${rel} should cover all 66 books`);
  }
});

test("buildBibleSlides renders cached API passages (ESV / AMP) offline", () => {
  const slides = buildBibleSlides(
    {
      reference: "John 3:16",
      book: "John",
      chapter: 3,
      startVerse: 16,
      endVerse: 16,
      versionId: "ESV",
      parallelVersionId: "AMP",
      versesPerSlide: 2,
      cachedVerses: [{ book: "John", chapter: 3, verse: 16, text: "For God so loved the world..." }],
      cachedParallelVerses: [{ book: "John", chapter: 3, verse: 16, text: "For God so [greatly] loved..." }],
      cachedFooter: "Scripture quotations are from the ESV® Bible",
    },
    "esv-test"
  );
  assert.equal(slides.length, 1);
  assert.equal(slides[0].text, "For God so loved the world...");
  assert.equal(slides[0].secondaryText, "For God so [greatly] loved...");
  assert.equal(slides[0].footer, "Scripture quotations are from the ESV® Bible");
});

test("Romans 8:35-37 includes verse 36 across all four built-in translations", () => {
  for (const version of ["WEB", "KJV", "ASV", "RVR1909"] as const) {
    const verses = getVersesForPassage(version, "Romans", 8, 35, 37);
    assert.deepEqual(
      verses.map((v) => v.verse),
      [35, 36, 37],
      `Expected Romans 8:35-37 in ${version}`
    );
  }
});

test("parseBibleDatasetFile imports JSON, OSIS XML, and delimited Bible formats", () => {
  const fromJson = parseBibleDatasetFile(
    JSON.stringify([
      { book: "John", chapter: 3, verse: 16, text: "For God so loved the world." },
    ]),
    "SampleJson.json"
  );
  assert.equal(fromJson.meta.id, "SAMPLEJSON");
  assert.equal(fromJson.verses.length, 1);

  const fromPipe = parseBibleDatasetFile(
    "Psalms|23|1|The Lord is my shepherd.\nPsalms|23|2|He makes me lie down.",
    "PipeBible.txt"
  );
  assert.equal(fromPipe.verses.length, 2);

  const fromOsis = parseBibleDatasetFile(
    '<osis><verse osisID="Gen.1.1">In the beginning God created.</verse></osis>',
    "OsisTest.xml"
  );
  assert.equal(fromOsis.verses[0]?.book, "Genesis");

  const fromChaptersArray = parseBibleDatasetFile(
    JSON.stringify([{ abbrev: "gn", name: "Genesis", chapters: [["In the beginning..."]] }]),
    "ChaptersFmt.json"
  );
  assert.equal(fromChaptersArray.verses[0]?.verse, 1);

  registerCustomBibles([fromPipe]);
  assert.ok(getAllBibleVersions().some((v) => v.id === "PIPEBIBLE"));
  const slides = buildBibleSlides(
    {
      reference: "Psalms 23:1-2",
      book: "Psalms",
      chapter: 23,
      startVerse: 1,
      endVerse: 2,
      versionId: "PIPEBIBLE",
      versesPerSlide: 2,
    },
    "test-bible"
  );
  assert.equal(slides.length, 1);
  assert.ok(slides[0].text.includes("The Lord is my shepherd"));
  registerCustomBibles([]);
});

test("transposeChord and transposeSong shift keys, slash bass notes, and inline lyrics", () => {
  assert.equal(transposeChord("G", 2), "A");
  assert.equal(transposeChord("D/F#", 2), "E/G#");
  assert.equal(transposeChord("Bb", 2, true), "C");
  assert.equal(transposeChord("Am7", -2), "Gm7");

  const sampleSong = INITIAL_SONGS[0];
  const transposed = transposeSong(sampleSong, 2);
  assert.notEqual(transposed.key, sampleSong.key);
  assert.equal(
    stripChords(transposed.sections[0].lyrics),
    stripChords(sampleSong.sections[0].lyrics)
  );
});

test("parseChordProOrTextSong and autoSplitLyricsText structure chords and slides cleanly", () => {
  const chordPro = `{title: Blessed Assurance}
{artist: Fanny Crosby}
{key: D}
{tempo: 96}
{ccli: 22324}
{soc}
[D]This is my story, [G]this is my [D]song
Praising my Savior [A]all the day [D]long
{eoc}`;

  const parsed = parseChordProOrTextSong(chordPro, "blessed.cho");
  assert.equal(parsed.title, "Blessed Assurance");
  assert.equal(parsed.author, "Fanny Crosby");
  assert.equal(parsed.key, "D");
  assert.equal(parsed.tempo, 96);
  assert.equal(parsed.ccli, "22324");
  assert.equal(parsed.sections[0]?.type, "chorus");

  const split = autoSplitLyricsText("L1\nL2\nL3\nL4\nL5\nL6", 4);
  assert.equal(split, "L1\nL2\nL3\nL4\n---\nL5\nL6");
});

test("serviceTree insert, flatten, and remove preserve folder hierarchy and inherited themes", () => {
  const initialTree = INITIAL_SERVICES[0].items;
  const foldersBefore = listFolders(initialTree);
  assert.ok(foldersBefore.length >= 2);

  const newFolder: ServiceFolderNode = {
    id: "folder-test-1",
    type: "folder",
    name: "Communion",
    color: "rose",
    collapsed: false,
    themeOverrideId: "theme-custom-test",
    children: [
      {
        id: "leaf-test-song",
        type: "song",
        songId: INITIAL_SONGS[0].id,
      },
    ],
  };

  const withFolder = insertNodeIntoFolder(initialTree, null, newFolder);
  const leaves = flattenLeafItems(withFolder);
  const insertedLeaf = leaves.find((l) => l.item.id === "leaf-test-song");
  assert.ok(insertedLeaf);
  assert.equal(insertedLeaf.parentFolderName, "Communion");
  assert.equal(insertedLeaf.effectiveThemeOverrideId, "theme-custom-test");

  const afterRemove = removeNodeById(withFolder, "folder-test-1");
  assert.equal(
    flattenLeafItems(afterRemove).some((l) => l.item.id === "leaf-test-song"),
    false
  );
});
