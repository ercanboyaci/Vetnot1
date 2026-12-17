import { Resvg } from '@resvg/resvg-js';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildCatExpressionsCompositeSvg,
  buildCatTurnaroundCompositeSvg,
  buildExistingCatRigExport,
  buildLabCat4WayComparisonSvg,
  buildScaleComparisonCompositeSvg,
  embedSvgInCompositeGroup,
} from '../src/characters/auditExportBuilder.ts';
import { generateLibraryCharacterSvg } from '../src/characters/characterLibrary.ts';
import { generateLabCatSvg } from '../src/characters/labCat01.ts';
import { generateLabCatV2Svg } from '../src/characters/v2/labCatV2Designs.ts';
import { evaluateMotionPose, getMotionSpec } from '../src/motion/catMotionEngine.ts';
import { generateRiggedCatSvg, solveCatRig } from '../src/rig/catRigEngine.ts';

const EXPORT_DIR = path.resolve(process.cwd(), 'exports/character_visual_audit');

interface ExportManifestEntry {
  key: string;
  itemNumber: string;
  labelTr: string;
  format: 'SVG' | 'PNG' | 'JSON' | 'MP4' | 'JPG';
  fileName: string;
  publicUrl: string;
  bytes: number;
  widthPx?: number;
  heightPx?: number;
}

function renderSvgToPngBuffer(
  svg: string,
  widthPx: number,
  background?: string
): { buffer: Buffer; width: number; height: number } {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: widthPx },
    background,
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'DejaVu Sans',
    },
  });
  const rendered = resvg.render();
  return {
    buffer: rendered.asPng(),
    width: rendered.width,
    height: rendered.height,
  };
}

function writeAssetPair(
  entries: ExportManifestEntry[],
  opts: {
    key: string;
    itemNumber: string;
    labelTr: string;
    baseName: string;
    svg: string;
    pngWidthPx: number;
    pngBackground?: string;
  }
) {
  const svgFile = `${opts.baseName}.svg`;
  const svgPath = path.join(EXPORT_DIR, svgFile);
  fs.writeFileSync(svgPath, opts.svg, 'utf8');
  entries.push({
    key: `${opts.key}_svg`,
    itemNumber: opts.itemNumber,
    labelTr: `${opts.labelTr} (SVG)`,
    format: 'SVG',
    fileName: svgFile,
    publicUrl: `/exports/character_visual_audit/${svgFile}`,
    bytes: fs.statSync(svgPath).size,
  });

  const png = renderSvgToPngBuffer(opts.svg, opts.pngWidthPx, opts.pngBackground);
  const pngFile = `${opts.baseName}_${png.width}x${png.height}.png`;
  const pngPath = path.join(EXPORT_DIR, pngFile);
  fs.writeFileSync(pngPath, png.buffer);
  entries.push({
    key: `${opts.key}_png`,
    itemNumber: opts.itemNumber,
    labelTr: `${opts.labelTr} (${png.width}×${png.height} PNG)`,
    format: 'PNG',
    fileName: pngFile,
    publicUrl: `/exports/character_visual_audit/${pngFile}`,
    bytes: fs.statSync(pngPath).size,
    widthPx: png.width,
    heightPx: png.height,
  });
}

function buildWalkVideoFrameSvg(
  frameIdx: number,
  totalFrames: number,
  timeSec: number,
  riggedCatSvg: string,
  groundScrollPx: number,
  pawStates: { nearFront: string; farFront: string; nearHind: string; farHind: string }
): string {
  const dashOffset = (groundScrollPx % 48).toFixed(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 1040" width="840" height="1040">
  <rect width="840" height="1040" fill="#F8FAFB" />
  <rect x="40" y="36" width="760" height="68" rx="12" fill="#FFFFFF" stroke="#102C3A" stroke-opacity="0.12" />
  <text x="64" y="66" font-family="sans-serif" font-size="22" font-weight="700" fill="#102C3A">LAB_CAT_01 (Mevcut V1) — Yürüyüş Animasyonu</text>
  <text x="64" y="90" font-family="monospace" font-size="14" fill="#536C79">Kare ${String(frameIdx + 1).padStart(2, '0')}/${totalFrames} · ${timeSec.toFixed(2)} sn · 30 FPS · Ön:${pawStates.nearFront} / Arka:${pawStates.nearHind}</text>

  <!-- Floor plane and deterministic ground scroll markers -->
  <rect x="40" y="130" width="760" height="860" rx="16" fill="#FFFFFF" stroke="#102C3A" stroke-opacity="0.12" />
  <line x1="80" y1="884" x2="760" y2="884" stroke="#167D83" stroke-width="3" stroke-dasharray="24 24" stroke-dashoffset="${dashOffset}" />

  ${embedSvgInCompositeGroup(riggedCatSvg, `walk_f${frameIdx}`, 76, 118, 1.62)}

  <text x="420" y="960" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#536C79">Kaynak: catMotionEngine.ts (walk) + catRigEngine.ts (2-Kemikli IK)</text>
</svg>`;
}

async function main() {
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
  const entries: ExportManifestEntry[] = [];

  // 1. LAB_CAT_01 high-res PNG & SVG
  writeAssetPair(entries, {
    key: 'lab_cat_01',
    itemNumber: '1',
    labelTr: 'LAB_CAT_01 (Mevcut V1 · 3/4 Görünüm)',
    baseName: 'LAB_CAT_01_v1',
    svg: generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' }),
    pngWidthPx: 1680,
  });

  // 2. LAB_OWNER_FEMALE_01 high-res PNG & SVG
  writeAssetPair(entries, {
    key: 'lab_owner_female_01',
    itemNumber: '2',
    labelTr: 'LAB_OWNER_FEMALE_01 (Mevcut V1 · Elif)',
    baseName: 'LAB_OWNER_FEMALE_01_v1',
    svg: generateLibraryCharacterSvg('LAB_OWNER_FEMALE_01', { expression: 'neutral' }),
    pngWidthPx: 1680,
  });

  // 3. LAB_VET_FEMALE_01 high-res PNG & SVG
  writeAssetPair(entries, {
    key: 'lab_vet_female_01',
    itemNumber: '3',
    labelTr: 'LAB_VET_FEMALE_01 (Mevcut V1 · Dr. Zeynep)',
    baseName: 'LAB_VET_FEMALE_01_v1',
    svg: generateLibraryCharacterSvg('LAB_VET_FEMALE_01', { expression: 'neutral' }),
    pngWidthPx: 1680,
  });

  // 4. Same-scale comparative sheet
  writeAssetPair(entries, {
    key: 'scale_comparison',
    itemNumber: '4',
    labelTr: 'Karakterler Aynı Ölçekte Karşılaştırma Görseli',
    baseName: 'character_scale_comparison',
    svg: buildScaleComparisonCompositeSvg(),
    pngWidthPx: 2760,
    pngBackground: '#FFFFFF',
  });

  // 5. LAB_CAT_01 4 angles turnaround sheet
  writeAssetPair(entries, {
    key: 'cat_turnaround',
    itemNumber: '5',
    labelTr: 'LAB_CAT_01 4 Açı Turnaround Görseli',
    baseName: 'LAB_CAT_01_turnaround_4_angles',
    svg: buildCatTurnaroundCompositeSvg(),
    pngWidthPx: 2640,
    pngBackground: '#FFFFFF',
  });

  // 6. LAB_CAT_01 12 facial expressions comparison sheet
  writeAssetPair(entries, {
    key: 'cat_expressions',
    itemNumber: '6',
    labelTr: 'LAB_CAT_01 12 Yüz İfadesi Karşılaştırma Görseli',
    baseName: 'LAB_CAT_01_12_expressions',
    svg: buildCatExpressionsCompositeSvg(),
    pngWidthPx: 2640,
    pngBackground: '#FFFFFF',
  });

  // 7. Existing Rig export (LAB_CAT_01 only)
  const rigExport = buildExistingCatRigExport();
  writeAssetPair(entries, {
    key: 'cat_rig_skeleton',
    itemNumber: '7',
    labelTr: 'LAB_CAT_01 Mevcut İskelet & IK Rigi',
    baseName: 'LAB_CAT_01_existing_rig_skeleton',
    svg: rigExport.rigSkeletonSvg,
    pngWidthPx: 1680,
  });
  const rigJsonName = 'LAB_CAT_01_existing_rig_spec.json';
  const rigJsonPath = path.join(EXPORT_DIR, rigJsonName);
  fs.writeFileSync(rigJsonPath, JSON.stringify(rigExport.rigSpecJson, null, 2), 'utf8');
  entries.push({
    key: 'cat_rig_json',
    itemNumber: '7',
    labelTr: 'LAB_CAT_01 Mevcut Rig Teknik Spesifikasyonu (JSON)',
    format: 'JSON',
    fileName: rigJsonName,
    publicUrl: `/exports/character_visual_audit/${rigJsonName}`,
    bytes: fs.statSync(rigJsonPath).size,
  });

  // 8. Existing Walk Animation MP4 (real ffmpeg H.264 render of catMotionEngine walk)
  const walkSpec = getMotionSpec('walk');
  const fps = 30;
  const totalFrames = Math.round(walkSpec.cycleDurationSec * 2 * fps); // 2 complete cycles (2.4s = 72 frames)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vetshort-walk-'));
  const walkFramesTelemetry: Array<{
    frame: number;
    timeSec: number;
    pawStates: unknown;
    frontIk: unknown;
    hindIk: unknown;
  }> = [];

  try {
    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      const evalRes = evaluateMotionPose('walk', t);
      const solved = solveCatRig(evalRes.pose);
      walkFramesTelemetry.push({
        frame: f,
        timeSec: Number(t.toFixed(4)),
        pawStates: evalRes.pawStates,
        frontIk: solved.frontIk,
        hindIk: solved.hindIk,
      });

      const catSvg = generateRiggedCatSvg(solved, {
        showSkeleton: false,
        showCelShading: true,
        showOutlines: true,
      });
      const frameSvg = buildWalkVideoFrameSvg(
        f,
        totalFrames,
        t,
        catSvg,
        evalRes.pose.groundScrollPx ?? 0,
        evalRes.pawStates
      );
      const { buffer } = renderSvgToPngBuffer(frameSvg, 840, '#F8FAFB');
      fs.writeFileSync(
        path.join(tmpDir, `frame_${String(f).padStart(4, '0')}.png`),
        buffer
      );
    }

    const mp4Name = 'LAB_CAT_01_walk_cycle.mp4';
    const mp4Path = path.join(EXPORT_DIR, mp4Name);
    execFileSync(
      '/usr/bin/ffmpeg',
      [
        '-y',
        '-framerate',
        String(fps),
        '-i',
        path.join(tmpDir, 'frame_%04d.png'),
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '19',
        '-movflags',
        '+faststart',
        mp4Path,
      ],
      { stdio: 'pipe' }
    );
    entries.push({
      key: 'cat_walk_mp4',
      itemNumber: '8',
      labelTr: `LAB_CAT_01 Mevcut Yürüyüş Animasyonu (${totalFrames} Kare · 30 FPS H.264 MP4)`,
      format: 'MP4',
      fileName: mp4Name,
      publicUrl: `/exports/character_visual_audit/${mp4Name}`,
      bytes: fs.statSync(mp4Path).size,
      widthPx: 840,
      heightPx: 1040,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const walkJsonName = 'LAB_CAT_01_walk_frames_30fps.json';
  const walkJsonPath = path.join(EXPORT_DIR, walkJsonName);
  fs.writeFileSync(
    walkJsonPath,
    JSON.stringify({ characterId: 'LAB_CAT_01', motionId: 'walk', fps, totalFrames, frames: walkFramesTelemetry }, null, 2),
    'utf8'
  );
  entries.push({
    key: 'cat_walk_json',
    itemNumber: '8',
    labelTr: 'LAB_CAT_01 Yürüyüş Kare Verisi (JSON)',
    format: 'JSON',
    fileName: walkJsonName,
    publicUrl: `/exports/character_visual_audit/${walkJsonName}`,
    bytes: fs.statSync(walkJsonPath).size,
  });

  // 9. Three new Premium 2D design alternatives (A, B, C) + 4-way comparison
  writeAssetPair(entries, {
    key: 'design_a',
    itemNumber: '9A',
    labelTr: 'Tasarım A · Premium Cartoon',
    baseName: 'LAB_CAT_01_design_A_premium_cartoon',
    svg: generateLabCatV2Svg({ variantId: 'A_premium_cartoon', expression: 'neutral' }),
    pngWidthPx: 1680,
  });
  writeAssetPair(entries, {
    key: 'design_b',
    itemNumber: '9B',
    labelTr: 'Tasarım B · Expressive Cartoon',
    baseName: 'LAB_CAT_01_design_B_expressive_cartoon',
    svg: generateLabCatV2Svg({ variantId: 'B_expressive_cartoon', expression: 'neutral' }),
    pngWidthPx: 1680,
  });
  writeAssetPair(entries, {
    key: 'design_c',
    itemNumber: '9C',
    labelTr: 'Tasarım C · Hand-Drawn Premium',
    baseName: 'LAB_CAT_01_design_C_hand_drawn',
    svg: generateLabCatV2Svg({ variantId: 'C_hand_drawn', expression: 'neutral' }),
    pngWidthPx: 1680,
  });
  writeAssetPair(entries, {
    key: 'comparison_4way',
    itemNumber: '9',
    labelTr: 'Eski V1 vs Tasarım A / B / C Karşılaştırma Görseli',
    baseName: 'LAB_CAT_01_4way_comparison',
    svg: buildLabCat4WayComparisonSvg(),
    pngWidthPx: 2640,
    pngBackground: '#FFFFFF',
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    exportDir: 'exports/character_visual_audit',
    zeroCostPolicyEnforced: true,
    masterTimelinePreserved: true,
    files: entries,
    honestAssetInventory: {
      existingRigs: [
        {
          characterId: 'LAB_CAT_01',
          exists: true,
          source: 'src/rig/catRigEngine.ts',
          noteTr: '2-kemikli analitik IK + 5-eklemli kuyruk + kulak/yüz rigi mevcut ve dışa aktarıldı.',
        },
        {
          characterId: 'LAB_OWNER_FEMALE_01',
          exists: false,
          source: null,
          noteTr: 'Mevcut değil — yalnızca tek pozlu statik SVG mevcuttur, rig dosyası henüz oluşturulmamıştır.',
        },
        {
          characterId: 'LAB_VET_FEMALE_01',
          exists: false,
          source: null,
          noteTr: 'Mevcut değil — yalnızca tek pozlu statik SVG mevcuttur, rig dosyası henüz oluşturulmamıştır.',
        },
      ],
      existingSpriteAtlases: {
        v1SpriteAtlasExists: false,
        noteTr:
          'Mevcut V1 karakterler için ayrıştırılmış PNG Sprite Atlas dosyası yoktur; yalnızca SVG içi <g id="layer_*"> katmanları mevcuttur. V1.2 LAB_CAT_01 için 8-parçalı Hibrit Sprite Atlas önizleme üreticisi mevcuttur.',
      },
      existingWalkAnimationMp4: {
        exists: true,
        source: 'src/motion/catMotionEngine.ts + src/rig/catRigEngine.ts',
        noteTr: 'Mevcut V1 LAB_CAT_01 yürüyüş döngüsü gerçek 30 FPS H.264 MP4 olarak dışa aktarıldı.',
      },
    },
  };

  fs.writeFileSync(
    path.join(EXPORT_DIR, 'AUDIT_EXPORT_MANIFEST.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  console.log(`Generated ${entries.length} real visual audit files in ${EXPORT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
