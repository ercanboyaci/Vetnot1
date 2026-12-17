import { generateLibraryCharacterSvg } from './characterLibrary.ts';
import { CAT_VIEW_LABELS, EXPRESSION_LIBRARY, generateLabCatSvg } from './labCat01.ts';
import { DEFAULT_CUSTOMIZATIONS, LAB_CAT_DESIGN_VARIANTS } from './v2/artDirector.ts';
import { LAB_CAT_SPRITE_ATLAS_REGIONS } from './v2/hybridSpriteEngine.ts';
import { generateLabCatV2Svg } from './v2/labCatV2Designs.ts';
import { DEFAULT_SIDE_POSE, generateRiggedCatSvg, solveCatRig } from '../rig/catRigEngine.ts';
import type { CatViewAngle, CharacterCustomizations, LabCatDesignVariantId } from '../shared/studioTypes.ts';

/**
 * Extracts inner SVG markup from an SVG root and prefixes internal IDs/url(#...)
 * so multiple character SVGs can be safely composed at identical coordinate scale
 * inside a single composite SVG sheet without ID collisions.
 */
export function embedSvgInCompositeGroup(
  rawSvg: string,
  slotPrefix: string,
  x: number,
  y: number,
  scale = 1
): string {
  const innerMatch = rawSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  let inner = innerMatch ? innerMatch[1] : rawSvg;

  // Find all id="..." definitions inside this SVG snippet and scope them
  const ids = new Set<string>();
  for (const m of inner.matchAll(/\bid="([^"]+)"/g)) {
    ids.add(m[1]);
  }
  for (const id of ids) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const scoped = `${slotPrefix}_${id}`;
    inner = inner.replace(new RegExp(`id="${escaped}"`, 'g'), `id="${scoped}"`);
    inner = inner.replace(new RegExp(`url\\(#${escaped}\\)`, 'g'), `url(#${scoped})`);
    inner = inner.replace(new RegExp(`href="#${escaped}"`, 'g'), `href="#${scoped}"`);
  }

  return `<g transform="translate(${x}, ${y}) scale(${scale})">${inner}</g>`;
}

/**
 * 4. Composite visual comparing LAB_CAT_01, LAB_OWNER_FEMALE_01, and LAB_VET_FEMALE_01
 * at exact 1:1 coordinate scale (420x520 box each) with shared baseline y=476.
 */
export function buildScaleComparisonCompositeSvg(): string {
  const catSvg = generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' });
  const ownerSvg = generateLibraryCharacterSvg('LAB_OWNER_FEMALE_01', { expression: 'neutral' });
  const vetSvg = generateLibraryCharacterSvg('LAB_VET_FEMALE_01', { expression: 'neutral' });

  const width = 1380;
  const height = 610;
  const slots = [
    {
      key: 'cat',
      title: 'LAB_CAT_01 (V1.0)',
      subtitle: 'Turuncu Tekir Kedi · 3/4 Duruş · 420×520 (1:1)',
      x: 30,
      svg: catSvg,
    },
    {
      key: 'owner',
      title: 'LAB_OWNER_FEMALE_01 (V1.0)',
      subtitle: 'Elif (Hayvan Sahibi) · Ön Duruş · 420×520 (1:1)',
      x: 480,
      svg: ownerSvg,
    },
    {
      key: 'vet',
      title: 'LAB_VET_FEMALE_01 (V1.0)',
      subtitle: 'Dr. Zeynep (Veteriner Hekim) · Ön Duruş · 420×520 (1:1)',
      x: 930,
      svg: vetSvg,
    },
  ];

  // Shared ground reference line inside each 520px-tall frame at y = 52 + 476 = 528
  const topOffset = 64;
  const groundY = topOffset + 476;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#FFFFFF" />
  <text x="32" y="34" font-family="sans-serif" font-size="18" font-weight="700" fill="#102C3A">VetShort Lab — Mevcut Karakterler Aynı Ölçek Karşılaştırması (1:1 · 420×520 Birim Tuval)</text>
  <text x="32" y="54" font-family="sans-serif" font-size="12" fill="#536C79">Her karakter kendi özgün 420×520 koordinat ölçeğinde çizilmiş ve y=476 zemin çizgisine hizalanmıştır.</text>

  <!-- Pixel measurement guide grid -->
  <line x1="30" y1="${topOffset + 120}" x2="${width - 30}" y2="${topOffset + 120}" stroke="#102C3A" stroke-opacity="0.08" stroke-dasharray="6 6" />
  <line x1="30" y1="${topOffset + 260}" x2="${width - 30}" y2="${topOffset + 260}" stroke="#102C3A" stroke-opacity="0.08" stroke-dasharray="6 6" />
  <line x1="30" y1="${groundY}" x2="${width - 30}" y2="${groundY}" stroke="#167D83" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="8 4" />
  <text x="${width - 135}" y="${groundY - 6}" font-family="monospace" font-size="11" fill="#167D83">Zemin y=476</text>

  ${slots
    .map(
      (s) => `
    <rect x="${s.x}" y="${topOffset}" width="420" height="520" rx="12" fill="#F8FAFB" stroke="#102C3A" stroke-opacity="0.14" />
    ${embedSvgInCompositeGroup(s.svg, s.key, s.x, topOffset, 1)}
    <text x="${s.x + 210}" y="${topOffset + 506}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#102C3A">${s.title}</text>
    <text x="${s.x + 210}" y="${topOffset + 536}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#536C79">${s.subtitle}</text>
  `
    )
    .join('\n')}
</svg>`;
}

/**
 * 5. Composite visual showing existing LAB_CAT_01 across all 4 turnaround angles.
 */
export function buildCatTurnaroundCompositeSvg(): string {
  const views: CatViewAngle[] = ['front', 'three_quarter', 'side', 'back'];
  const width = 1760;
  const height = 620;
  const topOffset = 68;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#FFFFFF" />
  <text x="32" y="34" font-family="sans-serif" font-size="18" font-weight="700" fill="#102C3A">LAB_CAT_01 (Mevcut V1.0) — 4 Açı Turnaround Görünümü</text>
  <text x="32" y="54" font-family="sans-serif" font-size="12" fill="#536C79">Ön, Üç Çeyrek, Yan ve Arka görünüm çizimlerinin birebir SVG çıktıları.</text>

  <line x1="24" y1="${topOffset + 476}" x2="${width - 24}" y2="${topOffset + 476}" stroke="#167D83" stroke-opacity="0.4" stroke-dasharray="6 4" />

  ${views
    .map((view, idx) => {
      const x = 24 + idx * 432;
      const svg = generateLabCatSvg({ view, expression: 'neutral' });
      const label = CAT_VIEW_LABELS[view].labelTr;
      return `
      <rect x="${x}" y="${topOffset}" width="416" height="520" rx="12" fill="#F8FAFB" stroke="#102C3A" stroke-opacity="0.14" />
      ${embedSvgInCompositeGroup(svg, `turn_${view}`, x, topOffset, 1)}
      <text x="${x + 208}" y="${topOffset + 510}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#102C3A">${label} (${view})</text>`;
    })
    .join('\n')}
</svg>`;
}

/**
 * 6. Composite visual showing all 12 existing LAB_CAT_01 facial expressions in a 4x3 grid.
 */
export function buildCatExpressionsCompositeSvg(): string {
  const cols = 4;
  const cellW = 420;
  const cellH = 490;
  const padX = 24;
  const topOffset = 74;
  const width = padX * 2 + cols * cellW + (cols - 1) * 16;
  const rows = Math.ceil(EXPRESSION_LIBRARY.length / cols);
  const height = topOffset + rows * cellH + (rows - 1) * 16 + 24;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#FFFFFF" />
  <text x="24" y="34" font-family="sans-serif" font-size="20" font-weight="700" fill="#102C3A">LAB_CAT_01 (Mevcut V1.0) — 12 Yüz İfadesi Karşılaştırma Tablosu</text>
  <text x="24" y="56" font-family="sans-serif" font-size="12" fill="#536C79">Mevcut ön yüz (front) görünümü üzerinden üretilen tüm klinik yüz ifadeleri yan yana.</text>

  ${EXPRESSION_LIBRARY.map((expr, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (cellW + 16);
    const y = topOffset + row * (cellH + 16);
    const svg = generateLabCatSvg({ view: 'front', expression: expr.id });
    return `
      <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="12" fill="#F8FAFB" stroke="#102C3A" stroke-opacity="0.14" />
      ${embedSvgInCompositeGroup(svg, `expr_${expr.id}`, x, y - 16, 0.92)}
      <text x="${x + cellW / 2}" y="${y + cellH - 32}" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#102C3A">${expr.labelTr} (${expr.id})</text>
      <text x="${x + cellW / 2}" y="${y + cellH - 13}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#536C79">Kulak: ${expr.earTiltDeg}° · Göz Bebeği: ${expr.pupilScale}× · Ağız: ${expr.mouthType}</text>`;
  }).join('\n')}
</svg>`;
}

/**
 * 7. Existing Rig export bundle for LAB_CAT_01 (the ONLY character with an existing rig).
 */
export function buildExistingCatRigExport() {
  const solved = solveCatRig({ ...DEFAULT_SIDE_POSE, view: 'side' });
  const rigSkeletonSvg = generateRiggedCatSvg(solved, {
    showSkeleton: true,
    showCelShading: true,
    showOutlines: true,
  });
  const rigSpecJson = {
    characterId: 'LAB_CAT_01',
    sourceModule: 'src/rig/catRigEngine.ts',
    rigArchitecture: 'feline_quadruped_2bone_analytic_ik',
    groundY: solved.groundY,
    jointContinuityErrorPx: solved.jointContinuityErrorPx,
    bones: solved.bones,
    frontIk: solved.frontIk,
    hindIk: solved.hindIk,
    tailPoints: solved.tailPoints,
    headCenter: solved.headCenter,
    neckPivot: solved.neckPivot,
    earLeftPivot: solved.earLeftPivot,
    earRightPivot: solved.earRightPivot,
    otherCharactersRigStatus: {
      LAB_OWNER_FEMALE_01: 'YOK — Mevcut kod tabanında henüz rig dosyası oluşturulmamıştır.',
      LAB_VET_FEMALE_01: 'YOK — Mevcut kod tabanında henüz rig dosyası oluşturulmamıştır.',
      LAB_DOG_01: 'YOK — Aşama 2 öncesi rig üretilmedi.',
      LAB_KITTEN_01: 'YOK — Aşama 2 öncesi rig üretilmedi.',
      LAB_PUPPY_01: 'YOK — Aşama 2 öncesi rig üretilmedi.',
    },
    spriteAtlasStatus: {
      v1CharactersAtlasExists: false,
      noteTr:
        'Mevcut V1 karakterler tek parça katmanlı SVG (<g id="layer_*">) olarak kodlanmıştır; ayrı V1 sprite atlas PNG/JSON dosyası yoktur. Yalnızca V1.2 LAB_CAT_01 için Hibrit 8-parçalı Sprite Atlas önizleme haritası mevcuttur.',
      v12HybridAtlasRegions: LAB_CAT_SPRITE_ATLAS_REGIONS,
    },
  };
  return { solved, rigSkeletonSvg, rigSpecJson };
}

/**
 * 9. Builds a 4-way composite sheet comparing Old V1 LAB_CAT_01 vs Design A, B, and C.
 */
export function buildLabCat4WayComparisonSvg(
  customizations: Partial<CharacterCustomizations> = DEFAULT_CUSTOMIZATIONS
): string {
  const oldSvg = generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' });
  const variants: Array<{ id: LabCatDesignVariantId; label: string; sub: string }> = [
    { id: 'A_premium_cartoon', label: 'Tasarım A · Premium Cartoon', sub: 'Dengeli uzun metraj 2D çizgi film estetiği' },
    { id: 'B_expressive_cartoon', label: 'Tasarım B · Expressive Cartoon', sub: 'Güçlü mimikler ve dinamik karakter oyunculuğu' },
    { id: 'C_hand_drawn', label: 'Tasarım C · Hand-Drawn Premium', sub: 'Organik el çizimi çizgiler ve detaylı gölgelendirme' },
  ];

  const width = 1760;
  const height = 620;
  const topOffset = 68;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#FFFFFF" />
  <text x="24" y="34" font-family="sans-serif" font-size="18" font-weight="700" fill="#102C3A">LAB_CAT_01 — Eski V1 vs Yeni Premium 2D Tasarım Alternatifleri (A / B / C)</text>
  <text x="24" y="54" font-family="sans-serif" font-size="12" fill="#536C79">Tamamı %100 2D, aynı 420×520 ölçekte ve y=476 zemin çizgisinde hizalı.</text>

  <line x1="24" y1="${topOffset + 476}" x2="${width - 24}" y2="${topOffset + 476}" stroke="#167D83" stroke-opacity="0.4" stroke-dasharray="6 4" />

  <rect x="24" y="${topOffset}" width="416" height="520" rx="12" fill="#FEF2F2" fill-opacity="0.45" stroke="#D95B55" stroke-opacity="0.35" />
  ${embedSvgInCompositeGroup(oldSvg, 'cmp_old', 24, topOffset, 1)}
  <text x="232" y="${topOffset + 506}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#B91C1C">Eski LAB_CAT_01 (V1.0)</text>
  <text x="232" y="${topOffset + 536}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#536C79">Sabit kontur · Gri gölge · İlkel pati/göz</text>

  ${variants
    .map((v, idx) => {
      const x = 24 + (idx + 1) * 432;
      const vSvg = generateLabCatV2Svg({
        variantId: v.id,
        expression: 'neutral',
        customizations,
      });
      return `
      <rect x="${x}" y="${topOffset}" width="416" height="520" rx="12" fill="#F8FAFB" stroke="#167D83" stroke-opacity="0.35" />
      ${embedSvgInCompositeGroup(vSvg, `cmp_${v.id}`, x, topOffset, 1)}
      <text x="${x + 208}" y="${topOffset + 506}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#102C3A">${v.label}</text>
      <text x="${x + 208}" y="${topOffset + 536}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#536C79">${v.sub}</text>`;
    })
    .join('\n')}
</svg>`;
}

export function getLabCatDesignVariantMetadata(id: LabCatDesignVariantId) {
  return LAB_CAT_DESIGN_VARIANTS.find((v) => v.id === id) ?? LAB_CAT_DESIGN_VARIANTS[0];
}
