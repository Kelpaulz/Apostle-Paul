import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import type { SectionType, Song, SongSection } from "@/types/presenter";

export const runtime = "nodejs";

function parseBodyToSections(
  body: string,
  songId: string
): { sections: SongSection[]; arrangement: string[] } {
  const normalized = body.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return { sections: [], arrangement: [] };

  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const sections: SongSection[] = [];
  const arrangement: string[] = [];
  let vNum = 1;
  let cNum = 1;
  let bNum = 1;

  blocks.forEach((block, idx) => {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const first = lines[0].trim();

    let type: SectionType = "verse";
    let label = "";
    let shortLabel = "";
    let lyricsLines = lines;

    const mChorus = first.match(/^(chorus|refrain|cho)\s*(\d*)\s*:?$/i);
    const mBridge = first.match(/^(bridge|br)\s*(\d*)\s*:?$/i);
    const mVerse = first.match(/^(verse|v)\s*(\d*)\s*:?$/i);
    const mPre = first.match(/^(pre[-\s]?chorus|pre)\s*(\d*)\s*:?$/i);
    const mTag = first.match(/^(tag|ending|outro|intro)\s*(\d*)\s*:?$/i);

    if (mChorus && lines.length > 1) {
      const n = mChorus[2];
      type = "chorus";
      label = n ? `Chorus ${n}` : cNum === 1 ? "Chorus" : `Chorus ${cNum}`;
      shortLabel = n ? `C${n}` : cNum === 1 ? "C" : `C${cNum}`;
      cNum += 1;
      lyricsLines = lines.slice(1);
    } else if (mBridge && lines.length > 1) {
      const n = mBridge[2];
      type = "bridge";
      label = n ? `Bridge ${n}` : bNum === 1 ? "Bridge" : `Bridge ${bNum}`;
      shortLabel = n ? `B${n}` : bNum === 1 ? "B" : `B${bNum}`;
      bNum += 1;
      lyricsLines = lines.slice(1);
    } else if (mVerse && lines.length > 1) {
      const n = mVerse[2] || String(vNum);
      type = "verse";
      label = `Verse ${n}`;
      shortLabel = `V${n}`;
      vNum += 1;
      lyricsLines = lines.slice(1);
    } else if (mPre && lines.length > 1) {
      type = "pre-chorus";
      label = "Pre-Chorus";
      shortLabel = "PC";
      lyricsLines = lines.slice(1);
    } else if (mTag && lines.length > 1) {
      const t = mTag[1].toLowerCase();
      type = t === "intro" ? "intro" : t === "ending" || t === "outro" ? "ending" : "tag";
      label = t.charAt(0).toUpperCase() + t.slice(1);
      shortLabel = label.charAt(0).toUpperCase();
      lyricsLines = lines.slice(1);
    } else {
      label = `Verse ${vNum}`;
      shortLabel = `V${vNum}`;
      vNum += 1;
    }

    const lyrics = lyricsLines.join("\n").trim();
    if (!lyrics) return;

    const secId = `${songId}-s-${idx + 1}`;
    sections.push({ id: secId, type, label, shortLabel, lyrics });
    arrangement.push(secId);
  });

  return { sections, arrangement };
}

export async function POST(req: NextRequest) {
  let tmpPath: string | null = null;
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No SQLite database file uploaded." },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    if (![".db", ".sqlite", ".sqlite3"].includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported file type. Upload a .db, .sqlite, or .sqlite3 file." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    tmpPath = path.join(
      os.tmpdir(),
      `apostle-paul-import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`
    );
    fs.writeFileSync(tmpPath, bytes);

    const tablesRaw = execFileSync(
      "sqlite3",
      ["-json", tmpPath, "SELECT name FROM sqlite_master WHERE type='table';"],
      { encoding: "utf8", maxBuffer: 1024 * 1024 }
    ).trim();
    const tables = tablesRaw
      ? (JSON.parse(tablesRaw) as Array<{ name: string }>).map((t) => t.name)
      : [];

    const songTable =
      tables.find((t) => t.toLowerCase() === "songs") ??
      tables.find((t) => t.toLowerCase().includes("song"));
    if (!songTable) {
      return NextResponse.json(
        { error: "No songs table found inside this SQLite database." },
        { status: 400 }
      );
    }

    const safeTable = songTable.replace(/[^a-zA-Z0-9_]/g, "");
    const colsRaw = execFileSync(
      "sqlite3",
      ["-json", tmpPath, `PRAGMA table_info(${safeTable});`],
      { encoding: "utf8", maxBuffer: 1024 * 1024 }
    ).trim();
    const cols = colsRaw
      ? (JSON.parse(colsRaw) as Array<{ name: string }>).map((c) => c.name)
      : [];

    const pick = (candidates: string[]) =>
      cols.find((c) => candidates.includes(c.toLowerCase())) ?? null;

    const colId = pick(["id", "song_id", "rowid"]);
    const colTitle = pick(["title", "name", "song_title"]);
    const colBody = pick(["body", "lyrics", "text", "content"]);
    const colAuthor = pick(["author", "artist", "writer"]);
    const colKey = pick(["key", "song_key", "musical_key"]);
    const colNum = pick(["song_num", "number", "num"]);

    if (!colTitle || !colBody) {
      return NextResponse.json(
        {
          error: `Table "${safeTable}" must contain title and body/lyrics columns.`,
        },
        { status: 400 }
      );
    }

    const selectCols = [
      colId ? `"${colId}" AS id` : `rowid AS id`,
      `"${colTitle}" AS title`,
      `"${colBody}" AS body`,
      colAuthor ? `"${colAuthor}" AS author` : `'' AS author`,
      colKey ? `"${colKey}" AS key` : `'' AS key`,
      colNum ? `"${colNum}" AS song_num` : `NULL AS song_num`,
    ].join(", ");

    const rowsRaw = execFileSync(
      "sqlite3",
      ["-json", tmpPath, `SELECT ${selectCols} FROM "${safeTable}";`],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
    ).trim();

    const rows = rowsRaw
      ? (JSON.parse(rowsRaw) as Array<{
          id: number | string;
          title: string | null;
          body: string | null;
          author: string | null;
          key: string | null;
          song_num: number | string | null;
        }>)
      : [];

    const now = new Date().toISOString();
    const prefix = path.basename(file.name, ext).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12) || "db";
    const songs: Song[] = [];

    for (const row of rows) {
      if (!row.body || !String(row.body).trim()) continue;
      const sid = `import-${prefix}-${row.id}`;
      const { sections, arrangement } = parseBodyToSections(String(row.body), sid);
      if (sections.length === 0) continue;
      const title =
        (row.title && String(row.title).trim()) ||
        `Song ${row.song_num ?? row.id}`;
      const author = (row.author && String(row.author).trim()) || "Songbook";
      const key = row.key && String(row.key).trim() ? String(row.key).trim() : undefined;
      const parsedNum =
        row.song_num !== null && row.song_num !== undefined && String(row.song_num).trim() !== ""
          ? Number(row.song_num)
          : NaN;

      songs.push({
        id: sid,
        songNumber: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : undefined,
        title,
        author,
        key,
        copyright: `Imported from ${file.name}`,
        sections,
        arrangement,
        updatedAt: now,
      });
    }

    return NextResponse.json({
      fileName: file.name,
      count: songs.length,
      songs,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to read SQLite database: ${err.message}`
            : "Failed to read SQLite database.",
      },
      { status: 500 }
    );
  } finally {
    if (tmpPath) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
