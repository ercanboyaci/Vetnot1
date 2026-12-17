import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  ImagePlus,
  Layers,
  Lock,
  Palette,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { generateLibraryCharacterSvg } from '../characters/characterLibrary.ts';
import { EXPRESSION_LIBRARY, generateLabCatSvg } from '../characters/labCat01.ts';
import {
  ACCEPTED_STYLE_PRINCIPLES_TR,
  DEFAULT_CUSTOMIZATIONS,
  LAB_CAT_DESIGN_VARIANTS,
  REJECTED_STYLE_RULES_TR,
  buildVisualQualityGateCriteria,
  getReferenceFirstPipelineSteps,
} from '../characters/v2/artDirector.ts';
import { runExistingCharactersAudit } from '../characters/v2/characterAudit.ts';
import {
  LAB_CAT_SPRITE_ATLAS_REGIONS,
  renderHybridSpriteAtlasSheet,
  renderSvgToPngSpriteDataUrl,
} from '../characters/v2/hybridSpriteEngine.ts';
import { generateLabCatV2Svg } from '../characters/v2/labCatV2Designs.ts';
import { analyzeUploadedCharacterReference } from '../characters/v2/referenceImporter.ts';
import { PixiCatStage } from './PixiCatStage.tsx';
import { SvgAssetView } from './SvgAssetView.tsx';
import type {
  CharacterCustomizations,
  CharacterEditSection,
  CharacterId,
  CharacterOverhaulApprovalState,
  FacialExpressionId,
  ImageProvidersStatusResponse,
  LabCatDesignVariantId,
  ManualPivotPoint,
  MasterTimelineJson,
  ReferenceImportAnalysis,
  VisualQualityCriterionId,
} from '../shared/studioTypes.ts';

type StudioSubTab =
  | 'karsilastirma'
  | 'secim-ve-onay'
  | 'denetim-ve-yedek'
  | 'referans-yukle'
  | 'ucretsiz-modeller';

type PreviewRenderMode = 'hybrid_svg' | 'pixi_webgl' | 'png_sprite_atlas' | 'concept_art' | 'silhouette';

interface CharacterOverhaulStudioViewProps {
  approvalState: CharacterOverhaulApprovalState;
  uploadedReference: ReferenceImportAnalysis | null;
  masterTimeline: MasterTimelineJson;
  onUpdateApprovalState: (next: CharacterOverhaulApprovalState) => void;
  onApproveSelectedDesign: (state: CharacterOverhaulApprovalState) => void;
  onRevokeApproval: () => void;
  onUpdateReference: (ref: ReferenceImportAnalysis | null) => void;
  onSystemRefresh: () => void;
}

const EDIT_SECTION_BUTTONS: Array<{
  id: CharacterEditSection;
  labelTr: string;
}> = [
  { id: 'eyes', labelTr: 'Gözleri düzenle' },
  { id: 'body', labelTr: 'Gövdeyi düzenle' },
  { id: 'fur', labelTr: 'Kürk desenini düzenle' },
  { id: 'colors', labelTr: 'Renkleri düzenle' },
  { id: 'contours', labelTr: 'Konturları düzenle' },
  { id: 'shading', labelTr: 'Gölgelendirmeyi düzenle' },
];

const ALL_QUALITY_CRITERIA_IDS: VisualQualityCriterionId[] = [
  'visual_appeal',
  'character_identity',
  'silhouette_quality',
  'anatomical_consistency',
  'facial_expressiveness',
  'line_art_quality',
  'color_harmony',
  'cel_shading_quality',
  'fur_detail',
  'animation_readiness',
];

function convertV1ToSilhouetteSvg(rawSvg: string): string {
  // Replace fill and stroke hex colors with unified deep ink to inspect pure silhouette readability
  return rawSvg
    .replace(/fill="url\([^"]+\)"/g, 'fill="#102C3A"')
    .replace(/fill="#[0-9A-Fa-f]{3,8}"/g, 'fill="#102C3A"')
    .replace(/stroke="#[0-9A-Fa-f]{3,8}"/g, 'stroke="#102C3A"')
    .replace(/opacity="0\.\d+"/g, 'opacity="1"');
}

async function triggerDownloadDataUrl(filename: string, dataUrl: string) {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  } catch {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

export function CharacterOverhaulStudioView({
  approvalState,
  uploadedReference,
  masterTimeline,
  onUpdateApprovalState,
  onApproveSelectedDesign,
  onRevokeApproval,
  onUpdateReference,
  onSystemRefresh,
}: CharacterOverhaulStudioViewProps) {
  const [subTab, setSubTab] = useState<StudioSubTab>('karsilastirma');
  const [compareRenderMode, setCompareRenderMode] = useState<'hybrid_svg' | 'concept_art' | 'silhouette'>('hybrid_svg');
  const [previewMode, setPreviewMode] = useState<PreviewRenderMode>('hybrid_svg');
  const [activeExpression, setActiveExpression] = useState<FacialExpressionId>('neutral');
  const [activeEditSection, setActiveEditSection] = useState<CharacterEditSection>('eyes');
  const [animateBreath, setAnimateBreath] = useState(true);

  const [auditCharId, setAuditCharId] = useState<CharacterId>('LAB_CAT_01');
  const [providerReport, setProviderReport] = useState<ImageProvidersStatusResponse | null>(null);
  const [providerLoading, setProviderLoading] = useState(false);

  const [artDirectorLoading, setArtDirectorLoading] = useState(false);
  const [artDirectorMessage, setArtDirectorMessage] = useState<string | null>(null);
  const [artDirectorPrompt, setArtDirectorPrompt] = useState(
    'Daha sıcak turuncu kürk, güçlü üst kirpik çizgisi ve sevimli klinik başrol ifadesi'
  );

  const [pngSpriteUrl, setPngSpriteUrl] = useState<string | null>(null);
  const [pngByteEstimate, setPngByteEstimate] = useState<number>(0);
  const [atlasSheetUrl, setAtlasSheetUrl] = useState<string | null>(null);
  const [spriteLoading, setSpriteLoading] = useState(false);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [activePivotId, setActivePivotId] = useState<ManualPivotPoint['id']>('head');
  const [approvalWarning, setApprovalWarning] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const auditReports = useMemo(() => runExistingCharactersAudit(), []);
  const activeAuditReport = useMemo(
    () => auditReports.find((r) => r.characterId === auditCharId) ?? auditReports[0],
    [auditReports, auditCharId]
  );

  const fetchProviders = useCallback(async () => {
    setProviderLoading(true);
    try {
      const res = await fetch('/api/characters/image-providers');
      if (res.ok) {
        const data = (await res.json()) as ImageProvidersStatusResponse;
        setProviderReport(data);
      }
    } finally {
      setProviderLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  const oldCatSvg = useMemo(
    () => generateLabCatSvg({ view: 'three_quarter', expression: activeExpression }),
    [activeExpression]
  );
  const oldCatSilhouetteSvg = useMemo(() => convertV1ToSilhouetteSvg(oldCatSvg), [oldCatSvg]);

  const variantSvgs = useMemo(() => {
    const map: Record<LabCatDesignVariantId, { normal: string; silhouette: string }> = {
      A_premium_cartoon: {
        normal: generateLabCatV2Svg({
          variantId: 'A_premium_cartoon',
          expression: activeExpression,
          customizations: approvalState.customizations,
        }),
        silhouette: generateLabCatV2Svg({
          variantId: 'A_premium_cartoon',
          expression: activeExpression,
          customizations: approvalState.customizations,
          silhouetteOnly: true,
        }),
      },
      B_expressive_cartoon: {
        normal: generateLabCatV2Svg({
          variantId: 'B_expressive_cartoon',
          expression: activeExpression,
          customizations: approvalState.customizations,
        }),
        silhouette: generateLabCatV2Svg({
          variantId: 'B_expressive_cartoon',
          expression: activeExpression,
          customizations: approvalState.customizations,
          silhouetteOnly: true,
        }),
      },
      C_hand_drawn: {
        normal: generateLabCatV2Svg({
          variantId: 'C_hand_drawn',
          expression: activeExpression,
          customizations: approvalState.customizations,
        }),
        silhouette: generateLabCatV2Svg({
          variantId: 'C_hand_drawn',
          expression: activeExpression,
          customizations: approvalState.customizations,
          silhouetteOnly: true,
        }),
      },
    };
    return map;
  }, [activeExpression, approvalState.customizations]);

  const selectedVariantMeta = useMemo(
    () =>
      LAB_CAT_DESIGN_VARIANTS.find((v) => v.id === approvalState.selectedVariantId) ??
      LAB_CAT_DESIGN_VARIANTS[0],
    [approvalState.selectedVariantId]
  );

  const selectedSvg = variantSvgs[approvalState.selectedVariantId].normal;
  const selectedSilhouetteSvg = variantSvgs[approvalState.selectedVariantId].silhouette;

  useEffect(() => {
    if (previewMode !== 'png_sprite_atlas') return;
    let cancelled = false;
    setSpriteLoading(true);
    (async () => {
      try {
        const [{ pngDataUrl, byteEstimate }, atlasUrl] = await Promise.all([
          renderSvgToPngSpriteDataUrl(selectedSvg, 420, 520),
          renderHybridSpriteAtlasSheet(selectedSvg),
        ]);
        if (!cancelled) {
          setPngSpriteUrl(pngDataUrl);
          setPngByteEstimate(byteEstimate);
          setAtlasSheetUrl(atlasUrl);
        }
      } catch {
        // ignore raster error
      } finally {
        if (!cancelled) setSpriteLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [previewMode, selectedSvg]);

  const pipelineSteps = useMemo(
    () => getReferenceFirstPipelineSteps(approvalState.approved, Boolean(uploadedReference)),
    [approvalState.approved, uploadedReference]
  );

  const qualityCriteria = useMemo(
    () =>
      buildVisualQualityGateCriteria(
        approvalState.selectedVariantId,
        approvalState.qualityChecklist
      ),
    [approvalState.selectedVariantId, approvalState.qualityChecklist]
  );

  const confirmedCriteriaCount = qualityCriteria.filter((c) => c.userConfirmed).length;
  const catTimelineScenesCount = masterTimeline.scenes.filter(
    (s) => s.characterId === 'LAB_CAT_01' || s.secondaryCharacterId === 'LAB_CAT_01'
  ).length;
  const catScenesFlaggedCount = masterTimeline.scenes.filter(
    (s) => s.needsVisualReverification
  ).length;

  const updateCustomization = (patch: Partial<CharacterCustomizations>) => {
    setApprovalWarning(null);
    onUpdateApprovalState({
      ...approvalState,
      approved: false,
      customizations: {
        ...approvalState.customizations,
        ...patch,
      },
    });
  };

  const handleSelectVariant = (variantId: LabCatDesignVariantId, goToApproval = false) => {
    setApprovalWarning(null);
    onUpdateApprovalState({
      ...approvalState,
      selectedVariantId: variantId,
      approved: false,
    });
    if (goToApproval) {
      setSubTab('secim-ve-onay');
    }
  };

  const handleToggleCriterion = (id: VisualQualityCriterionId) => {
    setApprovalWarning(null);
    onUpdateApprovalState({
      ...approvalState,
      qualityChecklist: {
        ...approvalState.qualityChecklist,
        [id]: !approvalState.qualityChecklist[id],
      },
    });
  };

  const handleMarkAllCriteria = () => {
    setApprovalWarning(null);
    const nextChecklist = { ...approvalState.qualityChecklist };
    for (const id of ALL_QUALITY_CRITERIA_IDS) {
      nextChecklist[id] = true;
    }
    onUpdateApprovalState({
      ...approvalState,
      qualityChecklist: nextChecklist,
    });
  };

  const handleRedesignWithFreeDirector = async () => {
    setArtDirectorLoading(true);
    setArtDirectorMessage(null);
    const nextSeed = approvalState.customizations.variationSeed + 1;
    try {
      const res = await fetch('/api/characters/art-director-critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: approvalState.selectedVariantId,
          customPromptTr: artDirectorPrompt,
          model: 'gemini-4-hydrogen',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        routedModel?: string;
        critique?: {
          artDirectionAdviceTr: string;
          recommendedAdjustments: {
            eyeScaleDelta: number;
            furStripeIntensity: number;
            contourWeight: number;
            celShadingDepth: number;
            colorWarmth: CharacterCustomizations['colorWarmth'];
          };
        };
        error?: string;
      };

      if (res.ok && data.ok && data.critique) {
        onUpdateApprovalState({
          ...approvalState,
          approved: false,
          customizations: {
            ...approvalState.customizations,
            variationSeed: nextSeed,
            eyeScale: data.critique.recommendedAdjustments.eyeScaleDelta,
            furStripeIntensity: data.critique.recommendedAdjustments.furStripeIntensity,
            contourWeight: data.critique.recommendedAdjustments.contourWeight,
            celShadingDepth: data.critique.recommendedAdjustments.celShadingDepth,
            colorWarmth: data.critique.recommendedAdjustments.colorWarmth,
          },
        });
        setArtDirectorMessage(
          `Ücretsiz ${data.routedModel}: ${data.critique.artDirectionAdviceTr}`
        );
        onSystemRefresh();
      } else {
        updateCustomization({ variationSeed: nextSeed });
        setArtDirectorMessage(
          `Yerel varyasyon #${nextSeed} uygulandı (${data.error ?? 'Ücretsiz API yanıtı alınamadı'}).`
        );
      }
    } catch {
      updateCustomization({ variationSeed: nextSeed });
      setArtDirectorMessage(`Yerel varyasyon #${nextSeed} uygulandı.`);
    } finally {
      setArtDirectorLoading(false);
    }
  };

  const handleApproveClick = () => {
    if (confirmedCriteriaCount < qualityCriteria.length) {
      setApprovalWarning(
        `Onay için 10 görsel kalite kriterinin tamamı kullanıcı tarafından doğrulanmalıdır (${confirmedCriteriaCount}/10 işaretli).`
      );
      return;
    }
    setApprovalWarning(null);
    onApproveSelectedDesign({
      ...approvalState,
      approved: true,
      approvedAt: new Date().toISOString(),
    });
  };

  const handleReferenceFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadLoading(true);
    try {
      const analysis = await analyzeUploadedCharacterReference(file);
      onUpdateReference(analysis);
      onUpdateApprovalState({
        ...approvalState,
        attachedReferenceId: analysis.id,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Referans görseli yüklenemedi.');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleStagePivotClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!uploadedReference) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const yPct = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
    const nextPivots = uploadedReference.pivots.map((p) =>
      p.id === activePivotId ? { ...p, xPct, yPct } : p
    );
    onUpdateReference({
      ...uploadedReference,
      pivots: nextPivots,
    });
  };

  const handlePivotLayerChange = (
    pivotId: ManualPivotPoint['id'],
    layerName: ManualPivotPoint['layerName']
  ) => {
    if (!uploadedReference) return;
    onUpdateReference({
      ...uploadedReference,
      pivots: uploadedReference.pivots.map((p) =>
        p.id === pivotId ? { ...p, layerName } : p
      ),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Production Pause Banner */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
              <PauseCircle className="w-4 h-4 shrink-0" />
              <span>
                V1.2 Karakter Kalite Yenilemesi Aktif · Video Üretimi, Yeni Sahne ve MP4 Render Geçici Olarak Durduruldu
              </span>
            </div>
            <h1 className="text-xl lg:text-2xl font-bold text-[#102C3A]">
              LAB_CAT_01 Premium 2D Karakter Tasarım Stüdyosu (Hibrit Sprite & Mesh)
            </h1>
            <p className="text-sm text-[#536C79] max-w-3xl">
              İlk teslimat kapsamı: mevcut 6 karakterin denetimi, V1 yedekleri, ücretsiz görsel model raporu, referans görsel yükleme ve LAB_CAT_01 için 3 yeni Premium 2D alternatifin (A / B / C) 4’lü karşılaştırma ve onay ekranıdır. Onayınız olmadan rig kurulumu, köpek/insan yenilemesi veya render başlatılmaz.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 text-xs">
              <div className="text-[11px] text-[#536C79]">Aktif Seçim</div>
              <div className="font-semibold text-[#102C3A]">{selectedVariantMeta.codeLabel} · {selectedVariantMeta.titleTr}</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 text-xs">
              <div className="text-[11px] text-[#536C79]">Görsel Onay Kapısı</div>
              <div className={`font-semibold ${approvalState.approved ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                {approvalState.approved ? 'Kullanıcı Onaylı' : 'Onay Bekliyor'}
              </div>
            </div>
          </div>
        </div>

        {/* 12-Step Reference-First Pipeline Strip */}
        <div className="pt-3 border-t border-[#102C3A]/10">
          <div className="flex items-center justify-between text-[11px] text-[#536C79] mb-2">
            <span className="font-semibold text-[#102C3A]">
              12 Adımlı Reference-First Üretim Hattı (Adım 4 Durak Noktası)
            </span>
            <span className="font-mono tabular-nums">Maliyet: $0.00</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {pipelineSteps.map((step) => (
              <div
                key={step.id}
                className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                  step.status === 'tamamlandi'
                    ? 'bg-[#16A34A]/6 border-[#16A34A]/25 text-[#102C3A]'
                    : step.status === 'aktif'
                    ? 'bg-[#167D83]/10 border-[#167D83]/35 text-[#102C3A]'
                    : 'bg-[#F8FAFB] border-[#102C3A]/10 text-[#536C79]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-semibold">
                  <span className="truncate">{step.titleTr}</span>
                  {step.status === 'tamamlandi' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                  ) : step.status === 'kilitli' ? (
                    <Lock className="w-3 h-3 text-[#536C79] shrink-0" />
                  ) : null}
                </div>
                <div className="text-[10px] text-[#536C79] truncate mt-0.5">{step.detailTr}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#102C3A]/10 rounded-xl p-1.5">
        {[
          { id: 'karsilastirma' as StudioSubTab, label: '1. Dörtlü Karşılaştırma (Eski + A/B/C)' },
          { id: 'secim-ve-onay' as StudioSubTab, label: '2. Seçim, Canlı Düzenleme & Onay' },
          { id: 'denetim-ve-yedek' as StudioSubTab, label: '3. Karakter Kalite Denetimi & V1 Yedek' },
          { id: 'referans-yukle' as StudioSubTab, label: '4. Referans Görsel & Manuel Katman' },
          { id: 'ucretsiz-modeller' as StudioSubTab, label: '5. Ücretsiz Model Raporu' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-[#167D83] text-white'
                : 'text-[#536C79] hover:text-[#102C3A] hover:bg-[#F8FAFB]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: 4-WAY COMPARISON */}
      {subTab === 'karsilastirma' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#102C3A]">
                Aynı Ölçek ve 3/4 Duruşta Dörtlü Karşılaştırma
              </h2>
              <p className="text-xs text-[#536C79]">
                Eski LAB_CAT_01 ile üç yeni Premium 2D tasarım birebir aynı 420×520 sahne ölçeğinde ve y=476 zemin çizgisinde hizalanmıştır.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {[
                { id: 'hybrid_svg' as const, label: 'Hibrit 2D Sprite/Vektör' },
                { id: 'concept_art' as const, label: 'Konsept İllüstrasyon' },
                { id: 'silhouette' as const, label: 'Silüet Kontrolü' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCompareRenderMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    compareRenderMode === m.id
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-[#F8FAFB] text-[#536C79] border-[#102C3A]/15 hover:text-[#102C3A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Old LAB_CAT_01 Card */}
            <div className="bg-white border border-[#D95B55]/30 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#B91C1C]">Eski LAB_CAT_01 (V1.0)</span>
                  <span className="text-[11px] font-mono text-[#536C79]">Referans Arşiv</span>
                </div>
                <p className="text-[11px] text-[#536C79] leading-relaxed">
                  Sabit 3.8px kontur, çamurlu gri (#536C79) gölge, mercan (#D95B55) şeritler ve açık ön bacak eklemi.
                </p>
              </div>
              <div className="h-[300px] w-full studio-checker rounded-lg border border-[#102C3A]/10 flex items-center justify-center p-2">
                <SvgAssetView
                  svgContent={compareRenderMode === 'silhouette' ? oldCatSilhouetteSvg : oldCatSvg}
                  alt="Eski LAB_CAT_01 Önizleme"
                  className="h-full w-auto"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setAuditCharId('LAB_CAT_01');
                  setSubTab('denetim-ve-yedek');
                }}
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
              >
                V1 Kusur Denetimini İncele
              </button>
            </div>

            {/* Design A, B, C Cards */}
            {LAB_CAT_DESIGN_VARIANTS.map((variant) => {
              const isSelected = approvalState.selectedVariantId === variant.id;
              const imgFailed = Boolean(brokenImages[variant.id]);
              return (
                <div
                  key={variant.id}
                  className={`bg-white rounded-xl p-4 flex flex-col justify-between gap-3 border transition-colors ${
                    isSelected
                      ? 'border-[#167D83] ring-2 ring-[#167D83]/20'
                      : 'border-[#102C3A]/12'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#102C3A]">
                        {variant.codeLabel} · {variant.titleTr}
                      </span>
                      {isSelected ? (
                        <span className="text-[11px] font-semibold text-[#167D83]">Seçili</span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[#536C79] leading-relaxed">
                      {variant.artDirectionSummaryTr}
                    </p>
                  </div>

                  <div className="h-[300px] w-full studio-checker rounded-lg border border-[#102C3A]/10 flex items-center justify-center p-2 overflow-hidden">
                    {compareRenderMode === 'concept_art' ? (
                      !imgFailed ? (
                        <img
                          src={variant.conceptImagePath}
                          alt={`${variant.codeLabel} Konsept İllüstrasyon`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [variant.id]: true }))
                          }
                          className="h-full w-full object-contain rounded"
                        />
                      ) : (
                        <div className="text-center p-3 text-xs text-[#536C79]">
                          Konsept plaka yüklenemedi; Hibrit Vektör görünümüne geçin.
                        </div>
                      )
                    ) : (
                      <SvgAssetView
                        svgContent={
                          compareRenderMode === 'silhouette'
                            ? variantSvgs[variant.id].silhouette
                            : variantSvgs[variant.id].normal
                        }
                        alt={`${variant.codeLabel} ${variant.titleTr}`}
                        className="h-full w-auto"
                      />
                    )}
                  </div>

                  <div className="text-[11px] text-[#536C79] space-y-0.5 bg-[#F8FAFB] rounded-lg p-2.5 border border-[#102C3A]/8">
                    <div>
                      <span className="font-semibold text-[#102C3A]">Çizgi:</span> {variant.lineStyleTr}
                    </div>
                    <div>
                      <span className="font-semibold text-[#102C3A]">Gölge:</span> {variant.shadingStyleTr}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectVariant(variant.id, true)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#167D83] text-white hover:bg-[#12666B]'
                        : 'bg-[#102C3A] text-white hover:bg-[#1a3e50]'
                    }`}
                  >
                    {isSelected ? 'Seçili — Düzenle ve Onayla' : `${variant.codeLabel}'yı Seç`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: SELECTION, LIVE CUSTOMIZATION & USER APPROVAL GATE */}
      {subTab === 'secim-ve-onay' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Live Stage + 12 Expressions + Concept/Atlas Switcher */}
          <div className="xl:col-span-6 space-y-4">
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#102C3A]">
                    {selectedVariantMeta.codeLabel} · {selectedVariantMeta.titleTr}
                  </h2>
                  <p className="text-xs text-[#536C79]">{selectedVariantMeta.subtitleTr}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {LAB_CAT_DESIGN_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVariant(v.id, false)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        approvalState.selectedVariantId === v.id
                          ? 'bg-[#167D83] text-white'
                          : 'bg-[#F8FAFB] text-[#536C79] border border-[#102C3A]/10'
                      }`}
                    >
                      {v.codeLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Render Mode Selector */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'hybrid_svg' as PreviewRenderMode, label: 'Hibrit Vektör' },
                  { id: 'pixi_webgl' as PreviewRenderMode, label: 'PixiJS WebGL2' },
                  { id: 'png_sprite_atlas' as PreviewRenderMode, label: 'PNG Sprite & Atlas' },
                  { id: 'concept_art' as PreviewRenderMode, label: 'Konsept İllüstrasyon' },
                  { id: 'silhouette' as PreviewRenderMode, label: 'Silüet Kontrolü' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPreviewMode(mode.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                      previewMode === mode.id
                        ? 'bg-[#102C3A] text-white border-[#102C3A]'
                        : 'bg-white text-[#536C79] border-[#102C3A]/15 hover:text-[#102C3A]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {/* Stage Canvas */}
              <div className="rounded-xl border border-[#102C3A]/10 studio-checker p-4 min-h-[430px] flex flex-col items-center justify-center">
                {previewMode === 'pixi_webgl' ? (
                  <div className="space-y-3 w-full flex flex-col items-center">
                    <PixiCatStage svgContent={selectedSvg} animateBreath={animateBreath} />
                    <label className="inline-flex items-center gap-2 text-xs text-[#102C3A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={animateBreath}
                        onChange={(e) => setAnimateBreath(e.target.checked)}
                        className="accent-[#167D83]"
                      />
                      Canlı WebGL2 nefes / squashing testi
                    </label>
                  </div>
                ) : previewMode === 'png_sprite_atlas' ? (
                  <div className="w-full space-y-4">
                    {spriteLoading ? (
                      <div className="text-xs text-[#536C79] text-center py-12">
                        Canvas2D şeffaf PNG Sprite & 8-parçalı Atlas oluşturuluyor...
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                          <div className="bg-white/90 rounded-lg p-3 border border-[#102C3A]/10 flex flex-col items-center gap-2">
                            <div className="text-[11px] font-semibold text-[#102C3A]">
                              Şeffaf PNG Sprite (420×520)
                            </div>
                            {pngSpriteUrl ? (
                              <img
                                src={pngSpriteUrl}
                                alt="LAB_CAT_01 PNG Sprite"
                                className="h-[210px] w-auto object-contain"
                              />
                            ) : null}
                            <div className="flex items-center justify-between w-full text-[11px] font-mono text-[#536C79]">
                              <span>~{(pngByteEstimate / 1024).toFixed(1)} KB</span>
                              {pngSpriteUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerDownloadDataUrl(
                                      `LAB_CAT_01_${approvalState.selectedVariantId}.png`,
                                      pngSpriteUrl
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[#167D83] font-sans font-semibold hover:underline cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  PNG İndir
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <div className="bg-white/90 rounded-lg p-3 border border-[#102C3A]/10 space-y-2">
                            <div className="text-[11px] font-semibold text-[#102C3A]">
                              8 Katmanlı Sprite Atlas Haritası
                            </div>
                            {atlasSheetUrl ? (
                              <img
                                src={atlasSheetUrl}
                                alt="8-Part Hybrid Sprite Atlas"
                                className="w-full h-auto rounded border border-[#102C3A]/10"
                              />
                            ) : null}
                            <div className="text-[10px] text-[#536C79]">
                              {LAB_CAT_SPRITE_ATLAS_REGIONS.length} ayrıştırılmış parça (onay sonrası tam mesh/IK bağlantısı için hazır).
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ) : previewMode === 'concept_art' ? (
                  !brokenImages[selectedVariantMeta.id] ? (
                    <img
                      src={selectedVariantMeta.conceptImagePath}
                      alt={selectedVariantMeta.titleTr}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [selectedVariantMeta.id]: true }))
                      }
                      className="max-h-[390px] w-auto object-contain rounded-lg"
                    />
                  ) : (
                    <div className="text-xs text-[#536C79]">Konsept illüstrasyon yüklenemedi.</div>
                  )
                ) : (
                  <SvgAssetView
                    svgContent={
                      previewMode === 'silhouette' ? selectedSilhouetteSvg : selectedSvg
                    }
                    alt={`${selectedVariantMeta.titleTr} Canlı Önizleme`}
                    className="h-[390px] w-auto"
                  />
                )}
              </div>

              {/* 12 Expressions Live Tester */}
              <div className="space-y-2 pt-2 border-t border-[#102C3A]/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#102C3A]">
                    12 Yüz İfadesi Canlı Testi (Göz, Kaş, Kulak, Ağız & Baş Açısı)
                  </span>
                  <span className="font-mono text-[#167D83]">{activeExpression}</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {EXPRESSION_LIBRARY.map((expr) => (
                    <button
                      key={expr.id}
                      type="button"
                      onClick={() => setActiveExpression(expr.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer border ${
                        activeExpression === expr.id
                          ? 'bg-[#167D83] text-white border-[#167D83]'
                          : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/10 hover:border-[#167D83]/40'
                      }`}
                    >
                      {expr.labelTr}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: 9 Action Buttons + Live Edit Sliders + 10-Point Visual Quality Gate */}
          <div className="xl:col-span-6 space-y-4">
            {/* Section 11 Action Toolbar */}
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#102C3A]">
                  Karakter Düzenleme ve Karar Kontrolleri
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    updateCustomization(DEFAULT_CUSTOMIZATIONS);
                    setArtDirectorMessage('Varsayılan Sanat Yönetmeni ayarlarına dönüldü.');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#536C79] hover:text-[#102C3A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Sıfırla
                </button>
              </div>

              {/* 6 Direct Part Edit Buttons + Redesign + Reference Upload */}
              <div className="flex flex-wrap gap-2">
                {EDIT_SECTION_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setActiveEditSection(btn.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      activeEditSection === btn.id
                        ? 'bg-[#102C3A] text-white border-[#102C3A]'
                        : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15 hover:bg-[#EEF3F6]'
                    }`}
                  >
                    {btn.labelTr}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSubTab('referans-yukle')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#167D83]/35 bg-[#167D83]/8 text-[#167D83] hover:bg-[#167D83]/15 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Referans görsel yükle
                </button>
              </div>

              {/* Active Edit Controls Panel */}
              <div className="rounded-xl bg-[#F8FAFB] border border-[#102C3A]/10 p-4 space-y-3">
                {activeEditSection === 'eyes' && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#102C3A] flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[#167D83]" />
                      Göz Ölçeği ve Üst Kapak İfade Kontrolü
                    </div>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Göz Büyüklüğü</span>
                        <span className="font-mono tabular-nums">{approvalState.customizations.eyeScale.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.85}
                        max={1.25}
                        step={0.02}
                        value={approvalState.customizations.eyeScale}
                        onChange={(e) => updateCustomization({ eyeScale: Number(e.target.value) })}
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Göz Kapağı İfade Derinliği</span>
                        <span className="font-mono tabular-nums">{approvalState.customizations.eyelidExpressiveness.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.7}
                        max={1.3}
                        step={0.05}
                        value={approvalState.customizations.eyelidExpressiveness}
                        onChange={(e) =>
                          updateCustomization({ eyelidExpressiveness: Number(e.target.value) })
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                  </div>
                )}

                {activeEditSection === 'body' && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#102C3A]">
                      Anatomik Gövde Oranı ve Göğüs Kürkü Hacmi
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'dengeli', label: 'Dengeli (1:1.85)' },
                          { id: 'atletik', label: 'Atletik / İnce' },
                          { id: 'dolgun_sevimli', label: 'Dolgun / Sevimli' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateCustomization({ bodyProportions: opt.id })}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                            approvalState.customizations.bodyProportions === opt.id
                              ? 'bg-[#167D83] text-white border-[#167D83]'
                              : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Göğüs Kürkü Kabarıklığı</span>
                        <span className="font-mono tabular-nums">{approvalState.customizations.chestRuffVolume.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.3}
                        step={0.02}
                        value={approvalState.customizations.chestRuffVolume}
                        onChange={(e) =>
                          updateCustomization({ chestRuffVolume: Number(e.target.value) })
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                  </div>
                )}

                {activeEditSection === 'fur' && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#102C3A]">
                      Tekir Şerit ve Tüy Deseni Yoğunluğu
                    </div>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Tekir Çizgi Kontrastı</span>
                        <span className="font-mono tabular-nums">
                          %{Math.round(approvalState.customizations.furStripeIntensity * 100)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.4}
                        max={1.2}
                        step={0.05}
                        value={approvalState.customizations.furStripeIntensity}
                        onChange={(e) =>
                          updateCustomization({ furStripeIntensity: Number(e.target.value) })
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                  </div>
                )}

                {activeEditSection === 'colors' && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#102C3A] flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#167D83]" />
                      Sıcak Kürk Renk Armonisi (Sıfır Çamurlu Gri)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'klasik_altin_tekir', label: 'Klasik Altın Tekir', swatch: '#EE9B44' },
                          { id: 'sicak_kehribar', label: 'Sıcak Kehribar', swatch: '#E5802B' },
                          { id: 'yumusak_kayisi', label: 'Yumuşak Kayısı', swatch: '#F0A85B' },
                        ] as const
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateCustomization({ colorWarmth: c.id })}
                          className={`flex items-center gap-2 py-2 px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            approvalState.customizations.colorWarmth === c.id
                              ? 'bg-[#167D83] text-white border-[#167D83]'
                              : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: c.swatch }}
                          />
                          <span className="truncate">{c.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeEditSection === 'contours' && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#102C3A]">
                      Lacivert Mürekkep Kaligrafik Kontur Kalınlığı
                    </div>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Çizgi Ağırlığı</span>
                        <span className="font-mono tabular-nums">{approvalState.customizations.contourWeight.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.35}
                        step={0.05}
                        value={approvalState.customizations.contourWeight}
                        onChange={(e) =>
                          updateCustomization({ contourWeight: Number(e.target.value) })
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                  </div>
                )}

                {activeEditSection === 'shading' && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#102C3A]">
                      Profesyonel Cel-Shading & Sırt Kenar Işığı (Rim Light)
                    </div>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Cel-Gölge Derinliği</span>
                        <span className="font-mono tabular-nums">{approvalState.customizations.celShadingDepth.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1.35}
                        step={0.05}
                        value={approvalState.customizations.celShadingDepth}
                        onChange={(e) =>
                          updateCustomization({ celShadingDepth: Number(e.target.value) })
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-[#102C3A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={approvalState.customizations.rimLightEnabled}
                        onChange={(e) => updateCustomization({ rimLightEnabled: e.target.checked })}
                        className="accent-[#167D83]"
                      />
                      Sıcak üst-sol kenar ışığını (Rim Light) etkinleştir
                    </label>
                  </div>
                )}
              </div>

              {/* Redesign Prompt + Action */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={artDirectorPrompt}
                  onChange={(e) => setArtDirectorPrompt(e.target.value)}
                  placeholder="Yeniden tasarım yönlendirmesi..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A]"
                />
                <button
                  type="button"
                  disabled={artDirectorLoading}
                  onClick={handleRedesignWithFreeDirector}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#102C3A] text-white hover:bg-[#1a3e50] disabled:opacity-60 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {artDirectorLoading ? 'Üretiliyor...' : 'Yeniden tasarla'}
                </button>
              </div>
              {artDirectorMessage ? (
                <div className="text-xs text-[#102C3A] bg-[#167D83]/8 border border-[#167D83]/20 rounded-lg px-3 py-2">
                  {artDirectorMessage}
                </div>
              ) : null}
            </div>

            {/* 10-Point Visual Quality Gate + Approve Button */}
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#102C3A]">
                    10 Kategorili Görsel Kalite Kapısı (Kullanıcı Onayı Zorunlu)
                  </h3>
                  <p className="text-xs text-[#536C79]">
                    Yapay zekâ puanı kullanıcı onayının yerine geçmez. Aşağıdaki 10 kriteri görsel olarak doğrulayıp işaretleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleMarkAllCriteria}
                  className="text-xs font-semibold text-[#167D83] hover:underline shrink-0 cursor-pointer"
                >
                  Tümünü İşaretle ({confirmedCriteriaCount}/10)
                </button>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {qualityCriteria.map((item) => (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      item.userConfirmed
                        ? 'bg-[#16A34A]/6 border-[#16A34A]/30'
                        : 'bg-[#F8FAFB] border-[#102C3A]/10 hover:border-[#102C3A]/25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.userConfirmed}
                      onChange={() => handleToggleCriterion(item.id)}
                      className="mt-0.5 accent-[#167D83]"
                    />
                    <div className="space-y-0.5 text-xs">
                      <div className="font-semibold text-[#102C3A]">{item.labelTr}</div>
                      <div className="text-[11px] text-[#536C79]">{item.evaluationNoteTr}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#102C3A]">
                  İnceleme / Revizyon Notu
                </label>
                <textarea
                  rows={2}
                  value={approvalState.reviewerNote}
                  onChange={(e) =>
                    onUpdateApprovalState({ ...approvalState, reviewerNote: e.target.value })
                  }
                  placeholder="İsteğe bağlı gözden geçirme notunuz..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A]"
                />
              </div>

              {approvalWarning ? (
                <div className="flex items-center gap-2 text-xs text-[#B91C1C] bg-[#FEE2E2]/60 border border-[#EF4444]/30 rounded-lg px-3 py-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{approvalWarning}</span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#102C3A]/10">
                <div className="text-[11px] text-[#536C79]">
                  {approvalState.approved ? (
                    <span className="text-[#16A34A] font-semibold">
                      Onaylı ({selectedVariantMeta.codeLabel}) · Master Timeline’daki {catScenesFlaggedCount}/{catTimelineScenesCount} LAB_CAT_01 sahnesi yeniden doğrulama için işaretlendi.
                    </span>
                  ) : (
                    <span>
                      Onay sonrası sonraki adıma (Model Sheet & Parça Ayrımı) geçmeye hazır olacaktır; rig ve diğer karakterler ayrı onay bekler.
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {approvalState.approved ? (
                    <button
                      type="button"
                      onClick={onRevokeApproval}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#D95B55]/40 text-[#B91C1C] hover:bg-[#FEE2E2]/40 cursor-pointer"
                    >
                      Onayı Geri Al
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleApproveClick}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-bold bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Onayla
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CHARACTER QUALITY AUDIT & BACKUPS */}
      {subTab === 'denetim-ve-yedek' && (
        <div className="space-y-4">
          {/* Backup Verified Banner + Rejected vs Accepted Art Direction */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#102C3A]">
                <Archive className="w-4 h-4 text-[#167D83]" />
                V1 Karakter Dosya Yedekleri Doğrulandı
              </div>
              <p className="text-xs text-[#536C79]">
                Eski karakter kodlarına dokunulmadan tam SHA-256 doğrulamalı kopyalar alındı:
              </p>
              <div className="text-[11px] font-mono bg-[#F8FAFB] border border-[#102C3A]/10 rounded-lg p-2.5 space-y-1 text-[#102C3A]">
                <div>/backups/characters_v1/labCat01.ts.bak</div>
                <div>/backups/characters_v1/characterLibrary.ts.bak</div>
                <div>/backups/characters_v1/BACKUP_MANIFEST.json</div>
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#B91C1C]">
                Kabul Edilmeyen Görsel Tarzlar (Sanat Yönetmeni Kuralı)
              </div>
              <ul className="space-y-1 text-[11px] text-[#536C79] list-disc pl-4">
                {REJECTED_STYLE_RULES_TR.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#167D83]">
                V1.2 Hedef Sanat İlkeleri
              </div>
              <ul className="space-y-1 text-[11px] text-[#536C79] list-disc pl-4">
                {ACCEPTED_STYLE_PRINCIPLES_TR.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 6 Character Selector & Detailed Audit */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#102C3A]">
                Mevcut 6 Karakter Gerçek SVG Çıktı Denetimi
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {auditReports.map((rep) => (
                  <button
                    key={rep.characterId}
                    type="button"
                    onClick={() => setAuditCharId(rep.characterId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      auditCharId === rep.characterId
                        ? 'bg-[#167D83] text-white border-[#167D83]'
                        : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/12'
                    }`}
                  >
                    {rep.characterId}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 space-y-3">
                <div className="h-[290px] w-full studio-checker rounded-xl border border-[#102C3A]/10 flex items-center justify-center p-3">
                  <SvgAssetView
                    svgContent={
                      activeAuditReport.characterId === 'LAB_CAT_01'
                        ? generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' })
                        : generateLibraryCharacterSvg(activeAuditReport.characterId, {
                            expression: 'neutral',
                          })
                    }
                    alt={activeAuditReport.nameTr}
                    className="h-full w-auto"
                  />
                </div>
                <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 text-xs space-y-1.5">
                  <div className="font-bold text-[#102C3A]">
                    {activeAuditReport.characterId} — {activeAuditReport.nameTr}
                  </div>
                  <div className="text-[11px] font-mono text-[#536C79]">
                    Kaynak: {activeAuditReport.sourceFile}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-[#536C79] block">Bézier</span>
                      <span className="font-bold text-[#102C3A]">
                        {activeAuditReport.primitiveCountSummary.bezierCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#536C79] block">Ham Daire/Elips</span>
                      <span className="font-bold text-[#B91C1C]">
                        {activeAuditReport.primitiveCountSummary.rawCircleEllipseCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#536C79] block">Sabit Çizgi</span>
                      <span className="font-bold text-[#B91C1C]">
                        {activeAuditReport.primitiveCountSummary.fixedStrokeOnly ? 'Evet' : 'Hayır'}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#536C79] pt-1">
                    {activeAuditReport.overallVerdictTr}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-2.5">
                {activeAuditReport.findings.map((finding) => (
                  <div
                    key={finding.dimensionId}
                    className="rounded-lg border border-[#102C3A]/10 p-3 space-y-1.5 bg-[#F8FAFB]/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#102C3A]">{finding.labelTr}</span>
                      <span
                        className={`text-[11px] font-semibold uppercase ${
                          finding.severity === 'kritik'
                            ? 'text-[#B91C1C]'
                            : finding.severity === 'yuksek'
                            ? 'text-[#B45309]'
                            : 'text-[#536C79]'
                        }`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                    <div className="text-xs text-[#102C3A]">
                      <span className="font-semibold">Teknik Kusur:</span> {finding.technicalDefectTr}
                    </div>
                    <div className="text-xs text-[#536C79]">
                      <span className="font-semibold text-[#102C3A]">Görsel Kanıt:</span> {finding.visualEvidenceTr}
                    </div>
                    <div className="text-xs text-[#167D83]">
                      <span className="font-semibold">V1.2 Çözüm:</span> {finding.v2FixPlanTr}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REFERENCE UPLOAD & MANUAL LAYER/JOINT PIVOT EDITOR */}
      {subTab === 'referans-yukle' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-[#167D83]" />
                Referans Karakter Görseli Yükle
              </h2>
              <p className="text-xs text-[#536C79]">
                Harici ücretsiz araçlarla ürettiğiniz veya kendi çizdiğiniz karakter görselini yükleyin. Desteklenen formatlar: PNG, şeffaf PNG, WebP, SVG.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
              onChange={(e) => handleReferenceFileSelected(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadLoading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-[#167D83]/40 bg-[#167D83]/5 hover:bg-[#167D83]/10 transition-colors flex flex-col items-center gap-2 cursor-pointer"
            >
              <Upload className="w-6 h-6 text-[#167D83]" />
              <span className="text-xs font-bold text-[#102C3A]">
                {uploadLoading ? 'Görsel Analiz Ediliyor...' : 'PNG / Şeffaf PNG / WebP / SVG Dosyası Seç'}
              </span>
              <span className="text-[11px] text-[#536C79]">
                Otomatik palet, alfa saydamlık ve silüet sınır analizi tarayıcıda yapılır ($0.00)
              </span>
            </button>

            {uploadError ? (
              <div className="flex items-center gap-2 text-xs text-[#B91C1C] bg-[#FEE2E2]/60 border border-[#EF4444]/30 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            ) : null}

            {uploadedReference ? (
              <div className="space-y-3 pt-2 border-t border-[#102C3A]/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#102C3A] truncate">{uploadedReference.fileName}</span>
                  <span className="font-mono text-[#536C79] tabular-nums">
                    {uploadedReference.widthPx}×{uploadedReference.heightPx}px
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFB] rounded-lg p-3 border border-[#102C3A]/10">
                  <div>
                    <span className="text-[#536C79] block">Şeffaflık (Alfa)</span>
                    <span className="font-semibold text-[#102C3A]">
                      {uploadedReference.hasAlphaTransparency ? 'Var (Şeffaf PNG/SVG)' : 'Opak Arka Plan'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#536C79] block">Tahmini Kafa/Gövde</span>
                    <span className="font-semibold text-[#102C3A]">
                      {uploadedReference.silhouetteBounds.estimatedHeadToBodyRatio}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#536C79] block">Kontur Analizi</span>
                    <span className="font-medium text-[#102C3A]">{uploadedReference.contourContrastTr}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#536C79] block">Kürk & Parçalama Notu</span>
                    <span className="font-medium text-[#102C3A]">{uploadedReference.furPatternNoteTr}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#102C3A]">Çıkarılan Baskın Renk Paleti</div>
                  <div className="flex flex-wrap gap-2">
                    {uploadedReference.extractedPaletteHexes.map((hex) => (
                      <div
                        key={hex}
                        className="flex items-center gap-1.5 px-2 py-1 rounded border border-[#102C3A]/12 bg-[#F8FAFB] text-[11px] font-mono"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onUpdateReference(null)}
                  className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Yüklenen Referansı Kaldır
                </button>
              </div>
            ) : (
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 text-xs text-[#536C79]">
                Henüz harici referans görseli yüklenmedi. İsterseniz kendi karakter görselinizi yükleyebilir ya da Tasarım A/B/C hibrit modellerini doğrudan kullanabilirsiniz.
              </div>
            )}
          </div>

          {/* Manual Layer & Joint Pivot Editor */}
          <div className="lg:col-span-7 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#167D83]" />
                  Manuel Katman ve Bağlantı Noktası Editörü
                </h3>
                <p className="text-xs text-[#536C79]">
                  Aşağıdan bir bağlantı noktası seçin ve referans görsel üzerine tıklayarak konumunu belirleyin.
                </p>
              </div>
            </div>

            {uploadedReference ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-7">
                  <div
                    onClick={handleStagePivotClick}
                    className="relative w-full aspect-[420/520] studio-checker rounded-xl border border-[#102C3A]/15 overflow-hidden cursor-crosshair select-none"
                  >
                    <img
                      src={uploadedReference.dataUrl}
                      alt={uploadedReference.fileName}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                    {/* Detected Silhouette Bounds Box */}
                    <div
                      className="absolute border border-dashed border-[#167D83]/60 pointer-events-none"
                      style={{
                        left: `${uploadedReference.silhouetteBounds.xPct}%`,
                        top: `${uploadedReference.silhouetteBounds.yPct}%`,
                        width: `${uploadedReference.silhouetteBounds.widthPct}%`,
                        height: `${uploadedReference.silhouetteBounds.heightPct}%`,
                      }}
                    />
                    {/* Interactive Pivot Pins */}
                    {uploadedReference.pivots.map((pivot) => {
                      const isActive = pivot.id === activePivotId;
                      return (
                        <button
                          key={pivot.id}
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setActivePivotId(pivot.id);
                          }}
                          style={{
                            left: `${pivot.xPct}%`,
                            top: `${pivot.yPct}%`,
                          }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[9px] font-bold shadow cursor-pointer ${
                            isActive
                              ? 'bg-[#167D83] text-white border-white scale-115'
                              : 'bg-white text-[#102C3A] border-[#102C3A]'
                          }`}
                          title={`${pivot.labelTr} (${pivot.layerName})`}
                        >
                          {pivot.labelTr.charAt(0)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="md:col-span-5 space-y-2">
                  <div className="text-xs font-semibold text-[#102C3A]">
                    Katman & Eklem Noktaları ({uploadedReference.pivots.length})
                  </div>
                  <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                    {uploadedReference.pivots.map((pivot) => {
                      const active = pivot.id === activePivotId;
                      return (
                        <div
                          key={pivot.id}
                          onClick={() => setActivePivotId(pivot.id)}
                          className={`p-2 rounded-lg border text-xs cursor-pointer space-y-1.5 ${
                            active
                              ? 'bg-[#167D83]/8 border-[#167D83]'
                              : 'bg-[#F8FAFB] border-[#102C3A]/10'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#102C3A]">{pivot.labelTr}</span>
                            <span className="font-mono text-[10px] text-[#536C79] tabular-nums">
                              {pivot.xPct}%, {pivot.yPct}%
                            </span>
                          </div>
                          <select
                            value={pivot.layerName}
                            onChange={(e) =>
                              handlePivotLayerChange(
                                pivot.id,
                                e.target.value as ManualPivotPoint['layerName']
                              )
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="w-full px-2 py-1 rounded border border-[#102C3A]/15 bg-white text-[11px]"
                          >
                            {(['Kafa', 'Kulak', 'Gövde', 'Ön Bacak', 'Arka Bacak', 'Kuyruk'] as const).map(
                              (layer) => (
                                <option key={layer} value={layer}>
                                  Katman: {layer}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-[340px] rounded-xl border border-[#102C3A]/10 bg-[#F8FAFB] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Layers className="w-8 h-8 text-[#536C79]" />
                <div className="text-xs font-semibold text-[#102C3A]">
                  Manuel Katman Editörü Referans Yüklemeyi Bekliyor
                </div>
                <p className="text-xs text-[#536C79] max-w-md">
                  Sol panelden bir PNG, şeffaf PNG, WebP veya SVG dosyası yüklediğinizde katman sınırları ve 8 eklem noktası burada etkileşimli olarak açılır.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FREE IMAGE MODEL REPORT */}
      {subTab === 'ucretsiz-modeller' && (
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#167D83]" />
                Kullanılabilir Ücretsiz Görsel Model & Sağlayıcı Raporu
              </h2>
              <p className="text-xs text-[#536C79]">
                Gerçek sunucu denetimi sonucu: ücretli Gemini Image modelleri ve harici GPU sunucusu zorunlu kılan açık ağırlıklı modeller sıfır maliyet politikası gereği kapalıdır.
              </p>
            </div>
            <button
              type="button"
              disabled={providerLoading}
              onClick={fetchProviders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] hover:bg-[#EEF3F6] cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${providerLoading ? 'animate-spin' : ''}`} />
              Raporu Yenile
            </button>
          </div>

          {providerReport ? (
            <div className="space-y-4">
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3.5 text-xs text-[#102C3A]">
                <span className="font-bold">Aktif Strateji:</span> {providerReport.activeStrategyTr}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#102C3A]/12 text-[#536C79]">
                      <th className="py-2.5 pr-3 font-semibold">Model / Sağlayıcı</th>
                      <th className="py-2.5 px-3 font-semibold">Durum</th>
                      <th className="py-2.5 px-3 font-semibold">Maliyet</th>
                      <th className="py-2.5 pl-3 font-semibold">Teknik Açıklama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#102C3A]/8">
                    {providerReport.providers.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-3 font-semibold text-[#102C3A]">{item.name}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              item.status === 'aktif_ucretsiz'
                                ? 'text-[#16A34A]'
                                : item.status === 'engelli_ucretli'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {item.status === 'aktif_ucretsiz'
                              ? 'Aktif (Ücretsiz)'
                              : item.status === 'engelli_ucretli'
                              ? 'Engelli (Ücretli API)'
                              : 'Kapalı (Harici GPU Gerekir)'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#102C3A]">
                          ${item.costUsd.toFixed(2)}
                        </td>
                        <td className="py-3 pl-3 text-[#536C79]">{item.verifiedReasonTr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#536C79]">Sağlayıcı raporu yükleniyor...</div>
          )}
        </div>
      )}
    </div>
  );
}
