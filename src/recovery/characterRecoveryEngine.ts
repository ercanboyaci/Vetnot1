import JSZip from 'jszip';
import {
  DOG02_DEFAULT_PALETTE,
  DOG02_EXPRESSION_SLOTS,
  DOG02_SPRITE_PART_META,
  DOG02_VIEW_SLOTS,
  buildDog02QualityReportMarkdown,
  computeSha256Hex,
  evaluateDog02QualityControl,
  getDog02CachedBlob,
  loadDog02Image,
  registerDog02AssetBlob,
} from '../characters/dog02/dog02PackageStore.ts';
import type {
  AssetClassification,
  AssetHistoryEntry,
  CharacterArtifactIssue,
  CharacterId,
  CharacterRecoveryWorkspaceState,
  Dog02AlphaReport,
  Dog02ExpressionId,
  Dog02PackageState,
  Dog02ReferenceFileInspection,
  Dog02SpritePartId,
  Dog02ViewSlotId,
  IdentityComparisonMarker,
  ManagedRecoveryAsset,
  PaletteToken,
  RecoveryActionType,
  RecoveryCropCoords,
  RecoveryTargetKind,
  SourceAssetDeepInspection,
} from '../shared/studioTypes.ts';

export interface RgbaBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface RgbaCodec {
  decodeBlob: (blob: Blob) => Promise<RgbaBuffer>;
  encodePngBlob: (buf: RgbaBuffer) => Promise<Blob>;
}

const DEFAULT_MIN_LONG_EDGE: Record<RecoveryTargetKind, number> = {
  reference_source: 1600,
  master: 1600,
  front: 1600,
  three_quarter: 1600,
  side: 1600,
  back: 1600,
  expression: 512,
  sprite_part: 256,
};

export function getRecoveryTargetOptions(): Array<{
  targetKind: RecoveryTargetKind;
  slotKey: string;
  labelTr: string;
}> {
  return [
    { targetKind: 'master', slotKey: 'master', labelTr: 'Ana Görünüm (master)' },
    { targetKind: 'front', slotKey: 'front', labelTr: 'Ön Görünüm (front)' },
    { targetKind: 'three_quarter', slotKey: 'three_quarter', labelTr: '3/4 Görünüm (three_quarter)' },
    { targetKind: 'side', slotKey: 'side', labelTr: 'Yan Profil (side)' },
    { targetKind: 'back', slotKey: 'back', labelTr: 'Arka Görünüm (back)' },
    ...DOG02_EXPRESSION_SLOTS.map((e) => ({
      targetKind: 'expression' as const,
      slotKey: e.id,
      labelTr: `İfade · ${e.labelTr}`,
    })),
    ...DOG02_SPRITE_PART_META.map((s) => ({
      targetKind: 'sprite_part' as const,
      slotKey: s.id,
      labelTr: `Sprite · ${s.labelTr}`,
    })),
  ];
}

export const browserRgbaCodec: RgbaCodec = {
  async decodeBlob(blob: Blob): Promise<RgbaBuffer> {
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadDog02Image(url);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas2D bağlamı oluşturulamadı.');
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const imgData = ctx.getImageData(0, 0, width, height);
      return {
        width,
        height,
        data: new Uint8ClampedArray(imgData.data),
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  },
  async encodePngBlob(buf: RgbaBuffer): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = buf.width;
    canvas.height = buf.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D bağlamı oluşturulamadı.');
    const imgData = ctx.createImageData(buf.width, buf.height);
    imgData.data.set(buf.data);
    ctx.putImageData(imgData, 0, 0);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG Blob kodlanamadı.'));
      }, 'image/png');
    });
  },
};

export function createInitialDog02ArtifactChecklist(): CharacterArtifactIssue[] {
  return [
    {
      id: 'art_master_neighbor_tail',
      sourcePath: 'reference/master_crop.png',
      severity: 'kritik',
      category: 'neighbor_tail_remnant',
      titleTr: 'Sağ Alt Kenarda Komşu Köpek Kuyruk Kalıntısı',
      descriptionTr:
        'master_crop.png sağ kenarında komşu karakterin (LAB_PUPPY_01) sarı/krem kuyruk kesiti yer alıyor; manuel artifakt silme ile temizlenmelidir.',
      suggestedRegionNorm: { x: 0.89, y: 0.44, w: 0.11, h: 0.56 },
      resolved: false,
    },
    {
      id: 'art_expr_question',
      sourcePath: 'reference/expressions_panel.png',
      severity: 'uyari',
      category: 'question_mark',
      titleTr: 'Meraklı İfadesinde "?" Sembolü Artifaktı',
      descriptionTr:
        'expressions_panel.png üst satırında Meraklı başının sağında "?" çizim dışı sembolü bulunuyor.',
      suggestedRegionNorm: { x: 0.65, y: 0.0, w: 0.08, h: 0.14 },
      resolved: false,
    },
    {
      id: 'art_expr_exclamation',
      sourcePath: 'reference/expressions_panel.png',
      severity: 'uyari',
      category: 'exclamation_mark',
      titleTr: 'Şaşkın ve Sinirli İfadelerinde "!" / Öfke Sembolü',
      descriptionTr:
        'Şaşkın ifadesinin sağında kırmızı "!" ve Sinirli ifadesinin yanında kırmızı öfke sembolü bulunuyor.',
      suggestedRegionNorm: { x: 0.87, y: 0.01, w: 0.07, h: 0.16 },
      resolved: false,
    },
    {
      id: 'art_expr_sleep_zz',
      sourcePath: 'reference/expressions_panel.png',
      severity: 'uyari',
      category: 'sleep_zz',
      titleTr: 'Uykulu İfadesinde "Zz" Uyku Sembolü',
      descriptionTr:
        'Alt satırdaki Uykulu yüz ifadesinin sağ üstünde "Zz" karakterleri bulunuyor.',
      suggestedRegionNorm: { x: 0.42, y: 0.61, w: 0.08, h: 0.13 },
      resolved: false,
    },
    {
      id: 'art_expr_labels_borders',
      sourcePath: 'reference/expressions_panel.png',
      severity: 'uyari',
      category: 'text_label',
      titleTr: 'İfade Metin Etiketleri & Panel Çerçevesi',
      descriptionTr:
        'Nötr, Mutlu, Meraklı vb. Türkçe metin etiketleri ile dış yuvarlak panel çizgisi bağımsız yüz kırpımlarından hariç tutulmalıdır.',
      resolved: false,
    },
    {
      id: 'art_turnaround_labels_borders',
      sourcePath: 'reference/turnaround_panel.png',
      severity: 'uyari',
      category: 'panel_border',
      titleTr: 'Turnaround Etiketleri ("Ön, 3/4, Yan, Arka") & Panel Çerçevesi',
      descriptionTr:
        '4 açı panelinde alt kısımdaki yazı etiketleri ve çerçeve sınırı ayrıştırılan görünümlere dahil edilmemelidir.',
      resolved: false,
    },
    {
      id: 'art_sprite_panel_neighbor',
      sourcePath: 'reference/sprite_reference_panel.png',
      severity: 'uyari',
      category: 'neighbor_part',
      titleTr: 'Sprite Paneli Kenar Çerçevesi & Sıkışık Parça Sınırları',
      descriptionTr:
        'sprite_reference_panel.png birleşik görselinde 15+ parça tek tuvaldedir; ayrıştırma sırasında komşu parça kenarlarına taşma engellenmelidir.',
      resolved: false,
    },
  ];
}

export function createInitialDog02ComparisonMarkers(): IdentityComparisonMarker[] {
  return [
    {
      id: 'mk_eye_master',
      sourceKey: 'master',
      labelTr: 'Koyu Kahve Göz Standardı',
      xNorm: 0.48,
      yNorm: 0.25,
      noteTr: 'master_crop.png: Göz irisi koyu kahverengi/siyah (#1E130D), yüksek parlak noktalı.',
    },
    {
      id: 'mk_forehead_stripe',
      sourceKey: 'master',
      labelTr: 'Beyaz Alın Şeridi',
      xNorm: 0.56,
      yNorm: 0.18,
      noteTr: 'İki kahverengi kulak/göz bölgesi arasında dikey krem-beyaz alın şeridi.',
    },
    {
      id: 'mk_collar_pendant',
      sourceKey: 'master',
      labelTr: 'Mavi Tasma & Altın Madalyon',
      xNorm: 0.62,
      yNorm: 0.54,
      noteTr: 'Parlak mavi (#0EA5E9) tasma ve pati kabartmalı altın (#FACC15) madalyon.',
    },
    {
      id: 'mk_sprite_green_eye',
      sourceKey: 'sprite_reference',
      labelTr: 'ÇELİŞKİ: Yeşil İris',
      xNorm: 0.66,
      yNorm: 0.16,
      noteTr: 'sprite_reference_panel.png yeşil göz içeriyor — master_crop.png standardı ile çelişiyor.',
    },
    {
      id: 'mk_sprite_leg_spot',
      sourceKey: 'sprite_reference',
      labelTr: 'ÇELİŞKİ: Ön Bacak Beneği',
      xNorm: 0.29,
      yNorm: 0.66,
      noteTr: 'Sol ön bacak parçasında ekstra kahverengi benek var — turnaround görünümlerinde temiz krem.',
    },
  ];
}

export function createInitialRecoveryWorkspaceState(
  characterId: CharacterId,
  referenceFiles: Dog02ReferenceFileInspection[]
): CharacterRecoveryWorkspaceState {
  const firstSource = referenceFiles[0]?.path ?? 'reference/master_crop.png';
  return {
    characterId,
    selectedSourcePath: firstSource,
    activeManagedAssetKey: null,
    managedAssets: {},
    queuedSelections: [],
    artifactChecklist: characterId === 'LAB_DOG_02' ? createInitialDog02ArtifactChecklist() : [],
    comparisonMarkers: characterId === 'LAB_DOG_02' ? createInitialDog02ComparisonMarkers() : [],
    comparisonNotes:
      characterId === 'LAB_DOG_02'
        ? {
            master: 'Ana referans kimlik kaynağı. Sağ alt kenarda komşu kuyruk artığı temizlenmeli.',
            turnaround: '4 açı aynı tuvalde. Sırt lekesi ile arka görünüm kalça lekesi hizalanmalı.',
            expressions: '12 ifade ~75px. Meraklı/Şaşkın/Sinirli/Uykulu sembol artifaktları temizlenmeli.',
            sprite_reference: 'Yeşil göz ve ön bacak beneği çelişkili; birleşik atlas olarak kullanılamaz.',
          }
        : {},
    updatedAt: new Date().toISOString(),
  };
}

// === PURE PIXEL / IMAGEDATA ALGORITHMS ===

export function analyzeRgbaAlpha(buf: RgbaBuffer): Dog02AlphaReport {
  let minAlpha = 255;
  let maxAlpha = 0;
  let transparentPixels = 0;
  let minX = buf.width;
  let minY = buf.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const idx = (y * buf.width + x) * 4;
      const a = buf.data[idx + 3];
      if (a < minAlpha) minAlpha = a;
      if (a > maxAlpha) maxAlpha = a;
      if (a < 25) {
        transparentPixels++;
      } else {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const totalPx = Math.max(1, buf.width * buf.height);
  const transparentPct = Number(((transparentPixels / totalPx) * 100).toFixed(2));
  const hasRealTransparency = minAlpha < 25 && transparentPct >= 3;
  const characterBounds =
    maxX >= minX && maxY >= minY
      ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
      : null;

  return {
    hasAlphaChannel: true,
    hasRealTransparency,
    minAlpha,
    maxAlpha,
    transparentPct,
    characterBounds,
  };
}

function pointInPolygon(x: number, y: number, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function cropRgbaRegion(src: RgbaBuffer, crop: RecoveryCropCoords): RgbaBuffer {
  const rx = Math.max(0, Math.min(src.width - 1, Math.round(crop.x)));
  const ry = Math.max(0, Math.min(src.height - 1, Math.round(crop.y)));
  const rw = Math.max(1, Math.min(src.width - rx, Math.round(crop.w)));
  const rh = Math.max(1, Math.min(src.height - ry, Math.round(crop.h)));

  const out = new Uint8ClampedArray(rw * rh * 4);
  const poly = crop.mode === 'polygon' && crop.polygon && crop.polygon.length >= 3 ? crop.polygon : null;

  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const dstIdx = (y * rw + x) * 4;
      if (poly && !pointInPolygon(rx + x + 0.5, ry + y + 0.5, poly)) {
        out[dstIdx] = 0;
        out[dstIdx + 1] = 0;
        out[dstIdx + 2] = 0;
        out[dstIdx + 3] = 0;
        continue;
      }
      const srcIdx = ((ry + y) * src.width + (rx + x)) * 4;
      out[dstIdx] = src.data[srcIdx];
      out[dstIdx + 1] = src.data[srcIdx + 1];
      out[dstIdx + 2] = src.data[srcIdx + 2];
      out[dstIdx + 3] = src.data[srcIdx + 3];
    }
  }

  return { width: rw, height: rh, data: out };
}

function colorDistMax(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2) / 1.73205;
}

export function floodFillRemoveRgba(
  src: RgbaBuffer,
  seedPoints: Array<{ x: number; y: number }>,
  tolerance: number,
  protectDarkOutline = true
): { buffer: RgbaBuffer; removedPixels: number } {
  const out = new Uint8ClampedArray(src.data);
  const { width, height } = src;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let removedPixels = 0;

  for (const seed of seedPoints) {
    const sx = Math.max(0, Math.min(width - 1, Math.round(seed.x)));
    const sy = Math.max(0, Math.min(height - 1, Math.round(seed.y)));
    const startP = sy * width + sx;
    if (visited[startP]) continue;

    const si = startP * 4;
    const r0 = out[si];
    const g0 = out[si + 1];
    const b0 = out[si + 2];
    const a0 = out[si + 3];
    const lum0 = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;

    if (a0 < 20) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = startP;
    visited[startP] = 1;

    while (head < tail) {
      const p = queue[head++];
      const i = p * 4;
      const r = out[i];
      const g = out[i + 1];
      const b = out[i + 2];
      const a = out[i + 3];

      if (a < 15) continue;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (protectDarkOutline && lum0 > 125 && lum < 62) continue;

      const dist = colorDistMax(r, g, b, r0, g0, b0);
      if (dist > tolerance) continue;

      // Clear pixel alpha cleanly
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      removedPixels++;

      const px = p % width;
      const py = (p - px) / width;

      if (px > 0) {
        const np = p - 1;
        if (!visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (px < width - 1) {
        const np = p + 1;
        if (!visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (py > 0) {
        const np = p - width;
        if (!visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (py < height - 1) {
        const np = p + width;
        if (!visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
    }
  }

  return { buffer: { width, height, data: out }, removedPixels };
}

export function toleranceRemoveRgba(
  src: RgbaBuffer,
  targetRgb: { r: number; g: number; b: number },
  tolerance: number,
  edgeConnectedOnly = true
): { buffer: RgbaBuffer; removedPixels: number } {
  const { width, height } = src;
  if (edgeConnectedOnly) {
    const borderSeeds: Array<{ x: number; y: number }> = [];
    for (let x = 0; x < width; x++) {
      for (const y of [0, height - 1]) {
        const i = (y * width + x) * 4;
        if (
          src.data[i + 3] >= 20 &&
          colorDistMax(src.data[i], src.data[i + 1], src.data[i + 2], targetRgb.r, targetRgb.g, targetRgb.b) <=
            tolerance
        ) {
          borderSeeds.push({ x, y });
        }
      }
    }
    for (let y = 1; y < height - 1; y++) {
      for (const x of [0, width - 1]) {
        const i = (y * width + x) * 4;
        if (
          src.data[i + 3] >= 20 &&
          colorDistMax(src.data[i], src.data[i + 1], src.data[i + 2], targetRgb.r, targetRgb.g, targetRgb.b) <=
            tolerance
        ) {
          borderSeeds.push({ x, y });
        }
      }
    }
    if (borderSeeds.length === 0) {
      return { buffer: { width, height, data: new Uint8ClampedArray(src.data) }, removedPixels: 0 };
    }
    return floodFillRemoveRgba(src, borderSeeds, tolerance, true);
  }

  const out = new Uint8ClampedArray(src.data);
  let removedPixels = 0;
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    if (out[i + 3] < 15) continue;
    const dist = colorDistMax(out[i], out[i + 1], out[i + 2], targetRgb.r, targetRgb.g, targetRgb.b);
    if (dist <= tolerance) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      removedPixels++;
    }
  }
  return { buffer: { width, height, data: out }, removedPixels };
}

export function morphAlphaRgba(
  src: RgbaBuffer,
  mode: 'expand' | 'contract' | 'feather',
  radiusPx: number
): RgbaBuffer {
  const { width, height, data } = src;
  const r = Math.max(1, Math.min(8, Math.round(radiusPx)));
  const out = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (mode === 'expand') {
        let maxA = data[idx + 3];
        let bestR = data[idx];
        let bestG = data[idx + 1];
        let bestB = data[idx + 2];
        for (let dy = -r; dy <= r; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            if (dx * dx + dy * dy > r * r) continue;
            const ni = (ny * width + nx) * 4;
            if (data[ni + 3] > maxA) {
              maxA = data[ni + 3];
              bestR = data[ni];
              bestG = data[ni + 1];
              bestB = data[ni + 2];
            }
          }
        }
        if (data[idx + 3] === 0 && maxA > 0) {
          out[idx] = bestR;
          out[idx + 1] = bestG;
          out[idx + 2] = bestB;
        }
        out[idx + 3] = maxA;
      } else if (mode === 'contract') {
        let minA = data[idx + 3];
        for (let dy = -r; dy <= r; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) {
            minA = 0;
            break;
          }
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) {
              minA = 0;
              break;
            }
            if (dx * dx + dy * dy > r * r) continue;
            const ni = (ny * width + nx) * 4;
            if (data[ni + 3] < minA) minA = data[ni + 3];
          }
          if (minA === 0) break;
        }
        out[idx + 3] = minA;
      } else {
        // feather boundary pixels only without altering fully opaque core
        let hasZeroNeighbor = false;
        let hasOpaqueNeighbor = false;
        let sumA = 0;
        let cnt = 0;
        for (let dy = -r; dy <= r; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const a = data[(ny * width + nx) * 4 + 3];
            if (a < 25) hasZeroNeighbor = true;
            if (a > 200) hasOpaqueNeighbor = true;
            sumA += a;
            cnt++;
          }
        }
        if (hasZeroNeighbor && hasOpaqueNeighbor && cnt > 0) {
          out[idx + 3] = Math.round(sumA / cnt);
        }
      }
    }
  }

  return { width, height, data: out };
}

export function eraseBrushStrokesRgba(
  src: RgbaBuffer,
  strokes: Array<{ x: number; y: number; radius: number }>
): RgbaBuffer {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  for (const s of strokes) {
    const r = Math.max(1, s.radius);
    const minX = Math.max(0, Math.floor(s.x - r));
    const maxX = Math.min(width - 1, Math.ceil(s.x + r));
    const minY = Math.max(0, Math.floor(s.y - r));
    const maxY = Math.min(height - 1, Math.ceil(s.y + r));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dist = Math.hypot(x - s.x, y - s.y);
        if (dist <= r) {
          const idx = (y * width + x) * 4;
          const falloff = dist > r * 0.72 ? (r - dist) / (r * 0.28) : 1;
          out[idx + 3] = Math.max(0, Math.round(out[idx + 3] * (1 - falloff)));
          if (out[idx + 3] === 0) {
            out[idx] = 0;
            out[idx + 1] = 0;
            out[idx + 2] = 0;
          }
        }
      }
    }
  }
  return { width, height, data: out };
}

export function eraseRectRgba(
  src: RgbaBuffer,
  rect: { x: number; y: number; w: number; h: number }
): { buffer: RgbaBuffer; erasedPixels: number } {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  const x0 = Math.max(0, Math.round(rect.x));
  const y0 = Math.max(0, Math.round(rect.y));
  const x1 = Math.min(width, Math.round(rect.x + rect.w));
  const y1 = Math.min(height, Math.round(rect.y + rect.h));
  let erasedPixels = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * width + x) * 4;
      if (out[idx + 3] > 0) erasedPixels++;
      out[idx] = 0;
      out[idx + 1] = 0;
      out[idx + 2] = 0;
      out[idx + 3] = 0;
    }
  }
  return { buffer: { width, height, data: out }, erasedPixels };
}

export function restoreFromOriginalRgba(
  current: RgbaBuffer,
  original: RgbaBuffer,
  strokes: Array<{ x: number; y: number; radius: number }>
): RgbaBuffer {
  const { width, height } = current;
  const out = new Uint8ClampedArray(current.data);
  const scaleX = original.width / Math.max(1, width);
  const scaleY = original.height / Math.max(1, height);

  for (const s of strokes) {
    const r = Math.max(1, s.radius);
    const minX = Math.max(0, Math.floor(s.x - r));
    const maxX = Math.min(width - 1, Math.ceil(s.x + r));
    const minY = Math.max(0, Math.floor(s.y - r));
    const maxY = Math.min(height - 1, Math.ceil(s.y + r));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (Math.hypot(x - s.x, y - s.y) <= r) {
          const ox = Math.max(0, Math.min(original.width - 1, Math.round(x * scaleX)));
          const oy = Math.max(0, Math.min(original.height - 1, Math.round(y * scaleY)));
          const srcIdx = (oy * original.width + ox) * 4;
          const dstIdx = (y * width + x) * 4;
          out[dstIdx] = original.data[srcIdx];
          out[dstIdx + 1] = original.data[srcIdx + 1];
          out[dstIdx + 2] = original.data[srcIdx + 2];
          out[dstIdx + 3] = original.data[srcIdx + 3];
        }
      }
    }
  }
  return { width, height, data: out };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function normalizeRegionColorRgba(
  src: RgbaBuffer,
  region: RecoveryCropCoords,
  options: {
    mode: 'hue_sat_light' | 'target_palette_blend';
    hueShiftDeg?: number;
    satFactor?: number;
    lightFactor?: number;
    targetHex?: string;
    blendStrength?: number;
    preserveInkOutlines?: boolean;
  },
  userConfirmed: boolean
): { buffer: RgbaBuffer; adjustedPixels: number } {
  if (!userConfirmed) {
    throw new Error(
      'Renk normalizasyonu yalnızca kullanıcının açık onayı ile seçili bölgede uygulanabilir.'
    );
  }
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  const x0 = Math.max(0, Math.round(region.x));
  const y0 = Math.max(0, Math.round(region.y));
  const x1 = Math.min(width, Math.round(region.x + region.w));
  const y1 = Math.min(height, Math.round(region.y + region.h));
  const poly =
    region.mode === 'polygon' && region.polygon && region.polygon.length >= 3
      ? region.polygon
      : null;

  const preserveInk = options.preserveInkOutlines ?? true;
  const targetRgb = options.targetHex ? parseHexRgb(options.targetHex) : null;
  const blend = Math.max(0, Math.min(1, options.blendStrength ?? 0.65));
  let adjustedPixels = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (poly && !pointInPolygon(x + 0.5, y + 0.5, poly)) continue;
      const idx = (y * width + x) * 4;
      if (out[idx + 3] < 20) continue;

      const r = out[idx];
      const g = out[idx + 1];
      const b = out[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (preserveInk && lum < 45) continue;

      if (options.mode === 'target_palette_blend' && targetRgb) {
        out[idx] = Math.round(r * (1 - blend) + targetRgb.r * blend);
        out[idx + 1] = Math.round(g * (1 - blend) + targetRgb.g * blend);
        out[idx + 2] = Math.round(b * (1 - blend) + targetRgb.b * blend);
      } else {
        const [h, s, l] = rgbToHsl(r, g, b);
        const nh = (((h + (options.hueShiftDeg ?? 0) / 360) % 1) + 1) % 1;
        const ns = Math.max(0, Math.min(1, s * (options.satFactor ?? 1)));
        const nl = Math.max(0, Math.min(1, l * (options.lightFactor ?? 1)));
        const [nr, ng, nb] = hslToRgb(nh, ns, nl);
        out[idx] = nr;
        out[idx + 1] = ng;
        out[idx + 2] = nb;
      }
      adjustedPixels++;
    }
  }

  return { buffer: { width, height, data: out }, adjustedPixels };
}

export function normalizeGreenIrisRgba(
  src: RgbaBuffer,
  targetHex = '#3B2112',
  userConfirmed = false
): { buffer: RgbaBuffer; adjustedPixels: number } {
  if (!userConfirmed) {
    throw new Error(
      'Yeşil iris renk normalizasyonu yalnızca kullanıcının açık onayı ile uygulanabilir.'
    );
  }
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  const targetRgb = parseHexRgb(targetHex);
  let adjustedPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const a = out[idx + 3];
      if (a < 20) continue;
      const r = out[idx];
      const g = out[idx + 1];
      const b = out[idx + 2];

      // Preserve deep black pupil & ink outline (< 30) and bright white catchlights/sclera
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 30 || (r > 200 && g > 200 && b > 200)) continue;

      // Target green-dominant iris pixels only (including dark shaded green iris edge)
      if (g > r + 10 && g > b + 6) {
        const greenStrength = Math.min(1, (g - Math.max(r, b)) / 42);
        const shadeScale = Math.max(0.55, Math.min(1.35, lum / 95));
        const nr = Math.min(255, Math.round(targetRgb.r * shadeScale));
        const ng = Math.min(255, Math.round(targetRgb.g * shadeScale));
        const nb = Math.min(255, Math.round(targetRgb.b * shadeScale));
        const blend = 0.88 + 0.12 * greenStrength;
        out[idx] = Math.round(r * (1 - blend) + nr * blend);
        out[idx + 1] = Math.round(g * (1 - blend) + ng * blend);
        out[idx + 2] = Math.round(b * (1 - blend) + nb * blend);
        adjustedPixels++;
      }
    }
  }

  return { buffer: { width, height, data: out }, adjustedPixels };
}

export function resampleRgbaBilinear(src: RgbaBuffer, scaleFactor: number): RgbaBuffer {
  const clampedScale = Math.max(0.25, Math.min(8, scaleFactor));
  const dstW = Math.max(1, Math.round(src.width * clampedScale));
  const dstH = Math.max(1, Math.round(src.height * clampedScale));
  const out = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const sy = ((y + 0.5) / dstH) * src.height - 0.5;
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1));
    const wy = Math.max(0, Math.min(1, sy - y0));

    for (let x = 0; x < dstW; x++) {
      const sx = ((x + 0.5) / dstW) * src.width - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1));
      const wx = Math.max(0, Math.min(1, sx - x0));

      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + x1) * 4;
      const i01 = (y1 * src.width + x0) * 4;
      const i11 = (y1 * src.width + x1) * 4;
      const dstIdx = (y * dstW + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = src.data[i00 + c] * (1 - wx) + src.data[i10 + c] * wx;
        const bot = src.data[i01 + c] * (1 - wx) + src.data[i11 + c] * wx;
        out[dstIdx + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return { width: dstW, height: dstH, data: out };
}

export function samplePixelRgba(
  buf: RgbaBuffer,
  x: number,
  y: number,
  palette: PaletteToken[] = DOG02_DEFAULT_PALETTE
): {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  a: number;
  hex: string;
  nearestPaletteToken: PaletteToken | null;
} {
  const px = Math.max(0, Math.min(buf.width - 1, Math.round(x)));
  const py = Math.max(0, Math.min(buf.height - 1, Math.round(y)));
  const idx = (py * buf.width + px) * 4;
  const r = buf.data[idx];
  const g = buf.data[idx + 1];
  const b = buf.data[idx + 2];
  const a = buf.data[idx + 3];
  const hex =
    '#' +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, '0').toUpperCase())
      .join('');

  let nearest: PaletteToken | null = null;
  let bestDist = Infinity;
  for (const token of palette) {
    const rgb = parseHexRgb(token.hex);
    const d = Math.hypot(r - rgb.r, g - rgb.g, b - rgb.b);
    if (d < bestDist) {
      bestDist = d;
      nearest = token;
    }
  }

  return { x: px, y: py, r, g, b, a, hex, nearestPaletteToken: nearest };
}

// === CLASSIFICATION & SOURCE INSPECTOR ===

export function classifyManagedAsset(params: {
  targetKind: RecoveryTargetKind;
  sourceWidth: number;
  sourceHeight: number;
  currentWidth: number;
  currentHeight: number;
  alpha: Dog02AlphaReport;
  approvalStatus: ManagedRecoveryAsset['approvalStatus'];
  isOriginalSource?: boolean;
}): AssetClassification {
  if (params.isOriginalSource) return 'ORIGINAL_SOURCE';
  const wasUpscaled =
    params.currentWidth > params.sourceWidth || params.currentHeight > params.sourceHeight;
  if (wasUpscaled) return 'UPSCALED_REFERENCE';

  const minLongEdge = DEFAULT_MIN_LONG_EDGE[params.targetKind] ?? 512;
  const nativeLongEdge = Math.max(params.sourceWidth, params.sourceHeight);

  if (
    params.targetKind !== 'reference_source' &&
    nativeLongEdge >= minLongEdge &&
    params.alpha.hasRealTransparency &&
    params.approvalStatus === 'APPROVED'
  ) {
    return 'PRODUCTION_ASSET';
  }
  if (params.alpha.hasRealTransparency) {
    return 'CLEANED_REFERENCE';
  }
  return 'EXTRACTED_REFERENCE';
}

export async function inspectSourceAssetsDeep(
  state: Dog02PackageState,
  codec: RgbaCodec = browserRgbaCodec,
  getBlobFn: (blobKey: string) => Blob | undefined = getDog02CachedBlob
): Promise<SourceAssetDeepInspection[]> {
  const results: SourceAssetDeepInspection[] = [];

  for (const refFile of state.referenceFiles) {
    const blob = getBlobFn(refFile.blobKey);
    let alpha: Dog02AlphaReport = {
      hasAlphaChannel: refFile.mode.includes('A'),
      hasRealTransparency: refFile.transparentPct >= 3 && refFile.alphaExtrema[0] < 25,
      minAlpha: refFile.alphaExtrema[0],
      maxAlpha: refFile.alphaExtrema[1],
      transparentPct: refFile.transparentPct,
      characterBounds: null,
    };
    let originalWidth = refFile.actualWidth;
    let originalHeight = refFile.actualHeight;
    let checkerboardSuspected = false;

    if (blob) {
      try {
        const rgba = await codec.decodeBlob(blob);
        originalWidth = rgba.width;
        originalHeight = rgba.height;
        alpha = analyzeRgbaAlpha(rgba);

        // Check if corner pixels are opaque grey/white checkerboard or pale mint rather than alpha=0
        const cornerA = rgba.data[3];
        if (cornerA >= 200) {
          // Sample 8x8 top-left to distinguish solid pale mint vs gray-white checkerboard
          let variance = 0;
          const r0 = rgba.data[0];
          const g0 = rgba.data[1];
          const b0 = rgba.data[2];
          for (let y = 0; y < Math.min(16, rgba.height); y++) {
            for (let x = 0; x < Math.min(16, rgba.width); x++) {
              const i = (y * rgba.width + x) * 4;
              variance += Math.abs(rgba.data[i] - r0) + Math.abs(rgba.data[i + 1] - g0) + Math.abs(rgba.data[i + 2] - b0);
            }
          }
          if (variance / (16 * 16) > 12 && !alpha.hasRealTransparency) {
            checkerboardSuspected = true;
          }
        }
      } catch {
        // ignore decode error on headless edge if blob unparseable
      }
    }

    const isCompositePanel =
      refFile.path.includes('turnaround_panel') ||
      refFile.path.includes('expressions_panel') ||
      refFile.path.includes('sprite_reference_panel') ||
      refFile.path.includes('source.png');

    const compositePanelNoteTr = refFile.path.includes('turnaround_panel')
      ? '4 açı (Ön, 3/4, Yan, Arka) tek birleşik görselde.'
      : refFile.path.includes('expressions_panel')
      ? '12 yüz ifadesi 4×3 birleşik ızgara panelde (~75 px hücreler).'
      : refFile.path.includes('sprite_reference_panel')
      ? '15+ anatomik parça tek referans sayfasında — gerçek sprite atlası değil.'
      : refFile.path.includes('source.png')
      ? '11 farklı karakter içeren tam sayfa referans afişi.'
      : 'Tekil kırpım ancak komşu karakter kuyruk kalıntısı içeriyor.';

    const artifactsDetectedTr: string[] = [];
    if (refFile.path.includes('master_crop')) {
      artifactsDetectedTr.push('Sağ alt köşede komşu köpek kuyruk parçası');
      artifactsDetectedTr.push('Opak mint/mavi arka plan (%0 şeffaf)');
    } else if (refFile.path.includes('expressions_panel')) {
      artifactsDetectedTr.push('Semboller: "?", "!", "Zz", kırmızı öfke işareti');
      artifactsDetectedTr.push('Türkçe ifade etiketleri & yuvarlak dış çerçeve');
    } else if (refFile.path.includes('turnaround_panel')) {
      artifactsDetectedTr.push('Alt metin etiketleri ("Ön, 3/4, Yan, Arka")');
      artifactsDetectedTr.push('Zemin temas gölgeleri & panel çerçevesi');
    } else if (refFile.path.includes('sprite_reference_panel')) {
      artifactsDetectedTr.push('Panel dış çerçevesi & sıkışık parça sınırları');
    } else if (refFile.path.includes('source.png')) {
      artifactsDetectedTr.push('11 karakterlik karma bilgi afişi düzeni');
    }

    const matchingConflicts = state.conflicts.filter((c) => c.affectedAsset === refFile.path);
    const identityInconsistenciesTr = matchingConflicts.map(
      (c) => `${c.conflictingAttributeTr} (${c.userApprovalStatus})`
    );

    const longEdge = Math.max(originalWidth, originalHeight);
    const usabilityStatus: SourceAssetDeepInspection['usabilityStatus'] = !blob
      ? 'MISSING_BLOB'
      : !isCompositePanel && longEdge >= 1600 && alpha.hasRealTransparency && matchingConflicts.every((c) => c.userApprovalStatus !== 'CONFLICTED')
      ? 'HIGH_RES_USABLE'
      : 'REFERENCE_ONLY_BLOCKED';

    const backgroundSummaryTr = !blob
      ? 'Blob IndexedDB içinde mevcut değil.'
      : alpha.hasRealTransparency
      ? `Gerçek transparan alfa kanalı (%${alpha.transparentPct} şeffaf, alfa [${alpha.minAlpha}..${alpha.maxAlpha}]).`
      : checkerboardSuspected
      ? `Opak görsel + sahte dama/desen dokusu (alfa [${alpha.minAlpha}..${alpha.maxAlpha}], %0 şeffaf).`
      : `Opak açık mint arka plan (alfa [${alpha.minAlpha}..${alpha.maxAlpha}], %${alpha.transparentPct} şeffaf) — transparan değil.`;

    const usabilityReasonTr =
      usabilityStatus === 'MISSING_BLOB'
        ? 'ZIP içe aktarma ile Blob geri yüklenmelidir.'
        : usabilityStatus === 'HIGH_RES_USABLE'
        ? '≥1600 px ve gerçek şeffaf alfa doğrulandı.'
        : isCompositePanel
        ? `Birleşik referans panel (${originalWidth}×${originalHeight} px) — doğrudan üretim veya atlas olarak kullanılamaz.`
        : `Düşük çözünürlük (${originalWidth}×${originalHeight} px < 1600 px) ve opak arka plan nedeniyle REFERENCE_ONLY_BLOCKED.`;

    results.push({
      path: refFile.path,
      blobKey: refFile.blobKey,
      originalWidth,
      originalHeight,
      byteSize: refFile.byteSize,
      mimeType: refFile.mimeType,
      sha256: refFile.computedSha256 || refFile.manifestSha256,
      alpha,
      backgroundSummaryTr,
      hasCheckerboardFalseAlpha: checkerboardSuspected,
      isCompositePanel,
      compositePanelNoteTr,
      artifactsDetectedTr,
      identityInconsistenciesTr,
      usabilityStatus,
      usabilityReasonTr,
    });
  }

  return results;
}

// === EXTRACTION, EDITING, UNDO/REDO & NON-DESTRUCTIVE COMMIT ===

async function buildAssetHistoryEntry(params: {
  assetKey: string;
  version: number;
  actionType: RecoveryActionType;
  labelTr: string;
  blob: Blob;
  rgba: RgbaBuffer;
  classification: AssetClassification;
  cropCoords: RecoveryCropCoords | null;
  detailsTr: string;
  registerBlobFn: (blobKey: string, blob: Blob) => string;
}): Promise<{ entry: AssetHistoryEntry; url: string }> {
  const bytes = new Uint8Array(await params.blob.arrayBuffer());
  const sha256 = await computeSha256Hex(bytes);
  const alpha = analyzeRgbaAlpha(params.rgba);
  const blobKey = `LAB_DOG_02::recovery::${params.assetKey}::v${params.version}_${sha256.slice(0, 8)}`;
  const url = params.registerBlobFn(blobKey, params.blob);

  return {
    url,
    entry: {
      version: params.version,
      actionType: params.actionType,
      labelTr: params.labelTr,
      timestamp: new Date().toISOString(),
      blobKey,
      sha256,
      byteSize: params.blob.size,
      width: params.rgba.width,
      height: params.rgba.height,
      alpha,
      classification: params.classification,
      cropCoords: params.cropCoords,
      detailsTr: params.detailsTr,
    },
  };
}

export async function extractRegionIntoManagedAsset(params: {
  characterId: CharacterId;
  sourceAssetPath: string;
  sourceBlobKey: string;
  sourceBlob: Blob;
  targetKind: RecoveryTargetKind;
  targetSlotKey: string;
  labelTr: string;
  crop: RecoveryCropCoords;
  codec?: RgbaCodec;
  registerBlobFn?: (blobKey: string, blob: Blob) => string;
}): Promise<ManagedRecoveryAsset> {
  const codec = params.codec ?? browserRgbaCodec;
  const registerBlobFn = params.registerBlobFn ?? registerDog02AssetBlob;
  const srcRgba = await codec.decodeBlob(params.sourceBlob);
  const croppedRgba = cropRgbaRegion(srcRgba, params.crop);
  const croppedBlob = await codec.encodePngBlob(croppedRgba);
  const alpha = analyzeRgbaAlpha(croppedRgba);

  const assetKey = `${params.characterId}::${params.targetKind}::${params.targetSlotKey}`;
  const classification = classifyManagedAsset({
    targetKind: params.targetKind,
    sourceWidth: croppedRgba.width,
    sourceHeight: croppedRgba.height,
    currentWidth: croppedRgba.width,
    currentHeight: croppedRgba.height,
    alpha,
    approvalStatus: 'PENDING',
  });

  const actionType: RecoveryActionType =
    params.crop.mode === 'polygon' ? 'extract_polygon' : 'extract_rect';
  const { entry, url } = await buildAssetHistoryEntry({
    assetKey,
    version: 1,
    actionType,
    labelTr: `Panelden Kırpma (${params.crop.mode === 'polygon' ? 'Serbest Poligon' : 'Dikdörtgen'})`,
    blob: croppedBlob,
    rgba: croppedRgba,
    classification,
    cropCoords: params.crop,
    detailsTr: `${params.sourceAssetPath} içinden (${Math.round(params.crop.x)}, ${Math.round(params.crop.y)}, ${Math.round(params.crop.w)}×${Math.round(params.crop.h)}) çıkarıldı.`,
    registerBlobFn,
  });

  const spriteMeta =
    params.targetKind === 'sprite_part'
      ? DOG02_SPRITE_PART_META.find((m) => m.id === params.targetSlotKey)
      : undefined;

  return {
    assetKey,
    characterId: params.characterId,
    targetKind: params.targetKind,
    targetSlotKey: params.targetSlotKey,
    labelTr: params.labelTr,
    classification,
    sourceAssetPath: params.sourceAssetPath,
    sourceBlobKey: entry.blobKey,
    sourceWidth: croppedRgba.width,
    sourceHeight: croppedRgba.height,
    sourceSha256: entry.sha256,
    sourceByteSize: entry.byteSize,
    sourceAlpha: alpha,
    currentBlobKey: entry.blobKey,
    currentUrl: url,
    currentWidth: croppedRgba.width,
    currentHeight: croppedRgba.height,
    currentSha256: entry.sha256,
    currentByteSize: entry.byteSize,
    currentAlpha: alpha,
    cropCoords: params.crop,
    pivot: spriteMeta ? { x: spriteMeta.pivotX, y: spriteMeta.pivotY } : { x: 0.5, y: 0.5 },
    jointAnchor: spriteMeta ? { x: spriteMeta.jointX, y: spriteMeta.jointY } : { x: 0.5, y: 0.5 },
    layerOrder: spriteMeta ? spriteMeta.zIndex : 1,
    approvalStatus: 'PENDING',
    hasArtifactCleanup: false,
    hasColorNormalization: false,
    history: [entry],
    historyCursor: 0,
    updatedAt: entry.timestamp,
  };
}

export async function createManagedAssetFromSourceBlob(params: {
  characterId: CharacterId;
  sourceAssetPath: string;
  sourceBlobKey: string;
  sourceBlob: Blob;
  targetKind: RecoveryTargetKind;
  targetSlotKey: string;
  labelTr: string;
  codec?: RgbaCodec;
  registerBlobFn?: (blobKey: string, blob: Blob) => string;
}): Promise<ManagedRecoveryAsset> {
  const codec = params.codec ?? browserRgbaCodec;
  const rgba = await codec.decodeBlob(params.sourceBlob);
  return extractRegionIntoManagedAsset({
    ...params,
    crop: { x: 0, y: 0, w: rgba.width, h: rgba.height, mode: 'rect' },
    codec,
    registerBlobFn: params.registerBlobFn,
  });
}

export async function commitEditedRgbaToManagedAsset(params: {
  asset: ManagedRecoveryAsset;
  editedRgba: RgbaBuffer;
  actionType: RecoveryActionType;
  labelTr: string;
  detailsTr: string;
  cropCoords?: RecoveryCropCoords | null;
  markArtifactCleanup?: boolean;
  markColorNormalized?: boolean;
  codec?: RgbaCodec;
  registerBlobFn?: (blobKey: string, blob: Blob) => string;
}): Promise<ManagedRecoveryAsset> {
  const codec = params.codec ?? browserRgbaCodec;
  const registerBlobFn = params.registerBlobFn ?? registerDog02AssetBlob;
  const blob = await codec.encodePngBlob(params.editedRgba);
  const alpha = analyzeRgbaAlpha(params.editedRgba);

  const truncatedHistory = params.asset.history.slice(0, params.asset.historyCursor + 1);
  const nextVersion =
    truncatedHistory.reduce((max, h) => Math.max(max, h.version), 0) + 1;

  const classification = classifyManagedAsset({
    targetKind: params.asset.targetKind,
    sourceWidth: params.asset.sourceWidth,
    sourceHeight: params.asset.sourceHeight,
    currentWidth: params.editedRgba.width,
    currentHeight: params.editedRgba.height,
    alpha,
    approvalStatus: params.asset.approvalStatus,
  });

  const { entry, url } = await buildAssetHistoryEntry({
    assetKey: params.asset.assetKey,
    version: nextVersion,
    actionType: params.actionType,
    labelTr: params.labelTr,
    blob,
    rgba: params.editedRgba,
    classification,
    cropCoords: params.cropCoords ?? params.asset.cropCoords,
    detailsTr: params.detailsTr,
    registerBlobFn,
  });

  const nextHistory = [...truncatedHistory, entry];
  return {
    ...params.asset,
    classification,
    currentBlobKey: entry.blobKey,
    currentUrl: url,
    currentWidth: entry.width,
    currentHeight: entry.height,
    currentSha256: entry.sha256,
    currentByteSize: entry.byteSize,
    currentAlpha: entry.alpha,
    cropCoords: entry.cropCoords,
    hasArtifactCleanup: params.asset.hasArtifactCleanup || Boolean(params.markArtifactCleanup),
    hasColorNormalization: params.asset.hasColorNormalization || Boolean(params.markColorNormalized),
    history: nextHistory,
    historyCursor: nextHistory.length - 1,
    updatedAt: entry.timestamp,
  };
}

export function stepRecoveryAssetHistory(
  asset: ManagedRecoveryAsset,
  targetCursor: number,
  getBlobFn: (blobKey: string) => Blob | undefined = getDog02CachedBlob,
  registerBlobFn: (blobKey: string, blob: Blob) => string = registerDog02AssetBlob
): ManagedRecoveryAsset {
  const clamped = Math.max(0, Math.min(asset.history.length - 1, targetCursor));
  const entry = asset.history[clamped];
  if (!entry) return asset;
  const blob = getBlobFn(entry.blobKey);
  const url = blob ? registerBlobFn(entry.blobKey, blob) : asset.currentUrl;
  return {
    ...asset,
    classification: entry.classification,
    currentBlobKey: entry.blobKey,
    currentUrl: url,
    currentWidth: entry.width,
    currentHeight: entry.height,
    currentSha256: entry.sha256,
    currentByteSize: entry.byteSize,
    currentAlpha: entry.alpha,
    cropCoords: entry.cropCoords,
    historyCursor: clamped,
    updatedAt: new Date().toISOString(),
  };
}

export function undoRecoveryAsset(
  asset: ManagedRecoveryAsset,
  getBlobFn?: (blobKey: string) => Blob | undefined,
  registerBlobFn?: (blobKey: string, blob: Blob) => string
): ManagedRecoveryAsset {
  if (asset.historyCursor <= 0) return asset;
  return stepRecoveryAssetHistory(asset, asset.historyCursor - 1, getBlobFn, registerBlobFn);
}

export function redoRecoveryAsset(
  asset: ManagedRecoveryAsset,
  getBlobFn?: (blobKey: string) => Blob | undefined,
  registerBlobFn?: (blobKey: string, blob: Blob) => string
): ManagedRecoveryAsset {
  if (asset.historyCursor >= asset.history.length - 1) return asset;
  return stepRecoveryAssetHistory(asset, asset.historyCursor + 1, getBlobFn, registerBlobFn);
}

export function restoreOriginalRecoveryAsset(
  asset: ManagedRecoveryAsset,
  getBlobFn?: (blobKey: string) => Blob | undefined,
  registerBlobFn?: (blobKey: string, blob: Blob) => string
): ManagedRecoveryAsset {
  return stepRecoveryAssetHistory(asset, 0, getBlobFn, registerBlobFn);
}

// === PUSH NORMALIZED ASSET TO TARGET SLOT (HONEST VALIDATION) ===

export function applyManagedAssetToDog02Slot(
  state: Dog02PackageState,
  asset: ManagedRecoveryAsset
): Dog02PackageState {
  const now = new Date().toISOString();
  const isUpscaled = asset.classification === 'UPSCALED_REFERENCE';
  const nativeLongEdge = Math.max(asset.sourceWidth, asset.sourceHeight);

  if (
    asset.targetKind === 'master' ||
    asset.targetKind === 'front' ||
    asset.targetKind === 'three_quarter' ||
    asset.targetKind === 'side' ||
    asset.targetKind === 'back'
  ) {
    const slotId = asset.targetKind as Dog02ViewSlotId;
    const slotMeta = DOG02_VIEW_SLOTS.find((s) => s.id === slotId)!;
    const issuesTr: string[] = [];
    if (isUpscaled) {
      issuesTr.push(
        `Tarayıcı ölçeklemesi (${asset.sourceWidth}×${asset.sourceHeight} -> ${asset.currentWidth}×${asset.currentHeight} px) UPSCALED_REFERENCE olarak işaretlendi; özgün ≥1600 px varlık yerine geçmez.`
      );
    } else if (nativeLongEdge < slotMeta.minLongEdgePx) {
      issuesTr.push(
        `Çözünürlük yetersiz (${asset.classification}): ${asset.sourceWidth}×${asset.sourceHeight} px (< ${slotMeta.minLongEdgePx} px).`
      );
    }
    if (!asset.currentAlpha.hasRealTransparency) {
      issuesTr.push(
        `Gerçek şeffaf alfa kanalı yok (minAlpha=${asset.currentAlpha.minAlpha}, %${asset.currentAlpha.transparentPct}).`
      );
    }
    const passed = issuesTr.length === 0;
    return {
      ...state,
      views: {
        ...state.views,
        [slotId]: {
          ...state.views[slotId],
          assetId: `LAB_DOG_02_view_${slotId}_${asset.currentSha256.slice(0, 8)}`,
          format: 'png',
          mimeType: 'image/png',
          byteSize: asset.currentByteSize,
          source: passed ? 'zip_import' : 'lowres_reference_rejected',
          fileName: `${slotId}.png`,
          blobKey: asset.currentBlobKey,
          imageUrl: asset.currentUrl,
          width: asset.currentWidth,
          height: asset.currentHeight,
          longEdgePx: Math.max(asset.currentWidth, asset.currentHeight),
          alpha: asset.currentAlpha,
          fileHash: asset.currentSha256,
          upscaleSuspected: isUpscaled,
          upscaleReasonTr: isUpscaled
            ? 'Tarayıcıda büyütülen UPSCALED_REFERENCE görsel qc_resolution testini geçemez.'
            : null,
          approvalStatus: asset.approvalStatus,
          qualityStatus: passed ? 'PASS' : 'FAIL',
          conflictStatus: passed ? 'ALIGNED' : 'CONFLICTED',
          issuesTr,
          importedAt: now,
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
  }

  if (asset.targetKind === 'expression') {
    const exprId = asset.targetSlotKey as Dog02ExpressionId;
    const issuesTr: string[] = [];
    if (isUpscaled) {
      issuesTr.push(
        `UPSCALED_REFERENCE (${asset.sourceWidth}×${asset.sourceHeight} -> ${asset.currentWidth}×${asset.currentHeight} px): özgün ≥512 px ifade gereklidir.`
      );
    } else if (nativeLongEdge < 512) {
      issuesTr.push(
        `İfade çözünürlüğü yetersiz (${asset.classification}): ${asset.sourceWidth}×${asset.sourceHeight} px (< 512 px).`
      );
    }
    if (!asset.currentAlpha.hasRealTransparency) {
      issuesTr.push('İfade arka planı şeffaf değil; Background Removal Engine ile temizleyin.');
    }
    const passed = issuesTr.length === 0;
    return {
      ...state,
      expressions: {
        ...state.expressions,
        [exprId]: {
          ...state.expressions[exprId],
          assetId: `LAB_DOG_02_expression_${exprId}_${asset.currentSha256.slice(0, 8)}`,
          format: 'png',
          mimeType: 'image/png',
          byteSize: asset.currentByteSize,
          source: passed ? 'zip_import' : 'lowres_reference_rejected',
          fileName: `${exprId}.png`,
          blobKey: asset.currentBlobKey,
          imageUrl: asset.currentUrl,
          width: asset.currentWidth,
          height: asset.currentHeight,
          longEdgePx: Math.max(asset.currentWidth, asset.currentHeight),
          alpha: asset.currentAlpha,
          fileHash: asset.currentSha256,
          upscaleSuspected: isUpscaled,
          upscaleReasonTr: isUpscaled ? 'UPSCALED_REFERENCE ölçeklenmiş ifade.' : null,
          approvalStatus: asset.approvalStatus,
          qualityStatus: passed ? 'PASS' : 'FAIL',
          conflictStatus: passed ? 'ALIGNED' : 'CONFLICTED',
          issuesTr,
          importedAt: now,
          updatedAt: now,
        },
      },
      updatedAt: now,
    };
  }

  if (asset.targetKind === 'sprite_part') {
    const partId = asset.targetSlotKey as Dog02SpritePartId;
    const existing = state.spriteParts[partId];
    if (!existing) return state;
    return {
      ...state,
      spriteParts: {
        ...state.spriteParts,
        [partId]: {
          ...existing,
          blobKey: asset.currentBlobKey,
          byteSize: asset.currentByteSize,
          mimeType: 'image/png',
          imageUrl: asset.currentUrl,
          sourceFileName: `${partId}_recovered.png`,
          width: asset.currentWidth,
          height: asset.currentHeight,
          fileHash: asset.currentSha256,
          hasRealAlpha: asset.currentAlpha.hasRealTransparency,
          pivotX: asset.pivot.x,
          pivotY: asset.pivot.y,
          jointX: asset.jointAnchor.x,
          jointY: asset.jointAnchor.y,
          zIndex: asset.layerOrder,
          occlusionStatus: 'user_provided',
          occlusionNoteTr: `Recovery Engine (${asset.classification}) · Kaynak: ${asset.sourceAssetPath}${
            asset.cropCoords
              ? ` · Kırpım (${Math.round(asset.cropCoords.x)},${Math.round(asset.cropCoords.y)},${Math.round(asset.cropCoords.w)}×${Math.round(asset.cropCoords.h)})`
              : ''
          }`,
          approvalStatus: asset.approvalStatus,
          conflictStatus:
            asset.currentAlpha.hasRealTransparency && !isUpscaled ? 'ALIGNED' : 'CONFLICTED',
          importedAt: now,
        },
      },
      updatedAt: now,
    };
  }

  return state;
}

// === NORMALIZED ASSET PACKAGE ZIP EXPORTER ===

export async function exportNormalizedRecoveryPackageZip(
  state: Dog02PackageState,
  workspace: CharacterRecoveryWorkspaceState,
  getBlobFn: (blobKey: string) => Blob | undefined = getDog02CachedBlob
): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder(`${workspace.characterId}_Normalized`)!;
  const origFolder = root.folder('original_sources')!;
  const extractedFolder = root.folder('extracted_assets')!;
  const cleanedFolder = root.folder('cleaned_assets')!;
  const spritesFolder = root.folder('sprites')!;
  const metadataFolder = root.folder('metadata')!;

  // 1. Immutable original sources
  for (const ref of state.referenceFiles) {
    const blob = getBlobFn(ref.blobKey);
    if (!blob) continue;
    const relName = ref.path.replace(/^reference\//, '');
    origFolder.file(relName, new Uint8Array(await blob.arrayBuffer()));
  }

  // 2. Managed recovery assets categorized strictly by classification
  const manifestAssets: Array<Record<string, unknown>> = [];
  for (const asset of Object.values(workspace.managedAssets)) {
    const blob = getBlobFn(asset.currentBlobKey);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const safeName = `${asset.targetKind}_${asset.targetSlotKey}_${asset.currentSha256.slice(0, 8)}.png`;

    let folderPath = 'extracted_assets';
    if (asset.targetKind === 'sprite_part') {
      spritesFolder.file(`${asset.targetSlotKey}.png`, bytes);
      folderPath = 'sprites';
    } else if (
      asset.classification === 'CLEANED_REFERENCE' ||
      asset.classification === 'PRODUCTION_ASSET'
    ) {
      cleanedFolder.file(safeName, bytes);
      folderPath = 'cleaned_assets';
    } else {
      extractedFolder.file(safeName, bytes);
    }

    manifestAssets.push({
      assetKey: asset.assetKey,
      filePath: `${folderPath}/${asset.targetKind === 'sprite_part' ? `${asset.targetSlotKey}.png` : safeName}`,
      targetKind: asset.targetKind,
      targetSlotKey: asset.targetSlotKey,
      classification: asset.classification,
      sourceAssetPath: asset.sourceAssetPath,
      sourceWidth: asset.sourceWidth,
      sourceHeight: asset.sourceHeight,
      currentWidth: asset.currentWidth,
      currentHeight: asset.currentHeight,
      sha256: asset.currentSha256,
      alpha: asset.currentAlpha,
      cropCoords: asset.cropCoords,
      pivot: asset.pivot,
      jointAnchor: asset.jointAnchor,
      layerOrder: asset.layerOrder,
      approvalStatus: asset.approvalStatus,
      hasArtifactCleanup: asset.hasArtifactCleanup,
      hasColorNormalization: asset.hasColorNormalization,
      historyCount: asset.history.length,
    });
  }

  // 3. Also include any already uploaded sprite parts
  for (const part of Object.values(state.spriteParts)) {
    if (!part.blobKey) continue;
    const blob = getBlobFn(part.blobKey);
    if (!blob) continue;
    spritesFolder.file(`${part.id}.png`, new Uint8Array(await blob.arrayBuffer()));
  }

  const validation = evaluateDog02QualityControl(state);

  metadataFolder.file(
    'recovery_manifest.json',
    JSON.stringify(
      {
        characterId: workspace.characterId,
        generatedAt: new Date().toISOString(),
        productionReady: validation.productionReady,
        overallStatus: validation.overallStatus,
        unresolvedConflicts: state.conflicts.filter((c) => c.userApprovalStatus === 'CONFLICTED').length,
        managedAssets: manifestAssets,
        artifactChecklist: workspace.artifactChecklist,
        comparisonMarkers: workspace.comparisonMarkers,
        comparisonNotes: workspace.comparisonNotes,
      },
      null,
      2
    )
  );

  root.file('QUALITY_REPORT.md', buildDog02QualityReportMarkdown(state, validation));

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
