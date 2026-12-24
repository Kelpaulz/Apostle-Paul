import { NextResponse } from "next/server";
import { canonicalBookFromNumber, parseBibleReference } from "@/lib/bible";
import type { BibleVerseEntry } from "@/types/presenter";

export const dynamic = "force-dynamic";

function parseEsvTextToVerses(
  rawText: string,
  fallbackBook: string,
  fallbackChapter: number,
  startVerseNum?: number
): BibleVerseEntry[] {
  const cleaned = rawText.replace(/\r\n/g, "\n").trim();
  const markerRegex = /\[(\d+)\]\s*/g;
  const matches = Array.from(cleaned.matchAll(markerRegex));

  if (matches.length === 0) {
    const body = cleaned.replace(/\(ESV\)\s*$/i, "").trim();
    if (!body) return [];
    return [
      {
        book: fallbackBook,
        chapter: fallbackChapter,
        verse: startVerseNum ?? 1,
        text: body,
      },
    ];
  }

  const verses: BibleVerseEntry[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const verseNum = Number(m[1]);
    const startIdx = (m.index ?? 0) + m[0].length;
    const endIdx =
      i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    const text = cleaned
      .slice(startIdx, endIdx)
      .replace(/\(ESV\)\s*$/i, "")
      .replace(/\s+/g, " ")
      .trim();
    if (verseNum > 0 && text) {
      verses.push({
        book: fallbackBook,
        chapter: fallbackChapter,
        verse: verseNum,
        text,
      });
    }
  }
  return verses;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query?: string;
      apiKey?: string;
      mode?: "passage" | "search";
    };

    const apiKey = body.apiKey?.trim() || process.env.ESV_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        needsKey: true,
        error:
          "ESV requires a free non-commercial API token from api.esv.org (Crossway prohibits bundling full offline ESV without a license).",
      });
    }

    const query = body.query?.trim();
    if (!query) {
      return NextResponse.json(
        { error: "Please enter a Bible reference or search phrase." },
        { status: 400 }
      );
    }

    const parsedRef = parseBibleReference(query);
    const mode = body.mode ?? (parsedRef ? "passage" : "search");

    if (mode === "search") {
      const url = `https://api.esv.org/v3/passage/search/?q=${encodeURIComponent(query)}&page-size=15`;
      const res = await fetch(url, {
        headers: { Authorization: `Token ${apiKey}` },
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `ESV API returned HTTP ${res.status}. Check your API token.` },
          { status: res.status }
        );
      }
      const data = (await res.json()) as {
        results?: { reference: string; content: string }[];
      };
      const entries: BibleVerseEntry[] = [];
      for (const item of data.results ?? []) {
        const ref = parseBibleReference(item.reference);
        if (ref) {
          entries.push({
            book: ref.book,
            chapter: ref.chapter,
            verse: ref.startVerse ?? 1,
            text: item.content.replace(/\s+/g, " ").trim(),
          });
        }
      }
      return NextResponse.json({
        verses: entries,
        copyright:
          "Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Used by permission.",
      });
    }

    const qParam = parsedRef
      ? `${parsedRef.book} ${parsedRef.chapter}${
          parsedRef.startVerse !== undefined
            ? `:${parsedRef.startVerse}${
                parsedRef.endVerse && parsedRef.endVerse > parsedRef.startVerse
                  ? `-${parsedRef.endVerse}`
                  : ""
              }`
            : ""
        }`
      : query;

    const url =
      `https://api.esv.org/v3/passage/text/?q=${encodeURIComponent(qParam)}` +
      `&include-passage-references=false&include-verse-numbers=true&include-first-verse-numbers=true` +
      `&include-footnotes=false&include-footnote-bodies=false&include-headings=false` +
      `&include-short-copyright=false&include-copyright=false`;

    const res = await fetch(url, {
      headers: { Authorization: `Token ${apiKey}` },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `ESV API returned HTTP ${res.status}. Verify your ESV token.` },
        { status: res.status }
      );
    }

    const data = (await res.json()) as {
      canonical?: string;
      parsed?: number[][];
      passages?: string[];
    };

    const rawJoined = (data.passages ?? []).join("\n").trim();
    const startId = data.parsed?.[0]?.[0];
    let book = parsedRef?.book ?? "Genesis";
    let chapter = parsedRef?.chapter ?? 1;
    let startVerse = parsedRef?.startVerse;

    if (typeof startId === "number") {
      const bNum = Math.floor(startId / 1000000);
      const cNum = Math.floor((startId % 1000000) / 1000);
      const vNum = startId % 1000;
      book = canonicalBookFromNumber(bNum) ?? book;
      if (cNum > 0) chapter = cNum;
      if (vNum > 0) startVerse = vNum;
    }

    const verses = parseEsvTextToVerses(rawJoined, book, chapter, startVerse);
    return NextResponse.json({
      canonical: data.canonical ?? qParam,
      verses,
      copyright:
        "Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway. Used by permission.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed contacting ESV API.",
      },
      { status: 500 }
    );
  }
}
