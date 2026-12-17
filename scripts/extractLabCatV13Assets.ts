import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const ROOT_DIR = process.cwd();
const SOURCE_PATH = path.resolve(
  ROOT_DIR,
  'public/assets/aistudio/554da636-d010-4017-ab37-d13c5c3b5434_ff9bb7f0.png'
);
const OUT_DIR = path.resolve(ROOT_DIR, 'public/assets/v13/lab_cat_01');
const VIEWS_DIR = path.join(OUT_DIR, 'views');
const EXPR_DIR = path.join(OUT_DIR, 'expressions');
const PARTS_DIR = path.join(OUT_DIR, 'parts');

for (const dir of [OUT_DIR, VIEWS_DIR, EXPR_DIR, PARTS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function readPng(filePath: string): PNG {
  return PNG.sync.read(fs.readFileSync(filePath));
}

function writePng(filePath: string, png: PNG): void {
  fs.writeFileSync(filePath, PNG.sync.write(png));
}

function createEmptyPng(width: number, height: number): PNG {
  const png = new PNG({ width, height, colorType: 6 });
  png.data.fill(0);
  return png;
}

function cropPng(src: PNG, box: Box, padding = 10): PNG {
  const x0 = Math.max(0, box.x0 - padding);
  const y0 = Math.max(0, box.y0 - padding);
  const x1 = Math.min(src.width - 1, box.x1 + padding);
  const y1 = Math.min(src.height - 1, box.y1 + padding);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const out = createEmptyPng(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((y0 + y) * src.width + (x0 + x)) * 4;
      const di = (y * w + x) * 4;
      out.data[di] = src.data[si];
      out.data[di + 1] = src.data[si + 1];
      out.data[di + 2] = src.data[si + 2];
      out.data[di + 3] = src.data[si + 3];
    }
  }
  return out;
}

function tightAlphaBounds(png: PNG, alphaThreshold = 15): Box {
  let x0 = png.width - 1;
  let y0 = png.height - 1;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const a = png.data[(y * png.width + x) * 4 + 3];
      if (a > alphaThreshold) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) {
    return { x0: 0, y0: 0, x1: png.width - 1, y1: png.height - 1 };
  }
  return { x0, y0, x1, y1 };
}

/**
 * Removes soft beige drop-shadows near the bottom of turnaround views while preserving paws & outline.
 */
function cleanFloorShadow(png: PNG): PNG {
  const out = new PNG({ width: png.width, height: png.height, colorType: 6 });
  png.data.copy(out.data);
  const cutoffY = Math.floor(png.height * 0.90);
  for (let y = cutoffY; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      const r = out.data[i];
      const g = out.data[i + 1];
      const b = out.data[i + 2];
      const a = out.data[i + 3];
      if (a === 0) continue;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      // Remove pale beige/grey drop shadow & faint outer ring while preserving dark ink paw outlines (r < 95)
      if ((r > 135 && sat < 45 && a < 225) || (y > png.height * 0.945 && r > 130 && sat < 48)) {
        out.data[i + 3] = 0;
      }
    }
  }
  return cropPng(out, tightAlphaBounds(out), 8);
}

function findColumnSpans(src: PNG, y0: number, y1: number, xMin = 0, xMax = src.width - 1): Array<[number, number]> {
  const cols: Array<[number, number]> = [];
  let start = -1;
  for (let x = xMin; x <= xMax; x++) {
    let count = 0;
    for (let y = y0; y <= y1; y++) {
      if (src.data[(y * src.width + x) * 4 + 3] > 20) count++;
    }
    if (count > 0 && start === -1) start = x;
    else if (count === 0 && start !== -1) {
      if (x - start > 24) cols.push([start, x - 1]);
      start = -1;
    }
  }
  if (start !== -1 && xMax - start > 24) cols.push([start, xMax]);
  return cols;
}

function maskCopyWithPolygon(
  src: PNG,
  bounds: Box,
  includePixel: (x: number, y: number, relX: number, relY: number) => boolean,
  featherPx = 1.5
): PNG {
  const w = bounds.x1 - bounds.x0 + 1;
  const h = bounds.y1 - bounds.y0 + 1;
  const out = createEmptyPng(w, h);
  for (let y = 0; y < h; y++) {
    const sy = bounds.y0 + y;
    for (let x = 0; x < w; x++) {
      const sx = bounds.x0 + x;
      const si = (sy * src.width + sx) * 4;
      const alpha = src.data[si + 3];
      if (alpha === 0) continue;
      const relX = x / Math.max(1, w - 1);
      const relY = y / Math.max(1, h - 1);
      if (includePixel(sx, sy, relX, relY)) {
        const di = (y * w + x) * 4;
        out.data[di] = src.data[si];
        out.data[di + 1] = src.data[si + 1];
        out.data[di + 2] = src.data[si + 2];
        out.data[di + 3] = alpha;
      }
    }
  }

  // Optional gentle edge feather on internal cut seams (only if neighboring pixel was masked out)
  if (featherPx > 0) {
    const copy = new Uint8Array(out.data);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (copy[idx + 3] === 0) continue;
        const left = copy[(y * w + (x - 1)) * 4 + 3];
        const right = copy[(y * w + (x + 1)) * 4 + 3];
        const up = copy[((y - 1) * w + x) * 4 + 3];
        const down = copy[((y + 1) * w + x) * 4 + 3];
        if (left === 0 || right === 0 || up === 0 || down === 0) {
          out.data[idx + 3] = Math.round(copy[idx + 3] * 0.85);
        }
      }
    }
  }
  return out;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function extractRealPalette(src: PNG) {
  // Quantize opaque pixels into 32px buckets and find prominent anatomical color clusters
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i < src.data.length; i += 16) {
    const a = src.data[i + 3];
    if (a < 210) continue;
    const r = src.data[i];
    const g = src.data[i + 1];
    const b = src.data[i + 2];
    const kr = Math.floor(r / 28);
    const kg = Math.floor(g / 28);
    const kb = Math.floor(b / 28);
    const key = `${kr}_${kg}_${kb}`;
    const prev = buckets.get(key);
    if (prev) {
      prev.r += r;
      prev.g += g;
      prev.b += b;
      prev.count++;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }
  const sorted = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .map((b) => ({
      r: Math.round(b.r / b.count),
      g: Math.round(b.g / b.count),
      b: Math.round(b.b / b.count),
      count: b.count,
      hex: rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count),
    }));

  const pickFirst = (pred: (c: { r: number; g: number; b: number }) => boolean, fallback: string) =>
    sorted.find(pred)?.hex ?? fallback;

  return [
    {
      id: 'coat_orange',
      nameTr: 'Ana Turuncu Kürk',
      hex: pickFirst((c) => c.r > 200 && c.g > 115 && c.g < 185 && c.b < 95, '#F29438'),
      usageTr: 'Baş, sırt, yan gövde ve kuyruk ana kürk dolgusu',
    },
    {
      id: 'tabby_stripe',
      nameTr: 'Kehribar Tekir Şerit',
      hex: pickFirst((c) => c.r > 165 && c.r < 225 && c.g > 70 && c.g < 130 && c.b < 65, '#C96A22'),
      usageTr: 'Alın M-işareti, yanak, gövde ve kuyruk şeritleri',
    },
    {
      id: 'cream_fur',
      nameTr: 'Krem Göğüs & Pati',
      hex: pickFirst((c) => c.r > 235 && c.g > 220 && c.b > 195, '#FDF1DF'),
      usageTr: 'Ağız çevresi, göğüs kürkü, pati uçları ve kuyruk ucu',
    },
    {
      id: 'iris_green',
      nameTr: 'Zümrüt Yeşili İris',
      hex: pickFirst((c) => c.g > 110 && c.g > c.r * 1.15 && c.b < 90, '#4A9C39'),
      usageTr: 'Göz irisi ve canlı odak vurgusu',
    },
    {
      id: 'collar_red',
      nameTr: 'Kırmızı Tasma',
      hex: pickFirst((c) => c.r > 175 && c.g < 75 && c.b < 75, '#C93A2B'),
      usageTr: 'Boyun tasması ana rengi',
    },
    {
      id: 'tag_gold',
      nameTr: 'Altın Pati Madalyon',
      hex: pickFirst((c) => c.r > 215 && c.g > 170 && c.g < 220 && c.b < 110, '#F5C443'),
      usageTr: 'Tasma pati madalyonu',
    },
    {
      id: 'ink_outline',
      nameTr: 'Koyu Kahve Kontur',
      hex: pickFirst((c) => c.r < 75 && c.g < 55 && c.b < 45, '#362216'),
      usageTr: 'El çizimi dış ve iç kontur çizgileri',
    },
  ];
}

function packSpriteAtlas(
  parts: Array<{ id: string; labelTr: string; png: PNG; fileName: string }>
): { atlasPng: PNG; atlasMeta: Record<string, unknown> } {
  const padding = 12;
  const cols = 4;
  const colWidths: number[] = new Array(cols).fill(0);
  const rowsCount = Math.ceil(parts.length / cols);
  const rowHeights: number[] = new Array(rowsCount).fill(0);

  parts.forEach((p, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    colWidths[col] = Math.max(colWidths[col], p.png.width);
    rowHeights[row] = Math.max(rowHeights[row], p.png.height);
  });

  const totalW = colWidths.reduce((s, w) => s + w, 0) + padding * (cols + 1);
  const totalH = rowHeights.reduce((s, h) => s + h, 0) + padding * (rowsCount + 1);
  const atlas = createEmptyPng(totalW, totalH);

  const frames: Record<
    string,
    {
      labelTr: string;
      fileName: string;
      x: number;
      y: number;
      w: number;
      h: number;
    }
  > = {};

  let curY = padding;
  for (let row = 0; row < rowsCount; row++) {
    let curX = padding;
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      if (idx < parts.length) {
        const part = parts[idx];
        for (let py = 0; py < part.png.height; py++) {
          for (let px = 0; px < part.png.width; px++) {
            const si = (py * part.png.width + px) * 4;
            const di = ((curY + py) * totalW + (curX + px)) * 4;
            atlas.data[di] = part.png.data[si];
            atlas.data[di + 1] = part.png.data[si + 1];
            atlas.data[di + 2] = part.png.data[si + 2];
            atlas.data[di + 3] = part.png.data[si + 3];
          }
        }
        frames[part.id] = {
          labelTr: part.labelTr,
          fileName: part.fileName,
          x: curX,
          y: curY,
          w: part.png.width,
          h: part.png.height,
        };
      }
      curX += colWidths[col] + padding;
    }
    curY += rowHeights[row] + padding;
  }

  return {
    atlasPng: atlas,
    atlasMeta: {
      characterId: 'LAB_CAT_01',
      version: 'V1.3-REF',
      atlasWidth: totalW,
      atlasHeight: totalH,
      frames,
    },
  };
}

function main() {
  const src = readPng(SOURCE_PATH);
  fs.copyFileSync(SOURCE_PATH, path.join(OUT_DIR, 'reference_sheet.png'));

  // 1. Extract 4 Turnaround Views from Top Row (y: 10..508)
  // Front: x=25..385, Three-Quarter: x=395..773, Side: x=774..1165, Back: x=1200..1524
  const rawViewBoxes: Record<'front' | 'three_quarter' | 'side' | 'back', Box> = {
    front: { x0: 25, y0: 8, x1: 386, y1: 510 },
    three_quarter: { x0: 396, y0: 8, x1: 773, y1: 510 },
    side: { x0: 773, y0: 8, x1: 1165, y1: 510 },
    back: { x0: 1200, y0: 8, x1: 1524, y1: 510 },
  };

  // In 'side' view, clear any stray whisker pixels from three_quarter in top-left corner (x < 785 && y < 220)
  const viewOutputs: Record<string, { fileName: string; width: number; height: number }> = {};
  for (const [angle, box] of Object.entries(rawViewBoxes)) {
    const cropped = cropPng(src, box, 0);
    if (angle === 'side') {
      for (let y = 0; y < Math.min(220, cropped.height); y++) {
        for (let x = 0; x < Math.min(10, cropped.width); x++) {
          cropped.data[(y * cropped.width + x) * 4 + 3] = 0;
        }
      }
    }
    const cleaned = cleanFloorShadow(cropped);
    const fileName = `view_${angle}.png`;
    writePng(path.join(VIEWS_DIR, fileName), cleaned);
    viewOutputs[angle] = {
      fileName,
      width: cleaned.width,
      height: cleaned.height,
    };
  }

  // 2. Extract 12 Facial Expressions from Rows 2 & 3
  const row2Cols = findColumnSpans(src, 520, 769);
  const row3Cols = findColumnSpans(src, 771, 1020);
  const exprMeta = [
    { id: 'happy', labelTr: 'Mutlu', row: 2, col: 0 },
    { id: 'curious', labelTr: 'Meraklı / Düşünceli', row: 2, col: 1 },
    { id: 'surprised', labelTr: 'Şaşkın', row: 2, col: 2 },
    { id: 'excited', labelTr: 'Neşeli Kahkaha', row: 2, col: 3 },
    { id: 'sad', labelTr: 'Üzgün', row: 2, col: 4 },
    { id: 'angry', labelTr: 'Kızgın', row: 2, col: 5 },
    { id: 'sleepy', labelTr: 'Uykulu / Esneyen', row: 3, col: 0 },
    { id: 'relaxed', labelTr: 'Rahat / Huzurlu', row: 3, col: 1 },
    { id: 'scared', labelTr: 'Korkmuş / Endişeli', row: 3, col: 2 },
    { id: 'playful', labelTr: 'Oyunbaz / Göz Kırpan', row: 3, col: 3 },
    { id: 'worried', labelTr: 'Koklayan / Dikkatli', row: 3, col: 4 },
    { id: 'affectionate', labelTr: 'Sevecen / Mutlu', row: 3, col: 5 },
  ];

  const exprOutputs: Array<{
    id: string;
    labelTr: string;
    fileName: string;
    width: number;
    height: number;
  }> = [];

  for (const item of exprMeta) {
    const spans = item.row === 2 ? row2Cols : row3Cols;
    const y0 = item.row === 2 ? 520 : 771;
    const y1 = item.row === 2 ? 769 : 1020;
    const colSpan = spans[item.col];
    if (!colSpan) continue;
    const rawCell = cropPng(src, { x0: colSpan[0], y0, x1: colSpan[1], y1 }, 4);
    const tight = cropPng(rawCell, tightAlphaBounds(rawCell), 6);
    const fileName = `expr_${item.id}.png`;
    writePng(path.join(EXPR_DIR, fileName), tight);
    exprOutputs.push({
      id: item.id,
      labelTr: item.labelTr,
      fileName,
      width: tight.width,
      height: tight.height,
    });
  }

  // 3. Extract Real Transparent Anatomical Sprite Parts from Side View & Front/3-4 Head
  // Side view gives clean quadruped profile for walking, tail wagging, breathing & seamless IK!
  const sidePng = readPng(path.join(VIEWS_DIR, 'view_side.png'));
  const frontPng = readPng(path.join(VIEWS_DIR, 'view_front.png'));
  const tqPng = readPng(path.join(VIEWS_DIR, 'view_three_quarter.png'));

  // Helper to extract a masked region from a view PNG by normalized box & predicate
  const extractPartFromView = (
    viewPng: PNG,
    boxNorm: { x0: number; y0: number; x1: number; y1: number },
    predicate: (rx: number, ry: number) => boolean = () => true
  ): PNG => {
    const box: Box = {
      x0: Math.max(0, Math.floor(boxNorm.x0 * viewPng.width)),
      y0: Math.max(0, Math.floor(boxNorm.y0 * viewPng.height)),
      x1: Math.min(viewPng.width - 1, Math.ceil(boxNorm.x1 * viewPng.width)),
      y1: Math.min(viewPng.height - 1, Math.ceil(boxNorm.y1 * viewPng.height)),
    };
    const masked = maskCopyWithPolygon(
      viewPng,
      box,
      (_sx, _sy, rx, ry) => predicate(rx, ry),
      1.5
    );
    return cropPng(masked, tightAlphaBounds(masked), 4);
  };

  // In view_side.png: cat faces RIGHT, tail is on LEFT (x ~ 0.0..0.34, y ~ 0.30..0.85),
  // head+ears are top-right (x ~ 0.44..1.0, y ~ 0.0..0.52),
  // torso is middle (x ~ 0.24..0.78, y ~ 0.43..0.80),
  // hind legs bottom-left-center (x ~ 0.25..0.55, y ~ 0.68..1.0),
  // front legs bottom-right-center (x ~ 0.52..0.86, y ~ 0.64..1.0).
  const partHead = extractPartFromView(
    sidePng,
    { x0: 0.42, y0: 0.0, x1: 1.0, y1: 0.54 },
    (rx, ry) => {
      if (ry > 0.88 && rx < 0.30) return false;
      return true;
    }
  );

  // Neutral front head
  const partHeadFront = extractPartFromView(
    frontPng,
    { x0: 0.15, y0: 0.0, x1: 0.89, y1: 0.50 },
    (_rx, ry) => ry <= 0.94
  );

  // 3/4 expressive head (exclude left tail tip)
  const partHeadThreeQuarter = extractPartFromView(
    tqPng,
    { x0: 0.24, y0: 0.0, x1: 1.0, y1: 0.50 },
    (rx, ry) => !(rx < 0.15 && ry > 0.72)
  );

  // Tail from side view (lush striped tail on left side, curving up from hip)
  const partTail = extractPartFromView(
    sidePng,
    { x0: 0.0, y0: 0.45, x1: 0.33, y1: 0.90 },
    (rx, ry) => {
      // Exclude hip overlap on top-right and hind sole on bottom-right
      if (rx > 0.88 && ry < 0.52) return false;
      if (rx > 0.82 && ry > 0.82) return false;
      return true;
    }
  );

  // Torso from side view (clean ribcage + collar + chest fur, excluding tail & lower paws)
  const partTorso = extractPartFromView(
    sidePng,
    { x0: 0.28, y0: 0.44, x1: 0.81, y1: 0.86 },
    (rx, ry) => {
      if (rx < 0.14 && ry < 0.35) return false;
      if (ry < 0.18 && rx > 0.60) return false;
      if (ry > 0.88) return false;
      return true;
    }
  );

  // Front near leg + paw from side view (with rounded shoulder overlap)
  const partLegFrontNear = extractPartFromView(
    sidePng,
    { x0: 0.58, y0: 0.58, x1: 0.85, y1: 0.98 },
    (rx, ry) => {
      if (ry < 0.16 && rx < 0.22) return false;
      return true;
    }
  );

  // Depth-shaded far front leg preserving real fur texture
  const partLegFrontFar = createEmptyPng(partLegFrontNear.width, partLegFrontNear.height);
  for (let i = 0; i < partLegFrontNear.data.length; i += 4) {
    partLegFrontFar.data[i] = Math.round(partLegFrontNear.data[i] * 0.84);
    partLegFrontFar.data[i + 1] = Math.round(partLegFrontNear.data[i + 1] * 0.82);
    partLegFrontFar.data[i + 2] = Math.round(partLegFrontNear.data[i + 2] * 0.82);
    partLegFrontFar.data[i + 3] = partLegFrontNear.data[i + 3];
  }

  // Hind near leg + paw from side view
  const partLegHindNear = extractPartFromView(
    sidePng,
    { x0: 0.28, y0: 0.58, x1: 0.62, y1: 0.98 },
    (rx, ry) => {
      if (rx < 0.10 && ry < 0.32) return false;
      return true;
    }
  );

  const partLegHindFar = createEmptyPng(partLegHindNear.width, partLegHindNear.height);
  for (let i = 0; i < partLegHindNear.data.length; i += 4) {
    partLegHindFar.data[i] = Math.round(partLegHindNear.data[i] * 0.84);
    partLegHindFar.data[i + 1] = Math.round(partLegHindNear.data[i + 1] * 0.82);
    partLegHindFar.data[i + 2] = Math.round(partLegHindNear.data[i + 2] * 0.82);
    partLegHindFar.data[i + 3] = partLegHindNear.data[i + 3];
  }

  // Left & Right Ears extracted cleanly from Front view
  const partEarLeft = extractPartFromView(frontPng, { x0: 0.12, y0: 0.0, x1: 0.46, y1: 0.25 });
  const partEarRight = extractPartFromView(frontPng, { x0: 0.54, y0: 0.0, x1: 0.88, y1: 0.25 });

  // Collar + Gold Paw Medallion from Front view
  const partCollar = extractPartFromView(frontPng, { x0: 0.34, y0: 0.46, x1: 0.68, y1: 0.60 });

  const partsSpec = [
    { id: 'head_side', labelTr: 'Baş & Yüz (Yan)', png: partHead, fileName: 'part_head_side.png' },
    { id: 'head_front', labelTr: 'Baş & Yüz (Ön)', png: partHeadFront, fileName: 'part_head_front.png' },
    {
      id: 'head_three_quarter',
      labelTr: 'Baş & Yüz (3/4)',
      png: partHeadThreeQuarter,
      fileName: 'part_head_three_quarter.png',
    },
    { id: 'torso', labelTr: 'Gövde & Göğüs Kürkü', png: partTorso, fileName: 'part_torso.png' },
    { id: 'tail', labelTr: 'Kuyruk (Deforme Mesh)', png: partTail, fileName: 'part_tail.png' },
    { id: 'ear_left', labelTr: 'Sol Kulak', png: partEarLeft, fileName: 'part_ear_left.png' },
    { id: 'ear_right', labelTr: 'Sağ Kulak', png: partEarRight, fileName: 'part_ear_right.png' },
    { id: 'collar_tag', labelTr: 'Tasma & Pati Madalyon', png: partCollar, fileName: 'part_collar_tag.png' },
    {
      id: 'leg_front_near',
      labelTr: 'Ön Bacak (Yakın)',
      png: partLegFrontNear,
      fileName: 'part_leg_front_near.png',
    },
    {
      id: 'leg_front_far',
      labelTr: 'Ön Bacak (Uzak)',
      png: partLegFrontFar,
      fileName: 'part_leg_front_far.png',
    },
    {
      id: 'leg_hind_near',
      labelTr: 'Arka Bacak (Yakın)',
      png: partLegHindNear,
      fileName: 'part_leg_hind_near.png',
    },
    {
      id: 'leg_hind_far',
      labelTr: 'Arka Bacak (Uzak)',
      png: partLegHindFar,
      fileName: 'part_leg_hind_far.png',
    },
  ];

  for (const part of partsSpec) {
    writePng(path.join(PARTS_DIR, part.fileName), part.png);
  }

  const { atlasPng, atlasMeta } = packSpriteAtlas(partsSpec);
  writePng(path.join(OUT_DIR, 'sprite_atlas.png'), atlasPng);
  fs.writeFileSync(path.join(OUT_DIR, 'sprite_atlas.json'), JSON.stringify(atlasMeta, null, 2), 'utf8');

  const palette = extractRealPalette(src);
  fs.writeFileSync(path.join(OUT_DIR, 'palette.json'), JSON.stringify(palette, null, 2), 'utf8');

  const manifest = {
    characterId: 'LAB_CAT_01',
    version: 'V1.3-REF',
    generatedAt: new Date().toISOString(),
    sourceReference: '/assets/aistudio/554da636-d010-4017-ab37-d13c5c3b5434_ff9bb7f0.png',
    views: viewOutputs,
    expressions: exprOutputs,
    parts: partsSpec.map((p) => ({
      id: p.id,
      labelTr: p.labelTr,
      fileName: p.fileName,
      width: p.png.width,
      height: p.png.height,
    })),
    palette,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'asset_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  console.log(
    `Extracted LAB_CAT_01 V1.3 assets: 4 views, ${exprOutputs.length} expressions, ${partsSpec.length} transparent parts, and sprite_atlas.png (${atlasPng.width}x${atlasPng.height}).`
  );
}

main();
