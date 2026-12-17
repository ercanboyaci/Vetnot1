import type { SpriteAtlasRegion } from '../../shared/studioTypes.ts';

export const LAB_CAT_SPRITE_ATLAS_REGIONS: SpriteAtlasRegion[] = [
  { partId: 'head', labelTr: 'Kafa (Head)', x: 24, y: 20, w: 180, h: 170, blendMode: 'normal (seamless neck feather)' },
  { partId: 'ears', labelTr: 'Kulaklar (Ears)', x: 224, y: 20, w: 120, h: 110, blendMode: 'normal (alpha overlap)' },
  { partId: 'face_overlay', labelTr: 'Yüz & Gözler (Facial Acting)', x: 224, y: 140, w: 150, h: 90, blendMode: 'alpha mask + eyelid clip' },
  { partId: 'torso', labelTr: 'Gövde (Torso)', x: 24, y: 206, w: 170, h: 210, blendMode: 'normal' },
  { partId: 'chest_ruff', labelTr: 'Göğüs Kürkü & Tasma', x: 210, y: 242, w: 110, h: 115, blendMode: 'layered alpha tuft' },
  { partId: 'front_legs', labelTr: 'Ön Bacaklar (Deltoid Blend)', x: 340, y: 206, w: 110, h: 200, blendMode: 'seamless shoulder blend' },
  { partId: 'hind_legs', labelTr: 'Arka Bacaklar (Hock + Pati)', x: 468, y: 206, w: 120, h: 200, blendMode: 'hip alpha blend' },
  { partId: 'tail', labelTr: 'Esnek Kuyruk (S-Curve)', x: 392, y: 20, w: 196, h: 170, blendMode: 'posterior depth alpha' },
];

/**
 * Rasterizes the hybrid character SVG into a true transparent PNG Sprite DataURL
 * using browser Canvas2D, proving Hybrid SVG + PNG Sprite export readiness
 * without creating premature IK rigs.
 */
export async function renderSvgToPngSpriteDataUrl(
  svgMarkup: string,
  width = 420,
  height = 520
): Promise<{ pngDataUrl: string; byteEstimate: number }> {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('SVG sprite rasterleştirilemedi.'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D bağlamı oluşturulamadı.');

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngDataUrl = canvas.toDataURL('image/png');
    const byteEstimate = Math.round((pngDataUrl.length * 3) / 4);
    return { pngDataUrl, byteEstimate };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Builds a single visual PNG Sprite Atlas preview sheet on Canvas2D showing
 * the segmented anatomical regions (kafa, kulaklar, yüz, gövde, göğüs, ön/arka bacak, kuyruk)
 * with transparent bounds and joint overlap guides.
 */
export async function renderHybridSpriteAtlasSheet(
  svgMarkup: string
): Promise<string> {
  const { pngDataUrl } = await renderSvgToPngSpriteDataUrl(svgMarkup, 420, 520);
  const fullImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Sprite görseli yüklenemedi.'));
    img.src = pngDataUrl;
  });

  const sheet = document.createElement('canvas');
  sheet.width = 610;
  sheet.height = 440;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('Atlas tuvali oluşturulamadı.');

  // Subtle checkerboard grid background
  ctx.fillStyle = '#F8FAFB';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (let y = 0; y < sheet.height; y += 16) {
    for (let x = 0; x < sheet.width; x += 16) {
      if ((x / 16 + y / 16) % 2 === 0) {
        ctx.fillStyle = '#EEF3F6';
        ctx.fillRect(x, y, 16, 16);
      }
    }
  }

  // Crop regions from the rasterized sprite to populate segmented atlas preview
  const crops: Array<{
    region: SpriteAtlasRegion;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
  }> = [
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[0], sx: 118, sy: 88, sw: 195, sh: 155 }, // head
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[1], sx: 120, sy: 42, sw: 185, sh: 100 }, // ears
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[2], sx: 155, sy: 132, sw: 150, sh: 96 }, // face
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[3], sx: 118, sy: 225, sw: 165, sh: 230 }, // torso
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[4], sx: 180, sy: 232, sw: 95, sh: 115 }, // chest ruff
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[5], sx: 165, sy: 280, sw: 105, sh: 205 }, // front legs
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[6], sx: 105, sy: 320, sw: 110, sh: 165 }, // hind legs
    { region: LAB_CAT_SPRITE_ATLAS_REGIONS[7], sx: 48, sy: 200, sw: 105, sh: 220 }, // tail
  ];

  for (const item of crops) {
    const { region, sx, sy, sw, sh } = item;
    ctx.strokeStyle = 'rgba(22, 125, 131, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(region.x, region.y, region.w, region.h);
    ctx.setLineDash([]);

    const pad = 12;
    const scale = Math.min((region.w - pad * 2) / sw, (region.h - 24) / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = region.x + (region.w - dw) / 2;
    const dy = region.y + 18 + (region.h - 22 - dh) / 2;
    ctx.drawImage(fullImg, sx, sy, sw, sh, dx, dy, dw, dh);

    ctx.fillStyle = '#102C3A';
    ctx.font = '600 10px sans-serif';
    ctx.fillText(region.labelTr, region.x + 6, region.y + 12);
  }

  return sheet.toDataURL('image/png');
}
