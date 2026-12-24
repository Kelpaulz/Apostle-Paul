import JSZip from "jszip";
import { saveMediaDataUrl } from "@/lib/mediaStorage";
import type {
  CustomSlideDeck,
  CustomSlidePage,
  RichParagraph,
  RichSlideElement,
  RichSlideLayout,
  RichTextRun,
} from "@/types/presenter";

type ThemeColorMap = Record<string, string>;

const DEFAULT_THEME_COLORS: ThemeColorMap = {
  dk1: "#000000",
  lt1: "#ffffff",
  dk2: "#1f2937",
  lt2: "#f3f4f6",
  tx1: "#111827",
  tx2: "#4b5563",
  bg1: "#ffffff",
  bg2: "#f3f4f6",
  accent1: "#2563eb",
  accent2: "#d97706",
  accent3: "#10b981",
  accent4: "#8b5cf6",
  accent5: "#06b6d4",
  accent6: "#f43f5e",
  hlink: "#2563eb",
  folHlink: "#7c3aed",
};

function parseXml(xmlText: string): Document {
  return new DOMParser().parseFromString(xmlText, "application/xml");
}

function getElementsByLocalName(
  root: Document | Element,
  localName: string
): Element[] {
  const result: Element[] = [];
  const walker = (el: Element) => {
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i];
      if (child.localName === localName) {
        result.push(child);
      }
      walker(child);
    }
  };
  if (root instanceof Document) {
    if (root.documentElement) {
      if (root.documentElement.localName === localName) {
        result.push(root.documentElement);
      }
      walker(root.documentElement);
    }
  } else {
    walker(root);
  }
  return result;
}

function getDirectChildrenByLocalName(
  parent: Element,
  localName: string
): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName) {
      out.push(child);
    }
  }
  return out;
}

function getFirstDescendant(
  parent: Element,
  localName: string
): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName) return child;
    const nested = getFirstDescendant(child, localName);
    if (nested) return nested;
  }
  return null;
}

function getAttr(el: Element | null | undefined, name: string): string | null {
  if (!el) return null;
  if (el.hasAttribute(name)) return el.getAttribute(name);
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (attr.localName === name || attr.name === name) {
      return attr.value;
    }
  }
  return null;
}

const REL_NS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function getRelAttr(
  el: Element | null | undefined,
  localName: string
): string | null {
  if (!el) return null;
  const nsVal = el.getAttributeNS(REL_NS, localName);
  if (nsVal) return nsVal;
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (
      attr.name === `r:${localName}` ||
      (attr.prefix && attr.localName === localName)
    ) {
      return attr.value;
    }
  }
  return el.getAttribute(localName);
}

function normalizeZipPath(baseDir: string, target: string): string {
  if (target.startsWith("/")) {
    return target.slice(1);
  }
  const combined = baseDir ? `${baseDir}/${target}` : target;
  const parts = combined.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

function getMimeTypeForPath(path: string): string | null {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "svg":
      return "image/svg+xml";
    case "bmp":
      return "image/bmp";
    default:
      return null;
  }
}

async function shrinkImageDataUrlIfLarge(dataUrl: string): Promise<string> {
  if (dataUrl.length < 360_000 || typeof document === "undefined") {
    return dataUrl;
  }
  if (dataUrl.startsWith("data:image/svg")) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1440;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && dataUrl.length < 550_000) {
          resolve(dataUrl);
          return;
        }
        const ratio = Math.min(1, maxDim / Math.max(width, height));
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const isPng = dataUrl.startsWith("data:image/png");
        const compressed = canvas.toDataURL(
          isPng ? "image/png" : "image/jpeg",
          0.82
        );
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function extractMediaDataUrl(
  zip: JSZip,
  zipPath: string,
  cache: Map<string, string>
): Promise<string | null> {
  if (cache.has(zipPath)) return cache.get(zipPath)!;
  const mime = getMimeTypeForPath(zipPath);
  if (!mime) return null;
  const file = zip.file(zipPath);
  if (!file) return null;
  const base64 = await file.async("base64");
  const rawUrl = `data:${mime};base64,${base64}`;
  const optimized = await shrinkImageDataUrlIfLarge(rawUrl);
  const persistedUrl = await saveMediaDataUrl(
    optimized,
    zipPath.split("/").pop()
  );
  cache.set(zipPath, persistedUrl);
  return persistedUrl;
}

async function readRelsMap(
  zip: JSZip,
  relsPath: string,
  baseDir: string
): Promise<Map<string, { target: string; type: string }>> {
  const map = new Map<string, { target: string; type: string }>();
  const file = zip.file(relsPath);
  if (!file) return map;
  const xml = parseXml(await file.async("text"));
  const rels = getElementsByLocalName(xml, "Relationship");
  for (const rel of rels) {
    const id = getAttr(rel, "Id");
    const target = getAttr(rel, "Target");
    const type = getAttr(rel, "Type") ?? "";
    const targetMode = getAttr(rel, "TargetMode");
    if (id && target && targetMode !== "External") {
      map.set(id, {
        target: normalizeZipPath(baseDir, target),
        type,
      });
    }
  }
  return map;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function applyColorModifiers(hex: string, colorEl: Element): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);

  const lumModEl = getFirstDescendant(colorEl, "lumMod");
  const lumOffEl = getFirstDescendant(colorEl, "lumOff");
  const tintEl = getFirstDescendant(colorEl, "tint");
  const shadeEl = getFirstDescendant(colorEl, "shade");
  const alphaEl = getFirstDescendant(colorEl, "alpha");

  const lumMod = lumModEl ? Number(getAttr(lumModEl, "val")) / 100000 : null;
  const lumOff = lumOffEl ? Number(getAttr(lumOffEl, "val")) / 100000 : null;
  const tint = tintEl ? Number(getAttr(tintEl, "val")) / 100000 : null;
  const shade = shadeEl ? Number(getAttr(shadeEl, "val")) / 100000 : null;
  const alpha = alphaEl ? Number(getAttr(alphaEl, "val")) / 100000 : null;

  if (tint !== null) {
    r = r * tint + 255 * (1 - tint);
    g = g * tint + 255 * (1 - tint);
    b = b * tint + 255 * (1 - tint);
  }
  if (shade !== null) {
    r = r * shade;
    g = g * shade;
    b = b * shade;
  }
  if (lumMod !== null || lumOff !== null) {
    const mod = lumMod ?? 1;
    const off = lumOff ?? 0;
    r = r * mod + 255 * off;
    g = g * mod + 255 * off;
    b = b * mod + 255 * off;
  }

  r = clampByte(r);
  g = clampByte(g);
  b = clampByte(b);

  if (alpha !== null && alpha < 0.99) {
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
  return `#${r.toString(16).padStart(2, "0")}${g
    .toString(16)
    .padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function resolveColorElement(
  parent: Element | null | undefined,
  themeColors: ThemeColorMap
): string | undefined {
  if (!parent) return undefined;
  const srgb = getFirstDescendant(parent, "srgbClr");
  if (srgb) {
    const val = getAttr(srgb, "val");
    if (val && /^[0-9a-fA-F]{6}$/.test(val)) {
      return applyColorModifiers(`#${val}`, srgb);
    }
  }
  const scheme = getFirstDescendant(parent, "schemeClr");
  if (scheme) {
    const val = getAttr(scheme, "val");
    if (val && val !== "phClr") {
      const base = themeColors[val] ?? themeColors.tx1 ?? "#111827";
      return applyColorModifiers(base, scheme);
    }
  }
  const prst = getFirstDescendant(parent, "prstClr");
  if (prst) {
    const val = getAttr(prst, "val");
    if (val === "white") return "#ffffff";
    if (val === "black") return "#000000";
  }
  return undefined;
}

function resolveFillCss(
  container: Element | null | undefined,
  themeColors: ThemeColorMap
): string | undefined {
  if (!container) return undefined;
  if (getDirectChildrenByLocalName(container, "noFill").length > 0) {
    return undefined;
  }
  const solid = getDirectChildrenByLocalName(container, "solidFill")[0];
  if (solid) {
    return resolveColorElement(solid, themeColors);
  }
  const grad = getDirectChildrenByLocalName(container, "gradFill")[0];
  if (grad) {
    const stops = getElementsByLocalName(grad, "gs")
      .map((gs) => {
        const pos = Number(getAttr(gs, "pos") ?? "0") / 1000;
        const col = resolveColorElement(gs, themeColors) ?? "#0f172a";
        return { pos, col };
      })
      .sort((a, b) => a.pos - b.pos);

    if (stops.length >= 2) {
      const lin = getFirstDescendant(grad, "lin");
      const angRaw = lin ? Number(getAttr(lin, "ang") ?? "5400000") : 5400000;
      const deg = Math.round((angRaw / 60000 + 90) % 360);
      const stopStr = stops.map((s) => `${s.col} ${s.pos.toFixed(0)}%`).join(", ");
      return `linear-gradient(${deg}deg, ${stopStr})`;
    }
    if (stops.length === 1) return stops[0].col;
  }
  return undefined;
}

async function loadThemeColors(
  zip: JSZip,
  themePath: string
): Promise<ThemeColorMap> {
  const colors: ThemeColorMap = { ...DEFAULT_THEME_COLORS };
  const file = zip.file(themePath);
  if (!file) return colors;
  const doc = parseXml(await file.async("text"));
  const scheme = getElementsByLocalName(doc, "clrScheme")[0];
  if (!scheme) return colors;

  for (let i = 0; i < scheme.children.length; i++) {
    const child = scheme.children[i];
    const key = child.localName;
    const srgb = getFirstDescendant(child, "srgbClr");
    const sysClr = getFirstDescendant(child, "sysClr");
    const hex =
      getAttr(srgb, "val") ??
      getAttr(sysClr, "lastClr") ??
      getAttr(sysClr, "val");
    if (hex && /^[0-9a-fA-F]{6}$/.test(hex)) {
      colors[key] = `#${hex}`;
    }
  }
  colors.tx1 = colors.dk1;
  colors.tx2 = colors.dk2;
  colors.bg1 = colors.lt1;
  colors.bg2 = colors.lt2;
  return colors;
}

function applyClrMap(
  baseTheme: ThemeColorMap,
  masterDoc: Document | null
): ThemeColorMap {
  if (!masterDoc) return baseTheme;
  const clrMap = getElementsByLocalName(masterDoc, "clrMap")[0];
  if (!clrMap) return baseTheme;
  const mapped: ThemeColorMap = { ...baseTheme };
  for (let i = 0; i < clrMap.attributes.length; i++) {
    const attr = clrMap.attributes[i];
    if (baseTheme[attr.value]) {
      mapped[attr.localName] = baseTheme[attr.value];
    }
  }
  return mapped;
}

interface TextStyleDefaults {
  fontSizePt?: number;
  color?: string;
  bold?: boolean;
  align?: RichParagraph["align"];
}

function extractLevelStyle(
  lstStyle: Element | null,
  level: number,
  themeColors: ThemeColorMap
): TextStyleDefaults {
  if (!lstStyle) return {};
  const tagName = `lvl${Math.max(1, Math.min(9, level + 1))}pPr`;
  const pPr =
    getDirectChildrenByLocalName(lstStyle, tagName)[0] ??
    getDirectChildrenByLocalName(lstStyle, "defPPr")[0];
  if (!pPr) return {};
  const defRPr = getDirectChildrenByLocalName(pPr, "defRPr")[0];
  const algn = getAttr(pPr, "algn");
  const sz = getAttr(defRPr, "sz");
  const b = getAttr(defRPr, "b");
  const color = resolveColorElement(defRPr, themeColors);
  return {
    fontSizePt: sz ? Number(sz) / 100 : undefined,
    color,
    bold: b === "1" || b === "true" ? true : undefined,
    align:
      algn === "ctr"
        ? "center"
        : algn === "r"
          ? "right"
          : algn === "just"
            ? "justify"
            : algn === "l"
              ? "left"
              : undefined,
  };
}

async function resolveBackgroundFromDoc(
  doc: Document | null,
  rels: Map<string, { target: string; type: string }>,
  zip: JSZip,
  mediaCache: Map<string, string>,
  themeColors: ThemeColorMap
): Promise<{ backgroundCss?: string; backgroundImageUrl?: string }> {
  if (!doc) return {};
  const bg = getElementsByLocalName(doc, "bg")[0];
  if (!bg) return {};

  const bgPr = getDirectChildrenByLocalName(bg, "bgPr")[0];
  if (bgPr) {
    const blipFill = getDirectChildrenByLocalName(bgPr, "blipFill")[0];
    if (blipFill) {
      const blip = getFirstDescendant(blipFill, "blip");
      const embedId = getRelAttr(blip, "embed") ?? getRelAttr(blip, "link");
      const rel = embedId ? rels.get(embedId) : undefined;
      if (rel) {
        const url = await extractMediaDataUrl(zip, rel.target, mediaCache);
        if (url) return { backgroundImageUrl: url };
      }
    }
    const fillCss = resolveFillCss(bgPr, themeColors);
    if (fillCss) return { backgroundCss: fillCss };
  }

  const bgRef = getDirectChildrenByLocalName(bg, "bgRef")[0];
  if (bgRef) {
    const col = resolveColorElement(bgRef, themeColors);
    if (col) return { backgroundCss: col };
  }

  return {};
}

function getTransformBox(
  sp: Element,
  slideW: number,
  slideH: number,
  groupOffset = { x: 0, y: 0, sx: 1, sy: 1 }
): { x: number; y: number; w: number; h: number } | null {
  const spPr = getDirectChildrenByLocalName(sp, "spPr")[0];
  const xfrm = spPr ? getDirectChildrenByLocalName(spPr, "xfrm")[0] : null;
  if (!xfrm) return null;
  const off = getDirectChildrenByLocalName(xfrm, "off")[0];
  const ext = getDirectChildrenByLocalName(xfrm, "ext")[0];
  if (!off || !ext) return null;

  const rawX = Number(getAttr(off, "x") ?? "0") * groupOffset.sx + groupOffset.x;
  const rawY = Number(getAttr(off, "y") ?? "0") * groupOffset.sy + groupOffset.y;
  const rawW = Number(getAttr(ext, "cx") ?? "0") * groupOffset.sx;
  const rawH = Number(getAttr(ext, "cy") ?? "0") * groupOffset.sy;

  if (rawW <= 0 || rawH <= 0) return null;
  return {
    x: (rawX / slideW) * 100,
    y: (rawY / slideH) * 100,
    w: (rawW / slideW) * 100,
    h: (rawH / slideH) * 100,
  };
}

function buildPlaceholderLookup(
  doc: Document | null
): Map<string, Element> {
  const map = new Map<string, Element>();
  if (!doc) return map;
  const shapes = getElementsByLocalName(doc, "sp");
  for (const sp of shapes) {
    const ph = getFirstDescendant(sp, "ph");
    if (!ph) continue;
    const type = getAttr(ph, "type") ?? "body";
    const idx = getAttr(ph, "idx") ?? "";
    if (idx) map.set(`idx:${idx}`, sp);
    map.set(`type:${type}`, sp);
  }
  return map;
}

async function parsePptxShapeTree(
  spTree: Element,
  slideW: number,
  slideH: number,
  rels: Map<string, { target: string; type: string }>,
  zip: JSZip,
  mediaCache: Map<string, string>,
  themeColors: ThemeColorMap,
  layoutPlaceholders: Map<string, Element>,
  masterPlaceholders: Map<string, Element>,
  masterDoc: Document | null,
  isMasterOrLayout: boolean,
  groupOffset = { x: 0, y: 0, sx: 1, sy: 1 }
): Promise<RichSlideElement[]> {
  const elements: RichSlideElement[] = [];

  for (let i = 0; i < spTree.children.length; i++) {
    const child = spTree.children[i];

    if (child.localName === "grpSp") {
      const grpSpPr = getDirectChildrenByLocalName(child, "grpSpPr")[0];
      const xfrm = grpSpPr ? getDirectChildrenByLocalName(grpSpPr, "xfrm")[0] : null;
      let nextOffset = groupOffset;
      if (xfrm) {
        const off = getDirectChildrenByLocalName(xfrm, "off")[0];
        const ext = getDirectChildrenByLocalName(xfrm, "ext")[0];
        const chOff = getDirectChildrenByLocalName(xfrm, "chOff")[0];
        const chExt = getDirectChildrenByLocalName(xfrm, "chExt")[0];
        const gx = Number(getAttr(off, "x") ?? "0");
        const gy = Number(getAttr(off, "y") ?? "0");
        const gcx = Number(getAttr(ext, "cx") ?? "1");
        const gcy = Number(getAttr(ext, "cy") ?? "1");
        const cx = Number(getAttr(chOff, "x") ?? "0");
        const cy = Number(getAttr(chOff, "y") ?? "0");
        const ccx = Number(getAttr(chExt, "cx") ?? String(gcx)) || 1;
        const ccy = Number(getAttr(chExt, "cy") ?? String(gcy)) || 1;
        const sx = (gcx / ccx) * groupOffset.sx;
        const sy = (gcy / ccy) * groupOffset.sy;
        nextOffset = {
          x: groupOffset.x + (gx - cx * (gcx / ccx)) * groupOffset.sx,
          y: groupOffset.y + (gy - cy * (gcy / ccy)) * groupOffset.sy,
          sx,
          sy,
        };
      }
      const nested = await parsePptxShapeTree(
        child,
        slideW,
        slideH,
        rels,
        zip,
        mediaCache,
        themeColors,
        layoutPlaceholders,
        masterPlaceholders,
        masterDoc,
        isMasterOrLayout,
        nextOffset
      );
      elements.push(...nested);
      continue;
    }

    if (child.localName === "pic") {
      const box = getTransformBox(child, slideW, slideH, groupOffset);
      if (!box) continue;
      const blip = getFirstDescendant(child, "blip");
      const embedId = getRelAttr(blip, "embed") ?? getRelAttr(blip, "link");
      const rel = embedId ? rels.get(embedId) : undefined;
      if (!rel) continue;
      const url = await extractMediaDataUrl(zip, rel.target, mediaCache);
      if (!url) continue;

      elements.push({
        id: `el-pic-${elements.length}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "image",
        ...box,
        imageUrl: url,
        objectFit: "contain",
      });
      continue;
    }

    if (child.localName === "sp") {
      const ph = getFirstDescendant(child, "ph");
      // Skip empty master/layout placeholder guides (e.g. "Click to add title", slide number)
      if (isMasterOrLayout && ph) continue;

      const phType = getAttr(ph, "type");
      const phIdx = getAttr(ph, "idx");
      const layoutPh =
        (phIdx ? layoutPlaceholders.get(`idx:${phIdx}`) : undefined) ??
        (phType ? layoutPlaceholders.get(`type:${phType}`) : undefined);
      const masterPh =
        (phIdx ? masterPlaceholders.get(`idx:${phIdx}`) : undefined) ??
        (phType ? masterPlaceholders.get(`type:${phType}`) : undefined);

      const box =
        getTransformBox(child, slideW, slideH, groupOffset) ??
        (layoutPh ? getTransformBox(layoutPh, slideW, slideH) : null) ??
        (masterPh ? getTransformBox(masterPh, slideW, slideH) : null);

      if (!box) continue;

      const spPr = getDirectChildrenByLocalName(child, "spPr")[0];
      const layoutSpPr = layoutPh
        ? getDirectChildrenByLocalName(layoutPh, "spPr")[0]
        : null;
      const backgroundCss =
        resolveFillCss(spPr, themeColors) ??
        resolveFillCss(layoutSpPr, themeColors);

      const ln = spPr ? getDirectChildrenByLocalName(spPr, "ln")[0] : null;
      const borderColor = resolveFillCss(ln, themeColors);
      const prstGeom = spPr
        ? getDirectChildrenByLocalName(spPr, "prstGeom")[0]
        : null;
      const geomName = getAttr(prstGeom, "prst");

      const txBody = getDirectChildrenByLocalName(child, "txBody")[0];
      const bodyPr = txBody
        ? getDirectChildrenByLocalName(txBody, "bodyPr")[0]
        : null;
      const anchor = getAttr(bodyPr, "anchor");

      const lstStyle = txBody
        ? getDirectChildrenByLocalName(txBody, "lstStyle")[0]
        : null;
      const layoutLstStyle = layoutPh
        ? getFirstDescendant(layoutPh, "lstStyle")
        : null;
      const masterLstStyle = masterPh
        ? getFirstDescendant(masterPh, "lstStyle")
        : null;

      // Determine Master txStyles fallback (titleStyle / bodyStyle / otherStyle)
      let masterTxStyle: Element | null = null;
      if (masterDoc) {
        const txStyles = getElementsByLocalName(masterDoc, "txStyles")[0];
        if (txStyles) {
          const isTitle = phType === "title" || phType === "ctrTitle";
          masterTxStyle = isTitle
            ? getDirectChildrenByLocalName(txStyles, "titleStyle")[0]
            : phType
              ? getDirectChildrenByLocalName(txStyles, "bodyStyle")[0]
              : getDirectChildrenByLocalName(txStyles, "otherStyle")[0];
        }
      }

      const paragraphs: RichParagraph[] = [];
      if (txBody) {
        const pEls = getDirectChildrenByLocalName(txBody, "p");
        for (const pEl of pEls) {
          const pPr = getDirectChildrenByLocalName(pEl, "pPr")[0];
          const lvl = Number(getAttr(pPr, "lvl") ?? "0");
          const algn = getAttr(pPr, "algn");

          const lvlDefaults: TextStyleDefaults = {
            ...extractLevelStyle(masterTxStyle, lvl, themeColors),
            ...extractLevelStyle(masterLstStyle, lvl, themeColors),
            ...extractLevelStyle(layoutLstStyle, lvl, themeColors),
            ...extractLevelStyle(lstStyle, lvl, themeColors),
          };

          const hasBullet =
            Boolean(pPr && getFirstDescendant(pPr, "buChar")) ||
            Boolean(pPr && getFirstDescendant(pPr, "buAutoNum"));
          const noBullet = Boolean(pPr && getFirstDescendant(pPr, "buNone"));

          const runs: RichTextRun[] = [];
          const endParaRPr = getDirectChildrenByLocalName(pEl, "endParaRPr")[0];
          const defaultRunColor =
            resolveColorElement(endParaRPr, themeColors) ??
            lvlDefaults.color ??
            themeColors.tx1 ??
            "#111827";
          const defaultFontPt =
            (getAttr(endParaRPr, "sz")
              ? Number(getAttr(endParaRPr, "sz")) / 100
              : undefined) ??
            lvlDefaults.fontSizePt ??
            (phType === "title" || phType === "ctrTitle" ? 36 : 20);

          for (let rIdx = 0; rIdx < pEl.children.length; rIdx++) {
            const node = pEl.children[rIdx];
            if (node.localName === "r" || node.localName === "fld") {
              const rPr = getDirectChildrenByLocalName(node, "rPr")[0];
              const tEl = getDirectChildrenByLocalName(node, "t")[0];
              const text = tEl?.textContent ?? "";
              if (!text) continue;

              const szAttr = getAttr(rPr, "sz");
              const bAttr = getAttr(rPr, "b");
              const iAttr = getAttr(rPr, "i");
              const uAttr = getAttr(rPr, "u");
              const latin = rPr ? getFirstDescendant(rPr, "latin") : null;
              const fontFamily = getAttr(latin, "typeface") ?? undefined;
              const runColor =
                resolveColorElement(rPr, themeColors) ?? defaultRunColor;

              runs.push({
                text,
                bold:
                  bAttr !== null
                    ? bAttr === "1" || bAttr === "true"
                    : lvlDefaults.bold,
                italic: iAttr === "1" || iAttr === "true",
                underline: Boolean(uAttr && uAttr !== "none"),
                color: runColor,
                fontSizePt: szAttr ? Number(szAttr) / 100 : defaultFontPt,
                fontFamily,
              });
            } else if (node.localName === "br") {
              runs.push({ text: "\n" });
            }
          }

          if (runs.length > 0) {
            paragraphs.push({
              align:
                algn === "ctr"
                  ? "center"
                  : algn === "r"
                    ? "right"
                    : algn === "just"
                      ? "justify"
                      : algn === "l"
                        ? "left"
                        : lvlDefaults.align ??
                          (phType === "ctrTitle" ? "center" : "left"),
              runs,
              isHeading: phType === "title" || phType === "ctrTitle",
              bullet: hasBullet && !noBullet,
            });
          }
        }
      }

      if (paragraphs.length === 0 && !backgroundCss && !borderColor) {
        continue;
      }

      elements.push({
        id: `el-sp-${elements.length}-${Math.random().toString(36).slice(2, 6)}`,
        kind: paragraphs.length > 0 ? "text" : "shape",
        ...box,
        backgroundCss,
        borderColor,
        borderWidthPx: borderColor ? 1.5 : undefined,
        borderRadiusPx:
          geomName === "roundRect" ? 12 : geomName === "ellipse" ? 999 : 0,
        paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
        verticalAlign:
          anchor === "ctr" ? "middle" : anchor === "b" ? "bottom" : "top",
      });
    } else if (child.localName === "graphicFrame") {
      const tbl = getFirstDescendant(child, "tbl");
      const xfrm = getDirectChildrenByLocalName(child, "xfrm")[0];
      if (!tbl || !xfrm) continue;
      const off = getDirectChildrenByLocalName(xfrm, "off")[0];
      const ext = getDirectChildrenByLocalName(xfrm, "ext")[0];
      if (!off || !ext) continue;

      const rawX = Number(getAttr(off, "x") ?? "0") * groupOffset.sx + groupOffset.x;
      const rawY = Number(getAttr(off, "y") ?? "0") * groupOffset.sy + groupOffset.y;
      const rawW = Number(getAttr(ext, "cx") ?? "0") * groupOffset.sx;
      const rawH = Number(getAttr(ext, "cy") ?? "0") * groupOffset.sy;
      if (rawW <= 0 || rawH <= 0) continue;

      const frameX = (rawX / slideW) * 100;
      const frameY = (rawY / slideH) * 100;
      const frameW = (rawW / slideW) * 100;
      const frameH = (rawH / slideH) * 100;

      const gridCols = getElementsByLocalName(tbl, "gridCol");
      const colWidths = gridCols.map((c) => Math.max(1, Number(getAttr(c, "w") ?? "1")));
      const totalColW = colWidths.reduce((a, b) => a + b, 0) || 1;

      const rows = getDirectChildrenByLocalName(tbl, "tr");
      const rowHeights = rows.map((r) => Math.max(1, Number(getAttr(r, "h") ?? "1")));
      const totalRowH = rowHeights.reduce((a, b) => a + b, 0) || 1;

      let curY = frameY;
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const tr = rows[rIdx];
        const cellH = (rowHeights[rIdx] / totalRowH) * frameH;
        const cells = getDirectChildrenByLocalName(tr, "tc");
        let curX = frameX;

        for (let cIdx = 0; cIdx < cells.length; cIdx++) {
          const tc = cells[cIdx];
          const colRatio = (colWidths[cIdx] ?? totalColW / Math.max(1, cells.length)) / totalColW;
          const cellW = colRatio * frameW;

          const tcPr = getDirectChildrenByLocalName(tc, "tcPr")[0];
          const cellBg = resolveFillCss(tcPr, themeColors);
          const cellTxBody = getDirectChildrenByLocalName(tc, "txBody")[0];
          const cellParas: RichParagraph[] = [];

          if (cellTxBody) {
            for (const pEl of getDirectChildrenByLocalName(cellTxBody, "p")) {
              const runs: RichTextRun[] = [];
              for (const rEl of getDirectChildrenByLocalName(pEl, "r")) {
                const tEl = getDirectChildrenByLocalName(rEl, "t")[0];
                const txt = tEl?.textContent ?? "";
                if (!txt) continue;
                const rPr = getDirectChildrenByLocalName(rEl, "rPr")[0];
                const sz = getAttr(rPr, "sz");
                const b = getAttr(rPr, "b");
                runs.push({
                  text: txt,
                  fontSizePt: sz ? Number(sz) / 100 : 14,
                  bold: b === "1" || b === "true" || rIdx === 0,
                  color: resolveColorElement(rPr, themeColors) ?? "#111827",
                });
              }
              if (runs.length > 0) {
                cellParas.push({ align: "left", runs });
              }
            }
          }

          elements.push({
            id: `el-tbl-${elements.length}-${rIdx}-${cIdx}`,
            kind: cellParas.length > 0 ? "text" : "shape",
            x: curX,
            y: curY,
            w: cellW,
            h: cellH,
            backgroundCss:
              cellBg ??
              (rIdx === 0 ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.55)"),
            borderColor: "rgba(148, 163, 184, 0.45)",
            borderWidthPx: 1,
            paragraphs: cellParas.length > 0 ? cellParas : undefined,
            verticalAlign: "middle",
          });
          curX += cellW;
        }
        curY += cellH;
      }
    }
  }

  return elements;
}

export async function importPptxToDeck(file: File): Promise<CustomSlideDeck> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const presFile = zip.file("ppt/presentation.xml");
  if (!presFile) {
    throw new Error("Invalid PowerPoint (.pptx) file: missing ppt/presentation.xml.");
  }

  const presDoc = parseXml(await presFile.async("text"));
  const presRels = await readRelsMap(
    zip,
    "ppt/_rels/presentation.xml.rels",
    "ppt"
  );

  const sldSz = getElementsByLocalName(presDoc, "sldSz")[0];
  const slideW = Number(getAttr(sldSz, "cx") ?? "12192000");
  const slideH = Number(getAttr(sldSz, "cy") ?? "6858000");
  const slideWidthPt = Math.round(slideW / 12700);
  const slideHeightPt = Math.round(slideH / 12700);

  const mediaCache = new Map<string, string>();
  const baseThemeColors = await loadThemeColors(zip, "ppt/theme/theme1.xml");

  const sldIds = getElementsByLocalName(presDoc, "sldId");
  const slides: CustomSlidePage[] = [];

  for (let idx = 0; idx < sldIds.length; idx++) {
    const rId = getRelAttr(sldIds[idx], "id");
    if (!rId) continue;
    const rel = presRels.get(rId);
    if (!rel) continue;

    const slidePath = rel.target;
    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;

    const slideDir = slidePath.split("/").slice(0, -1).join("/");
    const slideName = slidePath.split("/").pop() ?? "";
    const slideRelsPath = `${slideDir}/_rels/${slideName}.rels`;
    const slideRels = await readRelsMap(zip, slideRelsPath, slideDir);

    const slideDoc = parseXml(await slideFile.async("text"));

    // Resolve layout & master
    let layoutDoc: Document | null = null;
    let layoutRels = new Map<string, { target: string; type: string }>();
    let masterDoc: Document | null = null;
    let masterRels = new Map<string, { target: string; type: string }>();
    let themeColors = baseThemeColors;

    for (const entry of slideRels.values()) {
      if (entry.type.endsWith("/slideLayout")) {
        const lf = zip.file(entry.target);
        if (lf) {
          layoutDoc = parseXml(await lf.async("text"));
          const lDir = entry.target.split("/").slice(0, -1).join("/");
          const lName = entry.target.split("/").pop() ?? "";
          layoutRels = await readRelsMap(zip, `${lDir}/_rels/${lName}.rels`, lDir);

          for (const lEntry of layoutRels.values()) {
            if (lEntry.type.endsWith("/slideMaster")) {
              const mf = zip.file(lEntry.target);
              if (mf) {
                masterDoc = parseXml(await mf.async("text"));
                const mDir = lEntry.target.split("/").slice(0, -1).join("/");
                const mName = lEntry.target.split("/").pop() ?? "";
                masterRels = await readRelsMap(
                  zip,
                  `${mDir}/_rels/${mName}.rels`,
                  mDir
                );
                for (const mEntry of masterRels.values()) {
                  if (mEntry.type.endsWith("/theme")) {
                    const customMasterTheme = await loadThemeColors(
                      zip,
                      mEntry.target
                    );
                    themeColors = applyClrMap(customMasterTheme, masterDoc);
                  }
                }
                themeColors = applyClrMap(themeColors, masterDoc);
              }
            }
          }
        }
      }
    }

    // Background inheritance: Slide -> Layout -> Master
    const slideBg = await resolveBackgroundFromDoc(
      slideDoc,
      slideRels,
      zip,
      mediaCache,
      themeColors
    );
    const layoutBg =
      !slideBg.backgroundCss && !slideBg.backgroundImageUrl
        ? await resolveBackgroundFromDoc(
            layoutDoc,
            layoutRels,
            zip,
            mediaCache,
            themeColors
          )
        : {};
    const masterBg =
      !slideBg.backgroundCss &&
      !slideBg.backgroundImageUrl &&
      !layoutBg.backgroundCss &&
      !layoutBg.backgroundImageUrl
        ? await resolveBackgroundFromDoc(
            masterDoc,
            masterRels,
            zip,
            mediaCache,
            themeColors
          )
        : {};

    const backgroundCss =
      slideBg.backgroundCss ??
      layoutBg.backgroundCss ??
      masterBg.backgroundCss ??
      "#ffffff";
    const backgroundImageUrl =
      slideBg.backgroundImageUrl ??
      layoutBg.backgroundImageUrl ??
      masterBg.backgroundImageUrl;

    const layoutPlaceholders = buildPlaceholderLookup(layoutDoc);
    const masterPlaceholders = buildPlaceholderLookup(masterDoc);

    const elements: RichSlideElement[] = [];

    // Include decorative shapes from master & layout if showMasterSp !== "0"
    const sldRoot = slideDoc.documentElement;
    const showMaster = getAttr(sldRoot, "showMasterSp") !== "0";

    if (showMaster && masterDoc) {
      const mTree = getElementsByLocalName(masterDoc, "spTree")[0];
      if (mTree) {
        elements.push(
          ...(await parsePptxShapeTree(
            mTree,
            slideW,
            slideH,
            masterRels,
            zip,
            mediaCache,
            themeColors,
            layoutPlaceholders,
            masterPlaceholders,
            masterDoc,
            true
          ))
        );
      }
    }

    if (showMaster && layoutDoc) {
      const lTree = getElementsByLocalName(layoutDoc, "spTree")[0];
      if (lTree) {
        elements.push(
          ...(await parsePptxShapeTree(
            lTree,
            slideW,
            slideH,
            layoutRels,
            zip,
            mediaCache,
            themeColors,
            layoutPlaceholders,
            masterPlaceholders,
            masterDoc,
            true
          ))
        );
      }
    }

    const sTree = getElementsByLocalName(slideDoc, "spTree")[0];
    if (sTree) {
      elements.push(
        ...(await parsePptxShapeTree(
          sTree,
          slideW,
          slideH,
          slideRels,
          zip,
          mediaCache,
          themeColors,
          layoutPlaceholders,
          masterPlaceholders,
          masterDoc,
          false
        ))
      );
    }

    // Extract speaker notes if present
    let notesText = "";
    for (const entry of slideRels.values()) {
      if (entry.type.endsWith("/notesSlide")) {
        const nf = zip.file(entry.target);
        if (nf) {
          const nDoc = parseXml(await nf.async("text"));
          const nSpTree = getElementsByLocalName(nDoc, "spTree")[0];
          if (nSpTree) {
            const noteStrings = getElementsByLocalName(nSpTree, "t")
              .map((t) => t.textContent ?? "")
              .filter(Boolean);
            notesText = noteStrings.join(" ").trim();
          }
        }
      }
    }

    // Derive clean fallback heading & body text for Slide Cards / Stage / Lower-Thirds
    const textBlocks = elements
      .filter((el) => el.paragraphs && el.paragraphs.length > 0)
      .map((el) => ({
        isTitle: el.paragraphs!.some((p) => p.isHeading),
        lines: el
          .paragraphs!.map((p) =>
            (p.bullet ? "• " : "") + p.runs.map((r) => r.text).join("")
          )
          .filter((l) => l.trim().length > 0),
      }))
      .filter((b) => b.lines.length > 0);

    const titleBlock = textBlocks.find((b) => b.isTitle) ?? textBlocks[0];
    const heading = titleBlock ? titleBlock.lines.join(" ") : undefined;
    const bodyBlocks = textBlocks.filter((b) => b !== titleBlock);
    const body =
      bodyBlocks.map((b) => b.lines.join("\n")).join("\n\n").trim() ||
      heading ||
      `Slide ${idx + 1}`;

    const richLayout: RichSlideLayout = {
      slideWidthPt,
      slideHeightPt,
      backgroundCss,
      backgroundImageUrl,
      elements,
      sourceFormat: "pptx",
    };

    slides.push({
      id: `pptx-slide-${Date.now()}-${idx}`,
      heading: body === heading ? undefined : heading,
      body,
      notes: notesText || undefined,
      richLayout,
    });
  }

  if (slides.length === 0) {
    throw new Error("No slides found inside this PowerPoint (.pptx) file.");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return {
    id: `deck-pptx-${Date.now()}`,
    title: baseName || "Imported PowerPoint",
    kind: "sermon",
    sourceFileName: file.name,
    slides,
  };
}

interface DocxStyleInfo {
  fontSizePt?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: RichParagraph["align"];
  isHeading?: boolean;
}

function parseDocxStyles(
  stylesDoc: Document | null,
  themeColors: ThemeColorMap
): Map<string, DocxStyleInfo> {
  const map = new Map<string, DocxStyleInfo>();
  if (!stylesDoc) return map;

  const styles = getElementsByLocalName(stylesDoc, "style");
  for (const st of styles) {
    const styleId = getAttr(st, "styleId");
    if (!styleId) continue;
    const nameEl = getDirectChildrenByLocalName(st, "name")[0];
    const styleName = getAttr(nameEl, "val") ?? styleId;

    const pPr = getDirectChildrenByLocalName(st, "pPr")[0];
    const rPr = getDirectChildrenByLocalName(st, "rPr")[0];
    const jcEl = pPr ? getDirectChildrenByLocalName(pPr, "jc")[0] : null;
    const jc = getAttr(jcEl, "val");

    const szEl = rPr ? getDirectChildrenByLocalName(rPr, "sz")[0] : null;
    const sz = getAttr(szEl, "val");
    const colEl = rPr ? getDirectChildrenByLocalName(rPr, "color")[0] : null;
    const colVal = getAttr(colEl, "val");
    const themeCol = getAttr(colEl, "themeColor");

    const bold = Boolean(rPr && getDirectChildrenByLocalName(rPr, "b").length);
    const italic = Boolean(rPr && getDirectChildrenByLocalName(rPr, "i").length);
    const isHeading = /^(title|subtitle|heading\s*[1-3])/i.test(styleName);

    let color: string | undefined;
    if (colVal && /^[0-9a-fA-F]{6}$/.test(colVal)) {
      color = `#${colVal}`;
    } else if (themeCol && themeColors[themeCol]) {
      color = themeColors[themeCol];
    }

    map.set(styleId, {
      fontSizePt: sz ? Number(sz) / 2 : undefined,
      color,
      bold,
      italic,
      align:
        jc === "center"
          ? "center"
          : jc === "right"
            ? "right"
            : jc === "both"
              ? "justify"
              : jc === "left"
                ? "left"
                : undefined,
      isHeading,
    });
  }
  return map;
}

type DocxBlock =
  | {
      kind: "paragraph";
      paragraph: RichParagraph;
      pageBreakBefore: boolean;
      plainText: string;
    }
  | { kind: "image"; imageUrl: string }
  | { kind: "pageBreak" };

export async function importDocxToDeck(file: File): Promise<CustomSlideDeck> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("Invalid Word (.docx) file: missing word/document.xml.");
  }

  const docXml = parseXml(await docFile.async("text"));
  const rels = await readRelsMap(
    zip,
    "word/_rels/document.xml.rels",
    "word"
  );
  const themeColors = await loadThemeColors(zip, "word/theme/theme1.xml");
  const stylesFile = zip.file("word/styles.xml");
  const stylesDoc = stylesFile ? parseXml(await stylesFile.async("text")) : null;
  const styleMap = parseDocxStyles(stylesDoc, themeColors);
  const mediaCache = new Map<string, string>();

  // Check optional page background color (<w:background w:color="..."/>)
  const bgEl = getElementsByLocalName(docXml, "background")[0];
  const bgHex = getAttr(bgEl, "color");
  const docBackground =
    bgHex && /^[0-9a-fA-F]{6}$/.test(bgHex) ? `#${bgHex}` : "#ffffff";

  // Check whether background is dark so default text remains readable
  const isDarkBg = (() => {
    const clean = docBackground.replace("#", "");
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  })();
  const defaultInk = isDarkBg ? "#f8fafc" : "#111827";

  const bodyEl = getElementsByLocalName(docXml, "body")[0];
  if (!bodyEl) {
    throw new Error("Document body is empty.");
  }

  const blocks: DocxBlock[] = [];

  const processParagraph = async (pEl: Element) => {
    const pPr = getDirectChildrenByLocalName(pEl, "pPr")[0];
    const pStyleEl = pPr ? getDirectChildrenByLocalName(pPr, "pStyle")[0] : null;
    const styleId = getAttr(pStyleEl, "val");
    const styleDef = styleId ? styleMap.get(styleId) : undefined;

    const pageBreakBefore = Boolean(
      pPr && getDirectChildrenByLocalName(pPr, "pageBreakBefore").length > 0
    );
    const jcEl = pPr ? getDirectChildrenByLocalName(pPr, "jc")[0] : null;
    const jcVal = getAttr(jcEl, "val");
    const shdEl = pPr ? getDirectChildrenByLocalName(pPr, "shd")[0] : null;
    const shdFill = getAttr(shdEl, "fill");
    const pBgCss =
      shdFill && shdFill !== "auto" && /^[0-9a-fA-F]{6}$/.test(shdFill)
        ? `#${shdFill}`
        : undefined;
    const isBullet = Boolean(
      pPr && getDirectChildrenByLocalName(pPr, "numPr").length > 0
    );

    const runs: RichTextRun[] = [];
    const embeddedImages: string[] = [];
    let hasInlinePageBreak = false;

    const walkRuns = async (container: Element) => {
      for (let i = 0; i < container.children.length; i++) {
        const node = container.children[i];
        if (node.localName === "hyperlink") {
          await walkRuns(node);
          continue;
        }
        if (node.localName !== "r") continue;

        const brEl = getFirstDescendant(node, "br");
        if (brEl && getAttr(brEl, "type") === "page") {
          hasInlinePageBreak = true;
        }

        // Check embedded images (DrawingML blip or legacy VML imagedata)
        const blip = getFirstDescendant(node, "blip");
        const vmlImg = getFirstDescendant(node, "imagedata");
        const imgRelId =
          getRelAttr(blip, "embed") ??
          getRelAttr(blip, "link") ??
          getRelAttr(vmlImg, "id");
        if (imgRelId) {
          const rel = rels.get(imgRelId);
          if (rel) {
            const url = await extractMediaDataUrl(zip, rel.target, mediaCache);
            if (url) embeddedImages.push(url);
          }
        }

        const rPr = getDirectChildrenByLocalName(node, "rPr")[0];
        const rStyleEl = rPr
          ? getDirectChildrenByLocalName(rPr, "rStyle")[0]
          : null;
        const rStyleId = getAttr(rStyleEl, "val");
        const rStyleDef = rStyleId ? styleMap.get(rStyleId) : undefined;

        const bEl = rPr ? getDirectChildrenByLocalName(rPr, "b")[0] : null;
        const iEl = rPr ? getDirectChildrenByLocalName(rPr, "i")[0] : null;
        const uEl = rPr ? getDirectChildrenByLocalName(rPr, "u")[0] : null;
        const szEl = rPr ? getDirectChildrenByLocalName(rPr, "sz")[0] : null;
        const colEl = rPr ? getDirectChildrenByLocalName(rPr, "color")[0] : null;
        const fontsEl = rPr
          ? getDirectChildrenByLocalName(rPr, "rFonts")[0]
          : null;

        const colVal = getAttr(colEl, "val");
        const themeCol = getAttr(colEl, "themeColor");
        const color =
          colVal && /^[0-9a-fA-F]{6}$/.test(colVal)
            ? `#${colVal}`
            : themeCol && themeColors[themeCol]
              ? themeColors[themeCol]
              : rStyleDef?.color ?? styleDef?.color ?? defaultInk;

        const szVal = getAttr(szEl, "val");
        const fontSizePt = szVal
          ? Number(szVal) / 2
          : rStyleDef?.fontSizePt ??
            styleDef?.fontSizePt ??
            (styleDef?.isHeading ? 28 : 18);

        // Scale Word document font sizes (often 11pt-12pt body) to readable slide scale
        const slideFontPt = Math.max(18, Math.min(44, Math.round(fontSizePt * 1.45)));

        const textParts: string[] = [];
        for (let k = 0; k < node.children.length; k++) {
          const rChild = node.children[k];
          if (rChild.localName === "t" || rChild.localName === "delText") {
            textParts.push(rChild.textContent ?? "");
          } else if (rChild.localName === "tab") {
            textParts.push("  ");
          } else if (
            rChild.localName === "br" &&
            getAttr(rChild, "type") !== "page"
          ) {
            textParts.push("\n");
          }
        }

        const text = textParts.join("");
        if (text) {
          runs.push({
            text,
            bold: bEl
              ? getAttr(bEl, "val") !== "0"
              : rStyleDef?.bold ?? styleDef?.bold ?? styleDef?.isHeading,
            italic: iEl
              ? getAttr(iEl, "val") !== "0"
              : rStyleDef?.italic ?? styleDef?.italic,
            underline: Boolean(uEl && getAttr(uEl, "val") !== "none"),
            color,
            fontSizePt: slideFontPt,
            fontFamily:
              getAttr(fontsEl, "ascii") ??
              getAttr(fontsEl, "hAnsi") ??
              undefined,
          });
        }
      }
    };

    await walkRuns(pEl);

    if (hasInlinePageBreak || pageBreakBefore) {
      blocks.push({ kind: "pageBreak" });
    }

    const plainText = runs.map((r) => r.text).join("").trim();
    if (plainText === "---") {
      blocks.push({ kind: "pageBreak" });
      return;
    }

    if (runs.length > 0 && plainText.length > 0) {
      blocks.push({
        kind: "paragraph",
        pageBreakBefore: false,
        plainText,
        paragraph: {
          align:
            jcVal === "center"
              ? "center"
              : jcVal === "right"
                ? "right"
                : jcVal === "both"
                  ? "justify"
                  : jcVal === "left"
                    ? "left"
                    : styleDef?.align ?? "left",
          runs,
          isHeading: styleDef?.isHeading,
          bullet: isBullet,
          backgroundCss: pBgCss,
          spaceAfterPt: styleDef?.isHeading ? 12 : 8,
        },
      });
    }

    for (const url of embeddedImages) {
      blocks.push({ kind: "image", imageUrl: url });
    }
  };

  for (let i = 0; i < bodyEl.children.length; i++) {
    const child = bodyEl.children[i];
    if (child.localName === "p") {
      await processParagraph(child);
    } else if (child.localName === "tbl") {
      // Convert Word table rows cleanly into formatted paragraphs
      const rows = getDirectChildrenByLocalName(child, "tr");
      for (const row of rows) {
        const cells = getDirectChildrenByLocalName(row, "tc");
        const cellTexts: string[] = [];
        for (const cell of cells) {
          const cellPs = getElementsByLocalName(cell, "t")
            .map((t) => t.textContent ?? "")
            .join("");
          if (cellPs.trim()) cellTexts.push(cellPs.trim());
        }
        if (cellTexts.length > 0) {
          const rowLine = cellTexts.join("   |   ");
          blocks.push({
            kind: "paragraph",
            pageBreakBefore: false,
            plainText: rowLine,
            paragraph: {
              align: "left",
              runs: [
                {
                  text: rowLine,
                  color: defaultInk,
                  fontSizePt: 20,
                },
              ],
              backgroundCss: isDarkBg
                ? "rgba(255,255,255,0.06)"
                : "rgba(15,23,42,0.04)",
              spaceAfterPt: 6,
            },
          });
        }
      }
    }
  }

  // Group blocks into clean slides
  const groups: DocxBlock[][] = [];
  let current: DocxBlock[] = [];

  for (const block of blocks) {
    if (block.kind === "pageBreak") {
      if (current.length > 0) {
        groups.push(current);
        current = [];
      }
      continue;
    }

    const startsNewHeading =
      block.kind === "paragraph" &&
      block.paragraph.isHeading &&
      current.length > 0;

    const currentTextLen = current.reduce(
      (sum, b) => sum + (b.kind === "paragraph" ? b.plainText.length : 180),
      0
    );

    if (startsNewHeading || current.length >= 6 || currentTextLen >= 460) {
      groups.push(current);
      current = [];
    }
    current.push(block);
  }
  if (current.length > 0) {
    groups.push(current);
  }

  if (groups.length === 0) {
    throw new Error("No readable text or images found in this Word (.docx) file.");
  }

  const slides: CustomSlidePage[] = groups.map((grp, idx) => {
    const paragraphs = grp
      .filter((b): b is Extract<DocxBlock, { kind: "paragraph" }> => b.kind === "paragraph")
      .map((b) => b.paragraph);
    const images = grp.filter(
      (b): b is Extract<DocxBlock, { kind: "image" }> => b.kind === "image"
    );

    const elements: RichSlideElement[] = [];
    if (paragraphs.length > 0 && images.length > 0) {
      elements.push({
        id: `docx-text-${idx}`,
        kind: "text",
        x: 6,
        y: 8,
        w: 54,
        h: 84,
        paragraphs,
        verticalAlign: "middle",
      });
      elements.push({
        id: `docx-img-${idx}`,
        kind: "image",
        x: 63,
        y: 12,
        w: 31,
        h: 76,
        imageUrl: images[0].imageUrl,
        objectFit: "contain",
      });
    } else if (images.length > 0) {
      elements.push({
        id: `docx-img-only-${idx}`,
        kind: "image",
        x: 8,
        y: 8,
        w: 84,
        h: 84,
        imageUrl: images[0].imageUrl,
        objectFit: "contain",
      });
    } else {
      elements.push({
        id: `docx-text-only-${idx}`,
        kind: "text",
        x: 7,
        y: 8,
        w: 86,
        h: 84,
        paragraphs,
        verticalAlign: "middle",
      });
    }

    const headingPara = paragraphs.find((p) => p.isHeading);
    const heading = headingPara
      ? headingPara.runs.map((r) => r.text).join("").trim()
      : undefined;
    const bodyParas = paragraphs.filter((p) => p !== headingPara);
    const body =
      bodyParas
        .map((p) => (p.bullet ? "• " : "") + p.runs.map((r) => r.text).join(""))
        .join("\n")
        .trim() ||
      heading ||
      `Slide ${idx + 1}`;

    return {
      id: `docx-slide-${Date.now()}-${idx}`,
      heading: body === heading ? undefined : heading,
      body,
      imageUrl: images[0]?.imageUrl,
      richLayout: {
        slideWidthPt: 960,
        slideHeightPt: 540,
        backgroundCss: docBackground,
        elements,
        sourceFormat: "docx",
      },
    };
  });

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return {
    id: `deck-docx-${Date.now()}`,
    title: baseName || "Imported Word Document",
    kind: "sermon",
    sourceFileName: file.name,
    slides,
  };
}

export async function importDocumentToDeck(
  file: File
): Promise<CustomSlideDeck> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pptx") || lower.endsWith(".ppsx")) {
    return importPptxToDeck(file);
  }
  if (lower.endsWith(".docx")) {
    return importDocxToDeck(file);
  }
  throw new Error(
    "Unsupported file type. Please choose a .docx (Word) or .pptx (PowerPoint / Keynote export) file."
  );
}
