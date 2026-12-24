import { NextResponse } from "next/server";
import {
  normalizeBookName,
  parseBibleReference,
  toApiBiblePassageId,
} from "@/lib/bible";
import type { BibleVerseEntry } from "@/types/presenter";

export const dynamic = "force-dynamic";

function parseBracketedVerses(
  content: string,
  book: string,
  chapter: number,
  defaultVerse = 1
): BibleVerseEntry[] {
  const cleaned = content.replace(/\r\n/g, "\n").trim();
  const markerRegex = /\[(\d+)\]\s*/g;
  const matches = Array.from(cleaned.matchAll(markerRegex));

  if (matches.length === 0) {
    if (!cleaned) return [];
    return [{ book, chapter, verse: defaultVerse, text: cleaned }];
  }

  const verses: BibleVerseEntry[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const verseNum = Number(m[1]);
    const startIdx = (m.index ?? 0) + m[0].length;
    const endIdx =
      i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    const text = cleaned.slice(startIdx, endIdx).replace(/\s+/g, " ").trim();
    if (verseNum > 0 && text) {
      verses.push({ book, chapter, verse: verseNum, text });
    }
  }
  return verses;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "discover" | "passage" | "search";
      apiKey?: string;
      bibleId?: string;
      query?: string;
    };

    const apiKey = body.apiKey?.trim() || process.env.API_BIBLE_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        needsKey: true,
        error:
          "Amplified Bible (AMP) requires a free non-commercial Starter key from scripture.api.bible (The Lockman Foundation prohibits free offline bundling).",
      });
    }

    const headers = { "api-key": apiKey };
    const action = body.action ?? "passage";

    if (action === "discover") {
      const res = await fetch(
        "https://api.scripture.api.bible/v1/bibles?language=eng",
        { headers }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `API.Bible returned HTTP ${res.status}. Check your API key.` },
          { status: res.status }
        );
      }
      const json = (await res.json()) as {
        data?: {
          id: string;
          abbreviation?: string;
          abbreviationLocal?: string;
          name: string;
          description?: string;
        }[];
      };
      const all = json.data ?? [];
      const amplified = all.filter((b) =>
        /amplified|\bamp\b|\bampc\b/i.test(
          `${b.abbreviation ?? ""} ${b.abbreviationLocal ?? ""} ${b.name}`
        )
      );
      return NextResponse.json({
        recommendedId: amplified[0]?.id ?? null,
        amplified,
        totalCount: all.length,
      });
    }

    const bibleId = body.bibleId?.trim();
    if (!bibleId) {
      return NextResponse.json({
        needsKey: true,
        error:
          "API.Bible key found, now enter or auto-detect your Amplified Bible ID via 'ESV / AMP Keys -> Find AMP'.",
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
    if (action === "search" || !parsedRef) {
      const res = await fetch(
        `https://api.scripture.api.bible/v1/bibles/${encodeURIComponent(bibleId)}/search?query=${encodeURIComponent(query)}&limit=15&fums-version=3`,
        { headers }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `API.Bible search returned HTTP ${res.status}.` },
          { status: res.status }
        );
      }
      const json = (await res.json()) as {
        data?: {
          verses?: { id: string; reference: string; text: string }[];
        };
        meta?: { fumsJsInclude?: string; fumsId?: string; fumsToken?: string };
      };
      const entries: BibleVerseEntry[] = [];
      for (const v of json.data?.verses ?? []) {
        const ref = parseBibleReference(v.reference);
        if (ref) {
          entries.push({
            book: ref.book,
            chapter: ref.chapter,
            verse: ref.startVerse ?? 1,
            text: v.text.replace(/\s+/g, " ").trim(),
          });
        } else {
          const idParts = v.id.split(".");
          entries.push({
            book: normalizeBookName(idParts[0]) ?? idParts[0],
            chapter: Number(idParts[1] ?? 1),
            verse: Number(idParts[2] ?? 1),
            text: v.text.replace(/\s+/g, " ").trim(),
          });
        }
      }
      return NextResponse.json({
        verses: entries,
        copyright:
          "Amplified® Bible (AMP) · © The Lockman Foundation via API.Bible",
        fumsMeta: json.meta,
      });
    }

    const passageId = toApiBiblePassageId(parsedRef);
    const res = await fetch(
      `https://api.scripture.api.bible/v1/bibles/${encodeURIComponent(bibleId)}/passages/${encodeURIComponent(passageId)}?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true&fums-version=3`,
      { headers }
    );
    if (!res.ok) {
      return NextResponse.json(
        {
          error: `API.Bible returned HTTP ${res.status}. Verify your API.Bible key and Amplified Bible ID.`,
        },
        { status: res.status }
      );
    }
    const json = (await res.json()) as {
      data?: {
        content?: string;
        reference?: string;
        copyright?: string;
      };
      meta?: { fumsJsInclude?: string; fumsId?: string; fumsToken?: string };
    };

    const content = json.data?.content ?? "";
    const verses = parseBracketedVerses(
      content,
      parsedRef.book,
      parsedRef.chapter,
      parsedRef.startVerse ?? 1
    );

    return NextResponse.json({
      reference: json.data?.reference ?? query,
      verses,
      copyright:
        json.data?.copyright?.trim() ||
        "Scripture quotations taken from the Amplified® Bible (AMP), © The Lockman Foundation",
      fumsMeta: json.meta,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed contacting API.Bible.",
      },
      { status: 500 }
    );
  }
}
