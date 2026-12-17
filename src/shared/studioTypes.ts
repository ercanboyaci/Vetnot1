export type CatViewAngle = 'front' | 'side' | 'back' | 'three_quarter';

export type FacialExpressionId =
  | 'neutral'
  | 'happy'
  | 'curious'
  | 'surprised'
  | 'sad'
  | 'scared'
  | 'angry'
  | 'sleepy'
  | 'relaxed'
  | 'excited'
  | 'worried'
  | 'pain';

export interface ExpressionMeta {
  id: FacialExpressionId;
  labelTr: string;
  clinicalNoteTr: string;
  earTiltDeg: number;
  pupilScale: number;
  eyelidTop: number;
  eyelidBottom: number;
  browAngleDeg: number;
  mouthType:
    | 'neutral'
    | 'smile'
    | 'open_curious'
    | 'open_o'
    | 'frown'
    | 'tense'
    | 'hiss'
    | 'closed_calm'
    | 'grin'
    | 'wavy'
    | 'grimace';
  whiskerDroop: number;
}

export interface PaletteToken {
  id: string;
  nameTr: string;
  hex: string;
  usageTr: string;
}

export interface CharacterAssetRecord {
  id: string;
  code: string;
  nameTr: string;
  species: 'cat';
  breedStyleTr: string;
  phase: number;
  approved: boolean;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
  palette: PaletteToken[];
  proportions: {
    headToBodyRatio: string;
    earHeightRatio: string;
    tailLengthRatio: string;
    pawWidthRatio: string;
    canvasViewBox: string;
  };
  views: Record<CatViewAngle, string>;
  svgByteSizes: Record<CatViewAngle, number>;
}

export interface ModelInfo {
  id: string;
  label: string;
  tier: 'free' | 'paid';
  roleTr: string;
  status: 'allowed' | 'blocked';
}

export interface RouterLogEntry {
  id: string;
  timestamp: string;
  requestedModel: string;
  routedModel: string;
  action: string;
  outcome: 'success' | 'fallback' | 'blocked' | 'error';
  costUsd: number;
  latencyMs: number;
  detailTr: string;
}

export interface PackageDependencyItem {
  name: string;
  version: string;
  category: 'runtime' | 'dev';
  license: string;
  roleTr: string;
}

export interface SystemStatusResponse {
  appName: string;
  phase: string;
  nodeVersion: string;
  apiKeyConfigured: boolean;
  zeroCostPolicyEnforced: boolean;
  activeDefaultModel: string;
  fallbackFreeModel: string;
  allowedModels: ModelInfo[];
  blockedPaidModels: ModelInfo[];
  usageLog: RouterLogEntry[];
  packages: PackageDependencyItem[];
}

export type QCCheckStatus = 'PASS' | 'FAIL' | 'NOT VERIFIED';

export interface QCCheckItem {
  id: string;
  categoryTr: string;
  titleTr: string;
  status: QCCheckStatus;
  evidenceTr: string;
  requiresVisualSignoff?: boolean;
}

export interface BrowserCapabilityReport {
  userAgent: string;
  webgl2: boolean;
  canvas2d: boolean;
  webCodecsVideoEncoder: boolean;
  webCodecsAudioEncoder: boolean;
  webAudio: boolean;
  indexedDB: boolean;
  svgDom: boolean;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number;
  screenResolution: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface IkChainResult {
  origin: Vec2;
  mid: Vec2;
  end: Vec2;
  target: Vec2;
  upperAngleDeg: number;
  lowerAngleDeg: number;
  clamped: boolean;
  grounded: boolean;
}

export interface BoneTransform {
  id: string;
  labelTr: string;
  parentId: string | null;
  start: Vec2;
  end: Vec2;
  angleDeg: number;
  length: number;
}

export interface RigPoseState {
  view: 'side' | 'front';
  expressionFrom: FacialExpressionId;
  expressionTo: FacialExpressionId;
  expressionBlend: number; // 0..1
  headTiltDeg: number;
  neckFlexDeg: number;
  spineArch: number; // -22..+22
  squashStretch: number; // 0.88..1.12
  bodyOffsetY?: number; // vertical CoM shift in px (positive = lower)
  bodyPitchDeg?: number; // torso pitch in degrees
  groundScrollPx?: number; // scrolling ground markers for locomotion verification
  frontPawTarget: Vec2;
  hindPawTarget: Vec2;
  farFrontPawTarget?: Vec2;
  farHindPawTarget?: Vec2;
  groundLock: boolean;
  earLeftDeg: number;
  earRightDeg: number;
  earTwitch: number; // -1..1
  tailBaseDeg: number;
  tailWaveAmp: number;
  tailWavePhase: number;
  lookX: number; // -1..1
  lookY: number; // -1..1
  blink: number; // 0..1
  pupilOverride: number | null; // optional manual override 0.55..1.5
}

export interface SolvedRigData {
  pose: RigPoseState;
  groundY: number;
  bones: BoneTransform[];
  frontIk: IkChainResult;
  hindIk: IkChainResult;
  farFrontIk?: IkChainResult;
  farHindIk?: IkChainResult;
  tailPoints: Vec2[];
  headCenter: Vec2;
  neckPivot: Vec2;
  earLeftPivot: Vec2;
  earRightPivot: Vec2;
  jointContinuityErrorPx: number;
}

export type CatMotionId =
  | 'walk'
  | 'trot'
  | 'run'
  | 'sit'
  | 'lie'
  | 'jump'
  | 'sniff'
  | 'stretch'
  | 'knead'
  | 'scared'
  | 'pain_idle';

export interface CatMotionSpec {
  id: CatMotionId;
  labelTr: string;
  categoryTr: 'Lokomosyon' | 'Duruş' | 'Davranış';
  cycleDurationSec: number;
  strideSpeedPxPerSec: number;
  descTr: string;
}

export interface MotionEvaluationResult {
  motionId: CatMotionId;
  timeSec: number;
  frameIndex30Fps: number;
  cycleProgress: number;
  pose: RigPoseState;
  pawStates: {
    nearFront: 'TEMAS' | 'SALINIM';
    farFront: 'TEMAS' | 'SALINIM';
    nearHind: 'TEMAS' | 'SALINIM';
    farHind: 'TEMAS' | 'SALINIM';
  };
  footSlideErrorPx: number;
}

export type CharacterId =
  | 'LAB_CAT_01'
  | 'LAB_DOG_01'
  | 'LAB_DOG_02'
  | 'LAB_KITTEN_01'
  | 'LAB_PUPPY_01'
  | 'LAB_OWNER_FEMALE_01'
  | 'LAB_VET_FEMALE_01';

export type CharacterSpecies =
  | 'cat'
  | 'dog'
  | 'kitten'
  | 'puppy'
  | 'human_owner'
  | 'human_vet';

export type RigArchitectureType =
  | 'feline_quadruped'
  | 'canine_quadruped'
  | 'biped_human';

export interface LibraryCharacterSummary {
  id: CharacterId;
  nameTr: string;
  species: CharacterSpecies;
  rigType: RigArchitectureType;
  roleTr: string;
  anatomyNotesTr: string;
  headToBodyRatio: string;
  defaultScale: number;
  supportedExpressions: FacialExpressionId[];
  supportedMotions: string[];
  accentHex: string;
}

export type EnvironmentId =
  | 'koridor_kapi'
  | 'banyo'
  | 'oturma_odasi'
  | 'mutfak'
  | 'veteriner_klinigi'
  | 'dis_mekan_bahce';

export type CameraShotType =
  | 'wide'
  | 'medium'
  | 'close_up'
  | 'low_angle'
  | 'over_shoulder';

export type CameraMovementType =
  | 'static'
  | 'push_in'
  | 'pull_out'
  | 'pan_left'
  | 'pan_right'
  | 'follow_character';

export type NarrativeBeatType =
  | 'hook'
  | 'myth_setup'
  | 'biological_truth'
  | 'instinct_detail'
  | 'vet_note'
  | 'cta_outro';

export interface SceneCameraDirective {
  shotType: CameraShotType;
  movement: CameraMovementType;
  startZoom: number;
  endZoom: number;
  panX: number;
  panY: number;
}

export interface SceneVoiceoverDirective {
  textTr: string;
  startOffsetSec: number;
  durationSec: number;
}

export interface SceneSubtitleCue {
  id: string;
  textTr: string;
  highlightWords: string[];
  startOffsetSec: number;
  endOffsetSec: number;
}

export interface SceneSfxCue {
  id: string;
  cueTr: string;
  category: 'foley' | 'ambience' | 'ui_accent';
  offsetSec: number;
  gainDb: number;
}

export interface CharacterStagePlacement {
  xNorm: number; // 0..1 across 1080px width
  yNorm: number; // 0..1 across 1920px height
  scale: number;
  flipX: boolean;
}

export interface SceneDirective {
  sceneId: string;
  sceneNumber: number;
  titleTr: string;
  narrativeBeat: NarrativeBeatType;
  durationSec: number;
  startSec: number;
  endSec: number;
  approved: boolean;
  sceneHash: string;
  characterId: CharacterId;
  secondaryCharacterId: CharacterId | null;
  characterPosition: CharacterStagePlacement;
  secondaryPosition: CharacterStagePlacement | null;
  motion: string;
  expression: FacialExpressionId;
  secondaryExpression?: FacialExpressionId;
  environment: EnvironmentId;
  props: string[];
  camera: SceneCameraDirective;
  voiceover: SceneVoiceoverDirective;
  subtitles: SceneSubtitleCue[];
  sfx: SceneSfxCue[];
  coverTextTr?: string;
  visualNoteTr: string;
  transitionOut: 'cut' | 'crossfade_180ms' | 'whip_pan';
  needsVisualReverification?: boolean;
  characterAssetRevision?: string;
}

export interface AiDirectorPlan {
  projectId: string;
  titleTr: string;
  topicTr: string;
  targetSpecies: 'cat' | 'dog' | 'mixed';
  aspectRatio: '9:16';
  resolution: '1080x1920';
  fps: 30;
  totalDurationSec: number;
  hookFormulaTr: string;
  commonMythTr: string;
  biologicalTruthTr: string;
  clinicalWarningTr: string;
  commentCtaTr: string;
  titleCandidatesTr: string[];
  voiceoverPlan: {
    styleTr: string;
    pacingWpm: number;
    toneTr: string;
    totalWordCount: number;
  };
  generatedByModel: string;
  createdAt: string;
}

export interface MasterTimelineJson {
  schemaVersion: 'vetshort-master-timeline-v1';
  adaptedFromArchitecture: string;
  licenseAttribution: string;
  renderSpec: {
    width: 1080;
    height: 1920;
    aspectRatio: '9:16';
    fps: 30;
    plannedVideoCodec: 'H.264';
    plannedAudioCodec: 'AAC';
    fullRenderEnabled: false;
  };
  directorPlan: AiDirectorPlan;
  scenes: SceneDirective[];
  timelineSummary: {
    sceneCount: number;
    totalDurationSec: number;
    totalFrames30Fps: number;
    approvedSceneCount: number;
    characterIdsUsed: CharacterId[];
    timelineDigest: string;
  };
}

export type NarrativeStyleId =
  | 'samimi_veteriner'
  | 'eglenceli_anlatici'
  | 'merak_uyandiran'
  | 'hikaye_anlaticisi'
  | 'ciddi_uyarici'
  | 'bilimsel_belgesel'
  | 'duygusal_anlatici'
  | 'mizahi_anlatici';

export type HumanizerIntensity = 'hafif' | 'dengeli' | 'guclu';

export type HumanizerPatternId =
  | 'robotic_tone'
  | 'monotone_structure'
  | 'excessive_jargon'
  | 'long_sentences'
  | 'repetitive_phrases'
  | 'ai_cliches'
  | 'unnecessary_intro'
  | 'artificial_transitions'
  | 'exaggerated_claims'
  | 'redundant_repetition'
  | 'artificial_closing'
  | 'non_voiceover_friendly';

export type UncertaintyLevel = 'kesin_bilimsel_konsensus' | 'olasilik_egilim' | 'sinirli_kanit';

export type ClinicalImportance = 'bilgilendirici' | 'dikkat_gerektirir' | 'acil_veteriner';

export interface ScientificClaim {
  claimId: string;
  originalStatement: string;
  source: string;
  uncertaintyLevel: UncertaintyLevel;
  clinicalSignificance: ClinicalImportance;
  mandatoryWarnings: string[];
  requiredMeaningTokens: string[];
  forbiddenCertaintyTokens?: string[];
}

export interface HookAlternative {
  id: string;
  textTr: string;
  visualAnimationCueTr: string;
  estimatedHookSec: number;
  preservesUrgentWarning: boolean;
}

export interface PronunciationGuideEntry {
  term: string;
  spokenFormTr: string;
  noteTr: string;
}

export interface PausePointEntry {
  afterWord: string;
  pauseMs: number;
  reasonTr: string;
}

export interface SceneNarrationBeat {
  sceneNumber: number;
  beatLabelTr: string;
  narrationTr: string;
  visualCueTr: string;
  sfxSyncTr: string;
  estimatedSec: number;
}

export interface HumanizerChangeLogItem {
  id: string;
  patternId: HumanizerPatternId;
  patternLabelTr: string;
  beforeFragment: string;
  afterFragment: string;
  reasonTr: string;
}

export interface ClaimValidationDetail {
  claimId: string;
  passed: boolean;
  issueTr: string | null;
}

export interface HumanizerValidationStatus {
  passed: boolean;
  statusCode: 'ONAYLANABILIR' | 'REDDEDILDI_ANLAM_KAYMASI' | 'REDDEDILDI_EKSIK_UYARI' | 'REDDEDILDI_YENI_IDDIA' | 'REDDEDILDI_YANLIS_KESINLIK';
  summaryTr: string;
  meaningLockActive: true;
  claimChecks: ClaimValidationDetail[];
  missingWarnings: string[];
  rejectedReasons: string[];
}

export interface HumanizerDiagnosticIssue {
  patternId: HumanizerPatternId;
  labelTr: string;
  matchedText: string;
  severity: 'yuksek' | 'orta';
  suggestionTr: string;
}

export interface HumanizerStructuredOutput {
  topicId: string;
  topicTr: string;
  intensity: HumanizerIntensity;
  recommendedStyle: NarrativeStyleId;
  originalScript: string;
  humanizedScript: string;
  selectedHook: string;
  alternativeHooks: HookAlternative[];
  narrativeStyle: NarrativeStyleId;
  wordCount: {
    original: number;
    humanized: number;
    targetRange: string;
  };
  estimatedDuration: number;
  actualAudioDuration: number | null;
  audioDurationSource: 'gercek_web_audio_olcumu' | 'henuz_ses_uretilmedi';
  pronunciationGuide: PronunciationGuideEntry[];
  emphasisWords: string[];
  pausePoints: PausePointEntry[];
  sceneNarration: SceneNarrationBeat[];
  scientificClaims: ScientificClaim[];
  preservedWarnings: string[];
  changeLog: HumanizerChangeLogItem[];
  diagnosticsBefore: HumanizerDiagnosticIssue[];
  diagnosticsAfter: HumanizerDiagnosticIssue[];
  validationStatus: HumanizerValidationStatus;
  userApproved: boolean;
  approvedAt?: string;
  routedModel: string;
}

export interface BrandVoiceProfile {
  profileName: string;
  coreTraitsTr: string[];
  forbiddenPracticesTr: string[];
  approvedReferenceScripts: Array<{
    id: string;
    topicTr: string;
    narrativeStyle: NarrativeStyleId;
    excerptTr: string;
    approvedAt: string;
  }>;
}

export type PipelineStageStatus = 'tamamlandi' | 'aktif' | 'bekliyor' | 'kilitli';

export interface ProductionPipelineStep {
  order: number;
  id: string;
  titleTr: string;
  status: PipelineStageStatus;
  detailTr: string;
}

// --- VETSHORT LAB V1.2: PREMIUM 2D CHARACTER DESIGN OVERHAUL ---

export type LabCatDesignVariantId =
  | 'A_premium_cartoon'
  | 'B_expressive_cartoon'
  | 'C_hand_drawn';

export type AuditDimensionId =
  | 'silhouette'
  | 'anatomical_proportions'
  | 'eye_design'
  | 'facial_expressions'
  | 'contour_quality'
  | 'fur_details'
  | 'color_harmony'
  | 'shading'
  | 'joint_connections'
  | 'visual_appeal'
  | 'character_originality';

export interface CharacterAuditFinding {
  dimensionId: AuditDimensionId;
  labelTr: string;
  severity: 'kritik' | 'yuksek' | 'orta';
  technicalDefectTr: string;
  visualEvidenceTr: string;
  v2FixPlanTr: string;
}

export interface CharacterAuditReport {
  characterId: CharacterId;
  nameTr: string;
  sourceFile: string;
  primitiveCountSummary: {
    bezierCount: number;
    rawCircleEllipseCount: number;
    fixedStrokeOnly: boolean;
  };
  overallVerdictTr: string;
  findings: CharacterAuditFinding[];
}

export interface ImageProviderReportItem {
  id: string;
  name: string;
  providerType: 'open_weights_gpu' | 'gemini_image' | 'gemini_text_free' | 'hybrid_local';
  status: 'aktif_ucretsiz' | 'engelli_ucretli' | 'kapali_harici_gpu';
  costUsd: 0;
  verifiedReasonTr: string;
  requiresExternalGpu: boolean;
  requiresPaidKey: boolean;
}

export interface ImageProvidersStatusResponse {
  checkedAt: string;
  zeroCostPolicyEnforced: true;
  usableFreeImageGeneratorFound: boolean;
  activeStrategyTr: string;
  backupVerified: boolean;
  backupManifestPath: string;
  providers: ImageProviderReportItem[];
}

export interface CharacterCustomizations {
  eyeScale: number; // 0.85 .. 1.25
  eyelidExpressiveness: number; // 0.7 .. 1.3
  bodyProportions: 'dengeli' | 'atletik' | 'dolgun_sevimli';
  chestRuffVolume: number; // 0.8 .. 1.3
  furStripeIntensity: number; // 0.4 .. 1.2
  colorWarmth: 'klasik_altin_tekir' | 'sicak_kehribar' | 'yumusak_kayisi';
  contourWeight: number; // 0.75 .. 1.35
  celShadingDepth: number; // 0.5 .. 1.35
  rimLightEnabled: boolean;
  variationSeed: number;
}

export type CharacterEditSection =
  | 'eyes'
  | 'body'
  | 'fur'
  | 'colors'
  | 'contours'
  | 'shading';

export interface ManualPivotPoint {
  id: 'head' | 'neck' | 'chest' | 'torso' | 'front_paw' | 'hind_paw' | 'tail_base' | 'ear_tip';
  labelTr: string;
  xPct: number;
  yPct: number;
  layerName: 'Kafa' | 'Gövde' | 'Ön Bacak' | 'Arka Bacak' | 'Kuyruk' | 'Kulak';
}

export interface ReferenceImportAnalysis {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  widthPx: number;
  heightPx: number;
  hasAlphaTransparency: boolean;
  dataUrl: string;
  extractedPaletteHexes: string[];
  silhouetteBounds: {
    xPct: number;
    yPct: number;
    widthPct: number;
    heightPct: number;
    estimatedHeadToBodyRatio: string;
  };
  contourContrastTr: string;
  furPatternNoteTr: string;
  autoSegmentationPossible: boolean;
  pivots: ManualPivotPoint[];
  importedAt: string;
}

export type VisualQualityCriterionId =
  | 'visual_appeal'
  | 'character_identity'
  | 'silhouette_quality'
  | 'anatomical_consistency'
  | 'facial_expressiveness'
  | 'line_art_quality'
  | 'color_harmony'
  | 'cel_shading_quality'
  | 'fur_detail'
  | 'animation_readiness';

export interface VisualQualityCriterionItem {
  id: VisualQualityCriterionId;
  labelTr: string;
  evaluationNoteTr: string;
  visualEvidenceTr: string;
  userConfirmed: boolean;
}

export interface SpriteAtlasRegion {
  partId: 'head' | 'ears' | 'torso' | 'chest_ruff' | 'front_legs' | 'hind_legs' | 'tail' | 'face_overlay';
  labelTr: string;
  x: number;
  y: number;
  w: number;
  h: number;
  blendMode: string;
}

export interface CharacterOverhaulApprovalState {
  characterId: 'LAB_CAT_01';
  selectedVariantId: LabCatDesignVariantId;
  approved: boolean;
  approvedAt?: string;
  reviewerNote: string;
  customizations: CharacterCustomizations;
  qualityChecklist: Record<VisualQualityCriterionId, boolean>;
  attachedReferenceId: string | null;
}

// === V1.3 REFERENCE-BASED PREMIUM 2D CHARACTER ENGINE ===

export type V13AnimationTestId =
  | 'breathe'
  | 'blink_eye_track'
  | 'tail_wag'
  | 'walk'
  | 'full_cycle';

export interface CharacterReferenceVaultEntry {
  id: string;
  labelTr: string;
  speciesTr: string;
  roleTr: string;
  imagePath: string;
  hasTurnaroundAndExpressions: boolean;
  hasCheckerboardBackground: boolean;
  activeFirstImplementation: boolean;
  lockedPendingFirstApproval: boolean;
  notesTr: string;
}

export interface CharacterViewAsset {
  angle: CatViewAngle;
  labelTr: string;
  imageUrl: string;
  width: number;
  height: number;
}

export interface CharacterExpressionAsset {
  id: string;
  labelTr: string;
  mappedExpressionId: FacialExpressionId;
  imageUrl: string;
  width: number;
  height: number;
}

export interface CharacterSpritePart {
  id: string;
  labelTr: string;
  boneId: string;
  imageUrl: string;
  width: number;
  height: number;
  visible: boolean;
  zIndex: number;
  pivotX: number; // 0..1 normalized within part
  pivotY: number; // 0..1 normalized within part
  jointX: number; // 0..1 normalized joint blend pin
  jointY: number; // 0..1 normalized joint blend pin
  offsetX: number; // assembly stage offset relative to root (px)
  offsetY: number; // assembly stage offset relative to root (px)
  scale: number;
  rotationDeg: number;
  meshSubdivisionsX: number;
  meshSubdivisionsY: number;
  blendSeamlessOverlapPx: number;
  cropBox?: { x: number; y: number; w: number; h: number };
  maskTolerance: number;
  maskFeatherPx: number;
}

export interface CharacterSpriteAtlasFrame {
  labelTr: string;
  fileName: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CharacterSpriteAtlasJson {
  characterId: string;
  version: string;
  atlasWidth: number;
  atlasHeight: number;
  frames: Record<string, CharacterSpriteAtlasFrame>;
}

export interface CharacterRigBoneDef {
  id: string;
  labelTr: string;
  parentId: string | null;
  partId: string | null;
  restAngleDeg: number;
  lengthPx: number;
  minDeg: number;
  maxDeg: number;
  ikChainId?: 'front_near' | 'front_far' | 'hind_near' | 'hind_far';
  meshDeformMode?: 'none' | 'breathing_torso' | 'tail_wave';
}

export interface CharacterRigJson {
  version: 'V1.3-RIG';
  characterId: string;
  renderer: 'pixi-webgl2-mesh';
  bones: CharacterRigBoneDef[];
  ikChains: {
    frontUpperLenPx: number;
    frontLowerLenPx: number;
    hindUpperLenPx: number;
    hindLowerLenPx: number;
    groundY: number;
    seamlessJointBlendPx: number;
  };
  facialRig: {
    activeExpressionId: string;
    eyeSocketLeftNorm: { x: number; y: number; rx: number; ry: number };
    eyeSocketRightNorm: { x: number; y: number; rx: number; ry: number };
    eyelidColorHex: string;
    lashInkHex: string;
    autoBlinkIntervalSec: number;
    eyeTrackMaxOffsetPx: number;
  };
  secondaryMotion: {
    tailSegments: number;
    tailWaveAmplitudePx: number;
    tailWaveFrequencyHz: number;
    earTwitchDamping: number;
    followThroughLagSec: number;
  };
}

export interface CharacterAnimationClipDef {
  id: V13AnimationTestId;
  labelTr: string;
  durationSec: number;
  fps: number;
  loop: boolean;
  breathAmplitudePx: number;
  blinkEnabled: boolean;
  eyeTrackSweep: boolean;
  tailWaveDeg: number;
  earTwitchDeg: number;
  walkStridePx: number;
  walkLiftPx: number;
}

export interface CharacterAnimationJson {
  version: 'V1.3-ANIM';
  characterId: string;
  clips: Record<V13AnimationTestId, CharacterAnimationClipDef>;
}

export interface CharacterPackageV13 {
  id: string;
  version: string;
  nameTr: string;
  speciesTr: string;
  sourceFileName: string;
  sourceFormat: 'png' | 'webp' | 'svg';
  referenceSheetUrl: string;
  referenceWidth: number;
  referenceHeight: number;
  views: Record<CatViewAngle, CharacterViewAsset>;
  expressions: CharacterExpressionAsset[];
  parts: CharacterSpritePart[];
  spriteAtlasUrl: string;
  spriteAtlasJson: CharacterSpriteAtlasJson;
  palette: PaletteToken[];
  rigJson: CharacterRigJson;
  animationJson: CharacterAnimationJson;
  identityLocked: boolean;
  lockedAt?: string;
  updatedAt: string;
}

export interface CharacterIdentityLockRecord {
  characterId: string;
  locked: boolean;
  packageVersion: string;
  lockedAt?: string;
  reviewerNote: string;
  animationSelfTestPassed: boolean;
  animationSelfTestSummaryTr: string;
}

// === V1.0.2 LAB_DOG_02 PREMIUM 2D CHARACTER INTEGRATION ===

export type Dog02QualityStatus = 'PASS' | 'FAIL' | 'BLOCKED' | 'NOT_VERIFIED';
export type Dog02ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type Dog02ViewSlotId = 'master' | 'front' | 'three_quarter' | 'side' | 'back';

export type Dog02ExpressionId =
  | 'neutral'
  | 'happy'
  | 'curious'
  | 'surprised'
  | 'excited'
  | 'sad'
  | 'worried'
  | 'scared'
  | 'angry'
  | 'sleepy'
  | 'relaxed'
  | 'pain';

export type Dog02SpritePartId =
  | 'head'
  | 'muzzle'
  | 'jaw'
  | 'left_ear'
  | 'right_ear'
  | 'left_eye'
  | 'right_eye'
  | 'eyelids'
  | 'nose'
  | 'mouth'
  | 'chest'
  | 'torso'
  | 'pelvis'
  | 'front_left_leg'
  | 'front_right_leg'
  | 'rear_left_leg'
  | 'rear_right_leg'
  | 'paws'
  | 'tail'
  | 'collar'
  | 'pendant';

export type Dog02PrimaryAnimationId =
  | 'dog.idle_breathing'
  | 'dog.blink'
  | 'dog.tail_wag'
  | 'dog.walk';

export type Dog02ExtensibleAnimationId =
  | 'dog.run'
  | 'dog.sit'
  | 'dog.lie_down'
  | 'dog.sleep'
  | 'dog.jump'
  | 'dog.sniff'
  | 'dog.eat'
  | 'dog.drink'
  | 'dog.bark'
  | 'dog.play'
  | 'dog.paw_raise'
  | 'dog.stretch';

export type Dog02AnimationId = Dog02PrimaryAnimationId | Dog02ExtensibleAnimationId;

export type Dog02AssetRole =
  | 'reference_only'
  | 'turnaround_view'
  | 'facial_expression'
  | 'sprite_part'
  | 'sprite_atlas';

export type Dog02ConflictStatus =
  | 'CONFLICTED'
  | 'ALIGNED'
  | 'PENDING_REVIEW'
  | 'USER_RESOLVED';

export interface Dog02PersistedBlobRecord {
  blobKey: string;
  characterId: 'LAB_DOG_02';
  assetRole: Dog02AssetRole;
  slotId: string;
  fileName: string;
  byteSize: number;
  mimeType: string;
  sha256: string;
  width: number;
  height: number;
  approvalStatus: Dog02ApprovalStatus;
  validationStatus: Dog02QualityStatus;
  conflictStatus: Dog02ConflictStatus;
  importedAt: string;
  packageVersion: string;
  originalBlob: Blob;
}

export interface Dog02ReferenceFileInspection {
  path: string;
  displayUrl: string;
  blobKey: string;
  byteSize: number;
  mimeType: string;
  manifestWidth: number;
  manifestHeight: number;
  actualWidth: number;
  actualHeight: number;
  mode: string;
  alphaExtrema: [number, number];
  transparentPct: number;
  manifestSha256: string;
  computedSha256: string;
  hashMatches: boolean;
  role: Dog02AssetRole;
  approvalStatus: Dog02ApprovalStatus;
  validationStatus: Dog02QualityStatus;
  conflictStatus: Dog02ConflictStatus;
  importedAt: string;
  notesTr: string;
}

export interface Dog02AlphaReport {
  hasAlphaChannel: boolean;
  hasRealTransparency: boolean;
  minAlpha: number;
  maxAlpha: number;
  transparentPct: number;
  characterBounds: { x: number; y: number; w: number; h: number } | null;
}

export interface Dog02AssetSlotRecord {
  assetId: string;
  characterId: 'LAB_DOG_02';
  slotKind: 'view' | 'expression';
  slotKey: string;
  labelTr: string;
  assetRole: Dog02AssetRole;
  requiredMinLongEdgePx: number;
  format: 'png' | 'webp' | 'svg' | null;
  mimeType: string | null;
  byteSize: number;
  source: 'missing' | 'uploaded_highres' | 'zip_import' | 'lowres_reference_rejected';
  fileName: string | null;
  blobKey: string | null;
  imageUrl: string | null;
  width: number;
  height: number;
  longEdgePx: number;
  alpha: Dog02AlphaReport | null;
  fileHash: string | null;
  upscaleSuspected: boolean;
  upscaleReasonTr: string | null;
  approvalStatus: Dog02ApprovalStatus;
  qualityStatus: Dog02QualityStatus;
  conflictStatus: Dog02ConflictStatus;
  issuesTr: string[];
  importedAt: string | null;
  updatedAt: string;
}

export interface Dog02ExpressionControls {
  eyeLookX: number; // -1..1
  eyeLookY: number; // -1..1
  earTiltLeftDeg: number; // -25..25
  earTiltRightDeg: number; // -25..25
  eyelidClose: number; // 0..1
  mouthOpen: number; // 0..1
  headTiltDeg: number; // -20..20
}

export interface Dog02LegSegmentDef {
  hasJointSegmentation: boolean;
  upperSplitNormY: number; // 0..1
  lowerSplitNormY: number; // 0..1
  upperLabelTr: string;
  lowerLabelTr: string;
  pawLabelTr: string;
  upperReady: boolean;
  lowerReady: boolean;
  pawReady: boolean;
}

export interface Dog02SpritePartRecord {
  id: Dog02SpritePartId;
  labelTr: string;
  boneId: string;
  required: boolean;
  isLegPart: boolean;
  assetRole: 'sprite_part';
  blobKey: string | null;
  byteSize: number;
  mimeType: string | null;
  imageUrl: string | null;
  sourceFileName: string | null;
  width: number;
  height: number;
  fileHash: string | null;
  hasRealAlpha: boolean;
  occlusionStatus: 'missing' | 'occluded_in_reference' | 'user_provided';
  occlusionNoteTr: string;
  visible: boolean;
  zIndex: number;
  pivotX: number; // 0..1
  pivotY: number; // 0..1
  jointX: number; // 0..1
  jointY: number; // 0..1
  offsetX: number;
  offsetY: number;
  scale: number;
  rotationDeg: number;
  overlapFeatherPx: number;
  maskTolerance: number;
  maskFeatherPx: number;
  legSegments?: Dog02LegSegmentDef;
  approvalStatus: Dog02ApprovalStatus;
  conflictStatus: Dog02ConflictStatus;
  importedAt: string | null;
}

export interface Dog02DiscrepancyItem {
  id: string;
  severity: 'kritik' | 'uyari';
  titleTr: string;
  sourcesComparedTr: string;
  detailTr: string;
  acknowledgedByUser: boolean;
}

export interface Dog02AssetConflictRecord {
  id: string;
  severity: 'kritik' | 'uyari';
  affectedAsset: string;
  primaryReference: string;
  conflictingAttributeTr: string;
  recommendedStandardTr: string;
  detailTr: string;
  userApprovalStatus:
    | 'CONFLICTED'
    | 'RESOLVED'
    | 'USER_APPROVED_OVERRIDE'
    | 'REPLACED_ALIGNED';
  blocksProduction: boolean;
  reviewedAt: string | null;
}

export interface Dog02IdentityTrait {
  id: string;
  labelTr: string;
  specificationTr: string;
  confirmed: boolean;
}

export interface Dog02IdentityProfile {
  characterId: 'LAB_DOG_02';
  primaryIdentitySource: 'reference/master_crop.png';
  lockedStyleTr: string;
  breedArchetypeTr: string;
  eyeColorStandardTr: string;
  furStandardTr: string;
  earStandardTr: string;
  collarStandardTr: string;
  pendantStandardTr: string;
  proportionsStandardTr: string;
  shadingStandardTr: string;
  updatedAt: string;
}

export interface Dog02PersistenceTelemetry {
  dbName: string;
  dbVersion: number;
  storedBlobCount: number;
  totalBlobBytes: number;
  restoredFromIndexedDb: boolean;
  objectUrlsRecreatedCount: number;
  reverifiedHashesCount: number;
  reverifiedHashesMatchedCount: number;
  lastSavedAt: string | null;
  lastRestoredAt: string | null;
  sourceMode: 'indexeddb_blobs' | 'zip_import' | 'initial_seed' | 'recovery_needed';
}

export interface Dog02AnimationClipDef {
  id: Dog02AnimationId;
  labelTr: string;
  tier: 'primary_validation' | 'post_validation_extensible';
  gaitType: 'canine_four_beat_walk' | 'canine_gallop' | 'idle' | 'facial' | 'tail' | 'pose';
  durationSec: number;
  fps: number;
  loop: boolean;
  breathAmplitudePx: number;
  blinkEnabled: boolean;
  tailWagAmpDeg: number;
  tailWagHz: number;
  earBounceDeg: number;
  collarSwingDeg: number;
  stridePx: number;
  pawLiftPx: number;
  status: Dog02QualityStatus;
}

export interface Dog02ValidationCheck {
  id: string;
  labelTr: string;
  category: 'import' | 'assets' | 'identity' | 'sprite' | 'rig' | 'animation' | 'timeline';
  status: Dog02QualityStatus;
  evidenceTr: string;
  requiredActionTr: string;
}

export interface Dog02ValidationReport {
  characterId: 'LAB_DOG_02';
  overallStatus: 'BLOCKED_HIGH_RES_SOURCE' | 'BLOCKED_SPRITES' | 'READY_FOR_APPROVAL' | 'PRODUCTION_READY';
  rigStatus: Dog02QualityStatus;
  animationStatus: Dog02QualityStatus;
  productionReady: boolean;
  missingHighResViews: Dog02ViewSlotId[];
  missingExpressions: Dog02ExpressionId[];
  missingSpriteParts: Dog02SpritePartId[];
  unresolvedConflictsCount: number;
  unapprovedItemsCount: number;
  checks: Dog02ValidationCheck[];
  generatedAt: string;
}

export interface Dog02PackageState {
  characterId: 'LAB_DOG_02';
  version: string;
  nameTr: string;
  packageStatus: 'BLOCKED_HIGH_RES_SOURCE' | 'PARTIAL_ASSETS' | 'SPRITES_READY' | 'VERIFIED_APPROVED';
  manifestRawJson: string;
  qualityReportRawMd: string;
  importGuideRawMd: string;
  identityProfile: Dog02IdentityProfile;
  referenceFiles: Dog02ReferenceFileInspection[];
  identityTraits: Dog02IdentityTrait[];
  discrepancies: Dog02DiscrepancyItem[];
  conflicts: Dog02AssetConflictRecord[];
  palette: PaletteToken[];
  views: Record<Dog02ViewSlotId, Dog02AssetSlotRecord>;
  expressions: Record<Dog02ExpressionId, Dog02AssetSlotRecord>;
  expressionControls: Record<Dog02ExpressionId, Dog02ExpressionControls>;
  spriteParts: Record<Dog02SpritePartId, Dog02SpritePartRecord>;
  atlasBlobKey: string | null;
  atlasUrl: string | null;
  atlasJson: CharacterSpriteAtlasJson | null;
  animations: Record<Dog02AnimationId, Dog02AnimationClipDef>;
  animationTestRunReport: {
    ranAt: string;
    passed: boolean;
    gaitFourBeatVerified: boolean;
    maxPawSlipPx: number;
    maxJointGapPx: number;
    breathDeltaPx: number;
    blinkMaxClosure: number;
    tailSwingPx: number;
    notesTr: string[];
  } | null;
  persistence: Dog02PersistenceTelemetry;
  recoveryWorkspace?: CharacterRecoveryWorkspaceState;
  completionPackage?: Dog02AssetCompletionPackage;
  timelineLinked: boolean;
  userApprovedForProduction: boolean;
  approvedAt?: string;
  reviewerNote: string;
  updatedAt: string;
}

// === V1.0.2.2 REUSABLE CHARACTER ASSET RECOVERY & NORMALIZATION ENGINE ===

export type AssetClassification =
  | 'ORIGINAL_SOURCE'
  | 'EXTRACTED_REFERENCE'
  | 'CLEANED_REFERENCE'
  | 'UPSCALED_REFERENCE'
  | 'PRODUCTION_ASSET';

export type RecoveryTargetKind =
  | 'reference_source'
  | 'master'
  | 'front'
  | 'three_quarter'
  | 'side'
  | 'back'
  | 'expression'
  | 'sprite_part';

export type RecoveryActionType =
  | 'original'
  | 'extract_rect'
  | 'extract_polygon'
  | 'flood_remove'
  | 'tolerance_remove'
  | 'brush_erase'
  | 'brush_restore'
  | 'mask_expand'
  | 'mask_contract'
  | 'edge_feather'
  | 'artifact_erase'
  | 'color_normalize'
  | 'resample';

export interface RecoveryCropCoords {
  x: number;
  y: number;
  w: number;
  h: number;
  mode: 'rect' | 'polygon';
  polygon?: Array<{ x: number; y: number }>;
}

export interface RecoveryQueuedSelection {
  id: string;
  labelTr: string;
  targetKind: RecoveryTargetKind;
  targetSlotKey: string;
  crop: RecoveryCropCoords;
}

export interface AssetHistoryEntry {
  version: number;
  actionType: RecoveryActionType;
  labelTr: string;
  timestamp: string;
  blobKey: string;
  sha256: string;
  byteSize: number;
  width: number;
  height: number;
  alpha: Dog02AlphaReport;
  classification: AssetClassification;
  cropCoords: RecoveryCropCoords | null;
  detailsTr: string;
}

export interface SourceAssetDeepInspection {
  path: string;
  blobKey: string;
  originalWidth: number;
  originalHeight: number;
  byteSize: number;
  mimeType: string;
  sha256: string;
  alpha: Dog02AlphaReport;
  backgroundSummaryTr: string;
  hasCheckerboardFalseAlpha: boolean;
  isCompositePanel: boolean;
  compositePanelNoteTr: string;
  artifactsDetectedTr: string[];
  identityInconsistenciesTr: string[];
  usabilityStatus: 'REFERENCE_ONLY_BLOCKED' | 'HIGH_RES_USABLE' | 'MISSING_BLOB';
  usabilityReasonTr: string;
}

export interface CharacterArtifactIssue {
  id: string;
  sourcePath: string;
  severity: 'kritik' | 'uyari';
  category:
    | 'neighbor_tail_remnant'
    | 'question_mark'
    | 'exclamation_mark'
    | 'sleep_zz'
    | 'panel_border'
    | 'text_label'
    | 'neighbor_part';
  titleTr: string;
  descriptionTr: string;
  suggestedRegionNorm?: { x: number; y: number; w: number; h: number };
  resolved: boolean;
}

export interface IdentityComparisonMarker {
  id: string;
  sourceKey: string;
  labelTr: string;
  xNorm: number;
  yNorm: number;
  noteTr: string;
}

export interface ManagedRecoveryAsset {
  assetKey: string;
  characterId: CharacterId;
  targetKind: RecoveryTargetKind;
  targetSlotKey: string;
  labelTr: string;
  classification: AssetClassification;
  sourceAssetPath: string;
  sourceBlobKey: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceSha256: string;
  sourceByteSize: number;
  sourceAlpha: Dog02AlphaReport;
  currentBlobKey: string;
  currentUrl: string;
  currentWidth: number;
  currentHeight: number;
  currentSha256: string;
  currentByteSize: number;
  currentAlpha: Dog02AlphaReport;
  cropCoords: RecoveryCropCoords | null;
  pivot: { x: number; y: number };
  jointAnchor: { x: number; y: number };
  layerOrder: number;
  approvalStatus: Dog02ApprovalStatus;
  hasArtifactCleanup: boolean;
  hasColorNormalization: boolean;
  history: AssetHistoryEntry[];
  historyCursor: number;
  updatedAt: string;
}

export interface CharacterRecoveryWorkspaceState {
  characterId: CharacterId;
  selectedSourcePath: string;
  activeManagedAssetKey: string | null;
  managedAssets: Record<string, ManagedRecoveryAsset>;
  queuedSelections: RecoveryQueuedSelection[];
  artifactChecklist: CharacterArtifactIssue[];
  comparisonMarkers: IdentityComparisonMarker[];
  comparisonNotes: Record<string, string>;
  updatedAt: string;
}

// === V1.0.2.3 & V1.0.2.4 CHARACTER ASSET COMPLETION & VISUAL QUALITY GATE ===

export type Dog02CompletionApprovalStatus =
  | 'APPROVED_REFERENCE'
  | 'PENDING_REVIEW'
  | 'NEEDS_CLEANUP'
  | 'EXPRESSION_AMBIGUOUS'
  | 'ANGLE_AMBIGUOUS'
  | 'HEAD_NOT_RIG_READY'
  | 'SINGLE_PIECE_NOT_RIG_READY'
  | 'CONFLICTED'
  | 'MISSING'
  | 'AMBIGUOUS'
  | 'REJECTED';

export type Dog02RigReadinessFlag =
  | 'REFERENCE_ONLY'
  | 'ANGLE_AMBIGUOUS'
  | 'CONFLICTED_IRIS'
  | 'HEAD_NOT_RIG_READY'
  | 'SINGLE_PIECE_NOT_RIG_READY'
  | 'MISSING_SEGMENTS'
  | 'FUSED_COMPONENT';

export type Dog02CompletionGroup =
  | 'master'
  | 'turnaround'
  | 'expressions'
  | 'sprites';

export type Dog02CompletionIdentityStatus =
  | 'ALIGNED'
  | 'CONFLICTED'
  | 'AMBIGUOUS'
  | 'MISSING';

export interface AssetCompletionManifestItem {
  assetId: string;
  group: Dog02CompletionGroup;
  slotKey: string;
  exportFileName: string;
  requiredRole: string;
  anatomicalRegionTr: string;
  availability: 'AVAILABLE' | 'PARTIAL' | 'MISSING';
  sourceFile: string;
  sourceBlobKey: string | null;
  managedAssetKey: string | null;
  currentBlobKey: string | null;
  previewUrl: string;
  sourceResolution: string;
  currentResolution: string;
  width: number;
  height: number;
  alphaPercentage: number;
  sha256: string | null;
  cropCoords: RecoveryCropCoords | null;
  pivot: { x: number; y: number } | null;
  jointAnchor: { x: number; y: number } | null;
  layerOrder: number | null;
  classification: AssetClassification | 'MISSING';
  identityStatus: Dog02CompletionIdentityStatus;
  approvalStatus: Dog02CompletionApprovalStatus;
  rigReadinessFlag?: Dog02RigReadinessFlag;
  userConfirmedFinal?: boolean;
  canNormalizeIris?: boolean;
  irisNormalizedByUser?: boolean;
  missingSubSegments?: string[];
  productionEligibility: boolean;
  artifactStatusTr: string;
  anatomicalIntegrityTr: string;
  missingReason: string | null;
}

export interface AssetCompletionSummary {
  totalTargetAssets: 38;
  extractedCount: number;
  cleanedCount: number;
  identityAlignedCount: number;
  approvedReferenceCount: number;
  userConfirmedFinalCount: number;
  pendingReviewCount: number;
  needsCleanupCount: number;
  ambiguousCount: number;
  rigBlockedCount: number;
  missingCount: number;
  missingSubSegmentsCount: number;
  conflictedCount: number;
  rejectedCount: number;
  productionReadyCount: number;
  resolvedConflictsCount: number;
  unresolvedConflictsCount: number;
}

export interface Dog02TurnaroundSimilarityReport {
  frontCenterOfMassXNorm: number;
  threeQuarterCenterOfMassXNorm: number;
  silhouetteSimilarityScore: number;
  frontIsTrueSymmetrical: false;
  verdictTr: string;
}

export interface Dog02AssetCompletionPackage {
  characterId: 'LAB_DOG_02';
  version: 'V1.0.2.3' | 'V1.0.2.4';
  generatedAt: string;
  productionReady: false;
  turnaroundAudit?: Dog02TurnaroundSimilarityReport;
  items: AssetCompletionManifestItem[];
  summary: AssetCompletionSummary;
}
