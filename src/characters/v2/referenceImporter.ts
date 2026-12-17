import type { ManualPivotPoint, ReferenceImportAnalysis } from '../../shared/studioTypes.ts';

export const DEFAULT_MANUAL_PIVOTS: ManualPivotPoint[] = [
  { id: 'head', labelTr: 'Kafa Merkezi', xPct: 58, yPct: 33, layerName: 'Kafa' },
  { id: 'ear_tip', labelTr: 'Kulak Ucu', xPct: 52, yPct: 14, layerName: 'Kulak' },
  { id: 'neck', labelTr: 'Boyun Bağlantısı', xPct: 53, yPct: 47, layerName: 'Kafa' },
  { id: 'chest', labelTr: 'Göğüs Kürkü', xPct: 57, yPct: 59, layerName: 'Gövde' },
  { id: 'torso', labelTr: 'Gövde Ağırlık Merkezi', xPct: 45, yPct: 62, layerName: 'Gövde' },
  { id: 'front_paw', labelTr: 'Ön Pati Teması', xPct: 56, yPct: 89, layerName: 'Ön Bacak' },
  { id: 'hind_paw', labelTr: 'Arka Pati Teması', xPct: 34, yPct: 87, layerName: 'Arka Bacak' },
  { id: 'tail_base', labelTr: 'Kuyruk Kökü', xPct: 28, yPct: 67, layerName: 'Kuyruk' },
];

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function colorDist(a: [number, number, number], b: [number, number, number]): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

function extractPaletteAndBoundsFromCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): {
  hasAlphaTransparency: boolean;
  palette: string[];
  bounds: { xPct: number; yPct: number; widthPct: number; heightPct: number };
  contourContrastTr: string;
} {
  const { width, height } = canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;

  let transparentPixels = 0;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let darkOutlinePixels = 0;
  let foregroundPixels = 0;

  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      if (a < 235) {
        transparentPixels++;
      }

      // Detect foreground vs white/transparent background
      const isTransparent = a < 32;
      const isNearWhiteBg = r > 244 && g > 244 && b > 244 && a >= 32;
      if (!isTransparent && !isNearWhiteBg) {
        foregroundPixels++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 72) darkOutlinePixels++;

        // Quantize to 24-step buckets to extract dominant colors
        const qr = Math.floor(r / 24) * 24;
        const qg = Math.floor(g / 24) * 24;
        const qb = Math.floor(b / 24) * 24;
        const key = `${qr},${qg},${qb}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.count++;
          existing.r += r;
          existing.g += g;
          existing.b += b;
        } else {
          buckets.set(key, { count: 1, r, g, b });
        }
      }
    }
  }

  const totalPixels = width * height || 1;
  const hasAlphaTransparency = transparentPixels / totalPixels > 0.03;

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const chosen: Array<[number, number, number]> = [];
  for (const item of sorted) {
    const rgb: [number, number, number] = [
      item.r / item.count,
      item.g / item.count,
      item.b / item.count,
    ];
    if (chosen.every((c) => colorDist(c, rgb) > 48)) {
      chosen.push(rgb);
    }
    if (chosen.length >= 6) break;
  }

  const palette = chosen.map(([r, g, b]) => rgbToHex(r, g, b));
  const safeBounds =
    foregroundPixels > 10 && maxX > minX && maxY > minY
      ? {
          xPct: Number(((minX / width) * 100).toFixed(1)),
          yPct: Number(((minY / height) * 100).toFixed(1)),
          widthPct: Number((((maxX - minX) / width) * 100).toFixed(1)),
          heightPct: Number((((maxY - minY) / height) * 100).toFixed(1)),
        }
      : { xPct: 12, yPct: 8, widthPct: 76, heightPct: 84 };

  const outlineRatio = foregroundPixels > 0 ? (darkOutlinePixels / foregroundPixels) * 100 : 0;
  const contourContrastTr =
    outlineRatio > 7
      ? `Güçlü koyu kontur yoğunluğu (%${outlineRatio.toFixed(1)} koyu piksel) — cel-animation çizgisine uygun`
      : outlineRatio > 2
      ? `Orta kontur yoğunluğu (%${outlineRatio.toFixed(1)}) — hibrit vektör kontur güçlendirmesi önerilir`
      : 'Yumuşak/kontursuz illüstrasyon — lacivert mürekkep kontur haritası önerilir';

  return {
    hasAlphaTransparency,
    palette: palette.length > 0 ? palette : ['#E89643', '#12263A', '#FDF4E3', '#167D83'],
    bounds: safeBounds,
    contourContrastTr,
  };
}

export async function analyzeUploadedCharacterReference(
  file: File
): Promise<ReferenceImportAnalysis> {
  const allowedTypes = ['image/png', 'image/webp', 'image/svg+xml', 'image/jpeg'];
  const ext = file.name.toLowerCase();
  const isSupported =
    allowedTypes.includes(file.type) ||
    ext.endsWith('.png') ||
    ext.endsWith('.webp') ||
    ext.endsWith('.svg');

  if (!isSupported) {
    throw new Error('Desteklenen formatlar: PNG, şeffaf PNG, WebP veya SVG.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Görsel dosyası okunamadı.'));
    reader.readAsDataURL(file);
  });

  // For SVG, validate no scripts before rendering into Image
  if (file.type === 'image/svg+xml' || ext.endsWith('.svg')) {
    const rawSvg = await file.text();
    if (/<script|\son[a-z]+\s*=|<foreignObject|javascript:/i.test(rawSvg)) {
      throw new Error('Güvenlik uyarısı: SVG dosyasında betik veya güvensiz etiket bulundu.');
    }
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Yüklenen görsel çözümlenemedi.'));
    image.src = dataUrl;
  });

  const sampleW = 160;
  const sampleH = Math.max(80, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * sampleW));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı Canvas 2D bağlamı oluşturulamadı.');
  }
  ctx.clearRect(0, 0, sampleW, sampleH);
  ctx.drawImage(img, 0, 0, sampleW, sampleH);

  const analysis = extractPaletteAndBoundsFromCanvas(canvas, ctx);
  const ratioValue = analysis.bounds.heightPct / Math.max(10, analysis.bounds.widthPct);
  const headToBodyEst = ratioValue > 1.25 ? '1 : 1.95 (Dik / Yetişkin Kedi)' : '1 : 1.55 (Kompakt / 3-4 Perspektif)';

  const isSvg = file.type === 'image/svg+xml' || ext.endsWith('.svg');
  const furNote =
    analysis.palette.length >= 4
      ? `${analysis.palette.length} baskın renk tonu ayrıştırıldı; sıcak/soğuk ton geçişleri Manuel Katman Editörü ile parçalanabilir.`
      : 'Tekil renk yoğunluğu saptandı; kürk desen katmanı manuel çizimle eklenebilir.';

  return {
    id: `ref_${Date.now()}`,
    fileName: file.name,
    mimeType: file.type || (isSvg ? 'image/svg+xml' : 'image/png'),
    fileSizeBytes: file.size,
    widthPx: img.naturalWidth || 420,
    heightPx: img.naturalHeight || 520,
    hasAlphaTransparency: analysis.hasAlphaTransparency || isSvg,
    dataUrl,
    extractedPaletteHexes: analysis.palette,
    silhouetteBounds: {
      ...analysis.bounds,
      estimatedHeadToBodyRatio: headToBodyEst,
    },
    contourContrastTr: analysis.contourContrastTr,
    furPatternNoteTr: furNote,
    autoSegmentationPossible: isSvg,
    pivots: DEFAULT_MANUAL_PIVOTS.map((p) => ({ ...p })),
    importedAt: new Date().toISOString(),
  };
}
