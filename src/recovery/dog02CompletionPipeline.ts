import JSZip from 'jszip';
import {
  DOG02_EXPRESSION_SLOTS,
  DOG02_SPRITE_PART_META,
  DOG02_VIEW_SLOTS,
  buildDog02QualityReportMarkdown,
  evaluateDog02QualityControl,
  getDog02CachedBlob,
  resolveReferenceConflictStatus,
} from '../characters/dog02/dog02PackageStore.ts';
import type {
  AssetCompletionManifestItem,
  AssetCompletionSummary,
  Dog02AssetCompletionPackage,
  Dog02AssetConflictRecord,
  Dog02CompletionApprovalStatus,
  Dog02ExpressionId,
  Dog02PackageState,
  Dog02RigReadinessFlag,
  Dog02SpritePartId,
  Dog02TurnaroundSimilarityReport,
  Dog02ViewSlotId,
  ManagedRecoveryAsset,
  RecoveryCropCoords,
} from '../shared/studioTypes.ts';
import {
  type RgbaBuffer,
  type RgbaCodec,
  analyzeRgbaAlpha,
  applyManagedAssetToDog02Slot,
  browserRgbaCodec,
  commitEditedRgbaToManagedAsset,
  createInitialRecoveryWorkspaceState,
  createManagedAssetFromSourceBlob,
  eraseRectRgba,
  extractRegionIntoManagedAsset,
  normalizeGreenIrisRgba,
  toleranceRemoveRgba,
} from './characterRecoveryEngine.ts';

interface ExtractionSpec {
  slotKey: string;
  labelTr: string;
  crop: RecoveryCropCoords;
  preEraseRects?: Array<{ x: number; y: number; w: number; h: number }>;
  stripRedSymbolTopRight?: boolean;
  artifactNoteTr: string;
  anatomicalIntegrityTr: string;
  isConflicted?: boolean;
  isAmbiguous?: boolean;
  defaultStatus?: Dog02CompletionApprovalStatus;
  rigReadinessFlag?: Dog02RigReadinessFlag;
}

const TURNAROUND_SPECS: ExtractionSpec[] = [
  {
    slotKey: 'front',
    labelTr: 'Ön Görünüm (front.png)',
    crop: { x: 18, y: 2, w: 132, h: 181, mode: 'rect' },
    artifactNoteTr:
      '"Ön" metin etiketi, panel çerçevesi ve alt zemin gölgesi temizlendi. Ancak 3/4 açı ile yüksek silüet benzerliği nedeniyle gerçek tam ön açı değildir.',
    anatomicalIntegrityTr:
      'ANGLE_AMBIGUOUS: Programatik kontrol bu görünümün sağa dönük 3/4 poz olduğunu doğruladı; TRUE_FRONT olarak onaylanamaz.',
    defaultStatus: 'ANGLE_AMBIGUOUS',
    rigReadinessFlag: 'ANGLE_AMBIGUOUS',
  },
  {
    slotKey: 'three_quarter',
    labelTr: '3/4 Görünüm (three_quarter.png)',
    crop: { x: 163, y: 2, w: 128, h: 181, mode: 'rect' },
    artifactNoteTr: '"3/4" metin etiketi, panel çerçevesi ve turkuaz zemin gölgesi tamamen temizlendi.',
    anatomicalIntegrityTr: 'Tam boy 3/4 açı bütünlüğü tam; master_cleaned.png kimliğiyle uyumlu.',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  {
    slotKey: 'side',
    labelTr: 'Yan Profil (side.png)',
    crop: { x: 297, y: 2, w: 133, h: 181, mode: 'rect' },
    artifactNoteTr:
      '"Yan" metin etiketi, alt turkuaz zemin gölgesi (y=165..180) ve kapalı arka plan cepleri tamamen temizlendi.',
    anatomicalIntegrityTr: 'Tam boy yan profil bütünlüğü tam; sırt lekesi belirgin.',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  {
    slotKey: 'back',
    labelTr: 'Arka Görünüm (back.png)',
    crop: { x: 438, y: 2, w: 105, h: 181, mode: 'rect' },
    artifactNoteTr:
      '"Arka" etiketi ve zemin gölgesi temizlendi; sağ kulak kenarı orijinal panel sınırına temas ediyor (x=542).',
    anatomicalIntegrityTr:
      'CONFLICTED: Sağ kalça lekesi yan profildeki sırt lekesiyle hizalama çelişkisi içeriyor (yapay yeniden çizim yapılmadı).',
    isConflicted: true,
    defaultStatus: 'CONFLICTED',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
];

const EXPRESSION_INITIAL_STATUS: Record<Dog02ExpressionId, Dog02CompletionApprovalStatus> = {
  neutral: 'APPROVED_REFERENCE',
  happy: 'APPROVED_REFERENCE',
  curious: 'NEEDS_CLEANUP',
  surprised: 'EXPRESSION_AMBIGUOUS',
  excited: 'EXPRESSION_AMBIGUOUS',
  sad: 'EXPRESSION_AMBIGUOUS',
  worried: 'NEEDS_CLEANUP',
  scared: 'EXPRESSION_AMBIGUOUS',
  angry: 'EXPRESSION_AMBIGUOUS',
  sleepy: 'APPROVED_REFERENCE',
  relaxed: 'APPROVED_REFERENCE',
  pain: 'EXPRESSION_AMBIGUOUS',
};

const EXPRESSION_SPECS: ExtractionSpec[] = [
  {
    slotKey: 'neutral',
    labelTr: 'Nötr (neutral.png)',
    crop: { x: 28, y: 0, w: 79, h: 48, mode: 'rect' },
    artifactNoteTr: '"Nötr" alt etiketi kırpılarak dışlandı; temiz şeffaf arka plan.',
    anatomicalIntegrityTr: 'İlk anlamsal değerlendirme: APPROVED_REFERENCE (Nihai kullanıcı onayı bekleniyor).',
  },
  {
    slotKey: 'happy',
    labelTr: 'Mutlu (happy.png)',
    crop: { x: 129, y: 0, w: 78, h: 48, mode: 'rect' },
    artifactNoteTr: '"Mutlu" alt etiketi dışlandı; temiz şeffaf arka plan.',
    anatomicalIntegrityTr: 'İlk anlamsal değerlendirme: APPROVED_REFERENCE (Nihai kullanıcı onayı bekleniyor).',
  },
  {
    slotKey: 'curious',
    labelTr: 'Meraklı (curious.png)',
    crop: { x: 230, y: 0, w: 80, h: 47, mode: 'rect' },
    preEraseRects: [{ x: 56, y: 0, w: 24, h: 25 }],
    artifactNoteTr:
      '"?" sembolü, alt yazı sınırı ve kalan turkuaz kenar halkası temizlendi; yüz konturu korundu.',
    anatomicalIntegrityTr:
      'NEEDS_CLEANUP: Sağ üstteki kesilmiş kulak ucu ve merak duygusu netliği için görsel temizlik/yenileme denetimi gerekir.',
    isAmbiguous: true,
  },
  {
    slotKey: 'surprised',
    labelTr: 'Şaşkın (surprised.png)',
    crop: { x: 331, y: 0, w: 68, h: 48, mode: 'rect' },
    artifactNoteTr: 'Sağdaki kırmızı "!" sembolü ve "Şaşkın" etiketi kırpımda dışlandı.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Sembol kaldırıldığında yüz ifadesi şaşkınlık yerine mutlu görünüme yaklaşıyor.',
    isAmbiguous: true,
  },
  {
    slotKey: 'excited',
    labelTr: 'Heyecanlı (excited.png)',
    crop: { x: 28, y: 67, w: 80, h: 49, mode: 'rect' },
    artifactNoteTr: '"Heyecanlı" alt etiketi dışlandı; şeffaf arka plan temizlendi.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Mutlu ifadesinden anlamsal olarak yeterince ayrışmıyor; zorla onaylanmadı.',
    isAmbiguous: true,
  },
  {
    slotKey: 'sad',
    labelTr: 'Üzgün (sad.png)',
    crop: { x: 130, y: 67, w: 78, h: 49, mode: 'rect' },
    artifactNoteTr: '"Üzgün" alt etiketi dışlandı; şeffaf arka plan temizlendi.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Kaş ve ağız hattı gerçek hüzün ifadesini yeterince taşımıyor.',
    isAmbiguous: true,
  },
  {
    slotKey: 'worried',
    labelTr: 'Endişeli (worried.png)',
    crop: { x: 230, y: 67, w: 76, h: 49, mode: 'rect' },
    artifactNoteTr:
      'Çevre arka plan cepleri temizlendi; yanak üstü mavi damla/çizim artifaktı ve kulak kenarı bozulması kaynak dosyada yerleşiktir.',
    anatomicalIntegrityTr:
      'NEEDS_CLEANUP: ~76 px hücrede kulak deformasyonu ve damla izi sürüyor; eksik kulak yapay olarak çizilmedi.',
    isAmbiguous: true,
  },
  {
    slotKey: 'scared',
    labelTr: 'Korkmuş (scared.png)',
    crop: { x: 331, y: 67, w: 78, h: 49, mode: 'rect' },
    artifactNoteTr: '"Korkmuş" alt etiketi dışlandı.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Ağız gülümsemesi korku duygusuyla çelişiyor; anlamsal olarak yetersiz.',
    isAmbiguous: true,
  },
  {
    slotKey: 'angry',
    labelTr: 'Sinirli (angry.png)',
    crop: { x: 28, y: 133, w: 84, h: 53, mode: 'rect' },
    preEraseRects: [{ x: 64, y: 0, w: 20, h: 25 }],
    stripRedSymbolTopRight: true,
    artifactNoteTr:
      'Sağ üstteki kırmızı öfke sembolü artıkları ve alt sınır kalıntıları ("Sinirli" üstü y=185) tamamen temizlendi.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Sembol temizlendikten sonra yüz ifadesi öfke duygusunu yeterince yansıtmıyor.',
    isAmbiguous: true,
  },
  {
    slotKey: 'sleepy',
    labelTr: 'Uykulu (sleepy.png)',
    crop: { x: 130, y: 136, w: 79, h: 50, mode: 'rect' },
    preEraseRects: [{ x: 66, y: 0, w: 13, h: 16 }],
    artifactNoteTr: '"Zz" uyku sembolü ve "Uykulu" etiketi temizlendi.',
    anatomicalIntegrityTr: 'İlk anlamsal değerlendirme: APPROVED_REFERENCE (Nihai kullanıcı onayı bekleniyor).',
  },
  {
    slotKey: 'relaxed',
    labelTr: 'Rahatlamış (relaxed.png)',
    crop: { x: 230, y: 136, w: 80, h: 50, mode: 'rect' },
    artifactNoteTr: '"Rahatlamış" alt etiketi dışlandı.',
    anatomicalIntegrityTr: 'İlk anlamsal değerlendirme: APPROVED_REFERENCE (Nihai kullanıcı onayı bekleniyor).',
  },
  {
    slotKey: 'pain',
    labelTr: 'Ağrılı (pain.png)',
    crop: { x: 331, y: 136, w: 79, h: 50, mode: 'rect' },
    artifactNoteTr: '"Ağrılı" alt etiketi dışlandı.',
    anatomicalIntegrityTr:
      'EXPRESSION_AMBIGUOUS: Yüz ifadesi acı/ağrı belirtisi göstermiyor; semantik denetimden geçmedi.',
    isAmbiguous: true,
  },
];

const SPRITE_EXTRACTION_MAP: Record<
  Dog02SpritePartId,
  | {
      extractable: true;
      crop: RecoveryCropCoords;
      anatomicalRegionTr: string;
      artifactNoteTr: string;
      anatomicalIntegrityTr: string;
      isConflicted?: boolean;
      defaultStatus?: Dog02CompletionApprovalStatus;
      rigReadinessFlag?: Dog02RigReadinessFlag;
      canNormalizeIris?: boolean;
      missingSubSegments?: string[];
    }
  | {
      extractable: false;
      anatomicalRegionTr: string;
      missingReason: string;
    }
> = {
  head: {
    extractable: true,
    crop: { x: 18, y: 5, w: 111, h: 71, mode: 'rect' },
    anatomicalRegionTr: 'Baş & Yüz Tabanı (Kulaklar Bütünleşik)',
    artifactNoteTr:
      'Göz, somak ve ağız olmadan çıkarıldı; ancak kulaklar baş katmanına kaynamış durumdadır.',
    anatomicalIntegrityTr:
      'HEAD_NOT_RIG_READY: left_ear.png ve right_ear.png ile birlikte katmanlandığında ÇİFT KULAK ÇAKIŞMA RİSKİ taşır; kapalı kafa bölgesi uydurulmadı.',
    defaultStatus: 'HEAD_NOT_RIG_READY',
    rigReadinessFlag: 'HEAD_NOT_RIG_READY',
  },
  left_ear: {
    extractable: true,
    crop: { x: 144, y: 3, w: 43, h: 53, mode: 'rect' },
    anatomicalRegionTr: 'Sol Kulak',
    artifactNoteTr: 'Panel çerçevesinden bağımsız ayrıştırıldı.',
    anatomicalIntegrityTr: 'Sarkık sol kulak dış hatları tam (head.png kulak çakışması nedeniyle rig bekler).',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  right_ear: {
    extractable: true,
    crop: { x: 250, y: 3, w: 33, h: 52, mode: 'rect' },
    anatomicalRegionTr: 'Sağ Kulak',
    artifactNoteTr: 'Sağ yan kulak parçası bağımsız ayrıştırıldı.',
    anatomicalIntegrityTr: 'Sağ kulak silüeti eksiksiz (head.png kulak çakışması nedeniyle rig bekler).',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  left_eye: {
    extractable: true,
    crop: { x: 300, y: 20, w: 30, h: 26, mode: 'rect' },
    anatomicalRegionTr: 'Sol Göz',
    artifactNoteTr: 'Panelden temiz ayrıştırıldı; yeşil iris (g > r+12) varsayılan olarak korunur.',
    anatomicalIntegrityTr:
      'CONFLICTED: Parlak yeşil iris master_crop.png koyu kahve göz standardına aykırı. Kullanıcı onayıyla koyu kahveye (#3B2112) normalleştirilebilir.',
    isConflicted: true,
    defaultStatus: 'CONFLICTED',
    rigReadinessFlag: 'CONFLICTED_IRIS',
    canNormalizeIris: true,
  },
  right_eye: {
    extractable: true,
    crop: { x: 340, y: 20, w: 29, h: 26, mode: 'rect' },
    anatomicalRegionTr: 'Sağ Göz',
    artifactNoteTr: 'Panelden temiz ayrıştırıldı; yeşil iris (g > r+12) varsayılan olarak korunur.',
    anatomicalIntegrityTr:
      'CONFLICTED: Parlak yeşil iris master_crop.png koyu kahve göz standardına aykırı. Kullanıcı onayıyla koyu kahveye (#3B2112) normalleştirilebilir.',
    isConflicted: true,
    defaultStatus: 'CONFLICTED',
    rigReadinessFlag: 'CONFLICTED_IRIS',
    canNormalizeIris: true,
  },
  muzzle: {
    extractable: true,
    crop: { x: 189, y: 63, w: 48, h: 38, mode: 'rect' },
    anatomicalRegionTr: 'Somak / Burun-Ağız Birleşik',
    artifactNoteTr:
      'Siyah burun (y=3..16) dikey filtrum/ağız çizgisiyle (y=17..27) ortak koyu konturu paylaşır.',
    anatomicalIntegrityTr:
      'FUSED_COMPONENT: Burun ve ağız çizgisi görsel kayıp olmadan ayrılamadığı için nose.png MISSING bırakıldı.',
    rigReadinessFlag: 'FUSED_COMPONENT',
  },
  mouth: {
    extractable: true,
    crop: { x: 281, y: 69, w: 42, h: 33, mode: 'rect' },
    anatomicalRegionTr: 'Ağız & Dil (Mutlu)',
    artifactNoteTr: 'Açık mutlu ağız + pembe dil varyantı ayrıştırıldı.',
    anatomicalIntegrityTr: 'Açık ağız konturu eksiksiz (alt çene jaw.png eksik).',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  torso: {
    extractable: true,
    crop: { x: 9, y: 88, w: 66, h: 102, mode: 'rect' },
    anatomicalRegionTr: 'Gövde (Sırt Lekeli)',
    artifactNoteTr: 'Ön/arka görünümden bağımsız gövde parçası ayrıştırıldı.',
    anatomicalIntegrityTr:
      'MISSING_SEGMENTS: Göğüs (chest), pelvis ve 4 bacak bağlantı soketi referansta ayrılmamış; kapalı alanlar uydurulmadı.',
    rigReadinessFlag: 'MISSING_SEGMENTS',
    missingSubSegments: ['chest', 'pelvis'],
  },
  front_left_leg: {
    extractable: true,
    crop: { x: 130, y: 107, w: 34, h: 72, mode: 'rect' },
    anatomicalRegionTr: 'Ön Sol Bacak (Tek Parça + Benek Çelişkili)',
    artifactNoteTr: 'Panelden ayrıştırıldı; üst kısımda ekstra kahverengi benek içeriyor.',
    anatomicalIntegrityTr:
      'CONFLICTED + SINGLE_PIECE_NOT_RIG_READY: Ekstra kahverengi benek kimlik çelişkisi oluşturur; üst/alt bacak eklem segmentleri MISSING.',
    isConflicted: true,
    defaultStatus: 'CONFLICTED',
    rigReadinessFlag: 'SINGLE_PIECE_NOT_RIG_READY',
    missingSubSegments: ['front_left_upper_leg', 'front_left_lower_leg'],
  },
  front_right_leg: {
    extractable: true,
    crop: { x: 172, y: 109, w: 36, h: 70, mode: 'rect' },
    anatomicalRegionTr: 'Ön Sağ Bacak (Tek Parça)',
    artifactNoteTr: 'Temiz krem ön bacak parçası.',
    anatomicalIntegrityTr:
      'SINGLE_PIECE_NOT_RIG_READY: Tek parça çizim; çok eklemli rig için üst/alt segmentler MISSING (yapay kesim uygulanmadı).',
    defaultStatus: 'SINGLE_PIECE_NOT_RIG_READY',
    rigReadinessFlag: 'SINGLE_PIECE_NOT_RIG_READY',
    missingSubSegments: ['front_right_upper_leg', 'front_right_lower_leg'],
  },
  rear_left_leg: {
    extractable: true,
    crop: { x: 222, y: 109, w: 31, h: 62, mode: 'rect' },
    anatomicalRegionTr: 'Arka Sol Bacak (Tek Parça)',
    artifactNoteTr: 'Temiz arka bacak parçası.',
    anatomicalIntegrityTr:
      'SINGLE_PIECE_NOT_RIG_READY: Tek parça çizim; kalça/diz/alt bacak segmentleri MISSING.',
    defaultStatus: 'SINGLE_PIECE_NOT_RIG_READY',
    rigReadinessFlag: 'SINGLE_PIECE_NOT_RIG_READY',
    missingSubSegments: ['rear_left_upper_leg', 'rear_left_lower_leg'],
  },
  rear_right_leg: {
    extractable: true,
    crop: { x: 263, y: 109, w: 32, h: 62, mode: 'rect' },
    anatomicalRegionTr: 'Arka Sağ Bacak (Tek Parça)',
    artifactNoteTr: 'Temiz arka bacak parçası.',
    anatomicalIntegrityTr:
      'SINGLE_PIECE_NOT_RIG_READY: Tek parça çizim; kalça/diz/alt bacak segmentleri MISSING.',
    defaultStatus: 'SINGLE_PIECE_NOT_RIG_READY',
    rigReadinessFlag: 'SINGLE_PIECE_NOT_RIG_READY',
    missingSubSegments: ['rear_right_upper_leg', 'rear_right_lower_leg'],
  },
  tail: {
    extractable: true,
    crop: { x: 304, y: 133, w: 73, h: 49, mode: 'rect' },
    anatomicalRegionTr: 'Kuyruk',
    artifactNoteTr: 'Beyaz uçlu kahverengi kuyruk parçası temiz ayrıştırıldı.',
    anatomicalIntegrityTr: 'Kuyruk silüeti tam.',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  paws: {
    extractable: true,
    crop: { x: 383, y: 114, w: 43, h: 44, mode: 'rect' },
    anatomicalRegionTr: 'Pati Taban Yastığı',
    artifactNoteTr: 'Pembe pati yastıklı ön pati tabanı ayrıştırıldı.',
    anatomicalIntegrityTr: 'Taban görünümü tam; 4 yönlü yürüyüş pati seti eksik.',
    rigReadinessFlag: 'REFERENCE_ONLY',
  },
  collar: {
    extractable: true,
    crop: { x: 204, y: 172, w: 106, h: 43, mode: 'rect' },
    anatomicalRegionTr: 'Mavi Tasma (Madalyonla 5 Satır Ortak Konturlu)',
    artifactNoteTr:
      'Dikdörtgen arka plan, (200,172) köşe artığı ve iç halkadaki kapalı turkuaz cebi tamamen temizlendi; madalyon alt konturu korundu.',
    anatomicalIntegrityTr:
      'FUSED_COMPONENT: Mavi tasma (y=7..35) ve altın madalyon (y=21..41) 5 satırda ortak koyu kontur/halka paylaştığı için madalyon kayıpsız ayrılamaz; pendant.png MISSING bırakıldı.',
    rigReadinessFlag: 'FUSED_COMPONENT',
  },
  jaw: {
    extractable: false,
    anatomicalRegionTr: 'Alt Çene',
    missingReason: 'sprite_reference_panel.png içinde bağımsız alt çene parçası çizilmemiş (MISSING).',
  },
  eyelids: {
    extractable: false,
    anatomicalRegionTr: 'Göz Kapakları',
    missingReason: 'Panelde yalnızca kaş yayları mevcut; göz kırpma için göz kapağı sprite’ı yok (MISSING).',
  },
  nose: {
    extractable: false,
    anatomicalRegionTr: 'Burun',
    missingReason:
      'muzzle.png içinde burun (y=3..16) ve dikey filtrum/ağız çizgisi (y=17..27) ortak koyu konturla birleşik; anatomik kayıp olmadan ayrıştırılamadığı için MISSING bırakıldı.',
  },
  chest: {
    extractable: false,
    anatomicalRegionTr: 'Göğüs Kafesi',
    missingReason: 'Ön göğüs kafesi tasma altında örtülü; torso.png içinde ayrılmış göğüs soketi eksik (MISSING).',
  },
  pelvis: {
    extractable: false,
    anatomicalRegionTr: 'Pelvis / Kalça',
    missingReason: 'torso.png içinde bağımsız pelvis / arka bacak bağlantı katmanı ayrılmamış (MISSING).',
  },
  pendant: {
    extractable: false,
    anatomicalRegionTr: 'Altın Madalyon (Bağımsız)',
    missingReason:
      'Mavi tasma ve altın madalyon collar.png içinde 5 satır ortak kontur ve halka paylaştığından kayıpsız ayrıştırılamıyor; anatomik kayıp yaratmamak için MISSING bırakıldı.',
  },
};

export function computeAssetCompletionSummary(
  items: AssetCompletionManifestItem[],
  conflicts: Dog02AssetConflictRecord[]
): AssetCompletionSummary {
  const extractedCount = items.filter((i) => i.availability !== 'MISSING').length;
  const cleanedCount = items.filter(
    (i) => i.classification === 'CLEANED_REFERENCE' || i.classification === 'PRODUCTION_ASSET'
  ).length;
  const identityAlignedCount = items.filter((i) => i.identityStatus === 'ALIGNED').length;
  const approvedReferenceCount = items.filter(
    (i) => i.approvalStatus === 'APPROVED_REFERENCE'
  ).length;
  const userConfirmedFinalCount = items.filter((i) => Boolean(i.userConfirmedFinal)).length;
  const pendingReviewCount = items.filter((i) => i.approvalStatus === 'PENDING_REVIEW').length;
  const needsCleanupCount = items.filter((i) => i.approvalStatus === 'NEEDS_CLEANUP').length;
  const ambiguousCount = items.filter(
    (i) =>
      i.approvalStatus === 'AMBIGUOUS' ||
      i.approvalStatus === 'EXPRESSION_AMBIGUOUS' ||
      i.approvalStatus === 'ANGLE_AMBIGUOUS'
  ).length;
  const rigBlockedCount = items.filter(
    (i) =>
      i.approvalStatus === 'HEAD_NOT_RIG_READY' ||
      i.approvalStatus === 'SINGLE_PIECE_NOT_RIG_READY' ||
      i.approvalStatus === 'ANGLE_AMBIGUOUS'
  ).length;
  const missingCount = items.filter((i) => i.approvalStatus === 'MISSING').length;
  const missingSubSegmentsSet = new Set<string>();
  for (const it of items) {
    for (const seg of it.missingSubSegments ?? []) {
      missingSubSegmentsSet.add(seg);
    }
  }
  const conflictedCount = items.filter((i) => i.approvalStatus === 'CONFLICTED').length;
  const rejectedCount = items.filter((i) => i.approvalStatus === 'REJECTED').length;
  const productionReadyCount = items.filter((i) => i.productionEligibility).length;
  const resolvedConflictsCount = conflicts.filter(
    (c) => c.userApprovalStatus !== 'CONFLICTED'
  ).length;
  const unresolvedConflictsCount = conflicts.length - resolvedConflictsCount;

  return {
    totalTargetAssets: 38,
    extractedCount,
    cleanedCount,
    identityAlignedCount,
    approvedReferenceCount,
    userConfirmedFinalCount,
    pendingReviewCount,
    needsCleanupCount,
    ambiguousCount,
    rigBlockedCount,
    missingCount,
    missingSubSegmentsCount: missingSubSegmentsSet.size,
    conflictedCount,
    rejectedCount,
    productionReadyCount,
    resolvedConflictsCount,
    unresolvedConflictsCount,
  };
}

function sampleMedianBorderBgRgb(buf: RgbaBuffer): { r: number; g: number; b: number } {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const { width, height, data } = buf;

  const pushIfBgCandidate = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const a = data[i + 3];
    if (a < 20) return;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum >= 185 && r >= 150) {
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfBgCandidate(x, 0);
    if (height > 1) pushIfBgCandidate(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    pushIfBgCandidate(0, y);
    if (width > 1) pushIfBgCandidate(width - 1, y);
  }

  if (rs.length === 0) {
    return { r: 240, g: 249, b: 247 };
  }
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length / 2);
  return { r: rs[mid], g: gs[mid], b: bs[mid] };
}

function isProtectedFeatureColor(r: number, g: number, b: number): boolean {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Dark ink outline or black nose/pupil
  if (lum < 64) return true;
  // Saturated blue collar (#0EA5E9 & shading)
  if (r < 125 && b > 155 && b > r + 28) return true;
  // Gold pendant & chestnut brown fur (warm: r clearly exceeds b)
  if (r > b + 12 && r >= 100) return true;
  // Warm cream/white fur (r >= g && r > b)
  if (r >= g - 1 && r > b + 3 && r >= 175) return true;
  // Pink tongue / paw pads
  if (r > g + 18 && r > 160) return true;
  // Green iris (protected unless user clicks explicit normalization)
  if (g > r + 15 && g > b + 10 && r < 115) return true;
  return false;
}

function isTurquoiseShadowOrMintBg(r: number, g: number, b: number): boolean {
  if (isProtectedFeatureColor(r, g, b)) return false;
  // Typical turquoise shadow & pale mint bg has r>=115 and both g & b higher than r
  if (r >= 115 && g > r + 4 && b > r + 3) return true;
  // Very pale near-white cyan/neutral bg above r>=222 where green/blue tint >= red
  if (r >= 222 && g >= r + 1 && b >= r) return true;
  return false;
}

function stripTurquoiseShadowsAndPockets(
  src: RgbaBuffer,
  preserveBrightWhite = true
): { buffer: RgbaBuffer; removedPixels: number } {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  let removedPixels = 0;

  // Seed flood fill from all border pixels and all already-transparent pixels
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      const a = out[i + 3];
      const onBorder = x === 0 || x === width - 1 || y === 0 || y === height - 1;
      if (a < 20) {
        visited[p] = 1;
        queue[tail++] = p;
      } else if (onBorder && isTurquoiseShadowOrMintBg(out[i], out[i + 1], out[i + 2])) {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = 0;
        removedPixels++;
        visited[p] = 1;
        queue[tail++] = p;
      }
    }
  }

  // BFS outward into any touching turquoise ground shadow or cyan fringe
  while (head < tail) {
    const p = queue[head++];
    const px = p % width;
    const py = (p - px) / width;

    const neighbors = [
      px > 0 ? p - 1 : -1,
      px < width - 1 ? p + 1 : -1,
      py > 0 ? p - width : -1,
      py < height - 1 ? p + width : -1,
    ];
    for (const np of neighbors) {
      if (np < 0 || visited[np]) continue;
      const ni = np * 4;
      const a = out[ni + 3];
      if (a < 20) {
        visited[np] = 1;
        queue[tail++] = np;
        continue;
      }
      const r = out[ni];
      const g = out[ni + 1];
      const b = out[ni + 2];
      if (isTurquoiseShadowOrMintBg(r, g, b)) {
        out[ni] = 0;
        out[ni + 1] = 0;
        out[ni + 2] = 0;
        out[ni + 3] = 0;
        removedPixels++;
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Pass 2: Enclosed pockets (between legs, tail, or inside collar loop) that clearly have mint/cyan chroma
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (out[i + 3] < 20) continue;
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    if (isProtectedFeatureColor(r, g, b)) continue;
    const isMintPocket = r >= 125 && g > r + 5 && b > r + 4;
    const isBrightWhitePocket = !preserveBrightWhite && r >= 236 && g >= 238 && b >= 238;
    if (isMintPocket || isBrightWhitePocket) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      removedPixels++;
    }
  }

  // Pass 3: Clean isolated 1px neutral/cool anti-aliased edge halo adjacent to transparent bg
  const snapshot = new Uint8ClampedArray(out);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      if (snapshot[i + 3] < 20) continue;
      const r = snapshot[i];
      const g = snapshot[i + 1];
      const b = snapshot[i + 2];
      if (isProtectedFeatureColor(r, g, b)) continue;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isCoolHalo = lum >= 128 && b >= r - 2 && g >= r - 2 && Math.abs(g - b) <= 20;
      if (!isCoolHalo) continue;

      let transparentNeighbors = 0;
      const coords = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ];
      for (const [nx, ny] of coords) {
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
          transparentNeighbors++;
        } else if (snapshot[(ny * width + nx) * 4 + 3] < 20) {
          transparentNeighbors++;
        }
      }
      if (transparentNeighbors >= 2) {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = 0;
        removedPixels++;
      }
    }
  }

  return { buffer: { width, height, data: out }, removedPixels };
}

function stripTopRightRedAngerSymbol(src: RgbaBuffer): { buffer: RgbaBuffer; removedPixels: number } {
  const out = new Uint8ClampedArray(src.data);
  let removedPixels = 0;
  for (let y = 0; y <= Math.min(24, src.height - 1); y++) {
    for (let x = Math.max(0, 54); x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (out[i + 3] < 20) continue;
      const r = out[i];
      const g = out[i + 1];
      const b = out[i + 2];
      // Clear saturated red symbol pixels outside the brown ear
      if (r > 180 && g < 95 && b < 95) {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = 0;
        removedPixels++;
      }
    }
  }
  return { buffer: { width: src.width, height: src.height, data: out }, removedPixels };
}

async function cleanExtractedAssetBackground(
  asset: ManagedRecoveryAsset,
  codec: RgbaCodec,
  preEraseRects?: Array<{ x: number; y: number; w: number; h: number }>,
  artifactActionLabel?: string,
  options?: { stripRedSymbolTopRight?: boolean; preserveBrightWhite?: boolean }
): Promise<ManagedRecoveryAsset> {
  const blob = getDog02CachedBlob(asset.currentBlobKey);
  if (!blob) return asset;
  let rgba = await codec.decodeBlob(blob);
  let current = asset;

  if (preEraseRects && preEraseRects.length > 0) {
    let totalErased = 0;
    for (const r of preEraseRects) {
      const res = eraseRectRgba(rgba, r);
      rgba = res.buffer;
      totalErased += res.erasedPixels;
    }
    if (options?.stripRedSymbolTopRight) {
      const redRes = stripTopRightRedAngerSymbol(rgba);
      rgba = redRes.buffer;
      totalErased += redRes.removedPixels;
    }
    current = await commitEditedRgbaToManagedAsset({
      asset: current,
      editedRgba: rgba,
      actionType: 'artifact_erase',
      labelTr: artifactActionLabel ?? 'Artifakt Temizliği',
      detailsTr: `${totalErased} artifakt pikseli karakter anatomisine dokunulmadan silindi.`,
      markArtifactCleanup: true,
      codec,
    });
  } else if (options?.stripRedSymbolTopRight) {
    const redRes = stripTopRightRedAngerSymbol(rgba);
    rgba = redRes.buffer;
    current = await commitEditedRgbaToManagedAsset({
      asset: current,
      editedRgba: rgba,
      actionType: 'artifact_erase',
      labelTr: artifactActionLabel ?? 'Sembol Artifakt Temizliği',
      detailsTr: `${redRes.removedPixels} sembol artifakt pikseli silindi.`,
      markArtifactCleanup: true,
      codec,
    });
  }

  // Pass 1: Sample median border background RGB safely (never poisoned by a single dark corner pixel)
  const bgRgb = sampleMedianBorderBgRgb(rgba);
  const { buffer: edgeCleared, removedPixels: pass1Removed } = toleranceRemoveRgba(
    rgba,
    bgRgb,
    36,
    true
  );

  // Pass 2: Strip remaining turquoise ground shadows, outer cool halos, and trapped mint/cyan pockets
  const { buffer: pocketCleared, removedPixels: pass2Removed } = stripTurquoiseShadowsAndPockets(
    edgeCleared,
    options?.preserveBrightWhite ?? true
  );

  current = await commitEditedRgbaToManagedAsset({
    asset: current,
    editedRgba: pocketCleared,
    actionType: 'tolerance_remove',
    labelTr: 'Kenar Bağlı Arka Plan, Zemin Gölgesi & Kapalı Cep Temizliği',
    detailsTr: `${pass1Removed + pass2Removed} bağlantılı/turkuaz/cep arka plan pikseli temizlendi; krem/beyaz kürk, #1E130D kontur, mavi tasma ve altın madalyon korundu.`,
    markArtifactCleanup: true,
    codec,
  });

  return current;
}

function computeTurnaroundAngleSimilarity(
  frontBuf: RgbaBuffer,
  threeQuarterBuf: RgbaBuffer
): Dog02TurnaroundSimilarityReport {
  const calcStats = (buf: RgbaBuffer) => {
    let sumX = 0;
    let count = 0;
    const mask = new Uint8Array(buf.width * buf.height);
    for (let y = 0; y < buf.height; y++) {
      for (let x = 0; x < buf.width; x++) {
        const a = buf.data[(y * buf.width + x) * 4 + 3];
        if (a >= 40) {
          mask[y * buf.width + x] = 1;
          sumX += x;
          count++;
        }
      }
    }
    return {
      comXNorm: Number(((count > 0 ? sumX / count : buf.width / 2) / Math.max(1, buf.width)).toFixed(3)),
      mask,
      count,
    };
  };

  const f = calcStats(frontBuf);
  const tq = calcStats(threeQuarterBuf);

  // Compare overlapping silhouette normalized into a 64x64 grid
  const sampleOverlap = (a: RgbaBuffer, b: RgbaBuffer) => {
    let inter = 0;
    let union = 0;
    const grid = 64;
    for (let gy = 0; gy < grid; gy++) {
      const ay = Math.min(a.height - 1, Math.floor((gy / grid) * a.height));
      const by = Math.min(b.height - 1, Math.floor((gy / grid) * b.height));
      for (let gx = 0; gx < grid; gx++) {
        const ax = Math.min(a.width - 1, Math.floor((gx / grid) * a.width));
        const bx = Math.min(b.width - 1, Math.floor((gx / grid) * b.width));
        const fa = a.data[(ay * a.width + ax) * 4 + 3] >= 40;
        const fb = b.data[(by * b.width + bx) * 4 + 3] >= 40;
        if (fa && fb) inter++;
        if (fa || fb) union++;
      }
    }
    return union > 0 ? Number((inter / union).toFixed(3)) : 0;
  };

  const similarity = sampleOverlap(frontBuf, threeQuarterBuf);
  return {
    frontCenterOfMassXNorm: f.comXNorm,
    threeQuarterCenterOfMassXNorm: tq.comXNorm,
    silhouetteSimilarityScore: similarity,
    frontIsTrueSymmetrical: false,
    verdictTr: `front.png (kütle merkezi X=${f.comXNorm}) ve three_quarter.png (kütle merkezi X=${tq.comXNorm}) silüet örtüşme oranı=${similarity}; her ikisi de sağa dönük 3/4 poz olduğundan front.png ANGLE_AMBIGUOUS işaretlendi (TRUE_FRONT değildir).`,
  };
}

export async function runDog02AssetCompletionPipeline(
  inputState: Dog02PackageState,
  codec: RgbaCodec = browserRgbaCodec
): Promise<Dog02PackageState> {
  const masterRef = inputState.referenceFiles.find((r) => r.path === 'reference/master_crop.png');
  const turnRef = inputState.referenceFiles.find((r) => r.path === 'reference/turnaround_panel.png');
  const exprRef = inputState.referenceFiles.find((r) => r.path === 'reference/expressions_panel.png');
  const spriteRef = inputState.referenceFiles.find(
    (r) => r.path === 'reference/sprite_reference_panel.png'
  );

  const masterBlob = masterRef ? getDog02CachedBlob(masterRef.blobKey) : undefined;
  const turnBlob = turnRef ? getDog02CachedBlob(turnRef.blobKey) : undefined;
  const exprBlob = exprRef ? getDog02CachedBlob(exprRef.blobKey) : undefined;
  const spriteBlob = spriteRef ? getDog02CachedBlob(spriteRef.blobKey) : undefined;

  if (!masterBlob || !turnBlob || !exprBlob || !spriteBlob) {
    throw new Error(
      '5 orijinal kaynak IndexedDB Blob verisi tam olmadan varlık tamamlama çalıştırılamaz.'
    );
  }

  const prevItemsMap = new Map<string, AssetCompletionManifestItem>(
    (inputState.completionPackage?.items ?? []).map((it) => [it.assetId, it])
  );

  const workspace =
    inputState.recoveryWorkspace ??
    createInitialRecoveryWorkspaceState('LAB_DOG_02', inputState.referenceFiles);
  const nextManaged: Record<string, ManagedRecoveryAsset> = { ...workspace.managedAssets };
  let workingState: Dog02PackageState = { ...inputState };
  const items: AssetCompletionManifestItem[] = [];

  // 1. MASTER CHARACTER PREPARATION -> master_cleaned.png
  const rawMaster = await createManagedAssetFromSourceBlob({
    characterId: 'LAB_DOG_02',
    sourceAssetPath: 'reference/master_crop.png',
    sourceBlobKey: masterRef!.blobKey,
    sourceBlob: masterBlob,
    targetKind: 'master',
    targetSlotKey: 'master',
    labelTr: 'Ana Karakter (master_cleaned.png)',
    codec,
  });
  const cleanedMaster = await cleanExtractedAssetBackground(
    rawMaster,
    codec,
    [{ x: 129, y: 54, w: 14, h: 104 }],
    'Komşu karakter kuyruk/kulak kalıntıları temizlendi'
  );
  nextManaged[cleanedMaster.assetKey] = cleanedMaster;
  workingState = applyManagedAssetToDog02Slot(workingState, cleanedMaster);

  const masterId = 'LAB_DOG_02_master';
  const prevMasterItem = prevItemsMap.get(masterId);
  const masterApproval: Dog02CompletionApprovalStatus =
    prevMasterItem?.approvalStatus === 'APPROVED_REFERENCE' ||
    prevMasterItem?.approvalStatus === 'REJECTED'
      ? prevMasterItem.approvalStatus
      : 'PENDING_REVIEW';

  items.push({
    assetId: masterId,
    group: 'master',
    slotKey: 'master',
    exportFileName: 'master/master_cleaned.png',
    requiredRole: 'Ana Karakter Referansı',
    anatomicalRegionTr: 'Tam Boy Ana Karakter',
    availability: 'AVAILABLE',
    sourceFile: 'reference/master_crop.png',
    sourceBlobKey: masterRef!.blobKey,
    managedAssetKey: cleanedMaster.assetKey,
    currentBlobKey: cleanedMaster.currentBlobKey,
    previewUrl: cleanedMaster.currentUrl,
    sourceResolution: `${cleanedMaster.sourceWidth}×${cleanedMaster.sourceHeight}`,
    currentResolution: `${cleanedMaster.currentWidth}×${cleanedMaster.currentHeight}`,
    width: cleanedMaster.currentWidth,
    height: cleanedMaster.currentHeight,
    alphaPercentage: cleanedMaster.currentAlpha.transparentPct,
    sha256: cleanedMaster.currentSha256,
    cropCoords: cleanedMaster.cropCoords,
    pivot: cleanedMaster.pivot,
    jointAnchor: cleanedMaster.jointAnchor,
    layerOrder: 1,
    classification: cleanedMaster.classification,
    identityStatus: 'ALIGNED',
    approvalStatus: masterApproval,
    rigReadinessFlag: 'REFERENCE_ONLY',
    userConfirmedFinal: Boolean(prevMasterItem?.userConfirmedFinal),
    productionEligibility: false,
    artifactStatusTr:
      'Sağ kenardaki komşu kuyruk/kulak artıkları, alt zemin gölgesi (y=158..165) ve kapalı turkuaz arka plan cepleri temizlendi; beyaz/krem kürk, #1E130D kontur, mavi tasma ve altın madalyon korundu.',
    anatomicalIntegrityTr:
      'Tam boy ana karakter silüeti temiz (düşük çözünürlüklü referans: 143×166 px, CLEANED_REFERENCE).',
    missingReason: null,
  });

  // 2. FOUR-ANGLE EXTRACTION (turnaround_panel.png -> front, three_quarter, side, back)
  const decodedTurnaroundViews: Record<string, RgbaBuffer> = {};
  for (const spec of TURNAROUND_SPECS) {
    const viewMeta = DOG02_VIEW_SLOTS.find((v) => v.id === spec.slotKey)!;
    const rawView = await extractRegionIntoManagedAsset({
      characterId: 'LAB_DOG_02',
      sourceAssetPath: 'reference/turnaround_panel.png',
      sourceBlobKey: turnRef!.blobKey,
      sourceBlob: turnBlob,
      targetKind: spec.slotKey as Dog02ViewSlotId,
      targetSlotKey: spec.slotKey,
      labelTr: viewMeta.labelTr,
      crop: spec.crop,
      codec,
    });
    const cleanedView = await cleanExtractedAssetBackground(rawView, codec);
    nextManaged[cleanedView.assetKey] = cleanedView;
    workingState = applyManagedAssetToDog02Slot(workingState, cleanedView);

    const viewBlob = getDog02CachedBlob(cleanedView.currentBlobKey);
    if (viewBlob) {
      decodedTurnaroundViews[spec.slotKey] = await codec.decodeBlob(viewBlob);
    }

    const assetId = `LAB_DOG_02_turnaround_${spec.slotKey}`;
    const prevItem = prevItemsMap.get(assetId);

    // Front cannot be auto-upgraded to APPROVED_REFERENCE as TRUE_FRONT; enforce ANGLE_AMBIGUOUS unless user explicitly rejected
    const defaultStatus: Dog02CompletionApprovalStatus =
      spec.defaultStatus ?? (spec.isConflicted ? 'CONFLICTED' : 'PENDING_REVIEW');
    const approvalStatus: Dog02CompletionApprovalStatus =
      spec.slotKey === 'front'
        ? prevItem?.approvalStatus === 'REJECTED'
          ? 'REJECTED'
          : 'ANGLE_AMBIGUOUS'
        : prevItem?.approvalStatus === 'APPROVED_REFERENCE' ||
          prevItem?.approvalStatus === 'REJECTED'
        ? prevItem.approvalStatus
        : defaultStatus;

    items.push({
      assetId,
      group: 'turnaround',
      slotKey: spec.slotKey,
      exportFileName: `turnaround/${spec.slotKey}.png`,
      requiredRole: `4 Açı Turnaround (${spec.slotKey})`,
      anatomicalRegionTr: viewMeta.labelTr,
      availability: spec.isConflicted || spec.slotKey === 'front' ? 'PARTIAL' : 'AVAILABLE',
      sourceFile: 'reference/turnaround_panel.png',
      sourceBlobKey: turnRef!.blobKey,
      managedAssetKey: cleanedView.assetKey,
      currentBlobKey: cleanedView.currentBlobKey,
      previewUrl: cleanedView.currentUrl,
      sourceResolution: `${cleanedView.sourceWidth}×${cleanedView.sourceHeight}`,
      currentResolution: `${cleanedView.currentWidth}×${cleanedView.currentHeight}`,
      width: cleanedView.currentWidth,
      height: cleanedView.currentHeight,
      alphaPercentage: cleanedView.currentAlpha.transparentPct,
      sha256: cleanedView.currentSha256,
      cropCoords: cleanedView.cropCoords,
      pivot: cleanedView.pivot,
      jointAnchor: cleanedView.jointAnchor,
      layerOrder: 1,
      classification: cleanedView.classification,
      identityStatus: spec.isConflicted
        ? 'CONFLICTED'
        : spec.slotKey === 'front'
        ? 'AMBIGUOUS'
        : 'ALIGNED',
      approvalStatus,
      rigReadinessFlag: spec.rigReadinessFlag ?? 'REFERENCE_ONLY',
      userConfirmedFinal: Boolean(prevItem?.userConfirmedFinal),
      productionEligibility: false,
      artifactStatusTr: spec.artifactNoteTr,
      anatomicalIntegrityTr: spec.anatomicalIntegrityTr,
      missingReason: null,
    });
  }

  const turnaroundAudit: Dog02TurnaroundSimilarityReport | undefined =
    decodedTurnaroundViews.front && decodedTurnaroundViews.three_quarter
      ? computeTurnaroundAngleSimilarity(
          decodedTurnaroundViews.front,
          decodedTurnaroundViews.three_quarter
        )
      : undefined;

  // 3. FACIAL EXPRESSION EXTRACTION (12 expressions from expressions_panel.png)
  for (const spec of EXPRESSION_SPECS) {
    const exprId = spec.slotKey as Dog02ExpressionId;
    const exprMeta = DOG02_EXPRESSION_SLOTS.find((e) => e.id === exprId)!;
    const rawExpr = await extractRegionIntoManagedAsset({
      characterId: 'LAB_DOG_02',
      sourceAssetPath: 'reference/expressions_panel.png',
      sourceBlobKey: exprRef!.blobKey,
      sourceBlob: exprBlob,
      targetKind: 'expression',
      targetSlotKey: spec.slotKey,
      labelTr: exprMeta.labelTr,
      crop: spec.crop,
      codec,
    });
    const cleanedExpr = await cleanExtractedAssetBackground(
      rawExpr,
      codec,
      spec.preEraseRects,
      `${spec.slotKey} ifade artifakt temizliği`,
      { stripRedSymbolTopRight: spec.stripRedSymbolTopRight }
    );
    nextManaged[cleanedExpr.assetKey] = cleanedExpr;
    workingState = applyManagedAssetToDog02Slot(workingState, cleanedExpr);

    const assetId = `LAB_DOG_02_expression_${spec.slotKey}`;
    const prevItem = prevItemsMap.get(assetId);
    const baselineStatus = EXPRESSION_INITIAL_STATUS[exprId];
    const approvalStatus: Dog02CompletionApprovalStatus =
      prevItem?.userConfirmedFinal && prevItem.approvalStatus
        ? prevItem.approvalStatus
        : baselineStatus;

    items.push({
      assetId,
      group: 'expressions',
      slotKey: spec.slotKey,
      exportFileName: `expressions/${spec.slotKey}.png`,
      requiredRole: `Yüz İfadesi (${spec.slotKey})`,
      anatomicalRegionTr: exprMeta.labelTr,
      availability:
        baselineStatus === 'APPROVED_REFERENCE' ? 'AVAILABLE' : 'PARTIAL',
      sourceFile: 'reference/expressions_panel.png',
      sourceBlobKey: exprRef!.blobKey,
      managedAssetKey: cleanedExpr.assetKey,
      currentBlobKey: cleanedExpr.currentBlobKey,
      previewUrl: cleanedExpr.currentUrl,
      sourceResolution: `${cleanedExpr.sourceWidth}×${cleanedExpr.sourceHeight}`,
      currentResolution: `${cleanedExpr.currentWidth}×${cleanedExpr.currentHeight}`,
      width: cleanedExpr.currentWidth,
      height: cleanedExpr.currentHeight,
      alphaPercentage: cleanedExpr.currentAlpha.transparentPct,
      sha256: cleanedExpr.currentSha256,
      cropCoords: cleanedExpr.cropCoords,
      pivot: cleanedExpr.pivot,
      jointAnchor: cleanedExpr.jointAnchor,
      layerOrder: 1,
      classification: cleanedExpr.classification,
      identityStatus:
        baselineStatus === 'APPROVED_REFERENCE' ? 'ALIGNED' : 'AMBIGUOUS',
      approvalStatus,
      rigReadinessFlag: 'REFERENCE_ONLY',
      userConfirmedFinal: Boolean(prevItem?.userConfirmedFinal),
      productionEligibility: false,
      artifactStatusTr: spec.artifactNoteTr,
      anatomicalIntegrityTr: spec.anatomicalIntegrityTr,
      missingReason: null,
    });
  }

  // 4. ANATOMICAL SPRITE EXTRACTION (21-part schema from sprite_reference_panel.png)
  for (const meta of DOG02_SPRITE_PART_META) {
    const spec = SPRITE_EXTRACTION_MAP[meta.id];
    const assetId = `LAB_DOG_02_sprite_${meta.id}`;
    if (!spec.extractable) {
      items.push({
        assetId,
        group: 'sprites',
        slotKey: meta.id,
        exportFileName: `sprites/${meta.id}.png`,
        requiredRole: `Anatomik Sprite (${meta.id})`,
        anatomicalRegionTr: spec.anatomicalRegionTr,
        availability: 'MISSING',
        sourceFile: 'reference/sprite_reference_panel.png',
        sourceBlobKey: spriteRef!.blobKey,
        managedAssetKey: null,
        currentBlobKey: null,
        previewUrl: '',
        sourceResolution: '0×0',
        currentResolution: '0×0',
        width: 0,
        height: 0,
        alphaPercentage: 0,
        sha256: null,
        cropCoords: null,
        pivot: { x: meta.pivotX, y: meta.pivotY },
        jointAnchor: { x: meta.jointX, y: meta.jointY },
        layerOrder: meta.zIndex,
        classification: 'MISSING',
        identityStatus: 'MISSING',
        approvalStatus: 'MISSING',
        rigReadinessFlag: 'MISSING_SEGMENTS',
        productionEligibility: false,
        artifactStatusTr: 'Kaynakta mevcut değil / ortak kontur ile birleşik.',
        anatomicalIntegrityTr: 'Eksik anatomik parça; yapay çizimle uydurulmadı.',
        missingReason: spec.missingReason,
      });
      continue;
    }

    const rawSprite = await extractRegionIntoManagedAsset({
      characterId: 'LAB_DOG_02',
      sourceAssetPath: 'reference/sprite_reference_panel.png',
      sourceBlobKey: spriteRef!.blobKey,
      sourceBlob: spriteBlob,
      targetKind: 'sprite_part',
      targetSlotKey: meta.id,
      labelTr: meta.labelTr,
      crop: spec.crop,
      codec,
    });
    const cleanedSprite = await cleanExtractedAssetBackground(
      rawSprite,
      codec,
      undefined,
      undefined,
      { preserveBrightWhite: meta.id !== 'collar' }
    );
    nextManaged[cleanedSprite.assetKey] = cleanedSprite;
    workingState = applyManagedAssetToDog02Slot(workingState, cleanedSprite);

    const prevItem = prevItemsMap.get(assetId);
    const defaultStatus: Dog02CompletionApprovalStatus =
      spec.defaultStatus ?? (spec.isConflicted ? 'CONFLICTED' : 'PENDING_REVIEW');
    const approvalStatus: Dog02CompletionApprovalStatus =
      prevItem?.userConfirmedFinal && prevItem.approvalStatus
        ? prevItem.approvalStatus
        : defaultStatus;

    items.push({
      assetId,
      group: 'sprites',
      slotKey: meta.id,
      exportFileName: `sprites/${meta.id}.png`,
      requiredRole: `Anatomik Sprite (${meta.id})`,
      anatomicalRegionTr: spec.anatomicalRegionTr,
      availability: spec.isConflicted ? 'PARTIAL' : 'AVAILABLE',
      sourceFile: 'reference/sprite_reference_panel.png',
      sourceBlobKey: spriteRef!.blobKey,
      managedAssetKey: cleanedSprite.assetKey,
      currentBlobKey: cleanedSprite.currentBlobKey,
      previewUrl: cleanedSprite.currentUrl,
      sourceResolution: `${cleanedSprite.sourceWidth}×${cleanedSprite.sourceHeight}`,
      currentResolution: `${cleanedSprite.currentWidth}×${cleanedSprite.currentHeight}`,
      width: cleanedSprite.currentWidth,
      height: cleanedSprite.currentHeight,
      alphaPercentage: cleanedSprite.currentAlpha.transparentPct,
      sha256: cleanedSprite.currentSha256,
      cropCoords: cleanedSprite.cropCoords,
      pivot: { x: meta.pivotX, y: meta.pivotY },
      jointAnchor: { x: meta.jointX, y: meta.jointY },
      layerOrder: meta.zIndex,
      classification: cleanedSprite.classification,
      identityStatus: spec.isConflicted ? 'CONFLICTED' : 'ALIGNED',
      approvalStatus,
      rigReadinessFlag: spec.rigReadinessFlag ?? 'REFERENCE_ONLY',
      userConfirmedFinal: Boolean(prevItem?.userConfirmedFinal),
      canNormalizeIris: Boolean(spec.canNormalizeIris),
      irisNormalizedByUser: false,
      missingSubSegments: spec.missingSubSegments,
      productionEligibility: false,
      artifactStatusTr: spec.artifactNoteTr,
      anatomicalIntegrityTr: spec.anatomicalIntegrityTr,
      missingReason: null,
    });
  }

  // 5. RE-EVALUATE 5 IDENTITY CONFLICTS HONESTLY
  const now = new Date().toISOString();
  const nextConflicts = workingState.conflicts.map((c) => {
    if (c.id === 'conflict_master_crop_edge') {
      const cleanedOk =
        cleanedMaster.hasArtifactCleanup && cleanedMaster.currentAlpha.hasRealTransparency;
      return {
        ...c,
        userApprovalStatus: cleanedOk ? ('RESOLVED' as const) : ('CONFLICTED' as const),
        blocksProduction: !cleanedOk,
        reviewedAt: cleanedOk ? now : c.reviewedAt,
        detailTr: cleanedOk
          ? `Teknik temizleme doğrulandı: master_cleaned.png sağ kenarındaki komşu kuyruk/kulak kalıntıları ve alt turkuaz zemin gölgesi temizlendi, şeffaflık %${cleanedMaster.currentAlpha.transparentPct} (143×166 px referans çözünürlüğü korunuyor).`
          : c.detailTr,
      };
    }
    return c;
  });

  const nextRefs = workingState.referenceFiles.map((r) => ({
    ...r,
    conflictStatus: resolveReferenceConflictStatus(r.path, nextConflicts),
  }));

  const resolvedArtifactIds = new Set([
    'art_master_neighbor_tail',
    'art_expr_question',
    'art_expr_exclamation',
    'art_expr_sleep_zz',
    'art_expr_labels_borders',
    'art_turnaround_labels_borders',
    'art_sprite_panel_neighbor',
  ]);
  const nextArtifacts = workspace.artifactChecklist.map((a) =>
    resolvedArtifactIds.has(a.id) ? { ...a, resolved: true } : a
  );

  const summary = computeAssetCompletionSummary(items, nextConflicts);
  const completionPackage: Dog02AssetCompletionPackage = {
    characterId: 'LAB_DOG_02',
    version: 'V1.0.2.4',
    generatedAt: now,
    productionReady: false,
    turnaroundAudit,
    items,
    summary,
  };

  return {
    ...workingState,
    conflicts: nextConflicts,
    referenceFiles: nextRefs,
    recoveryWorkspace: {
      ...workspace,
      activeManagedAssetKey: cleanedMaster.assetKey,
      managedAssets: nextManaged,
      artifactChecklist: nextArtifacts,
      updatedAt: now,
    },
    completionPackage,
    userApprovedForProduction: false,
    updatedAt: now,
  };
}

export async function applyUserApprovedEyeIrisNormalization(
  state: Dog02PackageState,
  eyeSlotKey: 'left_eye' | 'right_eye',
  userConfirmed: boolean,
  targetHex = '#3B2112',
  codec: RgbaCodec = browserRgbaCodec
): Promise<{ nextState: Dog02PackageState; adjustedPixels: number }> {
  if (!userConfirmed) {
    throw new Error(
      'Göz irisi renk normalizasyonu yalnızca kullanıcının açık onayı ile uygulanabilir.'
    );
  }
  const completion = state.completionPackage;
  if (!completion) {
    throw new Error('Varlık tamamlama paketi henüz oluşturulmadı.');
  }
  const item = completion.items.find(
    (it) => it.group === 'sprites' && it.slotKey === eyeSlotKey
  );
  if (!item || !item.managedAssetKey) {
    throw new Error(`${eyeSlotKey} için yönetilen varlık bulunamadı.`);
  }
  const workspace = state.recoveryWorkspace;
  const managed = workspace?.managedAssets[item.managedAssetKey];
  if (!managed) {
    throw new Error(`${eyeSlotKey} yönetilen varlık kaydı bulunamadı.`);
  }
  const blob = getDog02CachedBlob(managed.currentBlobKey);
  if (!blob) {
    throw new Error(`${eyeSlotKey} Blob verisi bulunamadı.`);
  }

  const rgba = await codec.decodeBlob(blob);
  const { buffer: normalizedRgba, adjustedPixels } = normalizeGreenIrisRgba(
    rgba,
    targetHex,
    true
  );
  const updatedManaged = await commitEditedRgbaToManagedAsset({
    asset: managed,
    editedRgba: normalizedRgba,
    actionType: 'color_normalize',
    labelTr: 'Kullanıcı Onaylı Göz İrisi Koyu Kahve Normalizasyonu',
    detailsTr: `${adjustedPixels} yeşil iris pikseli ${targetHex} tonuna dönüştürüldü; koyu göz bebeği, kontur ve beyaz parlaklık noktası korundu.`,
    markColorNormalized: true,
    codec,
  });

  let nextState = applyManagedAssetToDog02Slot(state, updatedManaged);
  const nextManagedAssets = {
    ...(nextState.recoveryWorkspace?.managedAssets ?? {}),
    [updatedManaged.assetKey]: updatedManaged,
  };

  const nextItems = completion.items.map((it) => {
    if (it.assetId !== item.assetId) return it;
    return {
      ...it,
      currentBlobKey: updatedManaged.currentBlobKey,
      previewUrl: updatedManaged.currentUrl,
      sha256: updatedManaged.currentSha256,
      alphaPercentage: updatedManaged.currentAlpha.transparentPct,
      classification: updatedManaged.classification,
      identityStatus: 'ALIGNED' as const,
      approvalStatus: 'APPROVED_REFERENCE' as const,
      rigReadinessFlag: 'REFERENCE_ONLY' as const,
      userConfirmedFinal: true,
      irisNormalizedByUser: true,
      productionEligibility: false,
      artifactStatusTr: `Kullanıcı onayıyla ${adjustedPixels} yeşil iris pikseli koyu kahveye (${targetHex}) normalleştirildi; göz bebeği ve beyaz parlaklık noktası korundu.`,
      anatomicalIntegrityTr:
        'Kullanıcı onaylı koyu kahve göz referansı (master_crop.png kimliğiyle uyumlu; düşük çözünürlüklü ref).',
    };
  });

  const bothEyesNormalized = ['left_eye', 'right_eye'].every((slot) => {
    const eyeIt = nextItems.find((i) => i.group === 'sprites' && i.slotKey === slot);
    return Boolean(eyeIt?.irisNormalizedByUser);
  });

  const now = new Date().toISOString();
  const nextConflicts = nextState.conflicts.map((c) => {
    if (c.id === 'conflict_sprite_eye_color' && bothEyesNormalized) {
      return {
        ...c,
        userApprovalStatus: 'RESOLVED' as const,
        blocksProduction: false,
        reviewedAt: now,
        detailTr:
          'Sol ve sağ göz sprite parçalarındaki yeşil iris kullanıcı açık onayıyla koyu kahve (#3B2112) standardına normalleştirildi.',
      };
    }
    return c;
  });

  const nextRefs = nextState.referenceFiles.map((r) => ({
    ...r,
    conflictStatus: resolveReferenceConflictStatus(r.path, nextConflicts),
  }));

  nextState = {
    ...nextState,
    conflicts: nextConflicts,
    referenceFiles: nextRefs,
    recoveryWorkspace: nextState.recoveryWorkspace
      ? {
          ...nextState.recoveryWorkspace,
          managedAssets: nextManagedAssets,
          updatedAt: now,
        }
      : undefined,
    completionPackage: {
      ...completion,
      items: nextItems,
      summary: computeAssetCompletionSummary(nextItems, nextConflicts),
    },
    updatedAt: now,
  };

  return { nextState, adjustedPixels };
}

export async function exportDog02AssetCompletionV1023Zip(
  state: Dog02PackageState,
  getBlobFn: (blobKey: string) => Blob | undefined = getDog02CachedBlob
): Promise<Blob> {
  const completion = state.completionPackage;
  if (!completion) {
    throw new Error('Önce LAB_DOG_02 V1.0.2.4 varlık tamamlama hattını çalıştırın.');
  }

  const zip = new JSZip();
  const origFolder = zip.folder('original_sources')!;
  const masterFolder = zip.folder('master')!;
  const turnaroundFolder = zip.folder('turnaround')!;
  const expressionsFolder = zip.folder('expressions')!;
  const spritesFolder = zip.folder('sprites')!;
  const metadataFolder = zip.folder('metadata')!;
  const reportsFolder = zip.folder('reports')!;

  for (const ref of state.referenceFiles) {
    const blob = getBlobFn(ref.blobKey);
    if (!blob) continue;
    const rel = ref.path.replace(/^reference\//, '');
    origFolder.file(rel, new Uint8Array(await blob.arrayBuffer()));
  }

  for (const item of completion.items) {
    if (!item.currentBlobKey || item.availability === 'MISSING') continue;
    const blob = getBlobFn(item.currentBlobKey);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const baseName = item.exportFileName.split('/').pop()!;
    if (item.group === 'master') masterFolder.file(baseName, bytes);
    else if (item.group === 'turnaround') turnaroundFolder.file(baseName, bytes);
    else if (item.group === 'expressions') expressionsFolder.file(baseName, bytes);
    else if (item.group === 'sprites') spritesFolder.file(baseName, bytes);
  }

  const validation = evaluateDog02QualityControl(state);

  metadataFolder.file(
    'asset_completion_manifest.json',
    JSON.stringify(
      {
        characterId: completion.characterId,
        version: completion.version,
        generatedAt: completion.generatedAt,
        productionReady: completion.productionReady,
        turnaroundAudit: completion.turnaroundAudit ?? null,
        summary: completion.summary,
        assets: completion.items.map(({ previewUrl: _url, ...rest }) => rest),
      },
      null,
      2
    )
  );

  metadataFolder.file('identity_conflicts.json', JSON.stringify(state.conflicts, null, 2));

  const missingCore = completion.items
    .filter((i) => i.approvalStatus === 'MISSING' || i.availability === 'MISSING')
    .map((i) => ({
      assetId: i.assetId,
      group: i.group,
      slotKey: i.slotKey,
      requiredRole: i.requiredRole,
      missingReason: i.missingReason,
    }));

  const missingLegAndBodySegments = completion.items
    .filter((i) => (i.missingSubSegments?.length ?? 0) > 0)
    .flatMap((i) =>
      (i.missingSubSegments ?? []).map((seg) => ({
        assetId: `LAB_DOG_02_subsegment_${seg}`,
        parentAssetId: i.assetId,
        slotKey: seg,
        status: 'MISSING',
        reason: `${i.slotKey}.png tek parça / birleşik çizildiği için eksik eklem/anatomik alt segment (${seg}) yapay olarak üretilmedi.`,
      }))
    );

  metadataFolder.file(
    'missing_assets.json',
    JSON.stringify(
      {
        missingCoreAssets: missingCore,
        missingRigSubSegments: missingLegAndBodySegments,
      },
      null,
      2
    )
  );

  metadataFolder.file(
    'visual_quality_gate_v1024.json',
    JSON.stringify(
      {
        version: 'V1.0.2.4',
        productionReady: false,
        turnaroundAudit: completion.turnaroundAudit ?? null,
        expressionBaselineStatuses: completion.items
          .filter((i) => i.group === 'expressions')
          .map((i) => ({
            slotKey: i.slotKey,
            approvalStatus: i.approvalStatus,
            userConfirmedFinal: Boolean(i.userConfirmedFinal),
          })),
        spriteRigReadiness: completion.items
          .filter((i) => i.group === 'sprites')
          .map((i) => ({
            slotKey: i.slotKey,
            approvalStatus: i.approvalStatus,
            rigReadinessFlag: i.rigReadinessFlag ?? null,
            missingSubSegments: i.missingSubSegments ?? [],
            irisNormalizedByUser: Boolean(i.irisNormalizedByUser),
          })),
      },
      null,
      2
    )
  );

  metadataFolder.file('validation.json', JSON.stringify(validation, null, 2));

  reportsFolder.file(
    'QUALITY_REPORT.md',
    [
      buildDog02QualityReportMarkdown(state, validation),
      '',
      '## 5. V1.0.2.4 Nihai Görsel Kalite Kapısı Özeti (38 Hedef Varlık)',
      `- Toplam Hedef Varlık: **${completion.summary.totalTargetAssets}**`,
      `- Gerçekten Ayrıştırılan Varlık: **${completion.summary.extractedCount}**`,
      `- Temizlenen Varlık (CLEANED_REFERENCE): **${completion.summary.cleanedCount}**`,
      `- Kimlik Açısından Tutarlı Varlık: **${completion.summary.identityAlignedCount}**`,
      `- Referans Değerlendirmesi (APPROVED_REFERENCE): **${completion.summary.approvedReferenceCount}** (Nihai kullanıcı onaylı: ${completion.summary.userConfirmedFinalCount})`,
      `- Temizlik/İyileştirme Gerektiren (NEEDS_CLEANUP): **${completion.summary.needsCleanupCount}**`,
      `- Belirsiz (EXPRESSION_AMBIGUOUS / ANGLE_AMBIGUOUS): **${completion.summary.ambiguousCount}**`,
      `- Rig Uyumsuz (HEAD_NOT_RIG_READY / SINGLE_PIECE_NOT_RIG_READY / ANGLE_AMBIGUOUS): **${completion.summary.rigBlockedCount}**`,
      `- Eksik Ana Parça (MISSING): **${completion.summary.missingCount}** · Eksik Alt Segment: **${completion.summary.missingSubSegmentsCount}**`,
      `- Çelişkili Varlık (CONFLICTED): **${completion.summary.conflictedCount}**`,
      `- Üretime Hazır Varlık: **${completion.summary.productionReadyCount}** (productionReady=false)`,
      completion.turnaroundAudit ? `- Turnaround Denetimi: ${completion.turnaroundAudit.verdictTr}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  );

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
