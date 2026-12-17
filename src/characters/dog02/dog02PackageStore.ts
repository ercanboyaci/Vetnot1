import JSZip from 'jszip';
import type {
  CharacterRecoveryWorkspaceState,
  CharacterSpriteAtlasFrame,
  CharacterSpriteAtlasJson,
  Dog02AlphaReport,
  Dog02AnimationClipDef,
  Dog02AnimationId,
  Dog02AssetCompletionPackage,
  Dog02AssetConflictRecord,
  Dog02AssetRole,
  Dog02AssetSlotRecord,
  Dog02ConflictStatus,
  Dog02DiscrepancyItem,
  Dog02ExpressionControls,
  Dog02ExpressionId,
  Dog02IdentityProfile,
  Dog02IdentityTrait,
  Dog02PackageState,
  Dog02PersistedBlobRecord,
  Dog02PersistenceTelemetry,
  Dog02ReferenceFileInspection,
  Dog02SpritePartId,
  Dog02SpritePartRecord,
  Dog02ValidationCheck,
  Dog02ValidationReport,
  Dog02ViewSlotId,
  ManagedRecoveryAsset,
  PaletteToken,
} from '../../shared/studioTypes.ts';
import { createInitialRecoveryWorkspaceState } from '../../recovery/characterRecoveryEngine.ts';

const DOG02_DB_NAME = 'vetshort_lab_dog02_db';
const DOG02_DB_VERSION = 2;
const DOG02_STORE_NAME = 'dog02_packages';
const DOG02_BLOB_STORE_NAME = 'asset_blobs';
const DOG02_PACKAGE_VERSION = 'V1.0.2.1';

const inMemoryBlobCache = new Map<string, Blob>();
const activeObjectUrlMap = new Map<string, string>();

export function registerDog02AssetBlob(blobKey: string, blob: Blob): string {
  inMemoryBlobCache.set(blobKey, blob);
  const existingUrl = activeObjectUrlMap.get(blobKey);
  if (existingUrl && existingUrl.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(existingUrl);
    } catch {
      // ignore revoke errors
    }
  }
  const objectUrl = URL.createObjectURL(blob);
  activeObjectUrlMap.set(blobKey, objectUrl);
  return objectUrl;
}

export function getDog02CachedBlob(blobKey: string | null | undefined): Blob | undefined {
  if (!blobKey) return undefined;
  return inMemoryBlobCache.get(blobKey);
}

function bytesToBlob(bytes: Uint8Array, mimeType: string): Blob {
  return new Blob(
    [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
    { type: mimeType }
  );
}

async function resolveBlobFromUrlOrCache(
  blobKey: string | null | undefined,
  url: string | null | undefined
): Promise<Blob | null> {
  if (blobKey) {
    const cached = inMemoryBlobCache.get(blobKey);
    if (cached) return cached;
  }
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blobKey) inMemoryBlobCache.set(blobKey, blob);
    return blob;
  }
  return null;
}

export function createDog02IdentityProfile(): Dog02IdentityProfile {
  return {
    characterId: 'LAB_DOG_02',
    primaryIdentitySource: 'reference/master_crop.png',
    lockedStyleTr: 'Premium 2D Cartoon · Temiz koyu kontur (#1E130D)',
    breedArchetypeTr: 'Küçük ırk köpek · Kompakt silüet',
    eyeColorStandardTr: 'Koyu kahverengi/siyah yuvarlak gözler (yeşil iris reddedilir)',
    furStandardTr: 'Kahverengi-beyaz kürk (#C66D24 & #FFF9F0), beyaz alın şeridi, krem ön bacaklar',
    earStandardTr: 'Sarkık kulaklar · Yuvarlak uçlu kahverengi',
    collarStandardTr: 'Mavi tasma (#0EA5E9) koyu konturlu',
    pendantStandardTr: 'Altın renkli madalyon (#FACC15) · Pati kabartmalı',
    proportionsStandardTr: 'Organik anatomik oranlar (1 : 1.75 baş-gövde oranı)',
    shadingStandardTr: 'Cel-shading · Yumuşak iki tonlu gölgelendirme',
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialDog02Conflicts(): Dog02AssetConflictRecord[] {
  return [
    {
      id: 'conflict_sprite_eye_color',
      severity: 'kritik',
      affectedAsset: 'reference/sprite_reference_panel.png',
      primaryReference: 'reference/master_crop.png',
      conflictingAttributeTr: 'Göz Rengi (Parlak Yeşil İris)',
      recommendedStandardTr: 'Koyu kahverengi gözler (master_crop.png standardı)',
      detailTr:
        'sprite_reference_panel.png içindeki ayrılmış göz parçaları parlak yeşil iris içerirken ana referans master_crop.png, turnaround_panel.png ve expressions_panel.png koyu kahverengi/siyah gözlere sahiptir.',
      userApprovalStatus: 'CONFLICTED',
      blocksProduction: true,
      reviewedAt: null,
    },
    {
      id: 'conflict_sprite_leg_spot',
      severity: 'kritik',
      affectedAsset: 'reference/sprite_reference_panel.png',
      primaryReference: 'reference/master_crop.png',
      conflictingAttributeTr: 'Ön Bacak Kürk Lekesi (Kahverengi Benek)',
      recommendedStandardTr: 'Tamamen krem-beyaz ön bacaklar (master_crop.png + turnaround_panel.png)',
      detailTr:
        'sprite_reference_panel.png ön bacak parçalarından birinde kahverengi leke bulunurken ana referans ve turnaround görünümlerinde ön bacaklar tamamen krem-beyazdır.',
      userApprovalStatus: 'CONFLICTED',
      blocksProduction: true,
      reviewedAt: null,
    },
    {
      id: 'conflict_master_crop_edge',
      severity: 'kritik',
      affectedAsset: 'reference/master_crop.png',
      primaryReference: 'reference/source.png',
      conflictingAttributeTr: 'Sağ Kenar Taşması & Opak Arka Plan (143×166 px)',
      recommendedStandardTr: 'Temiz kırpılmış ≥1600 px şeffaf PNG master.png',
      detailTr:
        'master_crop.png sağ alt köşesinde komşu karakterin (LAB_PUPPY_01) kuyruk parçası kesiti kalmıştır ve arka plan şeffaf değildir (alfa 239–251).',
      userApprovalStatus: 'CONFLICTED',
      blocksProduction: true,
      reviewedAt: null,
    },
    {
      id: 'conflict_expressions_artifacts',
      severity: 'uyari',
      affectedAsset: 'reference/expressions_panel.png',
      primaryReference: 'reference/master_crop.png',
      conflictingAttributeTr: 'İfadelerde Sembol Artifaktları (?, !, Zz) & Küçük Ölçek',
      recommendedStandardTr: 'Temiz arka planlı 12 bağımsız ≥512 px yüz ifadesi PNG dosyası',
      detailTr:
        'expressions_panel.png 12 ifadeyi tek opak görselde (~75 px hücreler) birleştirir ve Meraklı/Şaşkın/Sinirli/Uykulu ifadelerinde çizim dışı semboller içerir.',
      userApprovalStatus: 'CONFLICTED',
      blocksProduction: true,
      reviewedAt: null,
    },
    {
      id: 'conflict_turnaround_back_patch',
      severity: 'uyari',
      affectedAsset: 'reference/turnaround_panel.png',
      primaryReference: 'reference/master_crop.png',
      conflictingAttributeTr: 'Arka Görünüm Kalça Lekesi Hizalaması & Birleşik Panel',
      recommendedStandardTr: '4 açı için bağımsız ≥1600 px şeffaf görünümler (front, 3/4, side, back)',
      detailTr:
        'Yan profildeki sırt lekesi ile arka görünümdeki sağ kalça lekesinin anatomik konumu bağımsız yüksek çözünürlüklü PNG dosyalarında hizalanmalıdır.',
      userApprovalStatus: 'CONFLICTED',
      blocksProduction: true,
      reviewedAt: null,
    },
  ];
}

export function resolveReferenceConflictStatus(
  path: string,
  conflicts: Dog02AssetConflictRecord[]
): Dog02ConflictStatus {
  const matching = conflicts.filter((c) => c.affectedAsset === path);
  if (matching.length === 0) return 'ALIGNED';
  if (matching.some((c) => c.userApprovalStatus === 'CONFLICTED')) {
    return 'CONFLICTED';
  }
  return 'USER_RESOLVED';
}

function createDefaultPersistenceTelemetry(
  sourceMode: Dog02PersistenceTelemetry['sourceMode']
): Dog02PersistenceTelemetry {
  return {
    dbName: DOG02_DB_NAME,
    dbVersion: DOG02_DB_VERSION,
    storedBlobCount: 0,
    totalBlobBytes: 0,
    restoredFromIndexedDb: false,
    objectUrlsRecreatedCount: 0,
    reverifiedHashesCount: 0,
    reverifiedHashesMatchedCount: 0,
    lastSavedAt: null,
    lastRestoredAt: null,
    sourceMode,
  };
}

export const DOG02_VIEW_SLOTS: Array<{
  id: Dog02ViewSlotId;
  labelTr: string;
  fileName: string;
  minLongEdgePx: number;
}> = [
  { id: 'master', labelTr: 'Ana Karakter (master.png)', fileName: 'master.png', minLongEdgePx: 1600 },
  { id: 'front', labelTr: 'Ön Görünüm (front.png)', fileName: 'front.png', minLongEdgePx: 1600 },
  { id: 'three_quarter', labelTr: '3/4 Görünüm (three_quarter.png)', fileName: 'three_quarter.png', minLongEdgePx: 1600 },
  { id: 'side', labelTr: 'Yan Profil (side.png)', fileName: 'side.png', minLongEdgePx: 1600 },
  { id: 'back', labelTr: 'Arka Görünüm (back.png)', fileName: 'back.png', minLongEdgePx: 1600 },
];

export const DOG02_EXPRESSION_SLOTS: Array<{
  id: Dog02ExpressionId;
  labelTr: string;
}> = [
  { id: 'neutral', labelTr: 'Nötr (neutral)' },
  { id: 'happy', labelTr: 'Mutlu (happy)' },
  { id: 'curious', labelTr: 'Meraklı (curious)' },
  { id: 'surprised', labelTr: 'Şaşkın (surprised)' },
  { id: 'excited', labelTr: 'Heyecanlı (excited)' },
  { id: 'sad', labelTr: 'Üzgün (sad)' },
  { id: 'worried', labelTr: 'Endişeli (worried)' },
  { id: 'scared', labelTr: 'Korkmuş (scared)' },
  { id: 'angry', labelTr: 'Sinirli (angry)' },
  { id: 'sleepy', labelTr: 'Uykulu (sleepy)' },
  { id: 'relaxed', labelTr: 'Rahatlamış (relaxed)' },
  { id: 'pain', labelTr: 'Ağrılı (pain)' },
];

export const DOG02_SPRITE_PART_META: Array<{
  id: Dog02SpritePartId;
  labelTr: string;
  boneId: string;
  zIndex: number;
  isLegPart: boolean;
  occlusionStatus: 'missing' | 'occluded_in_reference';
  occlusionNoteTr: string;
  pivotX: number;
  pivotY: number;
  jointX: number;
  jointY: number;
  offsetX: number;
  offsetY: number;
}> = [
  { id: 'tail', labelTr: 'Kuyruk (Tail)', boneId: 'tail_base', zIndex: 1, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Referans panelde mevcut ancak ayrı yüksek çözünürlüklü PNG yüklenmedi.', pivotX: 0.78, pivotY: 0.85, jointX: 0.78, jointY: 0.85, offsetX: -72, offsetY: 36 },
  { id: 'rear_right_leg', labelTr: 'Arka Sağ Bacak (Rear Right Leg)', boneId: 'rear_right_hip', zIndex: 2, isLegPart: true, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde kalça/diz/bilek segmentleri ayrılmamış; tek parça çizilmiş.', pivotX: 0.5, pivotY: 0.14, jointX: 0.5, jointY: 0.52, offsetX: -40, offsetY: 42 },
  { id: 'front_right_leg', labelTr: 'Ön Sağ Bacak (Front Right Leg)', boneId: 'front_right_shoulder', zIndex: 3, isLegPart: true, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde omuz/dirsek/bilek ayrılmamış ve benek tutarsızlığı mevcut.', pivotX: 0.5, pivotY: 0.12, jointX: 0.5, jointY: 0.52, offsetX: 38, offsetY: 44 },
  { id: 'pelvis', labelTr: 'Pelvis / Kalça (Pelvis)', boneId: 'pelvis', zIndex: 4, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referansta gövdeden bağımsız pelvis parçası ayrılmamış (örtülü bölge).', pivotX: 0.5, pivotY: 0.5, jointX: 0.35, jointY: 0.55, offsetX: -32, offsetY: 22 },
  { id: 'torso', labelTr: 'Gövde (Torso)', boneId: 'torso', zIndex: 5, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Yüksek çözünürlüklü şeffaf gövde parçası bekleniyor.', pivotX: 0.5, pivotY: 0.58, jointX: 0.5, jointY: 0.25, offsetX: 0, offsetY: 16 },
  { id: 'chest', labelTr: 'Göğüs Kafesi (Chest)', boneId: 'chest', zIndex: 6, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde ön göğüs kafesi tasma altında örtülü ve eksik.', pivotX: 0.5, pivotY: 0.45, jointX: 0.5, jointY: 0.2, offsetX: 32, offsetY: 6 },
  { id: 'rear_left_leg', labelTr: 'Arka Sol Bacak (Rear Left Leg)', boneId: 'rear_left_hip', zIndex: 7, isLegPart: true, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde kalça/diz/bilek segmentleri ayrılmamış; tek parça çizilmiş.', pivotX: 0.5, pivotY: 0.14, jointX: 0.5, jointY: 0.52, offsetX: -26, offsetY: 48 },
  { id: 'front_left_leg', labelTr: 'Ön Sol Bacak (Front Left Leg)', boneId: 'front_left_shoulder', zIndex: 8, isLegPart: true, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde omuz/dirsek/bilek segmentleri ayrılmamış.', pivotX: 0.5, pivotY: 0.12, jointX: 0.5, jointY: 0.52, offsetX: 52, offsetY: 48 },
  { id: 'paws', labelTr: 'Patiler (Paws)', boneId: 'paws', zIndex: 9, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referansta yalnızca 2 alt pati yastığı var; 4 yönlü artiküle pati eksik.', pivotX: 0.5, pivotY: 0.4, jointX: 0.5, jointY: 0.2, offsetX: 32, offsetY: 108 },
  { id: 'collar', labelTr: 'Mavi Tasma (Collar)', boneId: 'collar', zIndex: 10, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Referans panelde madalyonla birleşik çizilmiş; bağımsız tasma yüklenmeli.', pivotX: 0.5, pivotY: 0.35, jointX: 0.5, jointY: 0.35, offsetX: 36, offsetY: -22 },
  { id: 'pendant', labelTr: 'Altın Madalyon (Pendant)', boneId: 'pendant', zIndex: 11, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'İkincil salınım (secondary motion) için tasmadan ayrılmalı.', pivotX: 0.5, pivotY: 0.12, jointX: 0.5, jointY: 0.12, offsetX: 46, offsetY: -4 },
  { id: 'left_ear', labelTr: 'Sol Kulak (Left Ear)', boneId: 'left_ear', zIndex: 12, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Sarkık kulak ayrı yüksek çözünürlüklü PNG olarak bekleniyor.', pivotX: 0.65, pivotY: 0.14, jointX: 0.65, jointY: 0.14, offsetX: -12, offsetY: -96 },
  { id: 'head', labelTr: 'Baş (Head)', boneId: 'head', zIndex: 13, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Yüksek çözünürlüklü şeffaf baş katmanı bekleniyor.', pivotX: 0.45, pivotY: 0.82, jointX: 0.45, jointY: 0.82, offsetX: 42, offsetY: -68 },
  { id: 'jaw', labelTr: 'Alt Çene (Jaw)', boneId: 'jaw', zIndex: 14, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde alt çene bağımsız çizilmemiş (eksik parça).', pivotX: 0.5, pivotY: 0.2, jointX: 0.5, jointY: 0.2, offsetX: 60, offsetY: -36 },
  { id: 'muzzle', labelTr: 'Ağızlık / Somak (Muzzle)', boneId: 'head', zIndex: 15, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Burun altı ve yanak bölgesi yüksek çözünürlükte bekleniyor.', pivotX: 0.5, pivotY: 0.5, jointX: 0.5, jointY: 0.5, offsetX: 58, offsetY: -52 },
  { id: 'mouth', labelTr: 'Ağız ve Dil (Mouth)', boneId: 'jaw', zIndex: 16, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Açık/kapalı ağız varyantları bağımsız yüklenmeli.', pivotX: 0.5, pivotY: 0.25, jointX: 0.5, jointY: 0.25, offsetX: 62, offsetY: -42 },
  { id: 'nose', labelTr: 'Burun (Nose)', boneId: 'head', zIndex: 17, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Siyah burun katmanı bekleniyor.', pivotX: 0.5, pivotY: 0.5, jointX: 0.5, jointY: 0.5, offsetX: 74, offsetY: -64 },
  { id: 'left_eye', labelTr: 'Sol Göz (Left Eye)', boneId: 'head', zIndex: 18, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Göz rengi tutarlı (koyu kahve) yüksek çözünürlüklü göz bekleniyor.', pivotX: 0.5, pivotY: 0.5, jointX: 0.5, jointY: 0.5, offsetX: 28, offsetY: -80 },
  { id: 'right_eye', labelTr: 'Sağ Göz (Right Eye)', boneId: 'head', zIndex: 19, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Göz rengi tutarlı (koyu kahve) yüksek çözünürlüklü göz bekleniyor.', pivotX: 0.5, pivotY: 0.5, jointX: 0.5, jointY: 0.5, offsetX: 64, offsetY: -80 },
  { id: 'eyelids', labelTr: 'Göz Kapakları (Eyelids)', boneId: 'head', zIndex: 20, isLegPart: false, occlusionStatus: 'occluded_in_reference', occlusionNoteTr: 'Referans panelde göz kapakları çizilmemiş (yalnızca kaşlar var).', pivotX: 0.5, pivotY: 0.5, jointX: 0.5, jointY: 0.5, offsetX: 46, offsetY: -82 },
  { id: 'right_ear', labelTr: 'Sağ Kulak (Right Ear)', boneId: 'right_ear', zIndex: 21, isLegPart: false, occlusionStatus: 'missing', occlusionNoteTr: 'Sarkık sağ kulak ayrı yüksek çözünürlüklü PNG olarak bekleniyor.', pivotX: 0.35, pivotY: 0.14, jointX: 0.35, jointY: 0.14, offsetX: 84, offsetY: -94 },
];

export const DOG02_DEFAULT_PALETTE: PaletteToken[] = [
  { id: 'fur_chestnut', nameTr: 'Kahverengi Kürk (Ana)', hex: '#C66D24', usageTr: 'Kulaklar, göz çevresi ve sırt lekesi' },
  { id: 'fur_shadow', nameTr: 'Kahverengi Kürk (Gölge)', hex: '#9A4E16', usageTr: 'Kulak kıvrımı ve kürk cel-gölgesi' },
  { id: 'fur_cream', nameTr: 'Krem-Beyaz Kürk', hex: '#FFF9F0', usageTr: 'Yüz orta şeridi, göğüs, karın ve bacaklar' },
  { id: 'fur_cream_shade', nameTr: 'Krem Kürk Gölgesi', hex: '#EED8BF', usageTr: 'Karın altı ve pati içi gölgelendirme' },
  { id: 'collar_blue', nameTr: 'Mavi Tasma', hex: '#0EA5E9', usageTr: 'Boyun tasması ana gövdesi' },
  { id: 'pendant_gold', nameTr: 'Altın Madalyon', hex: '#FACC15', usageTr: 'Pati kabartmalı yuvarlak tasma madalyonu' },
  { id: 'ink_outline', nameTr: 'Koyu Kontur', hex: '#1E130D', usageTr: 'Premium 2D çizgi film dış hat ve burun' },
  { id: 'tongue_pink', nameTr: 'Pembe Dil & Pati', hex: '#F47C7C', usageTr: 'Dil ve pati taban yastıkları' },
];

const REFERENCE_ASSET_URLS: Record<string, { url: string; notesTr: string }> = {
  'reference/expressions_panel.png': {
    url: '/assets/aistudio/expressions_panel_cf4c0b17.png',
    notesTr: '12 ifade kompozit paneli (452×216 px). Şeffaf değil; ikon artifaktları (?, !, Zz) içeriyor.',
  },
  'reference/master_crop.png': {
    url: '/assets/aistudio/master_crop_f26e42c4.png',
    notesTr: 'Düşük çözünürlüklü kırpım (143×166 px). Şeffaf değil; sağ kenarda komşu köpeğin kuyruk ucu var.',
  },
  'reference/source.png': {
    url: '/assets/aistudio/source_9c729844.png',
    notesTr: 'Tam V1.0 bilgi afişi (1536×1024 px). 11 karakterlik infografik sayfası, tekil karakter varlığı değil.',
  },
  'reference/sprite_reference_panel.png': {
    url: '/assets/aistudio/sprite_reference_panel_4ed977e1.png',
    notesTr: 'Sprite referans paneli (492×216 px). Gerçek sprite atlas değildir; göz rengi yeşil çizilmiş ve eksik parçalar var.',
  },
  'reference/turnaround_panel.png': {
    url: '/assets/aistudio/turnaround_panel_7e222e15.png',
    notesTr: '4 açı kompozit paneli (543×216 px). Ön, 3/4, Yan ve Arka tek görselde birleşik ve opak arka planlı.',
  },
};

export function createInitialDog02Discrepancies(): Dog02DiscrepancyItem[] {
  return [
    {
      id: 'disc_eye_color',
      severity: 'kritik',
      titleTr: 'Göz Rengi Tutarsızlığı (Koyu Kahve vs Yeşil İris)',
      sourcesComparedTr: 'master_crop.png + turnaround_panel.png + expressions_panel.png ↔ sprite_reference_panel.png',
      detailTr:
        'Ana kırpım, 4 açı turnaround ve 12 yüz ifadesi panellerinde LAB_DOG_02 koyu kahverengi/siyah gözlere sahipken, sprite_reference_panel.png içindeki ayrılmış göz sprite’larında parlak yeşil iris bulunmaktadır.',
      acknowledgedByUser: false,
    },
    {
      id: 'disc_leg_spot',
      severity: 'uyari',
      titleTr: 'Ön Bacak Kürk Lekesi Farklılığı',
      sourcesComparedTr: 'turnaround_panel.png ↔ sprite_reference_panel.png',
      detailTr:
        'sprite_reference_panel.png içindeki ön bacakların birinde kahverengi benek bulunurken, turnaround_panel.png görünümlerinde ön bacaklar tamamen krem-beyazdır.',
      acknowledgedByUser: false,
    },
    {
      id: 'disc_master_crop_edge',
      severity: 'kritik',
      titleTr: 'master_crop.png Sağ Kenar Taşması ve Opak Arka Plan',
      sourcesComparedTr: 'reference/master_crop.png (143×166 px)',
      detailTr:
        'master_crop.png sağ alt kenarında komşu karakterin (LAB_PUPPY_01) kuyruk parçası kesit olarak yer almakta ve alfa aralığı 239–251 olduğu için gerçek şeffaf arka plan taşımamaktadır.',
      acknowledgedByUser: false,
    },
    {
      id: 'disc_expression_artifacts',
      severity: 'uyari',
      titleTr: 'İfade Panelinde Metin/Sembol Artifaktları',
      sourcesComparedTr: 'reference/expressions_panel.png (452×216 px)',
      detailTr:
        'Meraklı (?), Şaşkın (!), Sinirli (kırmızı sembol), Uykulu (Zz) ve Endişeli ifadelerinde sembol/kenar artifaktları vardır; her ifade yaklaşık ~75 px boyutunda olduğu için üretim varlığı olarak kullanılamaz.',
      acknowledgedByUser: false,
    },
    {
      id: 'disc_back_view_patch',
      severity: 'uyari',
      titleTr: 'Arka Görünüm Sırt/Kalça Lekesi Hizalaması',
      sourcesComparedTr: 'turnaround_panel.png (Yan vs Arka)',
      detailTr:
        'Yan profilde sırt üstünde yer alan kahverengi leke ile Arka görünümde sağ kalçada yer alan lekenin anatomik sınırı yüksek çözünürlüklü arka görünüm yüklemesinde sabitlenmelidir.',
      acknowledgedByUser: false,
    },
  ];
}

export function createInitialDog02IdentityTraits(): Dog02IdentityTrait[] {
  return [
    { id: 'fur_color', labelTr: 'Kahverengi-beyaz kürk', specificationTr: 'Sıcak kestane-kahve (#C66D24) ve krem-beyaz (#FFF9F0)', confirmed: true },
    { id: 'fur_pattern', labelTr: 'Kürk desenleri', specificationTr: 'Alında beyaz dikey şerit, kulaklarda kahve, sağ yanakta/sırtta oval leke, kuyruk ucu beyaz', confirmed: true },
    { id: 'floppy_ears', labelTr: 'Sarkık kulaklar', specificationTr: 'Yuvarlak uçlu orta boy kahverengi sarkık kulak anatomisi', confirmed: true },
    { id: 'eyes', labelTr: 'Göz şekli ve rengi', specificationTr: 'Büyük yuvarlak koyu kahverengi/siyah göz (sprite panelindeki yeşil göz çelişkisi giderilmeli)', confirmed: false },
    { id: 'muzzle_mouth', labelTr: 'Burun ve ağız anatomisi', specificationTr: 'Siyah yuvarlak üçgen burun, kısa krem somak, pembe dil', confirmed: true },
    { id: 'proportions', labelTr: 'Vücut oranları', specificationTr: 'Küçük ırk kompakt köpek (1 : 1.75 baş-gövde oranı)', confirmed: true },
    { id: 'paws', labelTr: 'Pati anatomisi', specificationTr: 'Yuvarlak krem parmaklar ve pembe alt pati yastıkları', confirmed: true },
    { id: 'collar', labelTr: 'Mavi tasma', specificationTr: 'Parlak mavi (#0EA5E9) koyu konturlu boyun tasması', confirmed: true },
    { id: 'pendant', labelTr: 'Altın renkli madalyon', specificationTr: 'Tasmaya bağlı pati kabartmalı yuvarlak altın (#FACC15) madalyon', confirmed: true },
    { id: 'style', labelTr: 'Premium 2D çizgi film estetiği', specificationTr: 'Temiz değişken kalınlıklı kontur ve yumuşak cel-gölgelendirme', confirmed: true },
  ];
}

export function createInitialDog02Animations(): Record<Dog02AnimationId, Dog02AnimationClipDef> {
  return {
    'dog.idle_breathing': {
      id: 'dog.idle_breathing',
      labelTr: 'Nefes Alma & Sakin Duruş (dog.idle_breathing)',
      tier: 'primary_validation',
      gaitType: 'idle',
      durationSec: 2.4,
      fps: 30,
      loop: true,
      breathAmplitudePx: 4.5,
      blinkEnabled: true,
      tailWagAmpDeg: 7,
      tailWagHz: 1.2,
      earBounceDeg: 2.5,
      collarSwingDeg: 2.0,
      stridePx: 0,
      pawLiftPx: 0,
      status: 'NOT_VERIFIED',
    },
    'dog.blink': {
      id: 'dog.blink',
      labelTr: 'Göz Kırpma & Göz Takibi (dog.blink)',
      tier: 'primary_validation',
      gaitType: 'facial',
      durationSec: 2.8,
      fps: 30,
      loop: true,
      breathAmplitudePx: 2.2,
      blinkEnabled: true,
      tailWagAmpDeg: 5,
      tailWagHz: 1.0,
      earBounceDeg: 3.0,
      collarSwingDeg: 1.5,
      stridePx: 0,
      pawLiftPx: 0,
      status: 'NOT_VERIFIED',
    },
    'dog.tail_wag': {
      id: 'dog.tail_wag',
      labelTr: 'Kuyruk Sallama & Madalyon Salınımı (dog.tail_wag)',
      tier: 'primary_validation',
      gaitType: 'tail',
      durationSec: 1.6,
      fps: 30,
      loop: true,
      breathAmplitudePx: 2.8,
      blinkEnabled: true,
      tailWagAmpDeg: 24,
      tailWagHz: 3.1,
      earBounceDeg: 5.0,
      collarSwingDeg: 5.5,
      stridePx: 0,
      pawLiftPx: 0,
      status: 'NOT_VERIFIED',
    },
    'dog.walk': {
      id: 'dog.walk',
      labelTr: 'Dört Vuruşlu Köpek Yürüyüşü (dog.walk)',
      tier: 'primary_validation',
      gaitType: 'canine_four_beat_walk',
      durationSec: 1.2,
      fps: 30,
      loop: true,
      breathAmplitudePx: 2.2,
      blinkEnabled: true,
      tailWagAmpDeg: 14,
      tailWagHz: 2.2,
      earBounceDeg: 8.5,
      collarSwingDeg: 9.0,
      stridePx: 30,
      pawLiftPx: 14,
      status: 'NOT_VERIFIED',
    },
    'dog.run': { id: 'dog.run', labelTr: 'Koşma (dog.run)', tier: 'post_validation_extensible', gaitType: 'canine_gallop', durationSec: 0.75, fps: 30, loop: true, breathAmplitudePx: 3.5, blinkEnabled: true, tailWagAmpDeg: 18, tailWagHz: 3.2, earBounceDeg: 14, collarSwingDeg: 14, stridePx: 46, pawLiftPx: 22, status: 'NOT_VERIFIED' },
    'dog.sit': { id: 'dog.sit', labelTr: 'Oturma (dog.sit)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.0, fps: 30, loop: true, breathAmplitudePx: 3.8, blinkEnabled: true, tailWagAmpDeg: 10, tailWagHz: 1.8, earBounceDeg: 3, collarSwingDeg: 2, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.lie_down': { id: 'dog.lie_down', labelTr: 'Uzanma (dog.lie_down)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.2, fps: 30, loop: true, breathAmplitudePx: 4.0, blinkEnabled: true, tailWagAmpDeg: 6, tailWagHz: 1.1, earBounceDeg: 2, collarSwingDeg: 1.5, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.sleep': { id: 'dog.sleep', labelTr: 'Uyuma (dog.sleep)', tier: 'post_validation_extensible', gaitType: 'idle', durationSec: 3.2, fps: 30, loop: true, breathAmplitudePx: 5.2, blinkEnabled: false, tailWagAmpDeg: 1.5, tailWagHz: 0.5, earBounceDeg: 1, collarSwingDeg: 0.5, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.jump': { id: 'dog.jump', labelTr: 'Zıplama (dog.jump)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 1.0, fps: 30, loop: false, breathAmplitudePx: 2.5, blinkEnabled: true, tailWagAmpDeg: 16, tailWagHz: 2.8, earBounceDeg: 16, collarSwingDeg: 15, stridePx: 24, pawLiftPx: 34, status: 'NOT_VERIFIED' },
    'dog.sniff': { id: 'dog.sniff', labelTr: 'Koklama (dog.sniff)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.0, fps: 30, loop: true, breathAmplitudePx: 3.0, blinkEnabled: true, tailWagAmpDeg: 12, tailWagHz: 2.5, earBounceDeg: 6, collarSwingDeg: 6, stridePx: 10, pawLiftPx: 5, status: 'NOT_VERIFIED' },
    'dog.eat': { id: 'dog.eat', labelTr: 'Mama Yeme (dog.eat)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.0, fps: 30, loop: true, breathAmplitudePx: 2.5, blinkEnabled: true, tailWagAmpDeg: 10, tailWagHz: 2.0, earBounceDeg: 5, collarSwingDeg: 7, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.drink': { id: 'dog.drink', labelTr: 'Su İçme (dog.drink)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.0, fps: 30, loop: true, breathAmplitudePx: 2.5, blinkEnabled: true, tailWagAmpDeg: 8, tailWagHz: 1.7, earBounceDeg: 4, collarSwingDeg: 6, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.bark': { id: 'dog.bark', labelTr: 'Havlama (dog.bark)', tier: 'post_validation_extensible', gaitType: 'facial', durationSec: 1.2, fps: 30, loop: true, breathAmplitudePx: 4.0, blinkEnabled: true, tailWagAmpDeg: 14, tailWagHz: 2.6, earBounceDeg: 10, collarSwingDeg: 9, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
    'dog.play': { id: 'dog.play', labelTr: 'Oyun Eğilimi (dog.play)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 1.8, fps: 30, loop: true, breathAmplitudePx: 3.2, blinkEnabled: true, tailWagAmpDeg: 26, tailWagHz: 3.4, earBounceDeg: 11, collarSwingDeg: 10, stridePx: 14, pawLiftPx: 10, status: 'NOT_VERIFIED' },
    'dog.paw_raise': { id: 'dog.paw_raise', labelTr: 'Pati Uzatma (dog.paw_raise)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 1.6, fps: 30, loop: true, breathAmplitudePx: 2.5, blinkEnabled: true, tailWagAmpDeg: 14, tailWagHz: 2.2, earBounceDeg: 5, collarSwingDeg: 4, stridePx: 0, pawLiftPx: 26, status: 'NOT_VERIFIED' },
    'dog.stretch': { id: 'dog.stretch', labelTr: 'Gerinme (dog.stretch)', tier: 'post_validation_extensible', gaitType: 'pose', durationSec: 2.6, fps: 30, loop: true, breathAmplitudePx: 5.0, blinkEnabled: true, tailWagAmpDeg: 6, tailWagHz: 1.0, earBounceDeg: 4, collarSwingDeg: 3, stridePx: 0, pawLiftPx: 0, status: 'NOT_VERIFIED' },
  };
}

export function createDefaultExpressionControls(): Record<Dog02ExpressionId, Dog02ExpressionControls> {
  return {
    neutral: { eyeLookX: 0, eyeLookY: 0, earTiltLeftDeg: 0, earTiltRightDeg: 0, eyelidClose: 0, mouthOpen: 0.1, headTiltDeg: 0 },
    happy: { eyeLookX: 0, eyeLookY: -0.1, earTiltLeftDeg: 4, earTiltRightDeg: -4, eyelidClose: 0.1, mouthOpen: 0.65, headTiltDeg: 3 },
    curious: { eyeLookX: 0.3, eyeLookY: -0.2, earTiltLeftDeg: 12, earTiltRightDeg: -6, eyelidClose: 0, mouthOpen: 0.15, headTiltDeg: 14 },
    surprised: { eyeLookX: 0, eyeLookY: -0.2, earTiltLeftDeg: 15, earTiltRightDeg: -15, eyelidClose: 0, mouthOpen: 0.55, headTiltDeg: -4 },
    excited: { eyeLookX: 0.1, eyeLookY: -0.2, earTiltLeftDeg: 10, earTiltRightDeg: -10, eyelidClose: 0, mouthOpen: 0.85, headTiltDeg: 5 },
    sad: { eyeLookX: 0, eyeLookY: 0.4, earTiltLeftDeg: -16, earTiltRightDeg: 16, eyelidClose: 0.3, mouthOpen: 0, headTiltDeg: -8 },
    worried: { eyeLookX: -0.2, eyeLookY: 0.25, earTiltLeftDeg: -14, earTiltRightDeg: 14, eyelidClose: 0.25, mouthOpen: 0.1, headTiltDeg: -6 },
    scared: { eyeLookX: -0.4, eyeLookY: 0.1, earTiltLeftDeg: -22, earTiltRightDeg: 22, eyelidClose: 0, mouthOpen: 0.35, headTiltDeg: -10 },
    angry: { eyeLookX: 0, eyeLookY: 0.1, earTiltLeftDeg: -12, earTiltRightDeg: 12, eyelidClose: 0.35, mouthOpen: 0.4, headTiltDeg: -5 },
    sleepy: { eyeLookX: 0, eyeLookY: 0.3, earTiltLeftDeg: -10, earTiltRightDeg: 10, eyelidClose: 0.78, mouthOpen: 0.05, headTiltDeg: -6 },
    relaxed: { eyeLookX: 0, eyeLookY: 0, earTiltLeftDeg: -4, earTiltRightDeg: 4, eyelidClose: 0.3, mouthOpen: 0.35, headTiltDeg: 2 },
    pain: { eyeLookX: 0, eyeLookY: 0.35, earTiltLeftDeg: -20, earTiltRightDeg: 20, eyelidClose: 0.55, mouthOpen: 0.2, headTiltDeg: -11 },
  };
}

// === CRYPTO SHA-256 & PIXEL / ALPHA / ANTI-UPSCALE INSPECTION ===

export async function computeSha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const buf =
    bytes instanceof Uint8Array
      ? (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)
      : bytes;
  const hashBuffer = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function loadDog02Image(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Görsel yüklenemedi: ${src.slice(0, 80)}`));
    img.src = src;
  });
}

export async function analyzeImageBytesAndAlpha(
  bytes: Uint8Array,
  mimeType: string
): Promise<{
  blob: Blob;
  byteSize: number;
  dataUrl: string;
  width: number;
  height: number;
  sha256: string;
  alpha: Dog02AlphaReport;
  upscaleSuspected: boolean;
  upscaleReasonTr: string | null;
}> {
  const sha256 = await computeSha256Hex(bytes);
  const blob = bytesToBlob(bytes, mimeType);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Dosya Data URL olarak okunamadı.'));
    reader.readAsDataURL(blob);
  });

  const img = await loadDog02Image(dataUrl);
  const width = img.naturalWidth || 1024;
  const height = img.naturalHeight || 1024;

  // Inspect pixels at up to 512px sample size for accurate alpha bounds and edge sharpness
  const sampleScale = Math.min(1, 512 / Math.max(width, height));
  const sw = Math.max(1, Math.round(width * sampleScale));
  const sh = Math.max(1, Math.round(height * sampleScale));
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas2D bağlamı oluşturulamadı.');
  }
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, 0, 0, sw, sh);
  const pixels = ctx.getImageData(0, 0, sw, sh).data;

  let minAlpha = 255;
  let maxAlpha = 0;
  let transparentPixels = 0;
  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const idx = (y * sw + x) * 4;
      const a = pixels[idx + 3];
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

  const totalSamplePx = sw * sh;
  const transparentPct = Number(((transparentPixels / totalSamplePx) * 100).toFixed(2));
  const isSvg = mimeType === 'image/svg+xml';
  const hasRealTransparency = isSvg ? transparentPct > 1 : minAlpha < 25 && transparentPct >= 3;

  const characterBounds =
    maxX >= minX && maxY >= minY
      ? {
          x: Math.round(minX / sampleScale),
          y: Math.round(minY / sampleScale),
          w: Math.round((maxX - minX + 1) / sampleScale),
          h: Math.round((maxY - minY + 1) / sampleScale),
        }
      : null;

  // Anti-upscale heuristic: check full-resolution crop sharpness on non-SVG high-res raster images
  let upscaleSuspected = false;
  let upscaleReasonTr: string | null = null;
  const knownLowResHashes = new Set([
    'f26e42c4daedd1b95cc3fe1b1254b1c6ebe53ec353c29f420e8f24552864f225',
    '7e222e15b070d86c9cf7c645c747f0346121dd02d75efadad28b4b3e20b87f58',
    'cf4c0b17dfe9f92b0e852fde572d05d97b8842480223e4d8acbbadbf9cb33544',
    '4ed977e179a3b19ad7daae920318cba1c5c53309c90a1318d3e288d9b58522c9',
    '9c729844fc2eaa80aaae187040e6fa22ab63d4af058c01d001a39ea3141b7b9c',
  ]);

  if (knownLowResHashes.has(sha256)) {
    upscaleSuspected = true;
    upscaleReasonTr = 'Bu dosya referans paketindeki düşük çözünürlüklü/kompozit görsellerden biriyle birebir aynı SHA-256 özetine sahip.';
  } else if (!isSvg && Math.max(width, height) >= 1600) {
    // Measure high-frequency local edge energy in full-res center crop (256x256)
    const cw = Math.min(256, width);
    const ch = Math.min(256, height);
    const cCanvas = document.createElement('canvas');
    cCanvas.width = cw;
    cCanvas.height = ch;
    const cCtx = cCanvas.getContext('2d');
    if (cCtx) {
      cCtx.drawImage(
        img,
        Math.max(0, Math.floor(width * 0.35)),
        Math.max(0, Math.floor(height * 0.25)),
        cw,
        ch,
        0,
        0,
        cw,
        ch
      );
      const cp = cCtx.getImageData(0, 0, cw, ch).data;
      let sharpTransitions = 0;
      let edgeSamples = 0;
      for (let y = 1; y < ch - 1; y++) {
        for (let x = 1; x < cw - 1; x++) {
          const i = (y * cw + x) * 4;
          const iRight = (y * cw + (x + 1)) * 4;
          if (cp[i + 3] < 40 && cp[iRight + 3] < 40) continue;
          const lum1 = 0.299 * cp[i] + 0.587 * cp[i + 1] + 0.114 * cp[i + 2];
          const lum2 = 0.299 * cp[iRight] + 0.587 * cp[iRight + 1] + 0.114 * cp[iRight + 2];
          const diff = Math.abs(lum1 - lum2);
          if (diff > 10) edgeSamples++;
          if (diff > 36) sharpTransitions++;
        }
      }
      // A heavily upscaled 143px -> 1600px raster lacks crisp single-pixel line-art transitions
      if (edgeSamples > 40 && sharpTransitions / edgeSamples < 0.08 && bytes.byteLength < 180_000) {
        upscaleSuspected = true;
        upscaleReasonTr =
          'Piksel kenar geçişleri yapay büyütme (upscale) belirtisi gösteriyor; düşük çözünürlüklü çizimin büyütülmüş kopyası özgün yüksek çözünürlük sayılmaz.';
      }
    }
  }

  return {
    blob,
    byteSize: bytes.byteLength,
    dataUrl,
    width,
    height,
    sha256,
    alpha: {
      hasAlphaChannel: true,
      hasRealTransparency,
      minAlpha,
      maxAlpha,
      transparentPct,
      characterBounds,
    },
    upscaleSuspected,
    upscaleReasonTr,
  };
}

export async function inspectAndValidateDog02Upload(
  file: File,
  slotKind: 'view' | 'expression',
  slotKey: string,
  labelTr: string,
  requiredMinLongEdgePx: number
): Promise<Dog02AssetSlotRecord> {
  const lower = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lower.endsWith('.svg');
  const isWebp = file.type === 'image/webp' || lower.endsWith('.webp');
  const isPng = file.type === 'image/png' || lower.endsWith('.png');
  if (!isSvg && !isWebp && !isPng) {
    throw new Error('Yalnızca PNG, WebP veya SVG dosyaları yüklenebilir.');
  }

  const format: 'png' | 'webp' | 'svg' = isSvg ? 'svg' : isWebp ? 'webp' : 'png';
  const mimeType = isSvg ? 'image/svg+xml' : isWebp ? 'image/webp' : 'image/png';
  const bytes = new Uint8Array(await file.arrayBuffer());
  const analyzed = await analyzeImageBytesAndAlpha(bytes, mimeType);
  const longEdgePx = Math.max(analyzed.width, analyzed.height);

  const issuesTr: string[] = [];
  if (!isSvg && longEdgePx < requiredMinLongEdgePx) {
    issuesTr.push(
      `Çözünürlük yetersiz: ${analyzed.width}×${analyzed.height} px (en az ${requiredMinLongEdgePx} px uzun kenar gerekli).`
    );
  }
  if (!analyzed.alpha.hasRealTransparency) {
    issuesTr.push(
      `Gerçek şeffaf alfa kanalı yok (minAlpha=${analyzed.alpha.minAlpha}, şeffaf alan %${analyzed.alpha.transparentPct}).`
    );
  }
  if (analyzed.upscaleSuspected && analyzed.upscaleReasonTr) {
    issuesTr.push(analyzed.upscaleReasonTr);
  }

  const passedTechnicalChecks = issuesTr.length === 0;
  const blobKey = `LAB_DOG_02::${slotKind}::${slotKey}`;
  const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);
  const now = new Date().toISOString();

  return {
    assetId: `LAB_DOG_02_${slotKind}_${slotKey}_${analyzed.sha256.slice(0, 8)}`,
    characterId: 'LAB_DOG_02',
    slotKind,
    slotKey,
    labelTr,
    assetRole: slotKind === 'view' ? 'turnaround_view' : 'facial_expression',
    requiredMinLongEdgePx,
    format,
    mimeType,
    byteSize: analyzed.byteSize,
    source: passedTechnicalChecks ? 'uploaded_highres' : 'lowres_reference_rejected',
    fileName: file.name,
    blobKey,
    imageUrl: objectUrl,
    width: analyzed.width,
    height: analyzed.height,
    longEdgePx,
    alpha: analyzed.alpha,
    fileHash: analyzed.sha256,
    upscaleSuspected: analyzed.upscaleSuspected,
    upscaleReasonTr: analyzed.upscaleReasonTr,
    approvalStatus: 'PENDING',
    qualityStatus: passedTechnicalChecks ? 'PASS' : 'FAIL',
    conflictStatus: passedTechnicalChecks ? 'ALIGNED' : 'CONFLICTED',
    issuesTr,
    importedAt: now,
    updatedAt: now,
  };
}

export async function inspectAndValidateDog02SpriteUpload(
  file: File,
  existingPart: Dog02SpritePartRecord
): Promise<Dog02SpritePartRecord> {
  const lower = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lower.endsWith('.svg');
  const isWebp = file.type === 'image/webp' || lower.endsWith('.webp');
  const isPng = file.type === 'image/png' || lower.endsWith('.png');
  if (!isSvg && !isWebp && !isPng) {
    throw new Error('Sprite parçası için yalnızca PNG, WebP veya SVG dosyaları yüklenebilir.');
  }
  const mimeType = isSvg ? 'image/svg+xml' : isWebp ? 'image/webp' : 'image/png';
  const bytes = new Uint8Array(await file.arrayBuffer());
  const analyzed = await analyzeImageBytesAndAlpha(bytes, mimeType);
  const blobKey = `LAB_DOG_02::sprite::${existingPart.id}`;
  const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);

  return {
    ...existingPart,
    assetRole: 'sprite_part',
    blobKey,
    byteSize: analyzed.byteSize,
    mimeType,
    imageUrl: objectUrl,
    sourceFileName: file.name,
    width: analyzed.width,
    height: analyzed.height,
    fileHash: analyzed.sha256,
    hasRealAlpha: analyzed.alpha.hasRealTransparency,
    occlusionStatus: 'user_provided',
    occlusionNoteTr: analyzed.alpha.hasRealTransparency
      ? `Kullanıcı tarafından sağlandı (${analyzed.width}×${analyzed.height} px, gerçek alfa).`
      : `Yüklendi (${analyzed.width}×${analyzed.height} px), ancak gerçek şeffaf arka plan algılanmadı; Sprite Editor ile maske uygulayın.`,
    approvalStatus: 'PENDING',
    conflictStatus: analyzed.alpha.hasRealTransparency ? 'ALIGNED' : 'CONFLICTED',
    importedAt: new Date().toISOString(),
  };
}

// === DEFAULT LOAD FROM ATTACHED LAB_DOG_02 PACKAGE ===

interface ManifestJsonRaw {
  characterId: string;
  status: string;
  assets: Array<{
    path: string;
    width: number;
    height: number;
    mode: string;
    alpha_extrema: [number, number];
    sha256: string;
    role: 'reference_only';
  }>;
  requiredViews: Dog02ViewSlotId[];
  requiredExpressions: Dog02ExpressionId[];
  rigStatus: string;
  animationStatus: string;
  productionReady: boolean;
}

const KNOWN_REFERENCE_BASELINE: Array<{
  path: string;
  width: number;
  height: number;
  mode: string;
  alpha_extrema: [number, number];
  sha256: string;
}> = [
  { path: 'reference/master_crop.png', width: 143, height: 166, mode: 'RGBA', alpha_extrema: [239, 251], sha256: 'f26e42c4daedd1b95cc3fe1b1254b1c6ebe53ec353c29f420e8f24552864f225' },
  { path: 'reference/turnaround_panel.png', width: 543, height: 216, mode: 'RGBA', alpha_extrema: [221, 251], sha256: '7e222e15b070d86c9cf7c645c747f0346121dd02d75efadad28b4b3e20b87f58' },
  { path: 'reference/expressions_panel.png', width: 452, height: 216, mode: 'RGBA', alpha_extrema: [207, 251], sha256: 'cf4c0b17dfe9f92b0e852fde572d05d97b8842480223e4d8acbbadbf9cb33544' },
  { path: 'reference/sprite_reference_panel.png', width: 492, height: 216, mode: 'RGBA', alpha_extrema: [219, 250], sha256: '4ed977e179a3b19ad7daae920318cba1c5c53309c90a1318d3e288d9b58522c9' },
  { path: 'reference/source.png', width: 1536, height: 1024, mode: 'RGBA', alpha_extrema: [107, 252], sha256: '9c729844fc2eaa80aaae187040e6fa22ab63d4af058c01d001a39ea3141b7b9c' },
];

export async function loadDefaultDog02PackageState(): Promise<Dog02PackageState> {
  const [manifestRes, reportRes, importRes] = await Promise.all([
    fetch('/assets/aistudio/manifest_44533e32.json'),
    fetch('/assets/aistudio/QUALITY_REPORT_f2e6656f.md'),
    fetch('/assets/aistudio/GOOGLE_AI_STUDIO_IMPORT_f7f0e4ce.md'),
  ]);

  const manifestCandidateText = manifestRes.ok ? await manifestRes.text() : '';
  const hasRealManifestJson =
    manifestRes.ok &&
    manifestCandidateText.trim().startsWith('{') &&
    !(manifestRes.headers.get('content-type') ?? '').includes('text/html');

  let manifestRawJson = '{}';
  let qualityReportRawMd = '';
  let importGuideRawMd = '';
  const referenceFiles: Dog02ReferenceFileInspection[] = [];

  const now = new Date().toISOString();
  const initialConflicts = createInitialDog02Conflicts();

  if (hasRealManifestJson) {
    manifestRawJson = manifestCandidateText;
    const reportText = reportRes.ok ? await reportRes.text() : '';
    const importText = importRes.ok ? await importRes.text() : '';
    qualityReportRawMd = reportText.trim().startsWith('<') ? '' : reportText;
    importGuideRawMd = importText.trim().startsWith('<') ? '' : importText;
    const manifest = JSON.parse(manifestRawJson) as ManifestJsonRaw;

    for (const item of manifest.assets) {
      const meta = REFERENCE_ASSET_URLS[item.path];
      if (!meta) continue;
      const blobKey = `LAB_DOG_02::ref::${item.path}`;
      const conflictStatus = resolveReferenceConflictStatus(item.path, initialConflicts);
      const fileRes = await fetch(meta.url);
      const ctype = fileRes.headers.get('content-type') ?? '';
      if (!fileRes.ok || !ctype.startsWith('image/')) {
        referenceFiles.push({
          path: item.path,
          displayUrl: '',
          blobKey,
          byteSize: 0,
          mimeType: 'image/png',
          manifestWidth: item.width,
          manifestHeight: item.height,
          actualWidth: 0,
          actualHeight: 0,
          mode: item.mode,
          alphaExtrema: [0, 0],
          transparentPct: 0,
          manifestSha256: item.sha256,
          computedSha256: '',
          hashMatches: false,
          role: 'reference_only',
          approvalStatus: 'PENDING',
          validationStatus: 'FAIL',
          conflictStatus,
          importedAt: now,
          notesTr: 'Dosya sunucuda mevcut değil; LAB_DOG_02_Package.zip içe aktarılarak doğrulanmalıdır.',
        });
        continue;
      }
      const bytes = new Uint8Array(await fileRes.arrayBuffer());
      const inspected = await analyzeImageBytesAndAlpha(bytes, 'image/png');
      const objectUrl = registerDog02AssetBlob(blobKey, inspected.blob);
      const hashMatches = inspected.sha256 === item.sha256;
      referenceFiles.push({
        path: item.path,
        displayUrl: objectUrl,
        blobKey,
        byteSize: inspected.byteSize,
        mimeType: 'image/png',
        manifestWidth: item.width,
        manifestHeight: item.height,
        actualWidth: inspected.width,
        actualHeight: inspected.height,
        mode: item.mode,
        alphaExtrema: [inspected.alpha.minAlpha, inspected.alpha.maxAlpha],
        transparentPct: inspected.alpha.transparentPct,
        manifestSha256: item.sha256,
        computedSha256: inspected.sha256,
        hashMatches,
        role: 'reference_only',
        approvalStatus: 'PENDING',
        validationStatus: hashMatches ? 'PASS' : 'FAIL',
        conflictStatus,
        importedAt: now,
        notesTr: meta.notesTr,
      });
    }
  } else {
    manifestRawJson = JSON.stringify(
      {
        characterId: 'LAB_DOG_02',
        status: 'REFERENCE_ZIP_REQUIRED_ON_SERVER',
        noteTr: 'Eklenen ZIP referans dosyaları bu oturum ortamında disk üzerinde bulunamadı; ZIP İçe Aktar ile doğrulanmalıdır.',
        assets: KNOWN_REFERENCE_BASELINE,
      },
      null,
      2
    );
    for (const item of KNOWN_REFERENCE_BASELINE) {
      const blobKey = `LAB_DOG_02::ref::${item.path}`;
      referenceFiles.push({
        path: item.path,
        displayUrl: '',
        blobKey,
        byteSize: 0,
        mimeType: 'image/png',
        manifestWidth: item.width,
        manifestHeight: item.height,
        actualWidth: 0,
        actualHeight: 0,
        mode: item.mode,
        alphaExtrema: [0, 0],
        transparentPct: 0,
        manifestSha256: item.sha256,
        computedSha256: '',
        hashMatches: false,
        role: 'reference_only',
        approvalStatus: 'PENDING',
        validationStatus: 'FAIL',
        conflictStatus: resolveReferenceConflictStatus(item.path, initialConflicts),
        importedAt: now,
        notesTr: 'Oturum dosyası sunucuda bulunamadı; doğrulamak için LAB_DOG_02_Package.zip dosyasını "ZIP İçe Aktar" ile yükleyin.',
      });
    }
  }

  const views = {} as Record<Dog02ViewSlotId, Dog02AssetSlotRecord>;
  for (const slot of DOG02_VIEW_SLOTS) {
    views[slot.id] = {
      assetId: `LAB_DOG_02_view_${slot.id}_missing`,
      characterId: 'LAB_DOG_02',
      slotKind: 'view',
      slotKey: slot.id,
      labelTr: slot.labelTr,
      assetRole: 'turnaround_view',
      requiredMinLongEdgePx: slot.minLongEdgePx,
      format: null,
      mimeType: null,
      byteSize: 0,
      source: 'missing',
      fileName: null,
      blobKey: null,
      imageUrl: null,
      width: 0,
      height: 0,
      longEdgePx: 0,
      alpha: null,
      fileHash: null,
      upscaleSuspected: false,
      upscaleReasonTr: null,
      approvalStatus: 'PENDING',
      qualityStatus: 'BLOCKED',
      conflictStatus: 'PENDING_REVIEW',
      issuesTr: [`Eksik yüksek çözünürlüklü dosya: turnaround/${slot.fileName} (en az ${slot.minLongEdgePx} px uzun kenar ve şeffaf alfa gerekli).`],
      importedAt: null,
      updatedAt: now,
    };
  }

  const expressions = {} as Record<Dog02ExpressionId, Dog02AssetSlotRecord>;
  for (const expr of DOG02_EXPRESSION_SLOTS) {
    expressions[expr.id] = {
      assetId: `LAB_DOG_02_expr_${expr.id}_missing`,
      characterId: 'LAB_DOG_02',
      slotKind: 'expression',
      slotKey: expr.id,
      labelTr: expr.labelTr,
      assetRole: 'facial_expression',
      requiredMinLongEdgePx: 512,
      format: null,
      mimeType: null,
      byteSize: 0,
      source: 'missing',
      fileName: null,
      blobKey: null,
      imageUrl: null,
      width: 0,
      height: 0,
      longEdgePx: 0,
      alpha: null,
      fileHash: null,
      upscaleSuspected: false,
      upscaleReasonTr: null,
      approvalStatus: 'PENDING',
      qualityStatus: 'BLOCKED',
      conflictStatus: 'PENDING_REVIEW',
      issuesTr: [`Eksik bağımsız ifade dosyası: expressions/${expr.id}.png (en az 512 px şeffaf PNG/WebP/SVG gerekli).`],
      importedAt: null,
      updatedAt: now,
    };
  }

  const spriteParts = {} as Record<Dog02SpritePartId, Dog02SpritePartRecord>;
  for (const meta of DOG02_SPRITE_PART_META) {
    spriteParts[meta.id] = {
      id: meta.id,
      labelTr: meta.labelTr,
      boneId: meta.boneId,
      required: true,
      isLegPart: meta.isLegPart,
      assetRole: 'sprite_part',
      blobKey: null,
      byteSize: 0,
      mimeType: null,
      imageUrl: null,
      sourceFileName: null,
      width: 0,
      height: 0,
      fileHash: null,
      hasRealAlpha: false,
      occlusionStatus: meta.occlusionStatus,
      occlusionNoteTr: meta.occlusionNoteTr,
      visible: true,
      zIndex: meta.zIndex,
      pivotX: meta.pivotX,
      pivotY: meta.pivotY,
      jointX: meta.jointX,
      jointY: meta.jointY,
      offsetX: meta.offsetX,
      offsetY: meta.offsetY,
      scale: 1,
      rotationDeg: 0,
      overlapFeatherPx: 4,
      maskTolerance: 24,
      maskFeatherPx: 1,
      legSegments: meta.isLegPart
        ? {
            hasJointSegmentation: false,
            upperSplitNormY: 0.42,
            lowerSplitNormY: 0.78,
            upperLabelTr: meta.id.startsWith('front') ? 'Üst Kol / Omuz' : 'Uyluk / Kalça',
            lowerLabelTr: meta.id.startsWith('front') ? 'Ön Kol / Bilek' : 'Alt Bacak / Aşık',
            pawLabelTr: 'Pati Segmenti',
            upperReady: false,
            lowerReady: false,
            pawReady: false,
          }
        : undefined,
      approvalStatus: 'PENDING',
      conflictStatus: 'PENDING_REVIEW',
      importedAt: null,
    };
  }

  const hasAnyRefBlob = referenceFiles.some((r) => Boolean(r.displayUrl));

  return {
    characterId: 'LAB_DOG_02',
    version: DOG02_PACKAGE_VERSION,
    nameTr: 'LAB_DOG_02 · Küçük Irk Kahverengi-Beyaz Köpek',
    packageStatus: 'BLOCKED_HIGH_RES_SOURCE',
    manifestRawJson,
    qualityReportRawMd,
    importGuideRawMd,
    identityProfile: createDog02IdentityProfile(),
    referenceFiles,
    identityTraits: createInitialDog02IdentityTraits(),
    discrepancies: createInitialDog02Discrepancies(),
    conflicts: initialConflicts,
    palette: DOG02_DEFAULT_PALETTE,
    views,
    expressions,
    expressionControls: createDefaultExpressionControls(),
    spriteParts,
    atlasBlobKey: null,
    atlasUrl: null,
    atlasJson: null,
    animations: createInitialDog02Animations(),
    animationTestRunReport: null,
    persistence: createDefaultPersistenceTelemetry(hasAnyRefBlob ? 'initial_seed' : 'recovery_needed'),
    recoveryWorkspace: createInitialRecoveryWorkspaceState('LAB_DOG_02', referenceFiles),
    timelineLinked: true,
    userApprovedForProduction: false,
    reviewerNote: '',
    updatedAt: now,
  };
}

// === SPRITE ATLAS PACKER (ONLY FROM REAL INDEPENDENT SPRITES) ===

export async function packDog02SpritesIntoAtlas(
  parts: Dog02SpritePartRecord[]
): Promise<{ atlasBlobKey: string; atlasUrl: string; atlasJson: CharacterSpriteAtlasJson }> {
  const readyParts = parts
    .filter((p) => Boolean(p.imageUrl) && p.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  if (readyParts.length === 0) {
    throw new Error('Atlas oluşturmak için en az bir gerçek bağımsız sprite parçası yüklenmelidir. Birleşik referans paneli atlas olarak kabul edilmez.');
  }

  const loaded = await Promise.all(
    readyParts.map(async (part) => ({
      part,
      img: await loadDog02Image(part.imageUrl!),
    }))
  );

  const padding = 16;
  const cols = 4;
  const rows = Math.max(1, Math.ceil(loaded.length / cols));
  const colWidths = new Array(cols).fill(0);
  const rowHeights = new Array(rows).fill(0);

  loaded.forEach(({ img }, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    colWidths[col] = Math.max(colWidths[col], img.naturalWidth || img.width);
    rowHeights[row] = Math.max(rowHeights[row], img.naturalHeight || img.height);
  });

  const atlasW = Math.max(256, colWidths.reduce((s, w) => s + w, 0) + padding * (cols + 1));
  const atlasH = Math.max(256, rowHeights.reduce((s, h) => s + h, 0) + padding * (rows + 1));

  const canvas = document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D bağlamı oluşturulamadı.');
  ctx.clearRect(0, 0, atlasW, atlasH);

  const frames: Record<string, CharacterSpriteAtlasFrame> = {};
  let curY = padding;
  for (let r = 0; r < rows; r++) {
    let curX = padding;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx < loaded.length) {
        const { part, img } = loaded[idx];
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        ctx.drawImage(img, curX, curY, w, h);
        frames[part.id] = {
          labelTr: part.labelTr,
          fileName: `sprites/${part.id}.png`,
          x: curX,
          y: curY,
          w,
          h,
        };
      }
      curX += colWidths[c] + padding;
    }
    curY += rowHeights[r] + padding;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Atlas PNG Blob oluşturulamadı.'));
    }, 'image/png');
  });
  const atlasBlobKey = 'LAB_DOG_02::atlas::main';
  const atlasUrl = registerDog02AssetBlob(atlasBlobKey, blob);

  return {
    atlasBlobKey,
    atlasUrl,
    atlasJson: {
      characterId: 'LAB_DOG_02',
      version: DOG02_PACKAGE_VERSION,
      atlasWidth: atlasW,
      atlasHeight: atlasH,
      frames,
    },
  };
}

// === QUALITY CONTROL ENGINE (14 CHECKS: PASS / FAIL / BLOCKED / NOT_VERIFIED) ===

export function evaluateDog02QualityControl(state: Dog02PackageState): Dog02ValidationReport {
  const viewList = Object.values(state.views);
  const exprList = Object.values(state.expressions);
  const spriteList = Object.values(state.spriteParts);

  const missingHighResViews = viewList
    .filter((v) => v.qualityStatus !== 'PASS' || !v.imageUrl || v.upscaleSuspected)
    .map((v) => v.slotKey as Dog02ViewSlotId);

  const missingExpressions = exprList
    .filter((e) => e.qualityStatus !== 'PASS' || !e.imageUrl || e.upscaleSuspected)
    .map((e) => e.slotKey as Dog02ExpressionId);

  const missingSpriteParts = spriteList
    .filter((p) => !p.imageUrl || !p.hasRealAlpha)
    .map((p) => p.id);

  const unapprovedViews = viewList.filter((v) => v.approvalStatus !== 'APPROVED').length;
  const unapprovedExprs = exprList.filter((e) => e.approvalStatus !== 'APPROVED').length;
  const unapprovedSprites = spriteList.filter((p) => p.approvalStatus !== 'APPROVED').length;
  const unapprovedItemsCount = unapprovedViews + unapprovedExprs + unapprovedSprites;

  const refIntegrityPass =
    state.referenceFiles.length === 5 &&
    state.referenceFiles.every((r) => r.hashMatches && r.byteSize > 0 && Boolean(r.computedSha256));

  const unresolvedConflicts = (state.conflicts ?? []).filter(
    (c) => c.userApprovalStatus === 'CONFLICTED'
  );
  const unresolvedConflictsCount = unresolvedConflicts.length;

  const anyLowResRejected =
    viewList.some((v) => v.source === 'lowres_reference_rejected') ||
    exprList.some((e) => e.source === 'lowres_reference_rejected');

  const allHighResViewsPass = missingHighResViews.length === 0;
  const allSpritesProvided = missingSpriteParts.length === 0;
  const allSpritesApproved = spriteList.every(
    (p) => Boolean(p.imageUrl) && p.hasRealAlpha && p.approvalStatus === 'APPROVED'
  );
  const allLegsSegmented = spriteList
    .filter((p) => p.isLegPart)
    .every((p) => p.legSegments?.hasJointSegmentation);

  const allDiscrepanciesAck = state.discrepancies.every((d) => d.acknowledgedByUser);
  const allTraitsConfirmed = state.identityTraits.every((t) => t.confirmed);

  const eyeTraitConfirmed =
    state.identityTraits.find((t) => t.id === 'eyes')?.confirmed ?? false;
  const collarTraitConfirmed =
    (state.identityTraits.find((t) => t.id === 'collar')?.confirmed ?? false) &&
    (state.identityTraits.find((t) => t.id === 'pendant')?.confirmed ?? false);

  const animTestedPass = Boolean(state.animationTestRunReport?.passed);
  const walkFourBeatPass = Boolean(state.animationTestRunReport?.gaitFourBeatVerified);
  const pawSlipPass =
    state.animationTestRunReport !== null && state.animationTestRunReport.maxPawSlipPx <= 2.5;
  const jointGapPass =
    state.animationTestRunReport !== null && state.animationTestRunReport.maxJointGapPx <= 1.2;

  const matchedHashCount = state.referenceFiles.filter((r) => r.hashMatches && r.byteSize > 0).length;

  const checks: Dog02ValidationCheck[] = [
    {
      id: 'qc_file_integrity',
      labelTr: '1. Dosya Bütünlüğü (SHA-256 & manifest.json)',
      category: 'import',
      status: refIntegrityPass ? 'PASS' : 'FAIL',
      evidenceTr: refIntegrityPass
        ? `5 referans dosyasının tamamı gerçek Blob baytları üzerinden SHA-256 doğrulamasından geçti (${matchedHashCount}/5 eşleşme).`
        : `${matchedHashCount}/5 referans dosyası SHA-256 ile doğrulandı; gerçek Blob + manifest SHA-256 eşleşmesi eksik.`,
      requiredActionTr: refIntegrityPass ? 'Doğrulandı.' : 'Geçerli LAB_DOG_02 ZIP paketini içe aktarın.',
    },
    {
      id: 'qc_resolution',
      labelTr: '2. Görsel Çözünürlük (≥ 1600 px Uzun Kenar)',
      category: 'assets',
      status: allHighResViewsPass ? 'PASS' : anyLowResRejected ? 'FAIL' : 'BLOCKED',
      evidenceTr: allHighResViewsPass
        ? '5 tam boy görünümün tümü ≥ 1600 px yüksek çözünürlükte.'
        : `Mevcut referanslar düşük çözünürlüklü (master_crop 143×166 px, turnaround 543×216 px). Eksik/yetersiz görünümler: ${missingHighResViews.join(', ')}.`,
      requiredActionTr: 'master, front, three_quarter, side, back için ≥1600 px özgün çizim yükleyin.',
    },
    {
      id: 'qc_real_alpha',
      labelTr: '3. Gerçek Alfa Kanalı (Şeffaf Arka Plan)',
      category: 'assets',
      status: allHighResViewsPass && allSpritesProvided
        ? 'PASS'
        : state.referenceFiles.some((r) => r.actualWidth > 0) &&
          state.referenceFiles.every((r) => r.transparentPct === 0)
        ? 'FAIL'
        : 'BLOCKED',
      evidenceTr:
        allHighResViewsPass && allSpritesProvided
          ? 'Tüm yüklenen görünümler ve sprite parçaları gerçek alfa transparanlığına sahip.'
          : state.referenceFiles.some((r) => r.actualWidth > 0)
          ? 'Referans dosyalar RGBA olmasına karşın alfa aralığı 107–252 (%0 transparan piksel); arka plan opak mint/mavi renkte.'
          : 'Referans dosyalar sunucuda yok ve yüksek çözünürlüklü şeffaf PNG/WebP/SVG varlıklar henüz yüklenmedi.',
      requiredActionTr: 'Arka planı temizlenmiş gerçek şeffaf PNG/WebP/SVG varlıklar yükleyin.',
    },
    {
      id: 'qc_character_identity',
      labelTr: '4. Karakter Kimliği & Varlık Çelişki Kilidi',
      category: 'identity',
      status:
        allTraitsConfirmed && allDiscrepanciesAck && eyeTraitConfirmed && unresolvedConflictsCount === 0
          ? 'PASS'
          : 'BLOCKED',
      evidenceTr:
        allTraitsConfirmed && allDiscrepanciesAck && unresolvedConflictsCount === 0
          ? 'Kalıcı LAB_DOG_02 kimlik profili (master_crop.png) ve çelişki yönetimi onaylandı.'
          : `${unresolvedConflictsCount} çözülmemiş varlık çelişkisi mevcut (Göz rengi, ön bacak benek, kenar taşması). Çelişkili varlıklar üretime kilitli.`,
      requiredActionTr: 'Varlık Çelişki Yöneticisi üzerinden tüm CONFLICTED kayıtları hizalı dosyayla değiştirin veya inceleyin.',
    },
    {
      id: 'qc_fur_consistency',
      labelTr: '5. Kürk Deseni Tutarlılığı',
      category: 'identity',
      status:
        allHighResViewsPass && allDiscrepanciesAck && unresolvedConflictsCount === 0
          ? 'PASS'
          : 'FAIL',
      evidenceTr:
        allHighResViewsPass && allDiscrepanciesAck && unresolvedConflictsCount === 0
          ? 'Yüksek çözünürlüklü 5 açı arasında kürk lekeleri tutarlı.'
          : 'sprite_reference_panel içindeki ön bacak beneği ve arka kalça lekesi master_crop.png + turnaround_panel.png ile çelişiyor.',
      requiredActionTr: 'Ön bacak ve sırt lekeleri master_crop.png standardına uygun yüksek çözünürlüklü çizimleri yükleyin.',
    },
    {
      id: 'qc_collar_consistency',
      labelTr: '6. Mavi Tasma & Altın Madalyon Tutarlılığı',
      category: 'identity',
      status:
        collarTraitConfirmed &&
        state.spriteParts.collar.imageUrl &&
        state.spriteParts.pendant.imageUrl
          ? 'PASS'
          : collarTraitConfirmed
          ? 'BLOCKED'
          : 'NOT_VERIFIED',
      evidenceTr:
        state.spriteParts.collar.imageUrl && state.spriteParts.pendant.imageUrl
          ? 'Mavi tasma ve altın madalyon bağımsız sprite olarak ayrıldı ve harekete bağlandı.'
          : 'Referanslarda mavi tasma ve altın madalyon mevcut, ancak bağımsız collar ve pendant sprite parçaları yüklenmedi.',
      requiredActionTr: 'collar.png ve pendant.png parçalarını bağımsız yükleyin.',
    },
    {
      id: 'qc_sprite_links',
      labelTr: '7. Bağımsız Sprite Parçaları (21 Parça + Eklem Segmenti)',
      category: 'sprite',
      status: allSpritesProvided && allLegsSegmented ? 'PASS' : 'BLOCKED',
      evidenceTr: allSpritesProvided
        ? `21/21 parça yüklendi. Bacak segmentasyonu: ${allLegsSegmented ? 'Hazır' : 'Eksik'}.`
        : `${21 - missingSpriteParts.length}/21 sprite parçası yüklü. Eksik/örtülü parçalar: ${missingSpriteParts.slice(0, 6).join(', ')}${missingSpriteParts.length > 6 ? '...' : ''}.`,
      requiredActionTr: 'Sprite Editor içinde tüm 21 anatomik parçayı ve bacak eklem segmentlerini tamamlayın.',
    },
    {
      id: 'qc_pivot_accuracy',
      labelTr: '8. Pivot & Eklem Çapası Doğruluğu',
      category: 'sprite',
      status: allSpritesProvided ? (allSpritesApproved ? 'PASS' : 'NOT_VERIFIED') : 'NOT_VERIFIED',
      evidenceTr: allSpritesProvided
        ? 'Tüm parçalar için pivot ve eklem koordinatları kaydedildi.'
        : 'Bağımsız sprite dosyaları yüklenmeden gerçek piksel pivot doğrulanamaz.',
      requiredActionTr: 'Sprite parçalarını yükleyip Sprite Editor üzerinden pivot noktalarını onaylayın.',
    },
    {
      id: 'qc_rig_hierarchy',
      labelTr: '9. PixiJS Rig Hiyerarşisi & Atlas Bağlantısı',
      category: 'rig',
      status: allSpritesApproved && state.atlasUrl ? (animTestedPass ? 'PASS' : 'NOT_VERIFIED') : 'BLOCKED',
      evidenceTr:
        allSpritesApproved && state.atlasUrl
          ? 'Onaylı sprite atlası ve kemik hiyerarşisi PixiJS sahnesine bağlandı.'
          : 'Onaylanmış bağımsız sprite parçaları ve gerçek sprite atlas olmadığı için rig oluşturma engellendi.',
      requiredActionTr: '21 sprite parçasını onaylayıp Sprite Atlas oluşturun.',
    },
    {
      id: 'qc_joint_gaps',
      labelTr: '10. Eklem Boşlukları & Seamless Joint Blending',
      category: 'rig',
      status: animTestedPass ? (jointGapPass ? 'PASS' : 'FAIL') : 'NOT_VERIFIED',
      evidenceTr: animTestedPass
        ? `Ölçülen maksimum eklem boşluğu: ${state.animationTestRunReport!.maxJointGapPx.toFixed(2)} px.`
        : 'Gerçek sprite rig testi çalıştırılmadı.',
      requiredActionTr: 'Rig onaylandıktan sonra canlı animasyon doğrulama testini çalıştırın.',
    },
    {
      id: 'qc_paw_slip',
      labelTr: '11. Pati Kayması & Zemin Teması (Ground Contact)',
      category: 'animation',
      status: animTestedPass ? (pawSlipPass ? 'PASS' : 'FAIL') : 'NOT_VERIFIED',
      evidenceTr: animTestedPass
        ? `Ölçülen maksimum pati kayması: ${state.animationTestRunReport!.maxPawSlipPx.toFixed(2)} px.`
        : 'Zemin teması ve pati kayma testi henüz yapılmadı.',
      requiredActionTr: 'Canlı yürüyüş önizlemesini çalıştırıp pati kayma ölçümünü tamamlayın.',
    },
    {
      id: 'qc_walk_cycle',
      labelTr: '12. Dört Vuruşlu Köpek Yürüyüş Döngüsü (dog.walk)',
      category: 'animation',
      status: walkFourBeatPass ? 'PASS' : 'NOT_VERIFIED',
      evidenceTr: walkFourBeatPass
        ? '4-vuruşlu köpek yürüyüş sırası (Arka Sol -> Ön Sol -> Arka Sağ -> Ön Sağ) doğrulandı.'
        : 'Dört vuruşlu yürüyüş gerçek sprite parçaları olmadan doğrulanamaz.',
      requiredActionTr: 'Onaylı 4 bacak ve pati sprite’ları ile dog.walk testini çalıştırın.',
    },
    {
      id: 'qc_animation_continuity',
      labelTr: '13. Nefes, Göz Kırpma & Kuyruk Sürekliliği',
      category: 'animation',
      status: animTestedPass ? 'PASS' : 'NOT_VERIFIED',
      evidenceTr: animTestedPass
        ? `Nefes: ±${state.animationTestRunReport!.breathDeltaPx.toFixed(2)} px, Kırpma: %${Math.round(state.animationTestRunReport!.blinkMaxClosure * 100)}, Kuyruk: ${state.animationTestRunReport!.tailSwingPx.toFixed(1)} px.`
        : 'Statik görseller animasyon testi olarak kabul edilmez; canlı rig testi bekleniyor.',
      requiredActionTr: 'Animasyon önizlemesinde doğrulama testini çalıştırın.',
    },
    {
      id: 'qc_master_timeline',
      labelTr: '14. Master Timeline Uyumluluğu & Kimlik Kaydı',
      category: 'timeline',
      status: state.timelineLinked ? (state.userApprovedForProduction ? 'PASS' : 'BLOCKED') : 'NOT_VERIFIED',
      evidenceTr: state.userApprovedForProduction
        ? 'LAB_DOG_02 kimliği Master Timeline sahne komutlarıyla tam üretim kullanımına açık.'
        : 'LAB_DOG_02 kayıt sistemine ve Master Timeline şemasına bağlandı; yüksek çözünürlüklü varlık ve kullanıcı onayı gelene kadar üretim kullanımı kilitli (BLOCKED).',
      requiredActionTr: state.userApprovedForProduction
        ? 'Üretime hazır.'
        : 'Yüksek çözünürlüklü varlıklar, rig ve animasyon testleri geçtikten sonra kullanıcı onayı verin.',
    },
  ];

  let overallStatus: Dog02ValidationReport['overallStatus'] = 'BLOCKED_HIGH_RES_SOURCE';
  if (allHighResViewsPass && missingExpressions.length === 0) {
    if (!allSpritesProvided) {
      overallStatus = 'BLOCKED_SPRITES';
    } else if (state.userApprovedForProduction && animTestedPass) {
      overallStatus = 'PRODUCTION_READY';
    } else {
      overallStatus = 'READY_FOR_APPROVAL';
    }
  }

  return {
    characterId: 'LAB_DOG_02',
    overallStatus,
    rigStatus: allSpritesApproved && animTestedPass ? 'PASS' : allSpritesProvided ? 'NOT_VERIFIED' : 'BLOCKED',
    animationStatus: animTestedPass ? 'PASS' : allSpritesProvided ? 'NOT_VERIFIED' : 'BLOCKED',
    productionReady: Boolean(
      state.userApprovedForProduction &&
        allHighResViewsPass &&
        missingExpressions.length === 0 &&
        allSpritesApproved &&
        animTestedPass &&
        unresolvedConflictsCount === 0
    ),
    missingHighResViews,
    missingExpressions,
    missingSpriteParts,
    unresolvedConflictsCount,
    unapprovedItemsCount,
    checks,
    generatedAt: new Date().toISOString(),
  };
}

export function buildDog02RigJson(state: Dog02PackageState) {
  return {
    version: 'V1.0.2-DOG-RIG',
    characterId: 'LAB_DOG_02',
    renderer: 'pixi-webgl2-mesh',
    status: state.animationTestRunReport?.passed ? 'VERIFIED' : 'BLOCKED_SPRITES_REQUIRED',
    bones: [
      { id: 'root', parentId: null, labelTr: 'Kök (Zemin)' },
      { id: 'pelvis', parentId: 'root', labelTr: 'Pelvis / Kalça' },
      { id: 'torso', parentId: 'pelvis', labelTr: 'Gövde (Mesh Nefes)' },
      { id: 'chest', parentId: 'torso', labelTr: 'Göğüs Kafesi' },
      { id: 'collar', parentId: 'chest', labelTr: 'Mavi Tasma' },
      { id: 'pendant', parentId: 'collar', labelTr: 'Altın Madalyon (İkincil Hareket)' },
      { id: 'head', parentId: 'chest', labelTr: 'Baş' },
      { id: 'left_ear', parentId: 'head', labelTr: 'Sol Sarkık Kulak' },
      { id: 'right_ear', parentId: 'head', labelTr: 'Sağ Sarkık Kulak' },
      { id: 'jaw', parentId: 'head', labelTr: 'Alt Çene & Ağız' },
      { id: 'tail_base', parentId: 'pelvis', labelTr: 'Kuyruk (Mesh Salınım)' },
      { id: 'front_left_shoulder', parentId: 'chest', labelTr: 'Ön Sol Bacak IK (Omuz->Dirsek->Bilek->Pati)' },
      { id: 'front_right_shoulder', parentId: 'chest', labelTr: 'Ön Sağ Bacak IK (Omuz->Dirsek->Bilek->Pati)' },
      { id: 'rear_left_hip', parentId: 'pelvis', labelTr: 'Arka Sol Bacak IK (Kalça->Diz->Aşık->Pati)' },
      { id: 'rear_right_hip', parentId: 'pelvis', labelTr: 'Arka Sağ Bacak IK (Kalça->Diz->Aşık->Pati)' },
    ],
    gaitModel: {
      type: 'canine_four_beat_walk',
      footfallOrder: ['rear_left_leg', 'front_left_leg', 'rear_right_leg', 'front_right_leg'],
      phaseOffsetsRad: {
        rear_left_leg: 0,
        front_left_leg: Math.PI * 0.5,
        rear_right_leg: Math.PI,
        front_right_leg: Math.PI * 1.5,
      },
    },
    spriteBindings: Object.fromEntries(
      Object.values(state.spriteParts).map((p) => [
        p.id,
        {
          boneId: p.boneId,
          ready: Boolean(p.imageUrl && p.hasRealAlpha),
          pivot: { x: p.pivotX, y: p.pivotY },
          joint: { x: p.jointX, y: p.jointY },
          zIndex: p.zIndex,
        },
      ])
    ),
  };
}

export function buildDog02QualityReportMarkdown(
  state: Dog02PackageState,
  validation: Dog02ValidationReport
): string {
  const lines = [
    `# LAB_DOG_02 Teknik Kalite ve Doğrulama Raporu (VetShort Lab ${DOG02_PACKAGE_VERSION})`,
    `- Oluşturulma Tarihi: ${validation.generatedAt}`,
    `- Genel Paket Durumu: **${validation.overallStatus}**`,
    `- Rig Durumu: **${validation.rigStatus}**`,
    `- Animasyon Durumu: **${validation.animationStatus}**`,
    `- Üretim Kullanımına Hazır: **${validation.productionReady ? 'EVET' : 'HAYIR (BLOCKED)'}**`,
    `- Kalıcı Depolama (IndexedDB): ${state.persistence.dbName} v${state.persistence.dbVersion} (${state.persistence.storedBlobCount} Blob, ${state.persistence.totalBlobBytes} byte, kaynak=${state.persistence.sourceMode})`,
    '',
    '## 1. İncelenen Referans Dosyaları (SHA-256, Boyut, MIME & Çözünürlük)',
    ...state.referenceFiles.map(
      (r) =>
        `- \`${r.path}\`: ${r.actualWidth}×${r.actualHeight} px · ${r.byteSize} byte · ${r.mimeType} · Rol=${r.role} · Çelişki=${r.conflictStatus} · Alfa [${r.alphaExtrema[0]}, ${r.alphaExtrema[1]}] (%${r.transparentPct} şeffaf) · SHA256 Eşleşme: ${r.hashMatches ? 'PASS' : 'FAIL'}`
    ),
    '',
    '## 2. Varlık Çelişki Yönetimi',
    ...(state.conflicts ?? []).map(
      (c) =>
        `- [${c.userApprovalStatus}] ${c.affectedAsset} ↔ ${c.primaryReference} | ${c.conflictingAttributeTr} → Standart: ${c.recommendedStandardTr}`
    ),
    '',
    '## 3. Eksik Yüksek Çözünürlüklü Varlıklar',
    `- Eksik Görünümler (≥1600 px): ${validation.missingHighResViews.length > 0 ? validation.missingHighResViews.join(', ') : 'Yok'}`,
    `- Eksik İfadeler (12): ${validation.missingExpressions.length > 0 ? validation.missingExpressions.join(', ') : 'Yok'}`,
    `- Eksik/Örtülü Sprite Parçaları (21): ${validation.missingSpriteParts.length > 0 ? validation.missingSpriteParts.join(', ') : 'Yok'}`,
    '',
    '## 4. 14 Maddelik Kalite Kontrol Sonuçları',
    ...validation.checks.map(
      (c) => `- **${c.status}** | ${c.labelTr}: ${c.evidenceTr}`
    ),
  ];
  return lines.join('\n');
}

// === ZIP EXPORT & IMPORT (LAB_DOG_02/ STRUCTURE) ===

async function urlToUint8Array(
  url: string | null | undefined,
  blobKey?: string | null
): Promise<Uint8Array> {
  if (blobKey) {
    const cached = inMemoryBlobCache.get(blobKey);
    if (cached) {
      return new Uint8Array(await cached.arrayBuffer());
    }
  }
  if (!url) {
    throw new Error('Varlık için geçerli URL veya Blob bulunamadı.');
  }
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Varlık okunamadı: ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function exportDog02PackageZip(
  state: Dog02PackageState,
  validation: Dog02ValidationReport
): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder('LAB_DOG_02')!;

  const refFolder = root.folder('reference')!;
  const turnaroundFolder = root.folder('turnaround')!;
  const exprFolder = root.folder('expressions')!;
  const spritesFolder = root.folder('sprites')!;
  const animFolder = root.folder('animations')!;
  const previewFolder = root.folder('preview')!;

  for (const refFile of state.referenceFiles) {
    if (!refFile.displayUrl && !inMemoryBlobCache.has(refFile.blobKey)) continue;
    const relName = refFile.path.replace(/^reference\//, '');
    refFolder.file(relName, await urlToUint8Array(refFile.displayUrl, refFile.blobKey));
  }

  for (const view of Object.values(state.views)) {
    if ((view.imageUrl || getDog02CachedBlob(view.blobKey)) && view.format) {
      turnaroundFolder.file(
        `${view.slotKey}.${view.format}`,
        await urlToUint8Array(view.imageUrl, view.blobKey)
      );
    }
  }

  for (const expr of Object.values(state.expressions)) {
    if ((expr.imageUrl || getDog02CachedBlob(expr.blobKey)) && expr.format) {
      exprFolder.file(
        `${expr.slotKey}.${expr.format}`,
        await urlToUint8Array(expr.imageUrl, expr.blobKey)
      );
    }
  }

  for (const part of Object.values(state.spriteParts)) {
    if (part.imageUrl || getDog02CachedBlob(part.blobKey)) {
      spritesFolder.file(`${part.id}.png`, await urlToUint8Array(part.imageUrl, part.blobKey));
    }
  }
  if (state.atlasUrl || getDog02CachedBlob(state.atlasBlobKey)) {
    spritesFolder.file('atlas.png', await urlToUint8Array(state.atlasUrl, state.atlasBlobKey));
  }

  animFolder.file('animations.json', JSON.stringify(state.animations, null, 2));
  previewFolder.file(
    'preview_status.json',
    JSON.stringify(
      {
        characterId: 'LAB_DOG_02',
        animationTestRunReport: state.animationTestRunReport,
        note: state.animationTestRunReport
          ? 'Canlı PixiJS animasyon testi kaydedildi.'
          : 'Animasyon testi henüz BLOCKED durumundadır; gerçek sprite varlıkları gereklidir.',
      },
      null,
      2
    )
  );

  root.file(
    'character.json',
    JSON.stringify(
      {
        characterId: state.characterId,
        version: state.version,
        nameTr: state.nameTr,
        identityProfile: state.identityProfile,
        identityTraits: state.identityTraits,
        discrepancies: state.discrepancies,
        conflicts: state.conflicts,
        expressionControls: state.expressionControls,
        timelineLinked: state.timelineLinked,
        userApprovedForProduction: state.userApprovedForProduction,
      },
      null,
      2
    )
  );
  root.file('palette.json', JSON.stringify(state.palette, null, 2));
  root.file(
    'atlas.json',
    JSON.stringify(
      state.atlasJson ?? {
        characterId: 'LAB_DOG_02',
        version: state.version,
        status: 'BLOCKED_NO_INDEPENDENT_SPRITES',
        frames: {},
      },
      null,
      2
    )
  );
  root.file('rig.json', JSON.stringify(buildDog02RigJson(state), null, 2));
  root.file(
    'manifest.json',
    JSON.stringify(
      {
        characterId: 'LAB_DOG_02',
        status: validation.overallStatus,
        rigStatus: validation.rigStatus,
        animationStatus: validation.animationStatus,
        productionReady: validation.productionReady,
        assets: state.referenceFiles.map((r) => ({
          path: r.path,
          width: r.actualWidth || r.manifestWidth,
          height: r.actualHeight || r.manifestHeight,
          mode: r.mode,
          alpha_extrema: r.alphaExtrema,
          sha256: r.computedSha256 || r.manifestSha256,
          role: r.role,
          byteSize: r.byteSize,
          mimeType: r.mimeType,
        })),
        views: Object.values(state.views).map((v) => ({
          slot: v.slotKey,
          width: v.width,
          height: v.height,
          fileHash: v.fileHash,
          byteSize: v.byteSize,
          mimeType: v.mimeType,
          qualityStatus: v.qualityStatus,
          approvalStatus: v.approvalStatus,
        })),
        expressions: Object.values(state.expressions).map((e) => ({
          slot: e.slotKey,
          width: e.width,
          height: e.height,
          fileHash: e.fileHash,
          byteSize: e.byteSize,
          mimeType: e.mimeType,
          qualityStatus: e.qualityStatus,
          approvalStatus: e.approvalStatus,
        })),
        spritesCount: Object.values(state.spriteParts).filter((p) => Boolean(p.imageUrl)).length,
      },
      null,
      2
    )
  );
  root.file('validation.json', JSON.stringify(validation, null, 2));
  root.file('QUALITY_REPORT.md', buildDog02QualityReportMarkdown(state, validation));

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function importDog02PackageZip(
  file: File,
  currentState: Dog02PackageState
): Promise<{ nextState: Dog02PackageState; summaryTr: string }> {
  const zip = await JSZip.loadAsync(file);
  const allPaths = Object.keys(zip.files).filter((p) => !zip.files[p].dir);

  const findZipFile = (suffix: string) =>
    allPaths.find((p) => p === suffix || p === `LAB_DOG_02/${suffix}` || p.endsWith(`/${suffix}`));

  const now = new Date().toISOString();
  const nextConflicts = currentState.conflicts.map((c) => ({ ...c }));

  const nextState: Dog02PackageState = {
    ...currentState,
    version: DOG02_PACKAGE_VERSION,
    referenceFiles: currentState.referenceFiles.map((r) => ({ ...r })),
    views: { ...currentState.views },
    expressions: { ...currentState.expressions },
    spriteParts: { ...currentState.spriteParts },
    conflicts: nextConflicts,
    persistence: {
      ...currentState.persistence,
      sourceMode: 'zip_import',
    },
    updatedAt: now,
  };

  let importedViews = 0;
  let importedExpressions = 0;
  let importedSprites = 0;
  let inspectedRefs = 0;
  let matchedRefs = 0;

  const manifestEntry = findZipFile('manifest.json');
  const manifestShaMap: Record<string, string> = {};
  if (manifestEntry) {
    nextState.manifestRawJson = await zip.files[manifestEntry].async('string');
    try {
      const parsedM = JSON.parse(nextState.manifestRawJson) as Partial<ManifestJsonRaw>;
      for (const a of parsedM.assets ?? []) {
        manifestShaMap[a.path] = a.sha256;
      }
    } catch {
      // ignore invalid manifest JSON inside user ZIP
    }
  }

  const reportEntry = findZipFile('QUALITY_REPORT.md');
  if (reportEntry) {
    nextState.qualityReportRawMd = await zip.files[reportEntry].async('string');
  }
  const importGuideEntry = findZipFile('GOOGLE_AI_STUDIO_IMPORT.md');
  if (importGuideEntry) {
    nextState.importGuideRawMd = await zip.files[importGuideEntry].async('string');
  }

  for (const refItem of nextState.referenceFiles) {
    const matchPath = findZipFile(refItem.path);
    if (matchPath) {
      const bytes = await zip.files[matchPath].async('uint8array');
      const analyzed = await analyzeImageBytesAndAlpha(bytes, 'image/png');
      inspectedRefs++;
      const expectedSha = manifestShaMap[refItem.path] ?? refItem.manifestSha256;
      const hashMatches = analyzed.sha256 === expectedSha;
      if (hashMatches) matchedRefs++;
      const blobKey = refItem.blobKey || `LAB_DOG_02::ref::${refItem.path}`;
      const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);
      const idx = nextState.referenceFiles.findIndex((r) => r.path === refItem.path);
      if (idx >= 0) {
        const meta = REFERENCE_ASSET_URLS[refItem.path];
        nextState.referenceFiles[idx] = {
          ...nextState.referenceFiles[idx],
          displayUrl: objectUrl,
          blobKey,
          byteSize: analyzed.byteSize,
          mimeType: 'image/png',
          actualWidth: analyzed.width,
          actualHeight: analyzed.height,
          alphaExtrema: [analyzed.alpha.minAlpha, analyzed.alpha.maxAlpha],
          transparentPct: analyzed.alpha.transparentPct,
          manifestSha256: expectedSha,
          computedSha256: analyzed.sha256,
          hashMatches,
          role: 'reference_only',
          validationStatus: hashMatches ? 'PASS' : 'FAIL',
          conflictStatus: resolveReferenceConflictStatus(refItem.path, nextConflicts),
          importedAt: now,
          notesTr: meta?.notesTr ?? nextState.referenceFiles[idx].notesTr,
        };
      }
    }
  }

  for (const slot of DOG02_VIEW_SLOTS) {
    const candidate =
      findZipFile(`turnaround/${slot.id}.png`) ??
      findZipFile(`turnaround/${slot.id}.webp`) ??
      findZipFile(`turnaround/${slot.id}.svg`);
    if (candidate) {
      const bytes = await zip.files[candidate].async('uint8array');
      const ext = candidate.endsWith('.svg') ? 'svg' : candidate.endsWith('.webp') ? 'webp' : 'png';
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : 'image/png';
      const analyzed = await analyzeImageBytesAndAlpha(bytes, mime);
      const longEdge = Math.max(analyzed.width, analyzed.height);
      const issues: string[] = [];
      if (ext !== 'svg' && longEdge < slot.minLongEdgePx) {
        issues.push(`ZIP içindeki dosya < ${slot.minLongEdgePx} px (${analyzed.width}×${analyzed.height}).`);
      }
      if (!analyzed.alpha.hasRealTransparency) {
        issues.push('ZIP içindeki görselde gerçek transparan alfa kanalı bulunamadı.');
      }
      if (analyzed.upscaleSuspected && analyzed.upscaleReasonTr) {
        issues.push(analyzed.upscaleReasonTr);
      }
      const passed = issues.length === 0;
      const blobKey = `LAB_DOG_02::view::${slot.id}`;
      const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);
      nextState.views[slot.id] = {
        ...nextState.views[slot.id],
        assetId: `LAB_DOG_02_view_${slot.id}_${analyzed.sha256.slice(0, 8)}`,
        assetRole: 'turnaround_view',
        format: ext,
        mimeType: mime,
        byteSize: analyzed.byteSize,
        source: passed ? 'zip_import' : 'lowres_reference_rejected',
        fileName: candidate,
        blobKey,
        imageUrl: objectUrl,
        width: analyzed.width,
        height: analyzed.height,
        longEdgePx: longEdge,
        alpha: analyzed.alpha,
        fileHash: analyzed.sha256,
        upscaleSuspected: analyzed.upscaleSuspected,
        upscaleReasonTr: analyzed.upscaleReasonTr,
        qualityStatus: passed ? 'PASS' : 'FAIL',
        conflictStatus: passed ? 'ALIGNED' : 'CONFLICTED',
        issuesTr: issues,
        importedAt: now,
        updatedAt: now,
      };
      importedViews++;
    }
  }

  for (const expr of DOG02_EXPRESSION_SLOTS) {
    const candidate =
      findZipFile(`expressions/${expr.id}.png`) ??
      findZipFile(`expressions/${expr.id}.webp`) ??
      findZipFile(`expressions/${expr.id}.svg`);
    if (candidate) {
      const bytes = await zip.files[candidate].async('uint8array');
      const ext = candidate.endsWith('.svg') ? 'svg' : candidate.endsWith('.webp') ? 'webp' : 'png';
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : 'image/png';
      const analyzed = await analyzeImageBytesAndAlpha(bytes, mime);
      const longEdge = Math.max(analyzed.width, analyzed.height);
      const issues: string[] = [];
      if (ext !== 'svg' && longEdge < 512) {
        issues.push(`İfade çözünürlüğü < 512 px (${analyzed.width}×${analyzed.height}).`);
      }
      if (!analyzed.alpha.hasRealTransparency) {
        issues.push('İfade dosyasında şeffaf alfa kanalı yok.');
      }
      const passed = issues.length === 0;
      const blobKey = `LAB_DOG_02::expression::${expr.id}`;
      const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);
      nextState.expressions[expr.id] = {
        ...nextState.expressions[expr.id],
        assetId: `LAB_DOG_02_expression_${expr.id}_${analyzed.sha256.slice(0, 8)}`,
        assetRole: 'facial_expression',
        format: ext,
        mimeType: mime,
        byteSize: analyzed.byteSize,
        source: passed ? 'zip_import' : 'lowres_reference_rejected',
        fileName: candidate,
        blobKey,
        imageUrl: objectUrl,
        width: analyzed.width,
        height: analyzed.height,
        longEdgePx: longEdge,
        alpha: analyzed.alpha,
        fileHash: analyzed.sha256,
        qualityStatus: passed ? 'PASS' : 'FAIL',
        conflictStatus: passed ? 'ALIGNED' : 'CONFLICTED',
        issuesTr: issues,
        importedAt: now,
        updatedAt: now,
      };
      importedExpressions++;
    }
  }

  for (const meta of DOG02_SPRITE_PART_META) {
    const candidate =
      findZipFile(`sprites/${meta.id}.png`) ??
      findZipFile(`sprites/${meta.id}.webp`) ??
      findZipFile(`sprites/${meta.id}.svg`);
    if (candidate) {
      const bytes = await zip.files[candidate].async('uint8array');
      const ext = candidate.endsWith('.svg') ? 'svg' : candidate.endsWith('.webp') ? 'webp' : 'png';
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : 'image/png';
      const analyzed = await analyzeImageBytesAndAlpha(bytes, mime);
      const blobKey = `LAB_DOG_02::sprite::${meta.id}`;
      const objectUrl = registerDog02AssetBlob(blobKey, analyzed.blob);
      nextState.spriteParts[meta.id] = {
        ...nextState.spriteParts[meta.id],
        assetRole: 'sprite_part',
        blobKey,
        byteSize: analyzed.byteSize,
        mimeType: mime,
        imageUrl: objectUrl,
        sourceFileName: candidate,
        width: analyzed.width,
        height: analyzed.height,
        fileHash: analyzed.sha256,
        hasRealAlpha: analyzed.alpha.hasRealTransparency,
        occlusionStatus: 'user_provided',
        occlusionNoteTr: `ZIP içinden yüklendi (${analyzed.width}×${analyzed.height} px).`,
        conflictStatus: analyzed.alpha.hasRealTransparency ? 'ALIGNED' : 'CONFLICTED',
        importedAt: now,
      };
      importedSprites++;
    }
  }

  // Re-evaluate conflicts only when clean high-res replacements actually passed
  if (nextState.views.master.qualityStatus === 'PASS') {
    const c = nextConflicts.find((x) => x.id === 'conflict_master_crop_edge');
    if (c) {
      c.userApprovalStatus = 'REPLACED_ALIGNED';
      c.blocksProduction = false;
      c.reviewedAt = now;
    }
  }
  if (
    nextState.views.front.qualityStatus === 'PASS' &&
    nextState.views.three_quarter.qualityStatus === 'PASS' &&
    nextState.views.side.qualityStatus === 'PASS' &&
    nextState.views.back.qualityStatus === 'PASS'
  ) {
    const c = nextConflicts.find((x) => x.id === 'conflict_turnaround_back_patch');
    if (c) {
      c.userApprovalStatus = 'REPLACED_ALIGNED';
      c.blocksProduction = false;
      c.reviewedAt = now;
    }
  }
  if (Object.values(nextState.expressions).every((e) => e.qualityStatus === 'PASS')) {
    const c = nextConflicts.find((x) => x.id === 'conflict_expressions_artifacts');
    if (c) {
      c.userApprovalStatus = 'REPLACED_ALIGNED';
      c.blocksProduction = false;
      c.reviewedAt = now;
    }
  }

  nextState.referenceFiles = nextState.referenceFiles.map((r) => ({
    ...r,
    conflictStatus: resolveReferenceConflictStatus(r.path, nextConflicts),
  }));

  return {
    nextState,
    summaryTr: `ZIP kurtarma/içe aktarma tamamlandı: ${matchedRefs}/${inspectedRefs} referans SHA-256 doğrulandı, ${importedViews} görünüm, ${importedExpressions} yüz ifadesi ve ${importedSprites} sprite parçası Blob olarak yüklendi.`,
  };
}

// === INDEXEDDB PERSISTENCE (vetshort_lab_dog02_db v2: dog02_packages + asset_blobs) ===

function openDog02Db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Tarayıcı IndexedDB desteklemiyor.'));
      return;
    }
    const req = indexedDB.open(DOG02_DB_NAME, DOG02_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DOG02_STORE_NAME)) {
        db.createObjectStore(DOG02_STORE_NAME, { keyPath: 'characterId' });
      }
      if (!db.objectStoreNames.contains(DOG02_BLOB_STORE_NAME)) {
        db.createObjectStore(DOG02_BLOB_STORE_NAME, { keyPath: 'blobKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('LAB_DOG_02 IndexedDB açılamadı.'));
  });
}

export async function saveDog02PackageToDb(
  state: Dog02PackageState
): Promise<Dog02PackageState> {
  const now = new Date().toISOString();
  const blobRecords: Dog02PersistedBlobRecord[] = [];

  for (const refFile of state.referenceFiles) {
    const blob = await resolveBlobFromUrlOrCache(refFile.blobKey, refFile.displayUrl);
    if (!blob) continue;
    const sha256 =
      refFile.computedSha256 || (await computeSha256Hex(new Uint8Array(await blob.arrayBuffer())));
    blobRecords.push({
      blobKey: refFile.blobKey,
      characterId: 'LAB_DOG_02',
      assetRole: refFile.role,
      slotId: refFile.path,
      fileName: refFile.path,
      byteSize: blob.size,
      mimeType: refFile.mimeType || blob.type || 'image/png',
      sha256,
      width: refFile.actualWidth,
      height: refFile.actualHeight,
      approvalStatus: refFile.approvalStatus,
      validationStatus: refFile.validationStatus,
      conflictStatus: refFile.conflictStatus,
      importedAt: refFile.importedAt || now,
      packageVersion: state.version,
      originalBlob: blob,
    });
  }

  for (const view of Object.values(state.views)) {
    const blob = await resolveBlobFromUrlOrCache(view.blobKey, view.imageUrl);
    if (!blob) continue;
    const blobKey = view.blobKey || `LAB_DOG_02::view::${view.slotKey}`;
    const sha256 =
      view.fileHash || (await computeSha256Hex(new Uint8Array(await blob.arrayBuffer())));
    blobRecords.push({
      blobKey,
      characterId: 'LAB_DOG_02',
      assetRole: 'turnaround_view',
      slotId: view.slotKey,
      fileName: view.fileName ?? `${view.slotKey}.png`,
      byteSize: blob.size,
      mimeType: view.mimeType || blob.type || 'image/png',
      sha256,
      width: view.width,
      height: view.height,
      approvalStatus: view.approvalStatus,
      validationStatus: view.qualityStatus,
      conflictStatus: view.conflictStatus,
      importedAt: view.importedAt || now,
      packageVersion: state.version,
      originalBlob: blob,
    });
  }

  for (const expr of Object.values(state.expressions)) {
    const blob = await resolveBlobFromUrlOrCache(expr.blobKey, expr.imageUrl);
    if (!blob) continue;
    const blobKey = expr.blobKey || `LAB_DOG_02::expression::${expr.slotKey}`;
    const sha256 =
      expr.fileHash || (await computeSha256Hex(new Uint8Array(await blob.arrayBuffer())));
    blobRecords.push({
      blobKey,
      characterId: 'LAB_DOG_02',
      assetRole: 'facial_expression',
      slotId: expr.slotKey,
      fileName: expr.fileName ?? `${expr.slotKey}.png`,
      byteSize: blob.size,
      mimeType: expr.mimeType || blob.type || 'image/png',
      sha256,
      width: expr.width,
      height: expr.height,
      approvalStatus: expr.approvalStatus,
      validationStatus: expr.qualityStatus,
      conflictStatus: expr.conflictStatus,
      importedAt: expr.importedAt || now,
      packageVersion: state.version,
      originalBlob: blob,
    });
  }

  for (const part of Object.values(state.spriteParts)) {
    const blob = await resolveBlobFromUrlOrCache(part.blobKey, part.imageUrl);
    if (!blob) continue;
    const blobKey = part.blobKey || `LAB_DOG_02::sprite::${part.id}`;
    const sha256 =
      part.fileHash || (await computeSha256Hex(new Uint8Array(await blob.arrayBuffer())));
    blobRecords.push({
      blobKey,
      characterId: 'LAB_DOG_02',
      assetRole: 'sprite_part',
      slotId: part.id,
      fileName: part.sourceFileName ?? `${part.id}.png`,
      byteSize: blob.size,
      mimeType: part.mimeType || blob.type || 'image/png',
      sha256,
      width: part.width,
      height: part.height,
      approvalStatus: part.approvalStatus,
      validationStatus: part.hasRealAlpha ? 'PASS' : 'FAIL',
      conflictStatus: part.conflictStatus,
      importedAt: part.importedAt || now,
      packageVersion: state.version,
      originalBlob: blob,
    });
  }

  if (state.atlasUrl || state.atlasBlobKey) {
    const atlasBlob = await resolveBlobFromUrlOrCache(
      state.atlasBlobKey ?? 'LAB_DOG_02::atlas::main',
      state.atlasUrl
    );
    if (atlasBlob) {
      const atlasKey = state.atlasBlobKey ?? 'LAB_DOG_02::atlas::main';
      const sha256 = await computeSha256Hex(new Uint8Array(await atlasBlob.arrayBuffer()));
      blobRecords.push({
        blobKey: atlasKey,
        characterId: 'LAB_DOG_02',
        assetRole: 'sprite_atlas',
        slotId: 'atlas',
        fileName: 'sprites/atlas.png',
        byteSize: atlasBlob.size,
        mimeType: 'image/png',
        sha256,
        width: state.atlasJson?.atlasWidth ?? 0,
        height: state.atlasJson?.atlasHeight ?? 0,
        approvalStatus: 'PENDING',
        validationStatus: 'PASS',
        conflictStatus: 'ALIGNED',
        importedAt: now,
        packageVersion: state.version,
        originalBlob: atlasBlob,
      });
    }
  }

  // Persist all V1.0.2.2 recovery workspace Blobs (source, current, and full Undo/Redo history)
  const seenBlobKeys = new Set(blobRecords.map((r) => r.blobKey));
  if (state.recoveryWorkspace) {
    for (const asset of Object.values(state.recoveryWorkspace.managedAssets)) {
      for (const h of asset.history) {
        if (seenBlobKeys.has(h.blobKey)) continue;
        const blob = await resolveBlobFromUrlOrCache(
          h.blobKey,
          h.blobKey === asset.currentBlobKey ? asset.currentUrl : null
        );
        if (!blob) continue;
        seenBlobKeys.add(h.blobKey);
        blobRecords.push({
          blobKey: h.blobKey,
          characterId: 'LAB_DOG_02',
          assetRole: asset.targetKind === 'sprite_part' ? 'sprite_part' : asset.targetKind === 'expression' ? 'facial_expression' : 'turnaround_view',
          slotId: `${asset.targetKind}:${asset.targetSlotKey}:v${h.version}`,
          fileName: `${asset.targetSlotKey}_v${h.version}.png`,
          byteSize: blob.size,
          mimeType: blob.type || 'image/png',
          sha256: h.sha256,
          width: h.width,
          height: h.height,
          approvalStatus: asset.approvalStatus,
          validationStatus: h.classification === 'PRODUCTION_ASSET' ? 'PASS' : 'BLOCKED',
          conflictStatus: 'PENDING_REVIEW',
          importedAt: h.timestamp,
          packageVersion: state.version,
          originalBlob: blob,
        });
      }
    }
  }

  // Ensure every V1.0.2.3 completionPackage item Blob is persisted in asset_blobs
  if (state.completionPackage) {
    for (const item of state.completionPackage.items) {
      if (!item.currentBlobKey || seenBlobKeys.has(item.currentBlobKey)) continue;
      const blob = await resolveBlobFromUrlOrCache(item.currentBlobKey, item.previewUrl);
      if (!blob) continue;
      seenBlobKeys.add(item.currentBlobKey);
      blobRecords.push({
        blobKey: item.currentBlobKey,
        characterId: 'LAB_DOG_02',
        assetRole:
          item.group === 'sprites'
            ? 'sprite_part'
            : item.group === 'expressions'
            ? 'facial_expression'
            : 'turnaround_view',
        slotId: item.assetId,
        fileName: item.exportFileName,
        byteSize: blob.size,
        mimeType: blob.type || 'image/png',
        sha256: item.sha256 ?? (await computeSha256Hex(new Uint8Array(await blob.arrayBuffer()))),
        width: item.width,
        height: item.height,
        approvalStatus:
          item.approvalStatus === 'APPROVED_REFERENCE'
            ? 'APPROVED'
            : item.approvalStatus === 'REJECTED'
            ? 'REJECTED'
            : 'PENDING',
        validationStatus: 'BLOCKED',
        conflictStatus:
          item.identityStatus === 'CONFLICTED'
            ? 'CONFLICTED'
            : item.identityStatus === 'ALIGNED'
            ? 'ALIGNED'
            : 'PENDING_REVIEW',
        importedAt: state.completionPackage.generatedAt || now,
        packageVersion: state.version,
        originalBlob: blob,
      });
    }
  }

  const totalBlobBytes = blobRecords.reduce((sum, r) => sum + r.byteSize, 0);
  const nextPersistence: Dog02PersistenceTelemetry = {
    ...state.persistence,
    dbName: DOG02_DB_NAME,
    dbVersion: DOG02_DB_VERSION,
    storedBlobCount: blobRecords.length,
    totalBlobBytes,
    lastSavedAt: now,
  };

  const sanitizedRecoveryWorkspace: CharacterRecoveryWorkspaceState | undefined =
    state.recoveryWorkspace
      ? {
          ...state.recoveryWorkspace,
          managedAssets: Object.fromEntries(
            Object.entries(state.recoveryWorkspace.managedAssets).map(([k, a]) => [
              k,
              { ...a, currentUrl: '' },
            ])
          ),
        }
      : undefined;

  const sanitizedCompletionPackage: Dog02AssetCompletionPackage | undefined =
    state.completionPackage
      ? {
          ...state.completionPackage,
          items: state.completionPackage.items.map((item) => ({
            ...item,
            previewUrl: '',
          })),
        }
      : undefined;

  // Strip volatile blob:/data: URLs from metadata record; blobs live in asset_blobs
  const metadataPayload: Dog02PackageState = {
    ...state,
    persistence: nextPersistence,
    recoveryWorkspace: sanitizedRecoveryWorkspace,
    completionPackage: sanitizedCompletionPackage,
    referenceFiles: state.referenceFiles.map((r) => ({
      ...r,
      displayUrl: '',
    })),
    views: Object.fromEntries(
      Object.entries(state.views).map(([k, v]) => [k, { ...v, imageUrl: null }])
    ) as Record<Dog02ViewSlotId, Dog02AssetSlotRecord>,
    expressions: Object.fromEntries(
      Object.entries(state.expressions).map(([k, e]) => [k, { ...e, imageUrl: null }])
    ) as Record<Dog02ExpressionId, Dog02AssetSlotRecord>,
    spriteParts: Object.fromEntries(
      Object.entries(state.spriteParts).map(([k, p]) => [k, { ...p, imageUrl: null }])
    ) as Record<Dog02SpritePartId, Dog02SpritePartRecord>,
    atlasUrl: null,
  };

  const db = await openDog02Db();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DOG02_STORE_NAME, DOG02_BLOB_STORE_NAME], 'readwrite');
    tx.objectStore(DOG02_STORE_NAME).put(metadataPayload);
    const blobStore = tx.objectStore(DOG02_BLOB_STORE_NAME);
    blobStore.clear();
    for (const rec of blobRecords) {
      blobStore.put(rec);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('LAB_DOG_02 paketi IndexedDB içine kaydedilemedi.'));
    };
  });

  return {
    ...state,
    persistence: nextPersistence,
  };
}

export async function loadDog02PackageFromDb(): Promise<Dog02PackageState | null> {
  const db = await openDog02Db();
  const raw = await new Promise<{
    pkg: Dog02PackageState | null;
    blobs: Dog02PersistedBlobRecord[];
  }>((resolve, reject) => {
    const tx = db.transaction([DOG02_STORE_NAME, DOG02_BLOB_STORE_NAME], 'readonly');
    const pkgReq = tx.objectStore(DOG02_STORE_NAME).get('LAB_DOG_02');
    const blobReq = tx.objectStore(DOG02_BLOB_STORE_NAME).getAll();
    let pkgRes: Dog02PackageState | null = null;
    let blobRes: Dog02PersistedBlobRecord[] = [];
    pkgReq.onsuccess = () => {
      pkgRes = (pkgReq.result as Dog02PackageState | undefined) ?? null;
    };
    blobReq.onsuccess = () => {
      blobRes = (blobReq.result as Dog02PersistedBlobRecord[] | undefined) ?? [];
    };
    tx.oncomplete = () => {
      db.close();
      resolve({ pkg: pkgRes, blobs: blobRes });
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('LAB_DOG_02 paketi IndexedDB üzerinden okunamadı.'));
    };
  });

  if (!raw.pkg) return null;

  const blobMap = new Map<string, Dog02PersistedBlobRecord>();
  for (const rec of raw.blobs) {
    if (rec?.blobKey && rec.originalBlob instanceof Blob) {
      blobMap.set(rec.blobKey, rec);
    }
  }

  let objectUrlsRecreatedCount = 0;
  let reverifiedHashesCount = 0;
  let reverifiedHashesMatchedCount = 0;
  let totalBlobBytes = 0;
  const restoredUrlMap = new Map<string, string>();
  const computedShaMap = new Map<string, string>();

  for (const [blobKey, rec] of blobMap.entries()) {
    const bytes = new Uint8Array(await rec.originalBlob.arrayBuffer());
    const liveSha = await computeSha256Hex(bytes);
    reverifiedHashesCount++;
    if (liveSha === rec.sha256) {
      reverifiedHashesMatchedCount++;
    }
    const url = registerDog02AssetBlob(blobKey, rec.originalBlob);
    restoredUrlMap.set(blobKey, url);
    computedShaMap.set(blobKey, liveSha);
    objectUrlsRecreatedCount++;
    totalBlobBytes += rec.originalBlob.size;
  }

  const hydratedConflicts =
    raw.pkg.conflicts && raw.pkg.conflicts.length > 0
      ? raw.pkg.conflicts
      : createInitialDog02Conflicts();

  const hydratedRefs: Dog02ReferenceFileInspection[] = raw.pkg.referenceFiles.map((ref) => {
    const key = ref.blobKey || `LAB_DOG_02::ref::${ref.path}`;
    const rec = blobMap.get(key);
    const url = restoredUrlMap.get(key) ?? '';
    const liveSha = computedShaMap.get(key) ?? '';
    const hashMatches = Boolean(liveSha) && liveSha === ref.manifestSha256;
    return {
      ...ref,
      blobKey: key,
      displayUrl: url,
      byteSize: rec?.originalBlob.size ?? 0,
      mimeType: rec?.mimeType ?? ref.mimeType ?? 'image/png',
      computedSha256: liveSha,
      hashMatches,
      role: ref.role ?? 'reference_only',
      approvalStatus: ref.approvalStatus ?? 'PENDING',
      validationStatus: hashMatches ? 'PASS' : 'FAIL',
      conflictStatus: resolveReferenceConflictStatus(ref.path, hydratedConflicts),
      importedAt: rec?.importedAt ?? ref.importedAt ?? raw.pkg!.updatedAt,
    };
  });

  const hydratedViews = Object.fromEntries(
    Object.entries(raw.pkg.views).map(([k, v]) => {
      const key = v.blobKey || `LAB_DOG_02::view::${v.slotKey}`;
      const url = restoredUrlMap.get(key) ?? null;
      const rec = blobMap.get(key);
      return [
        k,
        {
          ...v,
          assetRole: 'turnaround_view' as const,
          blobKey: url ? key : v.blobKey ?? null,
          byteSize: rec?.originalBlob.size ?? v.byteSize ?? 0,
          mimeType: rec?.mimeType ?? v.mimeType ?? null,
          imageUrl: url,
          conflictStatus: v.conflictStatus ?? (v.qualityStatus === 'PASS' ? 'ALIGNED' : 'PENDING_REVIEW'),
          importedAt: rec?.importedAt ?? v.importedAt ?? null,
        },
      ];
    })
  ) as Record<Dog02ViewSlotId, Dog02AssetSlotRecord>;

  const hydratedExprs = Object.fromEntries(
    Object.entries(raw.pkg.expressions).map(([k, e]) => {
      const key = e.blobKey || `LAB_DOG_02::expression::${e.slotKey}`;
      const url = restoredUrlMap.get(key) ?? null;
      const rec = blobMap.get(key);
      return [
        k,
        {
          ...e,
          assetRole: 'facial_expression' as const,
          blobKey: url ? key : e.blobKey ?? null,
          byteSize: rec?.originalBlob.size ?? e.byteSize ?? 0,
          mimeType: rec?.mimeType ?? e.mimeType ?? null,
          imageUrl: url,
          conflictStatus: e.conflictStatus ?? (e.qualityStatus === 'PASS' ? 'ALIGNED' : 'PENDING_REVIEW'),
          importedAt: rec?.importedAt ?? e.importedAt ?? null,
        },
      ];
    })
  ) as Record<Dog02ExpressionId, Dog02AssetSlotRecord>;

  const hydratedSprites = Object.fromEntries(
    Object.entries(raw.pkg.spriteParts).map(([k, p]) => {
      const key = p.blobKey || `LAB_DOG_02::sprite::${p.id}`;
      const url = restoredUrlMap.get(key) ?? null;
      const rec = blobMap.get(key);
      return [
        k,
        {
          ...p,
          assetRole: 'sprite_part' as const,
          blobKey: url ? key : p.blobKey ?? null,
          byteSize: rec?.originalBlob.size ?? p.byteSize ?? 0,
          mimeType: rec?.mimeType ?? p.mimeType ?? null,
          imageUrl: url,
          conflictStatus: p.conflictStatus ?? (p.hasRealAlpha ? 'ALIGNED' : 'PENDING_REVIEW'),
          importedAt: rec?.importedAt ?? p.importedAt ?? null,
        },
      ];
    })
  ) as Record<Dog02SpritePartId, Dog02SpritePartRecord>;

  const atlasKey = raw.pkg.atlasBlobKey || 'LAB_DOG_02::atlas::main';
  const hydratedAtlasUrl = restoredUrlMap.get(atlasKey) ?? null;
  const now = new Date().toISOString();

  const hydratedRecoveryWorkspace: CharacterRecoveryWorkspaceState = raw.pkg.recoveryWorkspace
    ? {
        ...raw.pkg.recoveryWorkspace,
        managedAssets: Object.fromEntries(
          Object.entries(raw.pkg.recoveryWorkspace.managedAssets).map(([k, a]) => {
            const asset: ManagedRecoveryAsset = {
              ...a,
              currentUrl: restoredUrlMap.get(a.currentBlobKey) ?? '',
            };
            return [k, asset];
          })
        ),
      }
    : createInitialRecoveryWorkspaceState('LAB_DOG_02', hydratedRefs);

  const hydratedCompletionPackage: Dog02AssetCompletionPackage | undefined = raw.pkg
    .completionPackage
    ? {
        ...raw.pkg.completionPackage,
        items: raw.pkg.completionPackage.items.map((item) => ({
          ...item,
          previewUrl: item.currentBlobKey ? (restoredUrlMap.get(item.currentBlobKey) ?? '') : '',
        })),
      }
    : undefined;

  return {
    ...raw.pkg,
    version: DOG02_PACKAGE_VERSION,
    identityProfile: raw.pkg.identityProfile ?? createDog02IdentityProfile(),
    conflicts: hydratedConflicts,
    referenceFiles: hydratedRefs,
    views: hydratedViews,
    expressions: hydratedExprs,
    spriteParts: hydratedSprites,
    atlasBlobKey: hydratedAtlasUrl ? atlasKey : null,
    atlasUrl: hydratedAtlasUrl,
    recoveryWorkspace: hydratedRecoveryWorkspace,
    completionPackage: hydratedCompletionPackage,
    persistence: {
      dbName: DOG02_DB_NAME,
      dbVersion: DOG02_DB_VERSION,
      storedBlobCount: blobMap.size,
      totalBlobBytes,
      restoredFromIndexedDb: true,
      objectUrlsRecreatedCount,
      reverifiedHashesCount,
      reverifiedHashesMatchedCount,
      lastSavedAt: raw.pkg.persistence?.lastSavedAt ?? raw.pkg.updatedAt,
      lastRestoredAt: now,
      sourceMode: blobMap.size > 0 ? 'indexeddb_blobs' : 'recovery_needed',
    },
  };
}

export async function clearDog02PersistenceDb(): Promise<void> {
  for (const [k, url] of activeObjectUrlMap.entries()) {
    if (url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    activeObjectUrlMap.delete(k);
  }
  inMemoryBlobCache.clear();

  const db = await openDog02Db();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DOG02_STORE_NAME, DOG02_BLOB_STORE_NAME], 'readwrite');
    tx.objectStore(DOG02_STORE_NAME).clear();
    tx.objectStore(DOG02_BLOB_STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('LAB_DOG_02 IndexedDB temizlenemedi.'));
    };
  });
}

export function createRecoveryPendingDog02State(current: Dog02PackageState): Dog02PackageState {
  const now = new Date().toISOString();
  const conflicts = createInitialDog02Conflicts();
  return {
    ...current,
    referenceFiles: KNOWN_REFERENCE_BASELINE.map((item) => ({
      path: item.path,
      displayUrl: '',
      blobKey: `LAB_DOG_02::ref::${item.path}`,
      byteSize: 0,
      mimeType: 'image/png',
      manifestWidth: item.width,
      manifestHeight: item.height,
      actualWidth: 0,
      actualHeight: 0,
      mode: item.mode,
      alphaExtrema: [0, 0],
      transparentPct: 0,
      manifestSha256: item.sha256,
      computedSha256: '',
      hashMatches: false,
      role: 'reference_only',
      approvalStatus: 'PENDING',
      validationStatus: 'FAIL',
      conflictStatus: resolveReferenceConflictStatus(item.path, conflicts),
      importedAt: now,
      notesTr: 'Depolama temizlendi — LAB_DOG_02_Package.zip içe aktarılarak gerçek Blob kurtarması bekleniyor.',
    })),
    views: Object.fromEntries(
      DOG02_VIEW_SLOTS.map((slot) => [
        slot.id,
        {
          assetId: `LAB_DOG_02_view_${slot.id}_missing`,
          characterId: 'LAB_DOG_02' as const,
          slotKind: 'view' as const,
          slotKey: slot.id,
          labelTr: slot.labelTr,
          assetRole: 'turnaround_view' as const,
          requiredMinLongEdgePx: slot.minLongEdgePx,
          format: null,
          mimeType: null,
          byteSize: 0,
          source: 'missing' as const,
          fileName: null,
          blobKey: null,
          imageUrl: null,
          width: 0,
          height: 0,
          longEdgePx: 0,
          alpha: null,
          fileHash: null,
          upscaleSuspected: false,
          upscaleReasonTr: null,
          approvalStatus: 'PENDING' as const,
          qualityStatus: 'BLOCKED' as const,
          conflictStatus: 'PENDING_REVIEW' as const,
          issuesTr: [`Eksik yüksek çözünürlüklü dosya: turnaround/${slot.fileName}`],
          importedAt: null,
          updatedAt: now,
        },
      ])
    ) as Record<Dog02ViewSlotId, Dog02AssetSlotRecord>,
    expressions: Object.fromEntries(
      DOG02_EXPRESSION_SLOTS.map((expr) => [
        expr.id,
        {
          assetId: `LAB_DOG_02_expr_${expr.id}_missing`,
          characterId: 'LAB_DOG_02' as const,
          slotKind: 'expression' as const,
          slotKey: expr.id,
          labelTr: expr.labelTr,
          assetRole: 'facial_expression' as const,
          requiredMinLongEdgePx: 512,
          format: null,
          mimeType: null,
          byteSize: 0,
          source: 'missing' as const,
          fileName: null,
          blobKey: null,
          imageUrl: null,
          width: 0,
          height: 0,
          longEdgePx: 0,
          alpha: null,
          fileHash: null,
          upscaleSuspected: false,
          upscaleReasonTr: null,
          approvalStatus: 'PENDING' as const,
          qualityStatus: 'BLOCKED' as const,
          conflictStatus: 'PENDING_REVIEW' as const,
          issuesTr: [`Eksik bağımsız ifade dosyası: expressions/${expr.id}.png`],
          importedAt: null,
          updatedAt: now,
        },
      ])
    ) as Record<Dog02ExpressionId, Dog02AssetSlotRecord>,
    conflicts,
    atlasBlobKey: null,
    atlasUrl: null,
    atlasJson: null,
    animationTestRunReport: null,
    userApprovedForProduction: false,
    persistence: createDefaultPersistenceTelemetry('recovery_needed'),
    recoveryWorkspace: createInitialRecoveryWorkspaceState('LAB_DOG_02', []),
    completionPackage: undefined,
    updatedAt: now,
  };
}

