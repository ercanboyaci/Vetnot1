import JSZip from 'jszip';
import type {
  CatViewAngle,
  CharacterAnimationJson,
  CharacterExpressionAsset,
  CharacterIdentityLockRecord,
  CharacterPackageV13,
  CharacterRigJson,
  CharacterSpriteAtlasFrame,
  CharacterSpriteAtlasJson,
  CharacterSpritePart,
  CharacterViewAsset,
  FacialExpressionId,
  PaletteToken,
} from '../../shared/studioTypes.ts';

const V13_DB_NAME = 'vetshort_lab_v13_db';
const V13_DB_VERSION = 1;
const STORE_PACKAGES = 'character_packages';
const STORE_IDENTITY_LOCKS = 'identity_locks';

interface AssetManifestRaw {
  characterId: string;
  version: string;
  sourceReference: string;
  views: Record<CatViewAngle, { fileName: string; width: number; height: number }>;
  expressions: Array<{
    id: string;
    labelTr: string;
    fileName: string;
    width: number;
    height: number;
  }>;
  parts: Array<{
    id: string;
    labelTr: string;
    fileName: string;
    width: number;
    height: number;
  }>;
  palette: PaletteToken[];
}

const EXPRESSION_TO_CORE_MAP: Record<string, FacialExpressionId> = {
  happy: 'happy',
  curious: 'curious',
  surprised: 'surprised',
  excited: 'excited',
  sad: 'sad',
  angry: 'angry',
  sleepy: 'sleepy',
  relaxed: 'relaxed',
  scared: 'scared',
  playful: 'happy',
  worried: 'worried',
  affectionate: 'relaxed',
};

const VIEW_LABELS_TR: Record<CatViewAngle, string> = {
  front: 'Ön Görünüm',
  three_quarter: '3/4 Görünüm',
  side: 'Yan Profil',
  back: 'Arka Görünüm',
};

// Default assembly positions & bone bindings relative to root (420x520 rig space)
const DEFAULT_PART_LAYOUT: Record<
  string,
  {
    boneId: string;
    zIndex: number;
    visible: boolean;
    pivotX: number;
    pivotY: number;
    jointX: number;
    jointY: number;
    offsetX: number;
    offsetY: number;
    scale: number;
    meshSubdivisionsX: number;
    meshSubdivisionsY: number;
  }
> = {
  tail: {
    boneId: 'tail_base',
    zIndex: 1,
    visible: true,
    pivotX: 0.78,
    pivotY: 0.86,
    jointX: 0.78,
    jointY: 0.86,
    offsetX: -66,
    offsetY: 48,
    scale: 1,
    meshSubdivisionsX: 10,
    meshSubdivisionsY: 4,
  },
  leg_hind_far: {
    boneId: 'hind_far',
    zIndex: 2,
    visible: true,
    pivotX: 0.45,
    pivotY: 0.16,
    jointX: 0.45,
    jointY: 0.16,
    offsetX: -28,
    offsetY: 34,
    scale: 0.96,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
  leg_front_far: {
    boneId: 'front_far',
    zIndex: 3,
    visible: true,
    pivotX: 0.48,
    pivotY: 0.12,
    jointX: 0.48,
    jointY: 0.12,
    offsetX: 60,
    offsetY: 36,
    scale: 0.96,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
  torso: {
    boneId: 'torso',
    zIndex: 4,
    visible: true,
    pivotX: 0.50,
    pivotY: 0.62,
    jointX: 0.50,
    jointY: 0.25,
    offsetX: 0,
    offsetY: 22,
    scale: 1,
    meshSubdivisionsX: 8,
    meshSubdivisionsY: 6,
  },
  leg_hind_near: {
    boneId: 'hind_near',
    zIndex: 5,
    visible: true,
    pivotX: 0.45,
    pivotY: 0.16,
    jointX: 0.45,
    jointY: 0.16,
    offsetX: -20,
    offsetY: 38,
    scale: 1,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
  leg_front_near: {
    boneId: 'front_near',
    zIndex: 6,
    visible: true,
    pivotX: 0.48,
    pivotY: 0.12,
    jointX: 0.48,
    jointY: 0.12,
    offsetX: 52,
    offsetY: 40,
    scale: 1,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
  collar_tag: {
    boneId: 'neck',
    zIndex: 7,
    visible: false, // embedded on side/front head already; toggleable in Sprite Editor
    pivotX: 0.50,
    pivotY: 0.35,
    jointX: 0.50,
    jointY: 0.35,
    offsetX: 44,
    offsetY: -22,
    scale: 0.65,
    meshSubdivisionsX: 2,
    meshSubdivisionsY: 2,
  },
  head_side: {
    boneId: 'head',
    zIndex: 8,
    visible: true,
    pivotX: 0.42,
    pivotY: 0.80,
    jointX: 0.42,
    jointY: 0.80,
    offsetX: 56,
    offsetY: -20,
    scale: 1,
    meshSubdivisionsX: 6,
    meshSubdivisionsY: 6,
  },
  head_three_quarter: {
    boneId: 'head',
    zIndex: 9,
    visible: false,
    pivotX: 0.45,
    pivotY: 0.84,
    jointX: 0.45,
    jointY: 0.84,
    offsetX: 46,
    offsetY: -26,
    scale: 0.92,
    meshSubdivisionsX: 6,
    meshSubdivisionsY: 6,
  },
  head_front: {
    boneId: 'head',
    zIndex: 10,
    visible: false,
    pivotX: 0.50,
    pivotY: 0.86,
    jointX: 0.50,
    jointY: 0.86,
    offsetX: 44,
    offsetY: -28,
    scale: 0.9,
    meshSubdivisionsX: 6,
    meshSubdivisionsY: 6,
  },
  ear_left: {
    boneId: 'ear_left',
    zIndex: 11,
    visible: false, // used when front head / ear rig overlay active
    pivotX: 0.62,
    pivotY: 0.90,
    jointX: 0.62,
    jointY: 0.90,
    offsetX: -18,
    offsetY: -124,
    scale: 0.88,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
  ear_right: {
    boneId: 'ear_right',
    zIndex: 12,
    visible: false,
    pivotX: 0.38,
    pivotY: 0.90,
    jointX: 0.38,
    jointY: 0.90,
    offsetX: 96,
    offsetY: -124,
    scale: 0.88,
    meshSubdivisionsX: 4,
    meshSubdivisionsY: 4,
  },
};

export function createDefaultLabCatRigJson(): CharacterRigJson {
  return {
    version: 'V1.3-RIG',
    characterId: 'LAB_CAT_01',
    renderer: 'pixi-webgl2-mesh',
    bones: [
      { id: 'root', labelTr: 'Kök (Zemin)', parentId: null, partId: null, restAngleDeg: 0, lengthPx: 0, minDeg: -15, maxDeg: 15 },
      { id: 'pelvis', labelTr: 'Kalça / Pelvis', parentId: 'root', partId: null, restAngleDeg: 0, lengthPx: 42, minDeg: -22, maxDeg: 22 },
      { id: 'torso', labelTr: 'Gövde & Göğüs Kafesi', parentId: 'pelvis', partId: 'torso', restAngleDeg: 0, lengthPx: 92, minDeg: -18, maxDeg: 18, meshDeformMode: 'breathing_torso' },
      { id: 'neck', labelTr: 'Boyun & Tasma', parentId: 'torso', partId: 'collar_tag', restAngleDeg: 0, lengthPx: 28, minDeg: -20, maxDeg: 20 },
      { id: 'head', labelTr: 'Baş & Yüz', parentId: 'neck', partId: 'head_side', restAngleDeg: 0, lengthPx: 96, minDeg: -28, maxDeg: 28 },
      { id: 'ear_left', labelTr: 'Sol Kulak', parentId: 'head', partId: 'ear_left', restAngleDeg: 0, lengthPx: 38, minDeg: -25, maxDeg: 25 },
      { id: 'ear_right', labelTr: 'Sağ Kulak', parentId: 'head', partId: 'ear_right', restAngleDeg: 0, lengthPx: 38, minDeg: -25, maxDeg: 25 },
      { id: 'tail_base', labelTr: 'Kuyruk Kökü (Mesh)', parentId: 'pelvis', partId: 'tail', restAngleDeg: 0, lengthPx: 140, minDeg: -38, maxDeg: 38, meshDeformMode: 'tail_wave' },
      { id: 'front_near', labelTr: 'Ön Bacak (Yakın IK)', parentId: 'torso', partId: 'leg_front_near', restAngleDeg: 0, lengthPx: 88, minDeg: -42, maxDeg: 42, ikChainId: 'front_near' },
      { id: 'front_far', labelTr: 'Ön Bacak (Uzak IK)', parentId: 'torso', partId: 'leg_front_far', restAngleDeg: 0, lengthPx: 88, minDeg: -42, maxDeg: 42, ikChainId: 'front_far' },
      { id: 'hind_near', labelTr: 'Arka Bacak (Yakın IK)', parentId: 'pelvis', partId: 'leg_hind_near', restAngleDeg: 0, lengthPx: 92, minDeg: -42, maxDeg: 42, ikChainId: 'hind_near' },
      { id: 'hind_far', labelTr: 'Arka Bacak (Uzak IK)', parentId: 'pelvis', partId: 'leg_hind_far', restAngleDeg: 0, lengthPx: 92, minDeg: -42, maxDeg: 42, ikChainId: 'hind_far' },
    ],
    ikChains: {
      frontUpperLenPx: 46,
      frontLowerLenPx: 44,
      hindUpperLenPx: 48,
      hindLowerLenPx: 46,
      groundY: 432,
      seamlessJointBlendPx: 10,
    },
    facialRig: {
      activeExpressionId: 'neutral',
      // Coordinates normalized to head_side (approx 224x244)
      eyeSocketLeftNorm: { x: 0.67, y: 0.44, rx: 0.105, ry: 0.088 },
      eyeSocketRightNorm: { x: 0.67, y: 0.44, rx: 0.105, ry: 0.088 },
      eyelidColorHex: '#F29438',
      lashInkHex: '#362216',
      autoBlinkIntervalSec: 3.4,
      eyeTrackMaxOffsetPx: 5.5,
    },
    secondaryMotion: {
      tailSegments: 10,
      tailWaveAmplitudePx: 14,
      tailWaveFrequencyHz: 1.4,
      earTwitchDamping: 0.72,
      followThroughLagSec: 0.14,
    },
  };
}

export function createDefaultLabCatAnimationJson(): CharacterAnimationJson {
  return {
    version: 'V1.3-ANIM',
    characterId: 'LAB_CAT_01',
    clips: {
      breathe: {
        id: 'breathe',
        labelTr: 'Nefes Alma Döngüsü',
        durationSec: 2.4,
        fps: 30,
        loop: true,
        breathAmplitudePx: 4.5,
        blinkEnabled: true,
        eyeTrackSweep: false,
        tailWaveDeg: 5,
        earTwitchDeg: 2,
        walkStridePx: 0,
        walkLiftPx: 0,
      },
      blink_eye_track: {
        id: 'blink_eye_track',
        labelTr: 'Göz Kırpma & Göz Takibi',
        durationSec: 2.8,
        fps: 30,
        loop: true,
        breathAmplitudePx: 2.5,
        blinkEnabled: true,
        eyeTrackSweep: true,
        tailWaveDeg: 4,
        earTwitchDeg: 4,
        walkStridePx: 0,
        walkLiftPx: 0,
      },
      tail_wag: {
        id: 'tail_wag',
        labelTr: 'Kuyruk Sallama & İkincil Hareket',
        durationSec: 1.8,
        fps: 30,
        loop: true,
        breathAmplitudePx: 3.0,
        blinkEnabled: true,
        eyeTrackSweep: false,
        tailWaveDeg: 18,
        earTwitchDeg: 7,
        walkStridePx: 0,
        walkLiftPx: 0,
      },
      walk: {
        id: 'walk',
        labelTr: 'Yürüme Döngüsü (4 Bacak IK)',
        durationSec: 1.2,
        fps: 30,
        loop: true,
        breathAmplitudePx: 2.2,
        blinkEnabled: true,
        eyeTrackSweep: false,
        tailWaveDeg: 11,
        earTwitchDeg: 5,
        walkStridePx: 28,
        walkLiftPx: 14,
      },
      full_cycle: {
        id: 'full_cycle',
        labelTr: 'Tam Canlı Performans',
        durationSec: 4.0,
        fps: 30,
        loop: true,
        breathAmplitudePx: 4.0,
        blinkEnabled: true,
        eyeTrackSweep: true,
        tailWaveDeg: 14,
        earTwitchDeg: 6,
        walkStridePx: 22,
        walkLiftPx: 12,
      },
    },
  };
}

export async function loadDefaultLabCatV13Package(): Promise<CharacterPackageV13> {
  const res = await fetch('/assets/v13/lab_cat_01/asset_manifest.json');
  if (!res.ok) {
    throw new Error('LAB_CAT_01 V1.3 varlık manifesti yüklenemedi.');
  }
  const raw = (await res.json()) as AssetManifestRaw;

  const views = {} as Record<CatViewAngle, CharacterViewAsset>;
  (['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]).forEach((angle) => {
    const meta = raw.views[angle];
    views[angle] = {
      angle,
      labelTr: VIEW_LABELS_TR[angle],
      imageUrl: `/assets/v13/lab_cat_01/views/${meta.fileName}`,
      width: meta.width,
      height: meta.height,
    };
  });

  const expressions: CharacterExpressionAsset[] = raw.expressions.map((e) => ({
    id: e.id,
    labelTr: e.labelTr,
    mappedExpressionId: EXPRESSION_TO_CORE_MAP[e.id] ?? 'neutral',
    imageUrl: `/assets/v13/lab_cat_01/expressions/${e.fileName}`,
    width: e.width,
    height: e.height,
  }));

  const parts: CharacterSpritePart[] = raw.parts.map((p, index) => {
    const layout = DEFAULT_PART_LAYOUT[p.id] ?? {
      boneId: 'torso',
      zIndex: index + 1,
      visible: true,
      pivotX: 0.5,
      pivotY: 0.5,
      jointX: 0.5,
      jointY: 0.5,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      meshSubdivisionsX: 4,
      meshSubdivisionsY: 4,
    };
    return {
      id: p.id,
      labelTr: p.labelTr,
      boneId: layout.boneId,
      imageUrl: `/assets/v13/lab_cat_01/parts/${p.fileName}`,
      width: p.width,
      height: p.height,
      visible: layout.visible,
      zIndex: layout.zIndex,
      pivotX: layout.pivotX,
      pivotY: layout.pivotY,
      jointX: layout.jointX,
      jointY: layout.jointY,
      offsetX: layout.offsetX,
      offsetY: layout.offsetY,
      scale: layout.scale,
      rotationDeg: 0,
      meshSubdivisionsX: layout.meshSubdivisionsX,
      meshSubdivisionsY: layout.meshSubdivisionsY,
      blendSeamlessOverlapPx: 8,
      maskTolerance: 24,
      maskFeatherPx: 1,
    };
  });

  const atlasMetaRes = await fetch('/assets/v13/lab_cat_01/sprite_atlas.json');
  const spriteAtlasJson = (await atlasMetaRes.json()) as CharacterSpriteAtlasJson;

  return {
    id: 'LAB_CAT_01',
    version: 'V1.3-REF',
    nameTr: 'LAB_CAT_01 · Turuncu Tekir Kedi',
    speciesTr: 'Kedi (Turuncu Tekir)',
    sourceFileName: '554da636-d010-4017-ab37-d13c5c3b5434_ff9bb7f0.png',
    sourceFormat: 'png',
    referenceSheetUrl: '/assets/v13/lab_cat_01/reference_sheet.png',
    referenceWidth: 1536,
    referenceHeight: 1024,
    views,
    expressions,
    parts,
    spriteAtlasUrl: '/assets/v13/lab_cat_01/sprite_atlas.png',
    spriteAtlasJson,
    palette: raw.palette,
    rigJson: createDefaultLabCatRigJson(),
    animationJson: createDefaultLabCatAnimationJson(),
    identityLocked: false,
    updatedAt: new Date().toISOString(),
  };
}

// === IMAGE & CANVAS2D HELPERS ===

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Görsel yüklenemedi: ${src.slice(0, 80)}`));
    img.src = src;
  });
}

export async function packPartsIntoAtlas(
  characterId: string,
  version: string,
  parts: CharacterSpritePart[]
): Promise<{ spriteAtlasUrl: string; spriteAtlasJson: CharacterSpriteAtlasJson }> {
  const ordered = [...parts].sort((a, b) => a.zIndex - b.zIndex);
  const loaded = await Promise.all(
    ordered.map(async (part) => ({
      part,
      img: await loadHtmlImage(part.imageUrl),
    }))
  );

  const padding = 12;
  const cols = 4;
  const rowsCount = Math.max(1, Math.ceil(loaded.length / cols));
  const colWidths = new Array(cols).fill(0);
  const rowHeights = new Array(rowsCount).fill(0);

  loaded.forEach(({ img }, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    colWidths[col] = Math.max(colWidths[col], img.naturalWidth || img.width);
    rowHeights[row] = Math.max(rowHeights[row], img.naturalHeight || img.height);
  });

  const totalW = Math.max(256, colWidths.reduce((s, w) => s + w, 0) + padding * (cols + 1));
  const totalH = Math.max(256, rowHeights.reduce((s, h) => s + h, 0) + padding * (rowsCount + 1));

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas2D bağlamı oluşturulamadı.');
  }
  ctx.clearRect(0, 0, totalW, totalH);

  const frames: Record<string, CharacterSpriteAtlasFrame> = {};
  let curY = padding;
  for (let row = 0; row < rowsCount; row++) {
    let curX = padding;
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      if (idx < loaded.length) {
        const { part, img } = loaded[idx];
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        ctx.drawImage(img, curX, curY, w, h);
        frames[part.id] = {
          labelTr: part.labelTr,
          fileName: `part_${part.id}.png`,
          x: curX,
          y: curY,
          w,
          h,
        };
      }
      curX += colWidths[col] + padding;
    }
    curY += rowHeights[row] + padding;
  }

  return {
    spriteAtlasUrl: canvas.toDataURL('image/png'),
    spriteAtlasJson: {
      characterId,
      version,
      atlasWidth: totalW,
      atlasHeight: totalH,
      frames,
    },
  };
}

export async function extractPaletteFromImageUrl(imageUrl: string): Promise<PaletteToken[]> {
  const img = await loadHtmlImage(imageUrl);
  const w = Math.min(240, img.naturalWidth || img.width);
  const h = Math.min(240, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i < data.length; i += 8) {
    if (data[i + 3] < 200) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r > 246 && g > 246 && b > 246) continue;
    const key = `${Math.floor(r / 32)}_${Math.floor(g / 32)}_${Math.floor(b / 32)}`;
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

  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 7)
    .map((b, idx) => {
      const hex =
        '#' +
        [b.r / b.count, b.g / b.count, b.b / b.count]
          .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
      return {
        id: `sampled_${idx + 1}`,
        nameTr: `Örneklenen Renk #${idx + 1}`,
        hex,
        usageTr: 'Referans piksel kümesinden otomatik çıkarıldı',
      };
    });
}

export async function readUploadedReferenceAsset(file: File): Promise<{
  format: 'png' | 'webp' | 'svg';
  dataUrl: string;
  width: number;
  height: number;
  palette: PaletteToken[];
}> {
  const nameLower = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || nameLower.endsWith('.svg');
  const isWebp = file.type === 'image/webp' || nameLower.endsWith('.webp');
  const isPng = file.type === 'image/png' || nameLower.endsWith('.png');
  if (!isSvg && !isWebp && !isPng) {
    throw new Error('Yalnızca PNG, WebP veya SVG dosyaları yüklenebilir.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });

  const img = await loadHtmlImage(dataUrl);
  const width = img.naturalWidth || 1024;
  const height = img.naturalHeight || 1024;
  const palette = await extractPaletteFromImageUrl(dataUrl);

  return {
    format: isSvg ? 'svg' : isWebp ? 'webp' : 'png',
    dataUrl,
    width,
    height,
    palette,
  };
}

// === INDEXEDDB PERSISTENCE ===

function openV13Db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Tarayıcı IndexedDB desteklemiyor.'));
      return;
    }
    const req = indexedDB.open(V13_DB_NAME, V13_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PACKAGES)) {
        db.createObjectStore(STORE_PACKAGES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_IDENTITY_LOCKS)) {
        db.createObjectStore(STORE_IDENTITY_LOCKS, { keyPath: 'characterId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('V1.3 IndexedDB açılamadı.'));
  });
}

export async function saveV13PackageToDb(pkg: CharacterPackageV13): Promise<void> {
  const db = await openV13Db();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PACKAGES, 'readwrite');
    tx.objectStore(STORE_PACKAGES).put(pkg);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Karakter paketi IndexedDB içine kaydedilemedi.'));
    };
  });
}

export async function loadV13PackageFromDb(id: string): Promise<CharacterPackageV13 | null> {
  const db = await openV13Db();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PACKAGES, 'readonly');
    const req = tx.objectStore(STORE_PACKAGES).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as CharacterPackageV13 | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Karakter paketi IndexedDB üzerinden okunamadı.'));
    };
  });
}

export async function saveV13IdentityLock(lock: CharacterIdentityLockRecord): Promise<void> {
  const db = await openV13Db();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IDENTITY_LOCKS, 'readwrite');
    tx.objectStore(STORE_IDENTITY_LOCKS).put(lock);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Kimlik kilidi kaydedilemedi.'));
    };
  });
}

export async function loadV13IdentityLock(
  characterId: string
): Promise<CharacterIdentityLockRecord | null> {
  const db = await openV13Db();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IDENTITY_LOCKS, 'readonly');
    const req = tx.objectStore(STORE_IDENTITY_LOCKS).get(characterId);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as CharacterIdentityLockRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Kimlik kilidi okunamadı.'));
    };
  });
}

// === ZIP EXPORT & IMPORT ===

async function urlToUint8Array(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Varlık okunamadı (${url})`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType: string): Promise<string> {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mimeType,
  });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('ZIP içindeki görsel okunamadı.'));
    reader.readAsDataURL(blob);
  });
}

export function triggerBlobSave(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
}

export async function exportCharacterPackageZip(pkg: CharacterPackageV13): Promise<Blob> {
  const zip = new JSZip();

  const refBytes = await urlToUint8Array(pkg.referenceSheetUrl);
  const refExt = pkg.sourceFormat === 'svg' ? 'svg' : pkg.sourceFormat === 'webp' ? 'webp' : 'png';
  zip.file(`reference/reference_sheet.${refExt}`, refBytes);

  for (const angle of ['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]) {
    const v = pkg.views[angle];
    zip.file(`views/view_${angle}.png`, await urlToUint8Array(v.imageUrl));
  }

  for (const expr of pkg.expressions) {
    zip.file(`expressions/expr_${expr.id}.png`, await urlToUint8Array(expr.imageUrl));
  }

  for (const part of pkg.parts) {
    zip.file(`parts/part_${part.id}.png`, await urlToUint8Array(part.imageUrl));
  }

  zip.file('sprite_atlas.png', await urlToUint8Array(pkg.spriteAtlasUrl));
  zip.file('sprite_atlas.json', JSON.stringify(pkg.spriteAtlasJson, null, 2));
  zip.file('palette.json', JSON.stringify(pkg.palette, null, 2));
  zip.file('rig.json', JSON.stringify(pkg.rigJson, null, 2));
  zip.file('animation.json', JSON.stringify(pkg.animationJson, null, 2));

  const metadataOnly: CharacterPackageV13 = {
    ...pkg,
    referenceSheetUrl: `reference/reference_sheet.${refExt}`,
    spriteAtlasUrl: 'sprite_atlas.png',
    views: {
      front: { ...pkg.views.front, imageUrl: 'views/view_front.png' },
      three_quarter: { ...pkg.views.three_quarter, imageUrl: 'views/view_three_quarter.png' },
      side: { ...pkg.views.side, imageUrl: 'views/view_side.png' },
      back: { ...pkg.views.back, imageUrl: 'views/view_back.png' },
    },
    expressions: pkg.expressions.map((e) => ({
      ...e,
      imageUrl: `expressions/expr_${e.id}.png`,
    })),
    parts: pkg.parts.map((p) => ({
      ...p,
      imageUrl: `parts/part_${p.id}.png`,
    })),
  };
  zip.file('package_manifest.json', JSON.stringify(metadataOnly, null, 2));

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function importCharacterPackageZip(file: File): Promise<CharacterPackageV13> {
  const zip = await JSZip.loadAsync(file);
  const manifestFile = zip.file('package_manifest.json');
  if (!manifestFile) {
    throw new Error('Geçersiz karakter ZIP paketi: package_manifest.json bulunamadı.');
  }
  const rawManifest = JSON.parse(await manifestFile.async('string')) as CharacterPackageV13;

  const readZipImage = async (relPath: string): Promise<string> => {
    const entry = zip.file(relPath);
    if (!entry) throw new Error(`ZIP içinde eksik dosya: ${relPath}`);
    const bytes = await entry.async('uint8array');
    const mime = relPath.endsWith('.svg')
      ? 'image/svg+xml'
      : relPath.endsWith('.webp')
      ? 'image/webp'
      : 'image/png';
    return uint8ArrayToDataUrl(bytes, mime);
  };

  const referenceSheetUrl = await readZipImage(rawManifest.referenceSheetUrl);
  const spriteAtlasUrl = await readZipImage(rawManifest.spriteAtlasUrl);

  const views = {} as Record<CatViewAngle, CharacterViewAsset>;
  for (const angle of ['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]) {
    const v = rawManifest.views[angle];
    views[angle] = {
      ...v,
      imageUrl: await readZipImage(v.imageUrl),
    };
  }

  const expressions: CharacterExpressionAsset[] = [];
  for (const expr of rawManifest.expressions) {
    expressions.push({
      ...expr,
      imageUrl: await readZipImage(expr.imageUrl),
    });
  }

  const parts: CharacterSpritePart[] = [];
  for (const part of rawManifest.parts) {
    parts.push({
      ...part,
      imageUrl: await readZipImage(part.imageUrl),
    });
  }

  const paletteFile = zip.file('palette.json');
  const rigFile = zip.file('rig.json');
  const animFile = zip.file('animation.json');
  const atlasJsonFile = zip.file('sprite_atlas.json');

  return {
    ...rawManifest,
    referenceSheetUrl,
    spriteAtlasUrl,
    views,
    expressions,
    parts,
    palette: paletteFile ? (JSON.parse(await paletteFile.async('string')) as PaletteToken[]) : rawManifest.palette,
    rigJson: rigFile ? (JSON.parse(await rigFile.async('string')) as CharacterRigJson) : rawManifest.rigJson,
    animationJson: animFile
      ? (JSON.parse(await animFile.async('string')) as CharacterAnimationJson)
      : rawManifest.animationJson,
    spriteAtlasJson: atlasJsonFile
      ? (JSON.parse(await atlasJsonFile.async('string')) as CharacterSpriteAtlasJson)
      : rawManifest.spriteAtlasJson,
    updatedAt: new Date().toISOString(),
  };
}
