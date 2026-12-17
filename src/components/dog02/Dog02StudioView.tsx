import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Eye,
  FileCheck2,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Lock,
  Move3d,
  RefreshCw,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Upload,
} from 'lucide-react';
import {
  DOG02_EXPRESSION_SLOTS,
  DOG02_VIEW_SLOTS,
  buildDog02QualityReportMarkdown,
  buildDog02RigJson,
  evaluateDog02QualityControl,
  exportDog02PackageZip,
  importDog02PackageZip,
  inspectAndValidateDog02Upload,
  resolveReferenceConflictStatus,
} from '../../characters/dog02/dog02PackageStore.ts';
import { triggerBlobSave } from '../../characters/v13/characterPackageStore.ts';
import type {
  Dog02AssetConflictRecord,
  Dog02ExpressionId,
  Dog02PackageState,
  Dog02QualityStatus,
  Dog02ViewSlotId,
} from '../../shared/studioTypes.ts';
import { runDog02AssetCompletionPipeline } from '../../recovery/dog02CompletionPipeline.ts';
import { Dog02AnimationPreviewPanel } from './Dog02AnimationPreviewPanel.tsx';
import { Dog02RecoveryWorkspacePanel } from './Dog02RecoveryWorkspacePanel.tsx';
import { Dog02SpriteEditorPanel } from './Dog02SpriteEditorPanel.tsx';
import { Dog02VisualApprovalWorkspace } from './Dog02VisualApprovalWorkspace.tsx';

interface Dog02StudioViewProps {
  state: Dog02PackageState | null;
  loading: boolean;
  loadError: string | null;
  savedInDb: boolean;
  onUpdateState: (next: Dog02PackageState) => void;
  onSaveToDb: (next: Dog02PackageState) => Promise<void>;
  onResetDefault: () => Promise<void>;
  onClearPersistence: () => Promise<void>;
  onNavigateTab: (tabId: 'zaman-cizelgesi' | 'storyboard') => void;
}

type Dog02SubTab =
  | 'import-identity'
  | 'recovery-engine'
  | 'visual-approval'
  | 'high-res-assets'
  | 'expressions'
  | 'sprite-editor'
  | 'rig-animation'
  | 'qc-export';

function statusTextClass(status: Dog02QualityStatus): string {
  switch (status) {
    case 'PASS':
      return 'text-[#16A34A]';
    case 'FAIL':
      return 'text-[#DC2626]';
    case 'BLOCKED':
      return 'text-[#D97706]';
    default:
      return 'text-[#536C79]';
  }
}

export function Dog02StudioView({
  state,
  loading,
  loadError,
  savedInDb,
  onUpdateState,
  onSaveToDb,
  onResetDefault,
  onClearPersistence,
  onNavigateTab,
}: Dog02StudioViewProps) {
  const [subTab, setSubTab] = useState<Dog02SubTab>('visual-approval');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedExprId, setSelectedExprId] =
    useState<Dog02ExpressionId>('neutral');
  const [showRawManifest, setShowRawManifest] = useState(false);

  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const autoCompletionKeyRef = useRef<string | null>(null);
  const autoCompletionInFlightRef = useRef(false);

  useEffect(() => {
    if (
      loading ||
      !state ||
      state.completionPackage?.version === 'V1.0.2.4' ||
      autoCompletionInFlightRef.current
    ) {
      return;
    }
    const requiredPaths = [
      'reference/master_crop.png',
      'reference/turnaround_panel.png',
      'reference/expressions_panel.png',
      'reference/sprite_reference_panel.png',
    ];
    const hasRequiredBlobs = requiredPaths.every((p) => {
      const ref = state.referenceFiles.find((r) => r.path === p);
      return Boolean(ref?.displayUrl);
    });
    if (!hasRequiredBlobs) return;

    const attemptKey = `V1.0.2.4::${state.updatedAt}::${state.referenceFiles.filter((r) => Boolean(r.displayUrl)).length}`;
    if (autoCompletionKeyRef.current === attemptKey) return;
    autoCompletionKeyRef.current = attemptKey;
    autoCompletionInFlightRef.current = true;

    let cancelled = false;
    void runDog02AssetCompletionPipeline(state)
      .then(async (nextState) => {
        if (cancelled) return;
        onUpdateState(nextState);
        await onSaveToDb(nextState).catch(() => undefined);
      })
      .catch(() => undefined)
      .finally(() => {
        autoCompletionInFlightRef.current = false;
      });

    return () => {
      cancelled = true;
    };
  }, [loading, state, onUpdateState, onSaveToDb]);

  const validation = useMemo(
    () => (state ? evaluateDog02QualityControl(state) : null),
    [state]
  );

  if (loading && !state) {
    return (
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-8 text-center space-y-2">
        <div className="text-sm font-bold text-[#102C3A]">
          LAB_DOG_02 Referans Paketi İnceleniyor...
        </div>
        <p className="text-xs text-[#536C79]">
          manifest.json, QUALITY_REPORT.md ve 5 referans görselin çözünürlük, alfa kanalı ve SHA-256 bütünlüğü doğrulanıyor.
        </p>
      </div>
    );
  }

  if (loadError || !state || !validation) {
    return (
      <div className="bg-white border border-[#D95B55]/35 rounded-xl p-6 space-y-3">
        <div className="text-sm font-bold text-[#991B1B]">
          LAB_DOG_02 Paket Yükleme Hatası
        </div>
        <p className="text-xs text-[#536C79]">
          {loadError ?? 'LAB_DOG_02 paketi yüklenemedi.'}
        </p>
        <button
          type="button"
          onClick={() => void onResetDefault()}
          className="px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
        >
          Paketi Yeniden Yükle
        </button>
      </div>
    );
  }

  const uploadedViewsCount = Object.values(state.views).filter(
    (v) => v.qualityStatus === 'PASS'
  ).length;
  const uploadedExprsCount = Object.values(state.expressions).filter(
    (e) => e.qualityStatus === 'PASS'
  ).length;
  const uploadedSpritesCount = Object.values(state.spriteParts).filter(
    (p) => Boolean(p.imageUrl) && p.hasRealAlpha
  ).length;

  const handleUploadViewFile = async (
    slotId: Dog02ViewSlotId,
    labelTr: string,
    minLongEdgePx: number,
    file: File
  ) => {
    setErrorMsg(null);
    setBusyMsg(`${labelTr} dosyası inceleniyor (SHA-256, alfa, ≥1600 px)...`);
    try {
      const record = await inspectAndValidateDog02Upload(
        file,
        'view',
        slotId,
        labelTr,
        minLongEdgePx
      );
      const next: Dog02PackageState = {
        ...state,
        views: { ...state.views, [slotId]: record },
        updatedAt: new Date().toISOString(),
      };
      onUpdateState(next);
      setBusyMsg(
        record.qualityStatus === 'PASS'
          ? `${labelTr} doğrulandı (${record.width}×${record.height} px, gerçek alfa). Kullanıcı onayı bekliyor.`
          : `${labelTr} teknik denetimden geçemedi (FAIL): ${record.issuesTr.join(' ')}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Dosya yüklenemedi.');
      setBusyMsg(null);
    }
  };

  const handleUploadExpressionFile = async (
    exprId: Dog02ExpressionId,
    labelTr: string,
    file: File
  ) => {
    setErrorMsg(null);
    setBusyMsg(`${labelTr} ifadesi inceleniyor...`);
    try {
      const record = await inspectAndValidateDog02Upload(
        file,
        'expression',
        exprId,
        labelTr,
        512
      );
      const next: Dog02PackageState = {
        ...state,
        expressions: { ...state.expressions, [exprId]: record },
        updatedAt: new Date().toISOString(),
      };
      onUpdateState(next);
      setBusyMsg(
        record.qualityStatus === 'PASS'
          ? `${labelTr} yüklendi (${record.width}×${record.height} px).`
          : `${labelTr} eksik/yetersiz: ${record.issuesTr.join(' ')}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'İfade dosyası yüklenemedi.');
      setBusyMsg(null);
    }
  };

  const handleImportZip = async (file: File) => {
    setErrorMsg(null);
    setBusyMsg('LAB_DOG_02 ZIP paketi açılıyor ve SHA-256/çözünürlük denetimi yapılıyor...');
    try {
      const { nextState, summaryTr } = await importDog02PackageZip(file, state);
      onUpdateState(nextState);
      await onSaveToDb(nextState);
      setBusyMsg(summaryTr);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP içe aktarılamadı.');
      setBusyMsg(null);
    }
  };

  const handleExportZip = async () => {
    setErrorMsg(null);
    setBusyMsg('LAB_DOG_02/ paket yapısı ZIP olarak hazırlanıyor...');
    try {
      const blob = await exportDog02PackageZip(state, validation);
      triggerBlobSave(blob, 'LAB_DOG_02_Package_V1.0.2.zip');
      setBusyMsg('LAB_DOG_02_Package_V1.0.2.zip başarıyla dışa aktarıldı.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP oluşturulamadı.');
      setBusyMsg(null);
    }
  };

  const handleSaveDb = async () => {
    setErrorMsg(null);
    setBusyMsg('IndexedDB veritabanına kaydediliyor...');
    try {
      await onSaveToDb(state);
      setBusyMsg('LAB_DOG_02 durumu IndexedDB üzerine kalıcı olarak kaydedildi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'IndexedDB kaydı başarısız.');
      setBusyMsg(null);
    }
  };

  const handleUpdateConflictStatus = (
    conflictId: string,
    nextStatus: Dog02AssetConflictRecord['userApprovalStatus']
  ) => {
    const now = new Date().toISOString();
    const nextConflicts = state.conflicts.map((c) =>
      c.id === conflictId
        ? {
            ...c,
            userApprovalStatus: nextStatus,
            blocksProduction: nextStatus === 'CONFLICTED',
            reviewedAt: now,
          }
        : c
    );
    const nextRefs = state.referenceFiles.map((r) => ({
      ...r,
      conflictStatus: resolveReferenceConflictStatus(r.path, nextConflicts),
    }));
    onUpdateState({
      ...state,
      conflicts: nextConflicts,
      referenceFiles: nextRefs,
      updatedAt: now,
    });
  };

  const activeExprSlot = state.expressions[selectedExprId];
  const activeExprCtrl = state.expressionControls[selectedExprId];
  const generatedMdReport = buildDog02QualityReportMarkdown(state, validation);
  const persistence = state.persistence;

  return (
    <div className="space-y-6">
      {/* Header & Honest BLOCKED / READY Summary */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#536C79]">
              <span className="font-semibold text-[#167D83]">
                VetShort Lab {state.version}
              </span>
              <span aria-hidden="true">·</span>
              <span>Kalıcı Blob Depolama & Kimlik Kilidi</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#102C3A]">LAB_DOG_02</span>
            </div>
            <h1 className="text-2xl font-bold text-[#102C3A]">
              {state.nameTr}
            </h1>
            <p className="text-sm text-[#536C79] max-w-3xl">
              Varlıklar <span className="font-mono">vetshort_lab_dog02_db</span> IndexedDB deposunda gerçek Blob olarak saklanır, sayfa yenilemede SHA-256 ile yeniden doğrulanır ve <span className="font-mono">master_crop.png</span> karakter kimliği kalıcı olarak korunur.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportZip(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => void handleSaveDb()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5 text-[#167D83]" />
              <span>IndexedDB Kaydet</span>
            </button>
            <button
              type="button"
              onClick={() => zipInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#167D83]" />
              <span>ZIP İçe Aktar</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportZip()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>LAB_DOG_02 ZIP Dışa Aktar</span>
            </button>
            <button
              type="button"
              onClick={() => void onResetDefault()}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#536C79] hover:text-[#102C3A] cursor-pointer"
              title="Varsayılan ZIP referans incelemesine sıfırla"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 5 Tabular Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-[#102C3A]/10">
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Paket Durumu</div>
            <div
              className={`text-sm font-mono font-bold mt-0.5 ${
                validation.productionReady ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            >
              {validation.overallStatus}
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Yüksek Çöz. Görünüm</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              {uploadedViewsCount} / 5
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Bağımsız İfadeler</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              {uploadedExprsCount} / 12
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Şeffaf Sprite Parçası</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              {uploadedSpritesCount} / 21
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Rig & Animasyon</div>
            <div className="text-xs font-mono font-bold mt-1 text-[#102C3A]">
              <span className={statusTextClass(validation.rigStatus)}>
                Rig: {validation.rigStatus}
              </span>
              {' · '}
              <span className={statusTextClass(validation.animationStatus)}>
                Anim: {validation.animationStatus}
              </span>
            </div>
          </div>
        </div>

        {/* BLOCKED Alert Banner */}
        {!validation.productionReady ? (
          <div className="rounded-lg border border-[#D97706]/40 bg-[#D97706]/8 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs text-[#102C3A]">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  BLOCKED — Üretim Kullanımı ve Nihai Rig Kilidi Aktif
                </div>
                <div className="text-[#536C79]">
                  Mevcut 5 dosya yalnızca düşük çözünürlüklü referanslardır (143×166 px kırpım, 452–543×216 px birleşik paneller, %0 gerçek şeffaflık). Eksik dosyalar: 5 yüksek çözünürlüklü görünüm (≥1600 px), 12 bağımsız yüz ifadesi ve 21 ayrı sprite parçası.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('high-res-assets')}
              className="px-3 py-1.5 rounded-lg bg-[#102C3A] text-white font-semibold shrink-0 cursor-pointer whitespace-nowrap"
            >
              Yüksek Çözünürlüklü Varlık Yükle
            </button>
          </div>
        ) : null}

        {busyMsg ? (
          <div className="rounded-lg border border-[#167D83]/30 bg-[#167D83]/8 px-3.5 py-2 text-xs text-[#102C3A]">
            {busyMsg}
          </div>
        ) : null}
        {errorMsg ? (
          <div className="rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/10 px-3.5 py-2 text-xs text-[#991B1B]">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'import-identity' as Dog02SubTab, label: '1. ZIP İnceleme & Kimlik Kilidi', icon: FileCheck2 },
          { id: 'recovery-engine' as Dog02SubTab, label: '2. Kaynak Kurtarma & Normalizasyon (V1.0.2.2)', icon: Scissors },
          { id: 'visual-approval' as Dog02SubTab, label: '3. Görsel Kalite Kapısı & 38 Varlık (V1.0.2.4)', icon: Eye },
          { id: 'high-res-assets' as Dog02SubTab, label: '4. Yüksek Çözünürlüklü Görünümler (5)', icon: ImageIcon },
          { id: 'expressions' as Dog02SubTab, label: '5. Yüz İfadesi Yöneticisi (12)', icon: Smile },
          { id: 'sprite-editor' as Dog02SubTab, label: '6. Sprite Editor (21 Parça)', icon: Layers },
          { id: 'rig-animation' as Dog02SubTab, label: '7. Rig & Animasyon Önizleme', icon: Move3d },
          { id: 'qc-export' as Dog02SubTab, label: '8. Kalite Kontrol & ZIP Çıktı', icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#102C3A] text-white border-[#102C3A]'
                  : 'bg-white text-[#102C3A] border-[#102C3A]/15 hover:border-[#167D83]/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ZIP IMPORT INSPECTION + PERSISTENCE + IDENTITY LOCK + CONFLICT MANAGER */}
      {subTab === 'import-identity' && (
        <div className="space-y-6">
          {/* IndexedDB Persistent Blob Storage & Recovery Card */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#167D83]" />
                  Kalıcı IndexedDB Blob Depolama & Oturum Kurtarma ({persistence.dbName} v{persistence.dbVersion})
                </h2>
                <p className="text-xs text-[#536C79]">
                  Tüm görsel Blob verileri <span className="font-mono">asset_blobs</span> deposunda tutulur. Sayfa yenilendiğinde Object URL’ler yerel Blob’lardan yeniden üretilir ve SHA-256 tekrar doğrulanır.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    void onClearPersistence()
                      .then(() =>
                        setBusyMsg(
                          'IndexedDB Blob deposu temizlendi (kurtarma testi). ZIP İçe Aktar ile LAB_DOG_02_Package.zip yükleyerek 5/5 kurtarma doğrulayın.'
                        )
                      )
                      .catch((err) =>
                        setErrorMsg(err instanceof Error ? err.message : 'Depolama temizlenemedi.')
                      );
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/8 text-xs font-semibold text-[#991B1B] hover:bg-[#D95B55]/15 cursor-pointer"
                >
                  Depolamayı Sıfırla (Kurtarma Testi)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Kaynak Modu</div>
                <div className="font-mono font-bold text-[#102C3A] mt-0.5">
                  {persistence.sourceMode}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Saklanan Blob</div>
                <div className="font-mono font-bold tabular-nums text-[#102C3A] mt-0.5">
                  {persistence.storedBlobCount} dosya
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Toplam Boyut</div>
                <div className="font-mono font-bold tabular-nums text-[#102C3A] mt-0.5">
                  {persistence.totalBlobBytes.toLocaleString('tr-TR')} B
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Yenilenen Object URL</div>
                <div className="font-mono font-bold tabular-nums text-[#167D83] mt-0.5">
                  {persistence.objectUrlsRecreatedCount}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">DB SHA-256 Tekrar Test</div>
                <div className="font-mono font-bold tabular-nums text-[#102C3A] mt-0.5">
                  {persistence.reverifiedHashesMatchedCount} / {persistence.reverifiedHashesCount}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Oturum Durumu</div>
                <div className="font-mono font-bold text-[#102C3A] mt-0.5">
                  {persistence.restoredFromIndexedDb ? 'IDB Geri Yüklendi' : savedInDb ? 'IDB Kayıtlı' : 'Beklemede'}
                </div>
              </div>
            </div>
          </div>

          {/* Reference Files Audit Table */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#102C3A]">
                  ZIP Import Recovery — İncelenen 5 Referans Dosyası (7 Alan Doğrulaması)
                </h2>
                <p className="text-xs text-[#536C79]">
                  Dosya adı, byte boyutu, MIME türü, SHA-256 eşleşmesi, piksel çözünürlüğü, alfa kanalı, varlık rolü ve çelişki durumu doğrulanır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRawManifest((v) => !v)}
                className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
              >
                {showRawManifest ? 'manifest.json Gizle' : 'manifest.json & QUALITY_REPORT.md Göster'}
              </button>
            </div>

            {showRawManifest ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 bg-[#102C3A] text-[#F5EFE3] text-[11px] font-mono">
                <pre className="overflow-x-auto max-h-[260px]">{state.manifestRawJson}</pre>
                <div className="space-y-3 overflow-y-auto max-h-[260px]">
                  <div>
                    <div className="font-bold text-[#F6D77A] mb-1">QUALITY_REPORT.md</div>
                    <pre className="whitespace-pre-wrap">{state.qualityReportRawMd}</pre>
                  </div>
                  <div>
                    <div className="font-bold text-[#F6D77A] mb-1">GOOGLE_AI_STUDIO_IMPORT.md</div>
                    <pre className="whitespace-pre-wrap">{state.importGuideRawMd}</pre>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 p-5">
              {state.referenceFiles.map((refFile) => (
                <div
                  key={refFile.path}
                  className="rounded-xl border border-[#102C3A]/12 bg-[#F8FAFB] p-3 flex flex-col gap-2.5"
                >
                  <div className="h-[140px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
                    {refFile.displayUrl ? (
                      <img
                        src={refFile.displayUrl}
                        alt={refFile.path}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="text-center space-y-1 px-2">
                        <div className="font-mono text-[10px] font-bold text-[#DC2626]">
                          BLOB MEVCUT DEĞİL
                        </div>
                        <div className="text-[10px] text-[#536C79]">
                          ZIP İçe Aktar ile yükle
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="font-mono font-bold text-[#102C3A] truncate" title={refFile.path}>
                      {refFile.path}
                    </div>
                    <div className="font-mono tabular-nums text-[#536C79]">
                      Çözünürlük: {refFile.actualWidth > 0 ? `${refFile.actualWidth}×${refFile.actualHeight} px` : `Beklenen ${refFile.manifestWidth}×${refFile.manifestHeight} px`}
                    </div>
                    <div className="font-mono tabular-nums text-[#536C79]">
                      Boyut: {refFile.byteSize > 0 ? `${refFile.byteSize.toLocaleString('tr-TR')} B` : '0 B'} · {refFile.mimeType}
                    </div>
                    <div className="font-mono text-[#536C79]">
                      Rol: <strong className="text-[#102C3A]">{refFile.role}</strong>
                    </div>
                    <div className="font-mono tabular-nums text-[#DC2626]">
                      Alfa: [{refFile.alphaExtrema[0]}, {refFile.alphaExtrema[1]}] · %{refFile.transparentPct} şeffaf
                    </div>
                    <div
                      className={`font-mono text-[10px] ${
                        refFile.hashMatches ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      SHA-256: {refFile.hashMatches ? 'PASS (Eşleşti)' : refFile.computedSha256 ? 'FAIL' : 'DOĞRULANMADI'} · {(refFile.computedSha256 || refFile.manifestSha256).slice(0, 10)}…
                    </div>
                    <div
                      className={`font-mono text-[10px] font-bold ${
                        refFile.conflictStatus === 'CONFLICTED' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                      }`}
                    >
                      Çelişki: {refFile.conflictStatus}
                    </div>
                    <p className="text-[#536C79] leading-snug">{refFile.notesTr}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Permanent Character Identity Profile anchored to master_crop.png */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#167D83]" />
                  Kalıcı Karakter Kimliği Profili — {state.identityProfile.characterId}
                </h2>
                <p className="text-xs text-[#536C79]">
                  Birincil kimlik kaynağı <span className="font-mono font-semibold">{state.identityProfile.primaryIdentitySource}</span> olarak sabitlenmiştir; sonraki tüm sprite ve animasyon üretimleri bu kurallara kilitlidir.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#167D83]">
                Kaynak: {state.identityProfile.primaryIdentitySource}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                { k: 'Stil Kilidi', v: state.identityProfile.lockedStyleTr },
                { k: 'Irk / Silüet', v: state.identityProfile.breedArchetypeTr },
                { k: 'Göz Standardı', v: state.identityProfile.eyeColorStandardTr },
                { k: 'Kürk Deseni Standardı', v: state.identityProfile.furStandardTr },
                { k: 'Kulak Anatomisi', v: state.identityProfile.earStandardTr },
                { k: 'Tasma Standardı', v: state.identityProfile.collarStandardTr },
                { k: 'Madalyon Standardı', v: state.identityProfile.pendantStandardTr },
                { k: 'Oranlar Standardı', v: state.identityProfile.proportionsStandardTr },
                { k: 'Gölgelendirme Standardı', v: state.identityProfile.shadingStandardTr },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3 space-y-0.5"
                >
                  <div className="text-[11px] font-bold text-[#167D83]">{item.k}</div>
                  <div className="text-[#102C3A]">{item.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Asset Conflict Manager */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  Asset Conflict Manager — Varlık Çelişki Yöneticisi ({state.conflicts.length})
                </h2>
                <p className="text-xs text-[#536C79]">
                  Çelişkili (<span className="font-mono">CONFLICTED</span>) varlıklar üretim kilidini tetikler ve hizalı yüksek çözünürlüklü varlık yüklenene kadar üretime açılamaz.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#DC2626]">
                Çözülmemiş: {validation.unresolvedConflictsCount} / {state.conflicts.length}
              </span>
            </div>

            <div className="space-y-3">
              {state.conflicts.map((conflict) => (
                <div
                  key={conflict.id}
                  className="rounded-xl border border-[#102C3A]/12 bg-[#F8FAFB] p-4 space-y-2.5 text-xs"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2">
                    <div>
                      <div className="text-[10px] text-[#536C79]">Etkilenen Varlık</div>
                      <div className="font-mono font-bold text-[#102C3A] truncate">
                        {conflict.affectedAsset}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#536C79]">Ana Referans</div>
                      <div className="font-mono font-semibold text-[#167D83] truncate">
                        {conflict.primaryReference}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#536C79]">Tutarsız Özellik</div>
                      <div className="font-semibold text-[#102C3A]">
                        {conflict.conflictingAttributeTr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#536C79]">Önerilen Standart</div>
                      <div className="text-[#102C3A]">{conflict.recommendedStandardTr}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#536C79]">Kullanıcı Onay Durumu</div>
                      <div
                        className={`font-mono font-bold ${
                          conflict.userApprovalStatus === 'CONFLICTED'
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                        }`}
                      >
                        {conflict.userApprovalStatus}
                      </div>
                    </div>
                  </div>

                  <p className="text-[#536C79]">{conflict.detailTr}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#102C3A]/10">
                    <span className="font-mono text-[11px] text-[#536C79]">
                      Üretim Kilidi: {conflict.blocksProduction ? 'AKTİF (BLOCKED)' : 'Çözüldü'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateConflictStatus(conflict.id, 'CONFLICTED')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          conflict.userApprovalStatus === 'CONFLICTED'
                            ? 'bg-[#DC2626] text-white border-[#DC2626]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        CONFLICTED (Kilitle)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateConflictStatus(conflict.id, 'USER_APPROVED_OVERRIDE')
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          conflict.userApprovalStatus === 'USER_APPROVED_OVERRIDE'
                            ? 'bg-[#D97706] text-white border-[#D97706]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        İstisna Onayla (Override)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateConflictStatus(conflict.id, 'REPLACED_ALIGNED')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          conflict.userApprovalStatus === 'REPLACED_ALIGNED'
                            ? 'bg-[#16A34A] text-white border-[#16A34A]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        Hizalı Değişim Onayla
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Source Discrepancies Report */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                Kaynak Görseller Arasında Tespit Edilen Farklılıklar ({state.discrepancies.length})
              </h2>
              <p className="text-xs text-[#536C79]">
                LAB_DOG_02 referans dosyaları arasındaki gerçek görsel çelişkiler kullanıcı incelemesine sunulmuştur.
              </p>
            </div>

            <div className="space-y-2.5">
              {state.discrepancies.map((disc) => (
                <div
                  key={disc.id}
                  className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono text-[10px] font-bold uppercase ${
                          disc.severity === 'kritik' ? 'text-[#DC2626]' : 'text-[#D97706]'
                        }`}
                      >
                        [{disc.severity}]
                      </span>
                      <span className="font-bold text-[#102C3A]">{disc.titleTr}</span>
                    </div>
                    <div className="font-mono text-[11px] text-[#167D83]">
                      {disc.sourcesComparedTr}
                    </div>
                    <p className="text-[#536C79]">{disc.detailTr}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#102C3A] shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={disc.acknowledgedByUser}
                      onChange={(e) => {
                        const next = state.discrepancies.map((d) =>
                          d.id === disc.id
                            ? { ...d, acknowledgedByUser: e.target.checked }
                            : d
                        );
                        onUpdateState({
                          ...state,
                          discrepancies: next,
                          updatedAt: new Date().toISOString(),
                        });
                      }}
                      className="accent-[#167D83]"
                    />
                    <span>İncelendi / Onaylandı</span>
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* 10 Character Identity Lock Traits */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#167D83]" />
                  LAB_DOG_02 Character Identity Lock (10 Zorunlu Kimlik Özelliği)
                </h2>
                <p className="text-xs text-[#536C79]">
                  Tüm açılarda, yüz ifadelerinde ve animasyonlarda korunması zorunlu görsel kimlik kuralları.
                </p>
              </div>
              <span className="text-xs font-mono text-[#536C79]">
                Onaylı: {state.identityTraits.filter((t) => t.confirmed).length} / 10
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {state.identityTraits.map((trait) => (
                <label
                  key={trait.id}
                  className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3 flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#102C3A]">{trait.labelTr}</div>
                    <div className="text-[11px] text-[#536C79]">
                      {trait.specificationTr}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={trait.confirmed}
                    onChange={(e) => {
                      const next = state.identityTraits.map((t) =>
                        t.id === trait.id ? { ...t, confirmed: e.target.checked } : t
                      );
                      onUpdateState({
                        ...state,
                        identityTraits: next,
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="accent-[#167D83] mt-1 shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: V1.0.2.2 CHARACTER ASSET RECOVERY & NORMALIZATION ENGINE */}
      {subTab === 'recovery-engine' && (
        <Dog02RecoveryWorkspacePanel
          state={state}
          onUpdateState={onUpdateState}
          onSaveToDb={onSaveToDb}
        />
      )}

      {/* TAB 3: V1.0.2.3 VISUAL APPROVAL WORKSPACE (38 TARGET ASSETS) */}
      {subTab === 'visual-approval' && (
        <Dog02VisualApprovalWorkspace
          state={state}
          onUpdateState={onUpdateState}
          onSaveToDb={onSaveToDb}
        />
      )}

      {/* TAB 3: HIGH RESOLUTION ASSET MANAGER (5 VIEWS >= 1600px) */}
      {subTab === 'high-res-assets' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-2">
            <h2 className="text-base font-bold text-[#102C3A]">
              High Resolution Asset Manager — Bağımsız Yüksek Çözünürlüklü Yükleme (PNG / WebP / SVG)
            </h2>
            <p className="text-xs text-[#536C79]">
              Tam boy karakter görünümleri (<span className="font-mono">master, front, three_quarter, side, back</span>) için en az <strong>1600 px</strong> uzun kenar ve gerçek şeffaf alfa kanalı zorunludur. Düşük çözünürlüklü görselleri büyütmek (upscale) sistem tarafından yakalanır ve özgün varlık olarak kabul edilmez.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {DOG02_VIEW_SLOTS.map((slot) => {
              const rec = state.views[slot.id];
              return (
                <div
                  key={slot.id}
                  className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-[#102C3A]">
                      {slot.labelTr}
                    </div>
                    <span
                      className={`font-mono text-xs font-bold ${statusTextClass(rec.qualityStatus)}`}
                    >
                      {rec.qualityStatus}
                    </span>
                  </div>

                  <div className="h-[200px] rounded-lg studio-checker border border-[#102C3A]/12 flex items-center justify-center p-2">
                    {rec.imageUrl ? (
                      <img
                        src={rec.imageUrl}
                        alt={slot.labelTr}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="text-center space-y-1 px-4">
                        <div className="font-mono text-xs font-bold text-[#D97706]">
                          EKSİK VARLIK (BLOCKED)
                        </div>
                        <div className="text-[11px] text-[#536C79]">
                          En az 1600 px uzun kenar · Şeffaf PNG / WebP / SVG
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono bg-[#F8FAFB] rounded-lg p-2.5 border border-[#102C3A]/8">
                    <span className="text-[#536C79]">Asset ID:</span>
                    <span className="text-[#102C3A] truncate">{rec.assetId}</span>
                    <span className="text-[#536C79]">Çözünürlük:</span>
                    <span className="text-[#102C3A] tabular-nums">
                      {rec.width > 0 ? `${rec.width}×${rec.height} px` : 'Yok'}
                    </span>
                    <span className="text-[#536C79]">Alfa Kanalı:</span>
                    <span className="text-[#102C3A] tabular-nums">
                      {rec.alpha
                        ? `${rec.alpha.hasRealTransparency ? 'Şeffaf' : 'Opak'} (%${rec.alpha.transparentPct})`
                        : 'Yok'}
                    </span>
                    <span className="text-[#536C79]">Kaynak:</span>
                    <span className="text-[#102C3A] truncate">{rec.source}</span>
                    <span className="text-[#536C79]">SHA-256:</span>
                    <span className="text-[#102C3A] truncate">
                      {rec.fileHash ? `${rec.fileHash.slice(0, 14)}…` : '—'}
                    </span>
                    <span className="text-[#536C79]">Onay Durumu:</span>
                    <span className="text-[#102C3A] font-bold">{rec.approvalStatus}</span>
                  </div>

                  {rec.issuesTr.length > 0 ? (
                    <div className="text-[11px] text-[#991B1B] bg-[#D95B55]/8 rounded-lg px-2.5 py-2 space-y-0.5">
                      {rec.issuesTr.map((issue) => (
                        <div key={issue}>• {issue}</div>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Dosya Yükle</span>
                      <input
                        type="file"
                        accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadViewFile(
                              slot.id,
                              slot.labelTr,
                              slot.minLongEdgePx,
                              file
                            );
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={rec.qualityStatus !== 'PASS' || !rec.imageUrl}
                        onClick={() =>
                          onUpdateState({
                            ...state,
                            views: {
                              ...state.views,
                              [slot.id]: { ...rec, approvalStatus: 'APPROVED' },
                            },
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Onayla
                      </button>
                      <button
                        type="button"
                        disabled={!rec.imageUrl}
                        onClick={() =>
                          onUpdateState({
                            ...state,
                            views: {
                              ...state.views,
                              [slot.id]: { ...rec, approvalStatus: 'REJECTED' },
                            },
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#536C79] disabled:opacity-40 cursor-pointer"
                      >
                        Reddet
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: FACIAL EXPRESSION MANAGER (12 EXPRESSIONS) */}
      {subTab === 'expressions' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#102C3A]">
                Facial Expression Manager — 12 Standart Yüz İfadesi
              </h2>
              <p className="text-xs text-[#536C79]">
                Her ifade bağımsız yüksek çözünürlüklü varlık olarak yüklenir; gözler, kulaklar, göz kapakları, ağız ve baş pozisyonu ayrı kontrol edilir. Eksik ifadeler asla tamamlanmış gösterilmez.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#102C3A] shrink-0">
              Hazır: {uploadedExprsCount} / 12 · Onaylı: {Object.values(state.expressions).filter((e) => e.approvalStatus === 'APPROVED').length} / 12
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* 12 Expressions Grid */}
            <div className="xl:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {DOG02_EXPRESSION_SLOTS.map((slot) => {
                const rec = state.expressions[slot.id];
                const selected = selectedExprId === slot.id;
                return (
                  <div
                    key={slot.id}
                    onClick={() => setSelectedExprId(slot.id)}
                    className={`rounded-xl border p-3 space-y-2 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#167D83] bg-[#167D83]/6'
                        : 'border-[#102C3A]/12 bg-white hover:border-[#167D83]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#102C3A] truncate">
                        {slot.id}
                      </span>
                      <span className={`font-mono text-[10px] font-bold ${statusTextClass(rec.qualityStatus)}`}>
                        {rec.qualityStatus}
                      </span>
                    </div>

                    <div className="h-[105px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-1.5">
                      {rec.imageUrl ? (
                        <img
                          src={rec.imageUrl}
                          alt={slot.labelTr}
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="font-mono text-[10px] text-[#D97706]">
                          EKSİK ({slot.id}.png)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono text-[#536C79]">
                      <span>{rec.width > 0 ? `${rec.width}×${rec.height}` : '0×0 px'}</span>
                      <span>{rec.approvalStatus}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Expression Upload + Independent Facial Controls */}
            <div className="xl:col-span-4 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#102C3A]">
                    {activeExprSlot.labelTr}
                  </h3>
                  <div className="text-[11px] font-mono text-[#536C79]">
                    Durum: {activeExprSlot.qualityStatus} · Onay: {activeExprSlot.approvalStatus}
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102C3A] text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Yükle</span>
                  <input
                    type="file"
                    accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void handleUploadExpressionFile(
                          selectedExprId,
                          activeExprSlot.labelTr,
                          f
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {activeExprSlot.issuesTr.length > 0 ? (
                <div className="rounded-lg bg-[#D97706]/8 border border-[#D97706]/30 p-2.5 text-[11px] text-[#102C3A]">
                  {activeExprSlot.issuesTr[0]}
                </div>
              ) : null}

              <div className="space-y-3 pt-2 border-t border-[#102C3A]/10 text-xs">
                <div className="font-bold text-[#102C3A]">
                  Bağımsız Yüz Rig Parametreleri (Göz, Kulak, Kapak, Ağız, Baş)
                </div>

                {[
                  { key: 'eyeLookX' as const, label: 'Göz Takibi X', min: -1, max: 1, step: 0.1 },
                  { key: 'eyeLookY' as const, label: 'Göz Takibi Y', min: -1, max: 1, step: 0.1 },
                  { key: 'earTiltLeftDeg' as const, label: 'Sol Kulak Açısı (°)', min: -25, max: 25, step: 1 },
                  { key: 'earTiltRightDeg' as const, label: 'Sağ Kulak Açısı (°)', min: -25, max: 25, step: 1 },
                  { key: 'eyelidClose' as const, label: 'Göz Kapağı Kapanma', min: 0, max: 1, step: 0.05 },
                  { key: 'mouthOpen' as const, label: 'Ağız Açıklığı', min: 0, max: 1, step: 0.05 },
                  { key: 'headTiltDeg' as const, label: 'Baş Eğimi (°)', min: -20, max: 20, step: 1 },
                ].map((ctrl) => (
                  <label key={ctrl.key} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#536C79]">{ctrl.label}</span>
                      <span className="font-mono font-semibold text-[#102C3A]">
                        {activeExprCtrl[ctrl.key]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={activeExprCtrl[ctrl.key]}
                      onChange={(e) => {
                        onUpdateState({
                          ...state,
                          expressionControls: {
                            ...state.expressionControls,
                            [selectedExprId]: {
                              ...activeExprCtrl,
                              [ctrl.key]: Number(e.target.value),
                            },
                          },
                          updatedAt: new Date().toISOString(),
                        });
                      }}
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#102C3A]/10">
                <button
                  type="button"
                  disabled={activeExprSlot.qualityStatus !== 'PASS' || !activeExprSlot.imageUrl}
                  onClick={() =>
                    onUpdateState({
                      ...state,
                      expressions: {
                        ...state.expressions,
                        [selectedExprId]: { ...activeExprSlot, approvalStatus: 'APPROVED' },
                      },
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>İfadeyi Onayla</span>
                </button>
                <button
                  type="button"
                  disabled={!activeExprSlot.imageUrl}
                  onClick={() =>
                    onUpdateState({
                      ...state,
                      expressions: {
                        ...state.expressions,
                        [selectedExprId]: { ...activeExprSlot, approvalStatus: 'REJECTED' },
                      },
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#536C79] disabled:opacity-40 cursor-pointer"
                >
                  Reddet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SPRITE EDITOR */}
      {subTab === 'sprite-editor' && (
        <Dog02SpriteEditorPanel state={state} onUpdateState={onUpdateState} />
      )}

      {/* TAB 5: RIG ENGINE & ANIMATION PREVIEW */}
      {subTab === 'rig-animation' && (
        <Dog02AnimationPreviewPanel
          state={state}
          validation={validation}
          onUpdateState={onUpdateState}
        />
      )}

      {/* TAB 6: 14-POINT QUALITY CONTROL ENGINE, TIMELINE LINK & PACKAGE EXPORT */}
      {subTab === 'qc-export' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A]">
                  Quality Control Engine — 14 Maddelik Teknik Doğrulama Raporu
                </h2>
                <p className="text-xs text-[#536C79]">
                  Gerçek test ve varlık olmadan asla PASS verilmez. Mevcut durum: <strong className="font-mono">{validation.overallStatus}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-[#16A34A] font-bold">
                  PASS: {validation.checks.filter((c) => c.status === 'PASS').length}
                </span>
                <span>·</span>
                <span className="text-[#DC2626] font-bold">
                  FAIL: {validation.checks.filter((c) => c.status === 'FAIL').length}
                </span>
                <span>·</span>
                <span className="text-[#D97706] font-bold">
                  BLOCKED: {validation.checks.filter((c) => c.status === 'BLOCKED').length}
                </span>
                <span>·</span>
                <span className="text-[#536C79] font-bold">
                  NOT_VERIFIED: {validation.checks.filter((c) => c.status === 'NOT_VERIFIED').length}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#102C3A]/8">
              {validation.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 max-w-3xl">
                    <div className="font-bold text-[#102C3A]">{chk.labelTr}</div>
                    <div className="text-[#536C79]">{chk.evidenceTr}</div>
                    {chk.status !== 'PASS' ? (
                      <div className="text-[11px] text-[#167D83]">
                        Gerekli İşlem: {chk.requiredActionTr}
                      </div>
                    ) : null}
                  </div>
                  <div
                    className={`font-mono text-xs font-bold shrink-0 ${statusTextClass(chk.status)}`}
                  >
                    {chk.status}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Production Approval Gate & Master Timeline Integration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#102C3A]">
                Master Timeline & Üretim Kullanımı Onay Kapısı
              </h3>
              <p className="text-xs text-[#536C79]">
                LAB_DOG_02 kayıt sistemine ve Master Timeline şemasına bağlıdır. Ancak 5 görünüm, 12 ifade, 21 onaylı sprite ve canlı animasyon testleri geçmeden üretim kullanımına açılamaz.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('storyboard')}
                  className="px-3.5 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold text-[#102C3A] cursor-pointer"
                >
                  Scene Director’da Gör
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('zaman-cizelgesi')}
                  className="px-3.5 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold text-[#102C3A] cursor-pointer"
                >
                  Master Timeline’ı Aç
                </button>
              </div>

              <div className="pt-3 border-t border-[#102C3A]/10 space-y-2.5">
                <input
                  type="text"
                  value={state.reviewerNote}
                  onChange={(e) =>
                    onUpdateState({
                      ...state,
                      reviewerNote: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="Onay / inceleme notu..."
                  className="w-full px-3 py-2 rounded-lg border border-[#102C3A]/15 text-xs"
                />
                <button
                  type="button"
                  disabled={
                    validation.missingHighResViews.length > 0 ||
                    validation.missingExpressions.length > 0 ||
                    validation.missingSpriteParts.length > 0 ||
                    validation.unresolvedConflictsCount > 0 ||
                    !state.animationTestRunReport?.passed
                  }
                  onClick={() => {
                    const now = new Date().toISOString();
                    const next: Dog02PackageState = {
                      ...state,
                      packageStatus: 'VERIFIED_APPROVED',
                      userApprovedForProduction: true,
                      approvedAt: now,
                      updatedAt: now,
                    };
                    onUpdateState(next);
                    void onSaveToDb(next);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#167D83] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {state.userApprovedForProduction
                      ? 'LAB_DOG_02 Üretim Onayı Verildi'
                      : 'Tüm Testler Geçtiğinde Üretim Kullanımını Onayla'}
                  </span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
                <span className="text-xs font-bold text-[#102C3A]">
                  Üretilen QUALITY_REPORT.md & rig.json Özeti
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([generatedMdReport], {
                      type: 'text/markdown;charset=utf-8',
                    });
                    triggerBlobSave(blob, 'LAB_DOG_02_QUALITY_REPORT.md');
                  }}
                  className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
                >
                  QUALITY_REPORT.md İndir
                </button>
              </div>
              <pre className="p-4 bg-[#102C3A] text-[#F5EFE3] text-[11px] font-mono overflow-x-auto max-h-[260px] whitespace-pre-wrap">
                {generatedMdReport}
              </pre>
              <div className="px-4 py-2.5 bg-[#F8FAFB] border-t border-[#102C3A]/10 text-[11px] font-mono text-[#536C79] flex justify-between">
                <span>IndexedDB: {savedInDb ? 'Kayıtlı' : 'Varsayılan'}</span>
                <span>Rig Kemik Sayısı: {buildDog02RigJson(state).bones.length}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
