import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Cat,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  FileText,
  Film,
  FolderArchive,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Microscope,
  MonitorPlay,
  Move3d,
  Palette,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Subtitles,
  Trees,
  Volume2,
  X,
} from 'lucide-react';
import {
  CAT_VIEW_LABELS,
  EXPRESSION_LIBRARY,
  buildLabCat01AssetRecord,
  generateLabCatSvg,
} from './characters/labCat01.ts';
import { AdaptationReportView } from './components/AdaptationReportView.tsx';
import { AiDirectorView } from './components/AiDirectorView.tsx';
import { ArchitectureReportView } from './components/ArchitectureReportView.tsx';
import { AssetLibraryView } from './components/AssetLibraryView.tsx';
import { CharacterOverhaulStudioView } from './components/CharacterOverhaulStudioView.tsx';
import { CharacterStudioView } from './components/CharacterStudioView.tsx';
import { CharacterVisualAuditView } from './components/CharacterVisualAuditView.tsx';
import { HumanizerStudioView } from './components/HumanizerStudioView.tsx';
import { MasterTimelineView } from './components/MasterTimelineView.tsx';
import { ModelQuotaView } from './components/ModelQuotaView.tsx';
import { MotionStudioView } from './components/MotionStudioView.tsx';
import { QualityControlView } from './components/QualityControlView.tsx';
import { RigStudioView } from './components/RigStudioView.tsx';
import { RoadmapPlaceholderView } from './components/RoadmapPlaceholderView.tsx';
import { SceneDirectorView } from './components/SceneDirectorView.tsx';
import { SvgAssetView } from './components/SvgAssetView.tsx';
import { TopicDirectorView } from './components/TopicDirectorView.tsx';
import { ReferenceCharacterStudioView } from './components/v13/ReferenceCharacterStudioView.tsx';
import { Dog02StudioView } from './components/dog02/Dog02StudioView.tsx';
import {
  clearDog02PersistenceDb,
  createRecoveryPendingDog02State,
  loadDefaultDog02PackageState,
  loadDog02PackageFromDb,
  saveDog02PackageToDb,
} from './characters/dog02/dog02PackageStore.ts';
import {
  loadDefaultLabCatV13Package,
  loadV13IdentityLock,
  loadV13PackageFromDb,
  saveV13IdentityLock,
  saveV13PackageToDb,
} from './characters/v13/characterPackageStore.ts';
import { DEFAULT_CUSTOMIZATIONS } from './characters/v2/artDirector.ts';
import { canonicalJsonStringify } from './director/canonicalJson.ts';
import { createDefault28sCatTimeline } from './director/catShortsSeed.ts';
import { syncApprovedScriptToTimeline } from './director/pipelineSync.ts';
import { rebuildMasterTimeline, updateIndependentScene } from './director/timelineEngine.ts';
import { DEFAULT_BRAND_VOICE } from './humanizer/turkishHumanizerEngine.ts';
import { buildSeedValidationOutputs } from './humanizer/validationSeeds.ts';
import { probeBrowserCapabilities } from './lib/browserProbe.ts';
import {
  loadCharacterAsset,
  loadPhaseApproval,
  saveCharacterAsset,
  savePhaseApproval,
} from './lib/indexedDbStore.ts';
import { runProgrammaticQualityChecks } from './lib/qualityControl.ts';
import type { V13AnimationSelfTestReport } from './rig/v13/pixiMeshRigStage.ts';
import type {
  BrandVoiceProfile,
  CatViewAngle,
  CharacterAssetRecord,
  CharacterIdentityLockRecord,
  CharacterOverhaulApprovalState,
  CharacterPackageV13,
  Dog02PackageState,
  FacialExpressionId,
  HumanizerStructuredOutput,
  MasterTimelineJson,
  QCCheckStatus,
  ReferenceImportAnalysis,
  SceneDirective,
  SystemStatusResponse,
} from './shared/studioTypes.ts';

type NavTabId =
  | 'lab-dog-02-v102'
  | 'referans-karakter-v13'
  | 'kontrol-paneli'
  | 'video-olustur'
  | 'konu-baslik'
  | 'senaryo'
  | 'humanizer'
  | 'storyboard'
  | 'karakter-gorsel-denetim'
  | 'karakter-yenileme'
  | 'karakter-studyosu'
  | 'animasyon-studyosu'
  | 'bilimsel-cizim'
  | 'ortam-kutuphanesi'
  | 'ses-studyosu'
  | 'altyazi-editoru'
  | 'zaman-cizelgesi'
  | 'video-onizleme'
  | 'render-merkezi'
  | 'kalite-kontrol'
  | 'varlik-kutuphanesi'
  | 'performans-analizi'
  | 'model-kota'
  | 'ayarlar';

interface NavItem {
  id: NavTabId;
  label: string;
  badge: 'A1' | 'F0' | 'F1' | 'F3' | 'future';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'lab-dog-02-v102', label: 'V1.0.2 LAB_DOG_02 (Köpek)', badge: 'A1', icon: ShieldCheck },
  { id: 'referans-karakter-v13', label: 'V1.3 Referans Karakter (LAB_CAT_01)', badge: 'A1', icon: Sparkles },
  { id: 'karakter-gorsel-denetim', label: 'Karakter Görsel Denetimi (9 Çıktı)', badge: 'A1', icon: Eye },
  { id: 'karakter-yenileme', label: 'LAB_CAT_01 Tasarım Stüdyosu (V1.2)', badge: 'A1', icon: Palette },
  { id: 'kontrol-paneli', label: 'Kontrol Paneli', badge: 'A1', icon: LayoutDashboard },
  { id: 'video-olustur', label: 'Teknik Mimari Raporu', badge: 'A1', icon: FileText },
  { id: 'konu-baslik', label: 'Konu ve Başlık Motoru', badge: 'F0', icon: Lightbulb },
  { id: 'senaryo', label: 'AI Director (Senaryo)', badge: 'A1', icon: BookOpen },
  { id: 'humanizer', label: 'Humanizer Engine (Türkçe)', badge: 'A1', icon: Sparkles },
  { id: 'storyboard', label: 'Scene Director (Storyboard)', badge: 'A1', icon: Sliders },
  { id: 'karakter-studyosu', label: 'Karakter Kütüphanesi (6)', badge: 'A1', icon: Cat },
  { id: 'animasyon-studyosu', label: 'Animasyon & Rig Motoru', badge: 'F3', icon: Move3d },
  { id: 'zaman-cizelgesi', label: 'JSON Master Timeline', badge: 'A1', icon: CalendarClock },
  { id: 'video-onizleme', label: '9:16 Çalışan Önizleme', badge: 'A1', icon: MonitorPlay },
  { id: 'kalite-kontrol', label: 'Kalite Kontrol & Onay', badge: 'A1', icon: ShieldCheck },
  { id: 'varlik-kutuphanesi', label: 'Varlık Kütüphanesi', badge: 'F1', icon: FolderArchive },
  { id: 'bilimsel-cizim', label: 'Bilimsel Çizim (Aşama 2)', badge: 'future', icon: Microscope },
  { id: 'ortam-kutuphanesi', label: 'Ortam Kütüphanesi (Aşama 2)', badge: 'future', icon: Trees },
  { id: 'ses-studyosu', label: 'Ses Stüdyosu (Aşama 2)', badge: 'future', icon: Volume2 },
  { id: 'altyazi-editoru', label: 'Altyazı Editörü (Aşama 2)', badge: 'future', icon: Subtitles },
  { id: 'render-merkezi', label: 'MP4 Render Merkezi (Kapalı)', badge: 'future', icon: Film },
  { id: 'performans-analizi', label: 'Performans Analizi', badge: 'future', icon: BarChart3 },
  { id: 'model-kota', label: 'Model ve Kota Yönetimi', badge: 'F0', icon: Cpu },
  { id: 'ayarlar', label: 'Sistem & Lisanslar', badge: 'F0', icon: Settings },
];

const INITIAL_VISUAL_SIGNOFF: Record<string, QCCheckStatus> = {
  visual_turnaround_anatomy: 'PASS',
  visual_phase2_rig: 'PASS',
  visual_stage1_storyboard_flow: 'NOT VERIFIED',
  visual_stage1_char_library_style: 'NOT VERIFIED',
};

function triggerBlobDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const INITIAL_LAB_CAT_V2_APPROVAL: CharacterOverhaulApprovalState = {
  characterId: 'LAB_CAT_01',
  selectedVariantId: 'A_premium_cartoon',
  approved: false,
  reviewerNote: '',
  customizations: DEFAULT_CUSTOMIZATIONS,
  qualityChecklist: {
    visual_appeal: false,
    character_identity: false,
    silhouette_quality: false,
    anatomical_consistency: false,
    facial_expressiveness: false,
    line_art_quality: false,
    color_harmony: false,
    cel_shading_quality: false,
    fur_detail: false,
    animation_readiness: false,
  },
  attachedReferenceId: null,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('lab-dog-02-v102');
  const [animSubMode, setAnimSubMode] = useState<'motion' | 'rig'>('motion');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // V1.0.2 LAB_DOG_02 State
  const [dog02State, setDog02State] = useState<Dog02PackageState | null>(null);
  const [dog02Loading, setDog02Loading] = useState<boolean>(true);
  const [dog02Error, setDog02Error] = useState<string | null>(null);
  const [dog02SavedInDb, setDog02SavedInDb] = useState<boolean>(false);

  // V1.3 Reference-Based LAB_CAT_01 State
  const [labCatV13Pkg, setLabCatV13Pkg] = useState<CharacterPackageV13 | null>(null);
  const [labCatV13Loading, setLabCatV13Loading] = useState<boolean>(true);
  const [labCatV13Error, setLabCatV13Error] = useState<string | null>(null);
  const [labCatV13Lock, setLabCatV13Lock] = useState<CharacterIdentityLockRecord | null>(null);
  const [labCatV13SavedInDb, setLabCatV13SavedInDb] = useState<boolean>(false);
  const [labCatV13SelfTest, setLabCatV13SelfTest] = useState<V13AnimationSelfTestReport | null>(null);

  const [labCatV2Approval, setLabCatV2Approval] = useState<CharacterOverhaulApprovalState>(() => {
    try {
      const raw = localStorage.getItem('vetshort_lab_cat_v2_approval_v1');
      if (raw) {
        return {
          ...INITIAL_LAB_CAT_V2_APPROVAL,
          ...(JSON.parse(raw) as Partial<CharacterOverhaulApprovalState>),
        };
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_LAB_CAT_V2_APPROVAL;
  });

  const [uploadedReference, setUploadedReference] = useState<ReferenceImportAnalysis | null>(() => {
    try {
      const raw = localStorage.getItem('vetshort_lab_cat_v2_ref_v1');
      if (raw) return JSON.parse(raw) as ReferenceImportAnalysis;
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const [masterTimeline, setMasterTimeline] = useState<MasterTimelineJson>(() =>
    createDefault28sCatTimeline()
  );

  const [humanizerByTopic, setHumanizerByTopic] = useState<
    Record<string, HumanizerStructuredOutput>
  >(() => {
    const seeds = buildSeedValidationOutputs('dengeli');
    return Object.fromEntries(seeds.map((s) => [s.topicId, s]));
  });
  const [activeHumanizerTopicId, setActiveHumanizerTopicId] =
    useState<string>('topic_cat_bathroom');
  const [brandVoice, setBrandVoice] = useState<BrandVoiceProfile>(() => {
    try {
      const saved = localStorage.getItem('vetshort_brand_voice_v1');
      if (saved) return JSON.parse(saved) as BrandVoiceProfile;
    } catch {
      // ignore storage failure
    }
    return DEFAULT_BRAND_VOICE;
  });

  const [assetRecord, setAssetRecord] = useState<CharacterAssetRecord>(() => ({
    ...buildLabCat01AssetRecord(),
    approved: true,
  }));
  const [savedInDb, setSavedInDb] = useState(false);

  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const [visualSignoff, setVisualSignoff] = useState<Record<string, QCCheckStatus>>(
    INITIAL_VISUAL_SIGNOFF
  );
  const [reviewerNote, setReviewerNote] = useState('');
  const [phase1Approved] = useState(true);
  const [stage1Approved, setStage1Approved] = useState(false);

  const browserReport = useMemo(() => probeBrowserCapabilities(), []);

  const refreshSystemStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/system/status');
      if (res.ok) {
        const data = (await res.json()) as SystemStatusResponse;
        setSystemStatus(data);
      }
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSystemStatus();
    (async () => {
      try {
        const storedAsset = await loadCharacterAsset('LAB_CAT_01');
        if (storedAsset) {
          setAssetRecord({ ...storedAsset, approved: true });
          setSavedInDb(true);
        }
        const storedApproval = await loadPhaseApproval('STAGE_1_CODE_ENGINE');
        if (storedApproval) {
          setStage1Approved(storedApproval.approved);
          setVisualSignoff({ ...INITIAL_VISUAL_SIGNOFF, ...storedApproval.visualChecklist });
          setReviewerNote(storedApproval.reviewerNote);
        }
      } catch {
        // IndexedDB optional on restricted environments
      }
    })();

    (async () => {
      setLabCatV13Loading(true);
      setLabCatV13Error(null);
      try {
        let pkg: CharacterPackageV13 | null = null;
        let inDb = false;
        try {
          pkg = await loadV13PackageFromDb('LAB_CAT_01');
          if (pkg) inDb = true;
        } catch {
          // fallback to bundled manifest
        }
        if (!pkg) {
          pkg = await loadDefaultLabCatV13Package();
        }
        let lockRec: CharacterIdentityLockRecord | null = null;
        try {
          lockRec = await loadV13IdentityLock('LAB_CAT_01');
        } catch {
          // ignore
        }
        if (lockRec?.locked) {
          pkg = {
            ...pkg,
            identityLocked: true,
            lockedAt: lockRec.lockedAt ?? pkg.lockedAt,
          };
          setMasterTimeline((prev) => {
            const nextScenes = prev.scenes.map((scene) => {
              const usesCat =
                scene.characterId === 'LAB_CAT_01' || scene.secondaryCharacterId === 'LAB_CAT_01';
              if (!usesCat) return scene;
              return {
                ...scene,
                characterAssetRevision: 'V1.3-REF-LOCKED',
              };
            });
            return rebuildMasterTimeline(prev.directorPlan, nextScenes);
          });
        }
        setLabCatV13Pkg(pkg);
        setLabCatV13Lock(lockRec);
        setLabCatV13SavedInDb(inDb);
      } catch (err) {
        setLabCatV13Error(err instanceof Error ? err.message : 'V1.3 LAB_CAT_01 paketi yüklenemedi.');
      } finally {
        setLabCatV13Loading(false);
      }
    })();

    (async () => {
      setDog02Loading(true);
      setDog02Error(null);
      try {
        let pkg: Dog02PackageState | null = null;
        let inDb = false;
        try {
          const fromDb = await loadDog02PackageFromDb();
          if (fromDb && fromDb.persistence.storedBlobCount > 0) {
            pkg = fromDb;
            inDb = true;
          }
        } catch {
          // fallback to bundled reference package inspection
        }
        if (!pkg) {
          pkg = await loadDefaultDog02PackageState();
          try {
            pkg = await saveDog02PackageToDb(pkg);
            inDb = pkg.persistence.storedBlobCount > 0;
          } catch {
            // IndexedDB optional on restricted contexts
          }
        }
        setDog02State(pkg);
        setDog02SavedInDb(inDb);
      } catch (err) {
        setDog02Error(err instanceof Error ? err.message : 'V1.0.2.1 LAB_DOG_02 paketi yüklenemedi.');
      } finally {
        setDog02Loading(false);
      }
    })();
  }, [refreshSystemStatus]);

  const qcChecks = useMemo(
    () =>
      runProgrammaticQualityChecks(
        browserReport,
        systemStatus,
        visualSignoff,
        masterTimeline,
        Object.values(humanizerByTopic)
      ),
    [browserReport, systemStatus, visualSignoff, masterTimeline, humanizerByTopic]
  );

  const handleUpdateHumanizerOutput = useCallback((next: HumanizerStructuredOutput) => {
    setHumanizerByTopic((prev) => ({
      ...prev,
      [next.topicId]: next,
    }));
  }, []);

  const handleApproveAndSyncHumanizer = useCallback(
    (output: HumanizerStructuredOutput, saveAsBrandRef: boolean) => {
      if (!output.validationStatus.passed) return;
      const now = new Date().toISOString();
      const approvedOutput: HumanizerStructuredOutput = {
        ...output,
        userApproved: true,
        approvedAt: now,
      };
      setHumanizerByTopic((prev) => ({
        ...prev,
        [approvedOutput.topicId]: approvedOutput,
      }));
      setMasterTimeline((prevTimeline) =>
        syncApprovedScriptToTimeline(prevTimeline, approvedOutput)
      );

      if (saveAsBrandRef) {
        setBrandVoice((prevVoice) => {
          const nextRefs = [
            {
              id: `ref_${Date.now()}`,
              topicTr: approvedOutput.topicTr,
              narrativeStyle: approvedOutput.narrativeStyle,
              excerptTr: approvedOutput.humanizedScript,
              approvedAt: now,
            },
            ...prevVoice.approvedReferenceScripts.filter(
              (r) => r.topicTr !== approvedOutput.topicTr
            ),
          ].slice(0, 8);
          const nextVoice: BrandVoiceProfile = {
            ...prevVoice,
            approvedReferenceScripts: nextRefs,
          };
          try {
            localStorage.setItem('vetshort_brand_voice_v1', JSON.stringify(nextVoice));
          } catch {
            // ignore
          }
          return nextVoice;
        });
      }
    },
    []
  );

  const handleUpdateScene = useCallback(
    (sceneId: string, patch: Partial<SceneDirective>) => {
      setMasterTimeline((prev) => updateIndependentScene(prev, sceneId, patch));
    },
    []
  );

  const handleUpdateLabCatV2State = useCallback((next: CharacterOverhaulApprovalState) => {
    setLabCatV2Approval(next);
    try {
      localStorage.setItem('vetshort_lab_cat_v2_approval_v1', JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
  }, []);

  const handleUpdateUploadedReference = useCallback((ref: ReferenceImportAnalysis | null) => {
    setUploadedReference(ref);
    try {
      if (ref) {
        localStorage.setItem('vetshort_lab_cat_v2_ref_v1', JSON.stringify(ref));
      } else {
        localStorage.removeItem('vetshort_lab_cat_v2_ref_v1');
      }
    } catch {
      // ignore storage quota errors on large images
    }
  }, []);

  const handleApproveLabCatV2 = useCallback(
    async (approvedState: CharacterOverhaulApprovalState) => {
      const now = new Date().toISOString();
      const nextState: CharacterOverhaulApprovalState = {
        ...approvedState,
        approved: true,
        approvedAt: now,
      };
      setLabCatV2Approval(nextState);
      try {
        localStorage.setItem('vetshort_lab_cat_v2_approval_v1', JSON.stringify(nextState));
      } catch {
        // ignore storage failure
      }
      try {
        await savePhaseApproval({
          phaseId: 'V12_LAB_CAT_01_DESIGN',
          approved: true,
          visualChecklist: {
            v12_lab_cat_design: 'PASS',
          },
          reviewerNote: `${nextState.selectedVariantId} | ${nextState.reviewerNote}`,
          updatedAt: now,
        });
      } catch {
        // IndexedDB optional
      }

      // Sync Master Timeline: mark LAB_CAT_01 scenes with needsVisualReverification without touching non-cat scenes
      setMasterTimeline((prev) => {
        const nextScenes = prev.scenes.map((scene) => {
          const usesCat =
            scene.characterId === 'LAB_CAT_01' || scene.secondaryCharacterId === 'LAB_CAT_01';
          if (!usesCat) return scene;
          return {
            ...scene,
            approved: false,
            needsVisualReverification: true,
            characterAssetRevision: nextState.selectedVariantId,
          };
        });
        return rebuildMasterTimeline(prev.directorPlan, nextScenes);
      });
    },
    []
  );

  const handleRevokeLabCatV2 = useCallback(async () => {
    const nextState: CharacterOverhaulApprovalState = {
      ...labCatV2Approval,
      approved: false,
      approvedAt: undefined,
    };
    setLabCatV2Approval(nextState);
    try {
      localStorage.setItem('vetshort_lab_cat_v2_approval_v1', JSON.stringify(nextState));
    } catch {
      // ignore
    }
    try {
      await savePhaseApproval({
        phaseId: 'V12_LAB_CAT_01_DESIGN',
        approved: false,
        visualChecklist: { v12_lab_cat_design: 'NOT VERIFIED' },
        reviewerNote: nextState.reviewerNote,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // ignore
    }
  }, [labCatV2Approval]);

  const handleUpdateLabCatV13Package = useCallback((next: CharacterPackageV13) => {
    setLabCatV13Pkg(next);
    void saveV13PackageToDb(next)
      .then(() => setLabCatV13SavedInDb(true))
      .catch(() => {
        // ignore background persistence warning
      });
  }, []);

  const handleSaveLabCatV13ToDb = useCallback(async (next: CharacterPackageV13) => {
    await saveV13PackageToDb(next);
    setLabCatV13Pkg(next);
    setLabCatV13SavedInDb(true);
  }, []);

  const handleResetLabCatV13ToDefault = useCallback(async () => {
    setLabCatV13Loading(true);
    setLabCatV13Error(null);
    try {
      const fresh = await loadDefaultLabCatV13Package();
      const clearedLock: CharacterIdentityLockRecord = {
        characterId: 'LAB_CAT_01',
        locked: false,
        packageVersion: fresh.version,
        reviewerNote: '',
        animationSelfTestPassed: false,
        animationSelfTestSummaryTr: '',
      };
      try {
        await saveV13PackageToDb(fresh);
        await saveV13IdentityLock(clearedLock);
        setLabCatV13SavedInDb(true);
      } catch {
        // IndexedDB optional
      }
      setLabCatV13Pkg(fresh);
      setLabCatV13Lock(clearedLock);
    } catch (err) {
      setLabCatV13Error(err instanceof Error ? err.message : 'Varsayılan paket yüklenemedi.');
    } finally {
      setLabCatV13Loading(false);
    }
  }, []);

  const handleLockLabCatV13Identity = useCallback(
    async (note: string) => {
      if (!labCatV13Pkg) return;
      const now = new Date().toISOString();
      const lockedPkg: CharacterPackageV13 = {
        ...labCatV13Pkg,
        identityLocked: true,
        lockedAt: now,
        updatedAt: now,
      };
      const lockRecord: CharacterIdentityLockRecord = {
        characterId: 'LAB_CAT_01',
        locked: true,
        packageVersion: lockedPkg.version,
        lockedAt: now,
        reviewerNote: note,
        animationSelfTestPassed: Boolean(labCatV13SelfTest?.passed),
        animationSelfTestSummaryTr: labCatV13SelfTest?.detailsTr.join(' | ') ?? '',
      };
      await saveV13PackageToDb(lockedPkg);
      await saveV13IdentityLock(lockRecord);
      setLabCatV13Pkg(lockedPkg);
      setLabCatV13Lock(lockRecord);
      setLabCatV13SavedInDb(true);

      setMasterTimeline((prev) => {
        const nextScenes = prev.scenes.map((scene) => {
          const usesCat =
            scene.characterId === 'LAB_CAT_01' || scene.secondaryCharacterId === 'LAB_CAT_01';
          if (!usesCat) return scene;
          return {
            ...scene,
            characterAssetRevision: 'V1.3-REF-LOCKED',
          };
        });
        return rebuildMasterTimeline(prev.directorPlan, nextScenes);
      });
    },
    [labCatV13Pkg, labCatV13SelfTest]
  );

  const handleUnlockLabCatV13Identity = useCallback(async () => {
    if (!labCatV13Pkg) return;
    const now = new Date().toISOString();
    const unlockedPkg: CharacterPackageV13 = {
      ...labCatV13Pkg,
      identityLocked: false,
      updatedAt: now,
    };
    const lockRecord: CharacterIdentityLockRecord = {
      characterId: 'LAB_CAT_01',
      locked: false,
      packageVersion: unlockedPkg.version,
      reviewerNote: labCatV13Lock?.reviewerNote ?? '',
      animationSelfTestPassed: Boolean(labCatV13SelfTest?.passed),
      animationSelfTestSummaryTr: labCatV13SelfTest?.detailsTr.join(' | ') ?? '',
    };
    await saveV13PackageToDb(unlockedPkg);
    await saveV13IdentityLock(lockRecord);
    setLabCatV13Pkg(unlockedPkg);
    setLabCatV13Lock(lockRecord);
  }, [labCatV13Pkg, labCatV13Lock, labCatV13SelfTest]);

  const handleUpdateDog02State = useCallback((next: Dog02PackageState) => {
    setDog02State(next);
    void saveDog02PackageToDb(next)
      .then((persisted) => {
        setDog02SavedInDb(true);
        setDog02State((curr) =>
          curr && curr.updatedAt === next.updatedAt
            ? { ...curr, persistence: persisted.persistence }
            : curr
        );
      })
      .catch(() => {
        // ignore background IndexedDB errors
      });
  }, []);

  const handleSaveDog02ToDb = useCallback(async (next: Dog02PackageState) => {
    const persisted = await saveDog02PackageToDb(next);
    setDog02State(persisted);
    setDog02SavedInDb(true);
  }, []);

  const handleResetDog02ToDefault = useCallback(async () => {
    setDog02Loading(true);
    setDog02Error(null);
    try {
      let fresh = await loadDefaultDog02PackageState();
      try {
        fresh = await saveDog02PackageToDb(fresh);
        setDog02SavedInDb(fresh.persistence.storedBlobCount > 0);
      } catch {
        // IndexedDB optional
      }
      setDog02State(fresh);
    } catch (err) {
      setDog02Error(err instanceof Error ? err.message : 'LAB_DOG_02 varsayılan referans paketi yüklenemedi.');
    } finally {
      setDog02Loading(false);
    }
  }, []);

  const handleClearDog02Persistence = useCallback(async () => {
    if (!dog02State) return;
    await clearDog02PersistenceDb();
    setDog02SavedInDb(false);
    setDog02State(createRecoveryPendingDog02State(dog02State));
  }, [dog02State]);

  const handleDownloadMasterJson = useCallback(() => {
    triggerBlobDownload(
      `${masterTimeline.directorPlan.projectId}_master_timeline.json`,
      canonicalJsonStringify(masterTimeline, true),
      'application/json;charset=utf-8'
    );
  }, [masterTimeline]);

  const handleSaveToDb = async () => {
    const next: CharacterAssetRecord = {
      ...assetRecord,
      approved: phase1Approved,
      updatedAt: new Date().toISOString(),
    };
    await saveCharacterAsset(next);
    setAssetRecord(next);
    setSavedInDb(true);
  };

  const handleDownloadSvg = (view: CatViewAngle, expression: FacialExpressionId) => {
    const svg = generateLabCatSvg({ view, expression });
    const filename = `LAB_CAT_01_${view}_${expression}.svg`;
    triggerBlobDownload(filename, svg, 'image/svg+xml;charset=utf-8');
  };

  const handleDownloadAllTurnaround = () => {
    const views: CatViewAngle[] = ['front', 'three_quarter', 'side', 'back'];
    views.forEach((view, idx) => {
      setTimeout(() => {
        handleDownloadSvg(view, 'neutral');
      }, idx * 180);
    });
  };

  const handleDownloadJsonBundle = () => {
    const expressionsMap: Record<string, string> = {};
    for (const expr of EXPRESSION_LIBRARY) {
      expressionsMap[expr.id] = generateLabCatSvg({ view: 'front', expression: expr.id });
    }
    const bundle = {
      ...assetRecord,
      approved: phase1Approved,
      exportedAt: new Date().toISOString(),
      expressionFrontVariants: expressionsMap,
    };
    triggerBlobDownload(
      'LAB_CAT_01_asset_bundle.json',
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleImportJsonBundle = async (jsonText: string) => {
    const parsed = JSON.parse(jsonText) as Partial<CharacterAssetRecord>;
    if (
      parsed.id !== 'LAB_CAT_01' ||
      !parsed.views?.front ||
      !parsed.views?.side ||
      !parsed.views?.back ||
      !parsed.views?.three_quarter
    ) {
      throw new Error('Geçersiz LAB_CAT_01 varlık dosyası yapısı.');
    }
    const checkSvg = await fetch('/api/security/validate-svg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ svg: parsed.views.front }),
    });
    if (!checkSvg.ok) {
      throw new Error('İçe aktarılan SVG güvenlik doğrulamasından geçemedi.');
    }
    const nextRecord: CharacterAssetRecord = {
      ...assetRecord,
      ...parsed,
      updatedAt: new Date().toISOString(),
    };
    await saveCharacterAsset(nextRecord);
    setAssetRecord(nextRecord);
    setSavedInDb(true);
  };

  const handleSetVisualStatus = (checkId: string, status: QCCheckStatus) => {
    setVisualSignoff((prev) => ({ ...prev, [checkId]: status }));
  };

  const handleApproveStage1 = async () => {
    const now = new Date().toISOString();
    await savePhaseApproval({
      phaseId: 'STAGE_1_CODE_ENGINE',
      approved: true,
      visualChecklist: visualSignoff,
      reviewerNote,
      updatedAt: now,
    });
    setStage1Approved(true);
  };

  const handleRevokeStage1 = async () => {
    const now = new Date().toISOString();
    await savePhaseApproval({
      phaseId: 'STAGE_1_CODE_ENGINE',
      approved: false,
      visualChecklist: visualSignoff,
      reviewerNote,
      updatedAt: now,
    });
    setStage1Approved(false);
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const renderMainContent = () => {
    switch (activeTab) {
      case 'kontrol-paneli': {
        const passTech = qcChecks.filter((c) => !c.requiresVisualSignoff && c.status === 'PASS').length;
        const totalTech = qcChecks.filter((c) => !c.requiresVisualSignoff).length;
        return (
          <div className="space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#102C3A]/10">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#167D83]">
                  Aşama 1 Aktif · Code Engine Adaptasyonu (Sıfır Stickman · Tam MP4 Render Kapalı)
                </p>
                <h1 className="text-2xl lg:text-3xl font-bold text-[#102C3A]">
                  VetShort Lab Kontrol Paneli
                </h1>
                <p className="text-sm text-[#536C79] max-w-2xl">
                  AI Director, Scene Director, JSON Master Timeline ve 6 kalıcı Premium 2D Karakter bağlantısı hazır. Örnek 28 saniyelik 6 sahneli kedi videosu önizlemesi test edilip onayınızı bekliyor.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('zaman-cizelgesi')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  28 sn Önizlemeyi Aç
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('video-olustur')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Teknik Mimari Raporu
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
                <div className="text-xs text-[#536C79]">Örnek Kedi Storyboard</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#167D83]">
                  {masterTimeline.timelineSummary.totalDurationSec.toFixed(1)} sn · 6 Sahne
                </div>
                <div className="text-[11px] text-[#536C79]">
                  {masterTimeline.timelineSummary.totalFrames30Fps} kare · 1080×1920 · 30 FPS
                </div>
              </div>
              <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
                <div className="text-xs text-[#536C79]">Bağlı Karakter Kütüphanesi</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#102C3A]">
                  6 Kimlik
                </div>
                <div className="text-[11px] text-[#536C79]">
                  Kedi, Köpek, Yavrular, Sahip, Veteriner
                </div>
              </div>
              <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
                <div className="text-xs text-[#536C79]">Otomatik QC Doğrulama</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#16A34A]">
                  {passTech} / {totalTech} PASS
                </div>
                <div className="text-[11px] text-[#536C79]">
                  Aşama 1 görsel onayı bekleniyor
                </div>
              </div>
              <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
                <div className="text-xs text-[#536C79]">API Maliyeti</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#167D83]">$0.00</div>
                <div className="text-[11px] text-[#536C79]">
                  Ücretli model ve Model Engine A kapalı
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#102C3A]">
                  LAB_CAT_01 Turnaround Model Sayfası (Başrol Karakter)
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('karakter-studyosu')}
                  className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
                >
                  6 Karakter Kütüphanesini Aç
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {(['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]).map((view) => (
                  <div
                    key={view}
                    className="rounded-lg border border-[#102C3A]/10 p-3 flex flex-col items-center gap-2"
                  >
                    <div className="h-[180px] w-full studio-checker rounded flex items-center justify-center p-2">
                      <SvgAssetView
                        svgContent={generateLabCatSvg({ view, expression: 'neutral' })}
                        alt={CAT_VIEW_LABELS[view].labelTr}
                        className="h-full w-auto"
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#102C3A]">
                      {CAT_VIEW_LABELS[view].labelTr}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB]">
                <h2 className="text-sm font-semibold text-[#102C3A]">
                  Aşama 1 Hızlı Erişim Modülleri
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[#102C3A]/8">
                {[
                  { tab: 'senaryo' as NavTabId, n: '01', t: 'AI Director (4 Bölümlü Shorts Senaryosu & Gemini Üretimi)' },
                  { tab: 'storyboard' as NavTabId, n: '02', t: 'Scene Director (Bağımsız Sahne Düzenleme & Hash Kilidi)' },
                  { tab: 'zaman-cizelgesi' as NavTabId, n: '03', t: 'JSON Master Timeline (28 sn 6 Sahne 9:16 Önizleme)' },
                  { tab: 'karakter-studyosu' as NavTabId, n: '04', t: 'Premium 2D Karakter Kütüphanesi (6 Kalıcı Karakter)' },
                  { tab: 'video-olustur' as NavTabId, n: '05', t: 'Stickman Code Engine Teknik Değerlendirme Raporu' },
                  { tab: 'kalite-kontrol' as NavTabId, n: '06', t: 'Kalite Kontrol Sonuçları & Aşama 1 Onay Kapısı' },
                ].map((item) => (
                  <button
                    key={item.n}
                    type="button"
                    onClick={() => setActiveTab(item.tab)}
                    className="bg-white px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F8FAFB] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#102C3A]">
                      <span className="font-mono text-[#536C79] mr-2">{item.n}.</span>
                      {item.t}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#167D83] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aç
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      }

      case 'video-olustur':
        return (
          <AdaptationReportView
            timeline={masterTimeline}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        );

      case 'senaryo':
        return (
          <AiDirectorView
            timeline={masterTimeline}
            onReplaceTimeline={(next) => setMasterTimeline(next)}
            onResetDefault28s={() => setMasterTimeline(createDefault28sCatTimeline())}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
            onSystemRefresh={refreshSystemStatus}
          />
        );

      case 'humanizer':
        return (
          <HumanizerStudioView
            outputsByTopic={humanizerByTopic}
            activeTopicId={activeHumanizerTopicId}
            brandVoice={brandVoice}
            timeline={masterTimeline}
            onSelectTopic={(id) => setActiveHumanizerTopicId(id)}
            onUpdateOutput={handleUpdateHumanizerOutput}
            onApproveAndSync={handleApproveAndSyncHumanizer}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
            onSystemRefresh={refreshSystemStatus}
          />
        );

      case 'storyboard':
        return (
          <SceneDirectorView
            timeline={masterTimeline}
            onUpdateScene={handleUpdateScene}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        );

      case 'lab-dog-02-v102':
        return (
          <Dog02StudioView
            state={dog02State}
            loading={dog02Loading}
            loadError={dog02Error}
            savedInDb={dog02SavedInDb}
            onUpdateState={handleUpdateDog02State}
            onSaveToDb={handleSaveDog02ToDb}
            onResetDefault={handleResetDog02ToDefault}
            onClearPersistence={handleClearDog02Persistence}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        );

      case 'referans-karakter-v13':
        return (
          <ReferenceCharacterStudioView
            pkg={labCatV13Pkg}
            loading={labCatV13Loading}
            loadError={labCatV13Error}
            identityLock={labCatV13Lock}
            selfTestReport={labCatV13SelfTest}
            savedInIndexedDb={labCatV13SavedInDb}
            onSelfTestCompleted={setLabCatV13SelfTest}
            onUpdatePackage={handleUpdateLabCatV13Package}
            onSaveToIndexedDb={handleSaveLabCatV13ToDb}
            onResetToDefault={handleResetLabCatV13ToDefault}
            onLockIdentity={handleLockLabCatV13Identity}
            onUnlockIdentity={handleUnlockLabCatV13Identity}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        );

      case 'zaman-cizelgesi':
      case 'video-onizleme':
        return (
          <MasterTimelineView
            timeline={masterTimeline}
            lockedLabCatV13={labCatV13Pkg}
            dog02Package={dog02State}
            onDownloadMasterJson={handleDownloadMasterJson}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        );

      case 'karakter-gorsel-denetim':
        return (
          <CharacterVisualAuditView
            approvalState={labCatV2Approval}
            masterTimeline={masterTimeline}
            onSelectVariantAndReview={(variantId) => {
              handleUpdateLabCatV2State({
                ...labCatV2Approval,
                selectedVariantId: variantId,
                approved: false,
              });
              setActiveTab('karakter-yenileme');
            }}
            onOpenTimelineView={() => setActiveTab('zaman-cizelgesi')}
          />
        );

      case 'karakter-yenileme':
        return (
          <CharacterOverhaulStudioView
            approvalState={labCatV2Approval}
            uploadedReference={uploadedReference}
            masterTimeline={masterTimeline}
            onUpdateApprovalState={handleUpdateLabCatV2State}
            onApproveSelectedDesign={handleApproveLabCatV2}
            onRevokeApproval={handleRevokeLabCatV2}
            onUpdateReference={handleUpdateUploadedReference}
            onSystemRefresh={refreshSystemStatus}
          />
        );

      case 'karakter-studyosu':
        return (
          <CharacterStudioView
            assetRecord={{ ...assetRecord, approved: phase1Approved }}
            savedInDb={savedInDb}
            onSaveToDb={handleSaveToDb}
            onDownloadSvg={handleDownloadSvg}
            onDownloadAllTurnaround={handleDownloadAllTurnaround}
            onDownloadJsonBundle={handleDownloadJsonBundle}
            onNavigateTab={(tabId) => setActiveTab(tabId as NavTabId)}
          />
        );

      case 'animasyon-studyosu':
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-1 p-1 bg-[#EBF1F4] rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setAnimSubMode('motion')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  animSubMode === 'motion'
                    ? 'bg-white text-[#102C3A] shadow-xs'
                    : 'text-[#536C79] hover:text-[#102C3A]'
                }`}
              >
                Hareket Motoru (11 Klip)
              </button>
              <button
                type="button"
                onClick={() => setAnimSubMode('rig')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  animSubMode === 'rig'
                    ? 'bg-white text-[#102C3A] shadow-xs'
                    : 'text-[#536C79] hover:text-[#102C3A]'
                }`}
              >
                İskelet ve IK Rigi
              </button>
            </div>

            {animSubMode === 'motion' ? (
              <MotionStudioView onGoToQualityControl={() => setActiveTab('kalite-kontrol')} />
            ) : (
              <RigStudioView
                phase1Approved={phase1Approved}
                onGoToPhase1={() => setActiveTab('karakter-studyosu')}
                onGoToQualityControl={() => setActiveTab('kalite-kontrol')}
              />
            )}
          </div>
        );

      case 'kalite-kontrol':
        return (
          <QualityControlView
            checks={qcChecks}
            phase3Approved={stage1Approved}
            reviewerNote={reviewerNote}
            onSetVisualStatus={handleSetVisualStatus}
            onSetReviewerNote={setReviewerNote}
            onApprovePhase3={handleApproveStage1}
            onRevokePhase3={handleRevokeStage1}
          />
        );

      case 'varlik-kutuphanesi':
        return (
          <AssetLibraryView
            assetRecord={{ ...assetRecord, approved: phase1Approved }}
            savedInDb={savedInDb}
            onDownloadSvg={handleDownloadSvg}
            onDownloadAllTurnaround={handleDownloadAllTurnaround}
            onDownloadJsonBundle={handleDownloadJsonBundle}
            onImportJsonBundle={handleImportJsonBundle}
          />
        );

      case 'model-kota':
        return (
          <ModelQuotaView
            systemStatus={systemStatus}
            loading={statusLoading}
            onRefreshStatus={refreshSystemStatus}
          />
        );

      case 'konu-baslik':
        return <TopicDirectorView onAnalyzed={refreshSystemStatus} />;

      case 'ayarlar':
        return <ArchitectureReportView browser={browserReport} systemStatus={systemStatus} />;

      case 'performans-analizi':
        return (
          <RoadmapPlaceholderView
            titleTr="Performans Analizi"
            phaseLabelTr="Manuel Kayıt"
            descriptionTr=""
            requirementsTr={[]}
            isPerformanceAnalytics
            onGoToPhase1={() => setActiveTab('zaman-cizelgesi')}
          />
        );

      default:
        return (
          <RoadmapPlaceholderView
            titleTr={activeNavItem.label}
            phaseLabelTr="Aşama 2 (Kullanıcı Onayı Bekliyor)"
            descriptionTr="Geliştirme kuralları gereği ilk aşamada yalnızca AI Director, Scene Director, JSON Master Timeline ve Premium 2D Karakter Kütüphanesi bağlantısı kurulmuştur. Tam MP4 video render, bilimsel anatomi çizim motoru ve ses sentezi kullanıcı onayından sonra açılacaktır."
            requirementsTr={[
              '28 saniyelik 6 sahneli örnek kedi storyboard’u ve 9:16 önizleme akışı incelenmelidir.',
              'Bağımsız sahne kilidi ve 6 kalıcı karakter bağlantısı Kalite Kontrol ekranından onaylanmalıdır.',
              'Kullanıcı onayı sonrası Aşama 2’de bilimsel animasyon, Web Audio / ücretsiz TTS ve gerçek 1080×1920 H.264/AAC MP4 render açılacaktır.',
            ]}
            onGoToPhase1={() => setActiveTab('zaman-cizelgesi')}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFB] text-[#102C3A]">
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-30 bg-[#102C3A]/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[262px] shrink-0 bg-white border-r border-[#102C3A]/10 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-4 border-b border-[#102C3A]/10 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('kontrol-paneli')}
            className="text-base font-bold tracking-tight text-[#102C3A] font-display cursor-pointer"
          >
            VetShort Lab
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-[#536C79] hover:text-[#102C3A]"
            aria-label="Menüyü kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" aria-label="Ana menü">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isFuture = item.badge === 'future' && item.id !== 'performans-analizi';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#167D83]/10 text-[#102C3A] font-semibold'
                    : isFuture
                    ? 'text-[#536C79]/75 hover:bg-[#F8FAFB] hover:text-[#102C3A]'
                    : 'text-[#102C3A] hover:bg-[#F8FAFB]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#167D83]' : 'text-[#536C79]'
                    }`}
                  />
                  <span className="truncate">
                    <span className="font-mono tabular-nums text-[10px] text-[#536C79] mr-1.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {item.label}
                  </span>
                </span>
                {item.badge === 'A1' ? (
                  <span className="text-[10px] font-mono text-[#167D83] shrink-0">A1</span>
                ) : item.badge === 'F3' ? (
                  <span className="text-[10px] font-mono text-[#167D83] shrink-0">F3</span>
                ) : item.badge === 'F1' ? (
                  <span className="text-[10px] font-mono text-[#167D83] shrink-0">F1</span>
                ) : item.badge === 'F0' ? (
                  <span className="text-[10px] font-mono text-[#536C79] shrink-0">F0</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-[#102C3A]/10 text-[11px] text-[#536C79] space-y-1 shrink-0">
          <div className="flex items-center justify-between">
            <span>Aktif Aşama</span>
            <span className="font-mono font-semibold text-[#102C3A]">Aşama 1 · Code Engine</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Aşama 1 Onayı</span>
            <span
              className={`font-semibold ${
                stage1Approved ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            >
              {stage1Approved ? 'Onaylı' : 'Bekliyor'}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-xs border-b border-[#102C3A]/10 px-4 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#102C3A]"
              aria-label="Menüyü aç"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-[#102C3A] whitespace-nowrap shrink-0 truncate">
              {activeNavItem.label}
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#536C79]">
            <button
              type="button"
              onClick={() => setActiveTab('lab-dog-02-v102')}
              className={`hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'lab-dog-02-v102' ? 'font-semibold text-[#167D83]' : ''
              }`}
            >
              V1.0.2 LAB_DOG_02
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('referans-karakter-v13')}
              className={`hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'referans-karakter-v13' ? 'font-semibold text-[#167D83]' : ''
              }`}
            >
              V1.3 Referans (LAB_CAT_01)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('karakter-gorsel-denetim')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Görsel Denetim (9 Çıktı)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('karakter-yenileme')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              V1.2 Tasarım Stüdyosu
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('humanizer')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Humanizer (Türkçe)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('senaryo')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Director
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('storyboard')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Scene Director
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('zaman-cizelgesi')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Master Timeline (28s)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('karakter-studyosu')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Karakterler (6)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('kalite-kontrol')}
              className="hover:text-[#102C3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kalite Kontrol
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadMasterJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Master JSON İndir
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}
