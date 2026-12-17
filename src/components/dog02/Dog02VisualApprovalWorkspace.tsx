import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Database,
  Download,
  Eye,
  FileWarning,
  Layers,
  Lock,
  Palette,
  Play,
  ShieldAlert,
  Smile,
  UserCheck,
} from 'lucide-react';
import {
  getDog02CachedBlob,
  resolveReferenceConflictStatus,
} from '../../characters/dog02/dog02PackageStore.ts';
import { triggerBlobSave } from '../../characters/v13/characterPackageStore.ts';
import {
  applyUserApprovedEyeIrisNormalization,
  computeAssetCompletionSummary,
  exportDog02AssetCompletionV1023Zip,
  runDog02AssetCompletionPipeline,
} from '../../recovery/dog02CompletionPipeline.ts';
import type {
  AssetCompletionManifestItem,
  Dog02AssetConflictRecord,
  Dog02CompletionApprovalStatus,
  Dog02PackageState,
} from '../../shared/studioTypes.ts';

interface Dog02VisualApprovalWorkspaceProps {
  state: Dog02PackageState;
  onUpdateState: (next: Dog02PackageState) => void;
  onSaveToDb: (next: Dog02PackageState) => Promise<void>;
}

type ApprovalSubTab =
  | 'master'
  | 'turnaround'
  | 'expressions'
  | 'sprites'
  | 'conflicts'
  | 'missing';

function approvalStatusColor(status: Dog02CompletionApprovalStatus): string {
  switch (status) {
    case 'APPROVED_REFERENCE':
      return 'text-[#16A34A]';
    case 'PENDING_REVIEW':
      return 'text-[#167D83]';
    case 'CONFLICTED':
    case 'REJECTED':
      return 'text-[#DC2626]';
    case 'NEEDS_CLEANUP':
    case 'AMBIGUOUS':
    case 'EXPRESSION_AMBIGUOUS':
    case 'ANGLE_AMBIGUOUS':
    case 'HEAD_NOT_RIG_READY':
    case 'SINGLE_PIECE_NOT_RIG_READY':
      return 'text-[#D97706]';
    default:
      return 'text-[#536C79]';
  }
}

export function Dog02VisualApprovalWorkspace({
  state,
  onUpdateState,
  onSaveToDb,
}: Dog02VisualApprovalWorkspaceProps) {
  const [subTab, setSubTab] = useState<ApprovalSubTab>('master');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const completion = state.completionPackage;

  const handleRunPipeline = async () => {
    setErrorMsg(null);
    setRunning(true);
    setBusyMsg(
      'V1.0.2.4 Kalite Kapısı çalıştırılıyor: turkuaz zemin gölgeleri ve kapalı cepler temizleniyor, 4 açı & 12 ifade & 21 sprite semantik denetimden geçiriliyor...'
    );
    try {
      const nextState = await runDog02AssetCompletionPipeline(state);
      onUpdateState(nextState);
      const saved = await onSaveToDb(nextState)
        .then(() => true)
        .catch(() => false);
      const s = nextState.completionPackage?.summary;
      setBusyMsg(
        s
          ? `V1.0.2.4 tamamlandı: ${s.extractedCount}/${s.totalTargetAssets} ayrıştırıldı, ${s.needsCleanupCount} NEEDS_CLEANUP, ${s.ambiguousCount} AMBIGUOUS, ${s.rigBlockedCount} RIG_BLOCKED, ${s.missingCount} MISSING (${s.missingSubSegmentsCount} eksik alt segment)${saved ? ' (IndexedDB kaydedildi).' : '.'}`
          : 'V1.0.2.4 kalite kapısı tamamlandı.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Varlık tamamlama çalıştırılamadı.');
      setBusyMsg(null);
    } finally {
      setRunning(false);
    }
  };

  const handleSetItemApproval = (
    assetId: string,
    nextStatus: Dog02CompletionApprovalStatus,
    userConfirmedFinal?: boolean
  ) => {
    if (!completion) return;
    const nextItems = completion.items.map((it) => {
      if (it.assetId !== assetId) return it;
      if (it.availability === 'MISSING') return it;
      // Guard: front cannot be approved as TRUE_FRONT when turnaround audit marks it non-symmetrical
      if (it.group === 'turnaround' && it.slotKey === 'front' && nextStatus === 'APPROVED_REFERENCE') {
        return it;
      }
      return {
        ...it,
        approvalStatus: nextStatus,
        userConfirmedFinal: userConfirmedFinal ?? (nextStatus === 'APPROVED_REFERENCE'),
        productionEligibility: false,
      };
    });
    const nextSummary = computeAssetCompletionSummary(nextItems, state.conflicts);
    onUpdateState({
      ...state,
      completionPackage: {
        ...completion,
        items: nextItems,
        summary: nextSummary,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleFinalConfirm = (assetId: string) => {
    if (!completion) return;
    const nextItems = completion.items.map((it) => {
      if (it.assetId !== assetId || it.availability === 'MISSING') return it;
      return {
        ...it,
        userConfirmedFinal: !it.userConfirmedFinal,
      };
    });
    const nextSummary = computeAssetCompletionSummary(nextItems, state.conflicts);
    onUpdateState({
      ...state,
      completionPackage: {
        ...completion,
        items: nextItems,
        summary: nextSummary,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleNormalizeEyeIris = async (eyeSlotKey: 'left_eye' | 'right_eye') => {
    setErrorMsg(null);
    setRunning(true);
    setBusyMsg(
      `${eyeSlotKey}.png yeşil irisi kullanıcı onayıyla koyu kahveye (#3B2112) normalleştiriliyor...`
    );
    try {
      const { nextState, adjustedPixels } = await applyUserApprovedEyeIrisNormalization(
        state,
        eyeSlotKey,
        true,
        '#3B2112'
      );
      onUpdateState(nextState);
      await onSaveToDb(nextState).catch(() => undefined);
      setBusyMsg(
        `${eyeSlotKey}.png normalleştirildi: ${adjustedPixels} yeşil iris pikseli koyu kahveye dönüştürüldü; siyah göz bebeği ve beyaz parlaklık noktası korundu.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Göz irisi normalizasyonu uygulanamadı.'
      );
      setBusyMsg(null);
    } finally {
      setRunning(false);
    }
  };

  const handleUpdateConflict = (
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
    const nextCompletion = completion
      ? {
          ...completion,
          summary: computeAssetCompletionSummary(completion.items, nextConflicts),
        }
      : undefined;

    onUpdateState({
      ...state,
      conflicts: nextConflicts,
      referenceFiles: nextRefs,
      completionPackage: nextCompletion,
      updatedAt: now,
    });
  };

  const handleDownloadItemPng = (item: AssetCompletionManifestItem) => {
    if (!item.currentBlobKey) return;
    const blob = getDog02CachedBlob(item.currentBlobKey);
    if (!blob) {
      setErrorMsg(`${item.exportFileName} için Blob bulunamadı.`);
      return;
    }
    const fileName = item.exportFileName.split('/').pop() ?? `${item.slotKey}.png`;
    triggerBlobSave(blob, fileName);
  };

  const handleExportV1024Zip = async () => {
    setErrorMsg(null);
    setBusyMsg('LAB_DOG_02_Asset_Completion_V1024.zip hazırlanıyor...');
    try {
      const zipBlob = await exportDog02AssetCompletionV1023Zip(state);
      triggerBlobSave(zipBlob, 'LAB_DOG_02_Asset_Completion_V1024.zip');
      setBusyMsg('LAB_DOG_02_Asset_Completion_V1024.zip başarıyla indirildi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'V1.0.2.4 ZIP oluşturulamadı.');
      setBusyMsg(null);
    }
  };

  const renderAssetCard = (item: AssetCompletionManifestItem) => {
    const isFrontAmbiguous = item.group === 'turnaround' && item.slotKey === 'front';
    const isEyeNormalizable =
      item.group === 'sprites' &&
      (item.slotKey === 'left_eye' || item.slotKey === 'right_eye') &&
      item.canNormalizeIris &&
      !item.irisNormalizedByUser;

    return (
      <div
        key={item.assetId}
        className="bg-white border border-[#102C3A]/12 rounded-xl p-4 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-xs font-bold text-[#102C3A] truncate">
              {item.exportFileName}
            </div>
            <div className="text-[11px] text-[#536C79] truncate">{item.anatomicalRegionTr}</div>
          </div>
          <span
            className={`font-mono text-[10px] font-bold shrink-0 text-right ${approvalStatusColor(
              item.approvalStatus
            )}`}
          >
            {item.approvalStatus}
          </span>
        </div>

        <div className="h-[156px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
          {item.previewUrl ? (
            <img
              src={item.previewUrl}
              alt={item.exportFileName}
              referrerPolicy="no-referrer"
              style={{ imageRendering: item.width <= 160 ? 'pixelated' : 'auto' }}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div className="text-center space-y-1 px-2">
              <div className="font-mono text-xs font-bold text-[#DC2626]">MISSING</div>
              <div className="text-[11px] text-[#536C79]">{item.missingReason}</div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] font-mono bg-[#F8FAFB] border border-[#102C3A]/10 rounded-lg p-2.5">
          <span className="text-[#536C79]">Çözünürlük:</span>
          <span className="text-[#102C3A] tabular-nums">{item.currentResolution} px</span>
          <span className="text-[#536C79]">Şeffaflık:</span>
          <span className="text-[#167D83] tabular-nums">%{item.alphaPercentage}</span>
          <span className="text-[#536C79]">Sınıf:</span>
          <span className="text-[#102C3A] truncate">{item.classification}</span>
          <span className="text-[#536C79]">Kimlik:</span>
          <span
            className={
              item.identityStatus === 'ALIGNED'
                ? 'text-[#16A34A] font-bold'
                : item.identityStatus === 'CONFLICTED'
                ? 'text-[#DC2626] font-bold'
                : 'text-[#D97706] font-bold'
            }
          >
            {item.identityStatus}
          </span>
          {item.rigReadinessFlag ? (
            <>
              <span className="text-[#536C79]">Rig Durumu:</span>
              <span className="text-[#D97706] font-bold truncate">{item.rigReadinessFlag}</span>
            </>
          ) : null}
          <span className="text-[#536C79]">Kullanıcı Onayı:</span>
          <span
            className={
              item.userConfirmedFinal ? 'text-[#16A34A] font-bold' : 'text-[#536C79]'
            }
          >
            {item.userConfirmedFinal ? 'NİHAİ ONAYLI' : 'Bekliyor'}
          </span>
          <span className="text-[#536C79]">Üretim:</span>
          <span className="text-[#D97706] font-bold">HAYIR (Ref)</span>
        </div>

        <div className="text-[11px] text-[#536C79] space-y-1">
          <div>{item.artifactStatusTr}</div>
          <div className="text-[#102C3A]">{item.anatomicalIntegrityTr}</div>
          {item.missingSubSegments && item.missingSubSegments.length > 0 ? (
            <div className="font-mono text-[10px] text-[#DC2626]">
              Eksik Segmentler: {item.missingSubSegments.join(', ')}
            </div>
          ) : null}
        </div>

        {isEyeNormalizable ? (
          <button
            type="button"
            disabled={running}
            onClick={() =>
              void handleNormalizeEyeIris(item.slotKey as 'left_eye' | 'right_eye')
            }
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#3B2112] text-white text-[11px] font-semibold hover:bg-[#52301C] disabled:opacity-40 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>İrisi Koyu Kahveye Normalleştir (Onaylı)</span>
          </button>
        ) : null}

        {item.availability !== 'MISSING' ? (
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#102C3A]/10 mt-auto">
            <div className="flex flex-wrap gap-1">
              {!isFrontAmbiguous ? (
                <button
                  type="button"
                  onClick={() =>
                    item.approvalStatus === 'APPROVED_REFERENCE'
                      ? handleToggleFinalConfirm(item.assetId)
                      : handleSetItemApproval(item.assetId, 'APPROVED_REFERENCE', true)
                  }
                  className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    item.userConfirmedFinal
                      ? 'bg-[#16A34A] text-white border-[#16A34A]'
                      : item.approvalStatus === 'APPROVED_REFERENCE'
                      ? 'bg-[#16A34A]/12 text-[#16A34A] border-[#16A34A]'
                      : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  {item.userConfirmedFinal
                    ? 'Nihai Onaylı'
                    : item.approvalStatus === 'APPROVED_REFERENCE'
                    ? 'Nihai Onay Ver'
                    : 'Onayla (Ref)'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  handleSetItemApproval(
                    item.assetId,
                    item.group === 'expressions'
                      ? 'EXPRESSION_AMBIGUOUS'
                      : isFrontAmbiguous
                      ? 'ANGLE_AMBIGUOUS'
                      : 'AMBIGUOUS',
                    false
                  )
                }
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                  item.approvalStatus === 'AMBIGUOUS' ||
                  item.approvalStatus === 'EXPRESSION_AMBIGUOUS' ||
                  item.approvalStatus === 'ANGLE_AMBIGUOUS'
                    ? 'bg-[#D97706] text-white border-[#D97706]'
                    : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                }`}
              >
                Belirsiz
              </button>
              <button
                type="button"
                onClick={() => handleSetItemApproval(item.assetId, 'REJECTED', false)}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                  item.approvalStatus === 'REJECTED'
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                }`}
              >
                Reddet
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleDownloadItemPng(item)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#102C3A]/15 bg-[#F8FAFB] text-[11px] font-semibold text-[#102C3A] cursor-pointer"
              title="Düzenlenmiş PNG İndir"
            >
              <Download className="w-3 h-3" />
              <span>PNG</span>
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  const summary = completion?.summary;
  const masterItems = completion?.items.filter((i) => i.group === 'master') ?? [];
  const turnaroundItems = completion?.items.filter((i) => i.group === 'turnaround') ?? [];
  const expressionItems = completion?.items.filter((i) => i.group === 'expressions') ?? [];
  const spriteItems = completion?.items.filter((i) => i.group === 'sprites') ?? [];
  const missingItems =
    completion?.items.filter(
      (i) => i.availability === 'MISSING' || i.approvalStatus === 'MISSING'
    ) ?? [];
  const missingSubSegmentRows =
    completion?.items
      .filter((i) => (i.missingSubSegments?.length ?? 0) > 0)
      .flatMap((i) =>
        (i.missingSubSegments ?? []).map((seg) => ({
          id: `${i.assetId}::${seg}`,
          parentFile: i.exportFileName,
          segmentKey: seg,
          reasonTr: `${i.slotKey}.png tek parça / birleşik çizildiği için eksik eklem/anatomik alt segment (${seg}) yapay olarak üretilmedi.`,
        }))
      ) ?? [];

  return (
    <div className="space-y-6">
      {/* Header & V1.0.2.4 Final Visual Quality Gate Telemetry */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#536C79]">
              <span className="font-semibold text-[#167D83]">VetShort Lab V1.0.2.4</span>
              <span aria-hidden="true">·</span>
              <span>Final Visual Quality Gate &amp; Asset Correction</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#102C3A]">38 Hedef Varlık</span>
            </div>
            <h2 className="text-xl font-bold text-[#102C3A]">
              Nihai Görsel Kalite Kapısı &amp; Düzeltme Çalışma Alanı (LAB_DOG_02)
            </h2>
            <p className="text-xs text-[#536C79] max-w-3xl">
              Turkuaz zemin gölgeleri ve kapalı cepler temizlenir; semantik olarak yetersiz ifadeler (<span className="font-mono">EXPRESSION_AMBIGUOUS</span>), hatalı ön açı (<span className="font-mono">ANGLE_AMBIGUOUS</span>), kulaklı kafa (<span className="font-mono">HEAD_NOT_RIG_READY</span>) ve tek parça bacaklar (<span className="font-mono">SINGLE_PIECE_NOT_RIG_READY</span>) dürüstçe işaretlenir. Göz irisi renk düzeltmesi yalnızca kullanıcı açık onayıyla uygulanır.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRunPipeline()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{completion ? 'V1.0.2.4 Temizliği Yenile' : 'V1.0.2.4 Kalite Kapısını Çalıştır'}</span>
            </button>
            <button
              type="button"
              onClick={() => void onSaveToDb(state)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5 text-[#167D83]" />
              <span>Onayları Kaydet</span>
            </button>
            <button
              type="button"
              disabled={!completion}
              onClick={() => void handleExportV1024Zip()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>V1.0.2.4 ZIP Dışa Aktar</span>
            </button>
          </div>
        </div>

        {/* 8-Column Numeric Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 pt-3 border-t border-[#102C3A]/10 text-xs">
          {[
            { label: 'Toplam Hedef', val: summary?.totalTargetAssets ?? 38, color: 'text-[#102C3A]' },
            { label: 'Ayrıştırılan', val: summary?.extractedCount ?? 0, color: 'text-[#167D83]' },
            { label: 'Temizlenen', val: summary?.cleanedCount ?? 0, color: 'text-[#167D83]' },
            { label: 'Ref Onaylı', val: summary?.approvedReferenceCount ?? 0, color: 'text-[#16A34A]' },
            { label: 'Temizlik Gereken', val: summary?.needsCleanupCount ?? 0, color: 'text-[#D97706]' },
            { label: 'Belirsiz / Rig Blok', val: (summary?.ambiguousCount ?? 0) + (summary?.rigBlockedCount ?? 0), color: 'text-[#D97706]' },
            { label: 'Eksik (MISSING)', val: summary?.missingCount ?? 0, color: 'text-[#DC2626]' },
            { label: 'Üretime Hazır', val: summary?.productionReadyCount ?? 0, color: 'text-[#991B1B]' },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5"
            >
              <div className="text-[10px] text-[#536C79] truncate">{m.label}</div>
              <div className={`text-lg font-mono font-bold tabular-nums mt-0.5 ${m.color}`}>
                {m.val}
              </div>
            </div>
          ))}
        </div>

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

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'master' as ApprovalSubTab, label: 'Master Character (1)', icon: Eye },
          { id: 'turnaround' as ApprovalSubTab, label: 'Four-Angle Turnaround (4)', icon: UserCheck },
          { id: 'expressions' as ApprovalSubTab, label: 'Facial Expressions (12)', icon: Smile },
          { id: 'sprites' as ApprovalSubTab, label: 'Anatomical Sprites (21)', icon: Layers },
          { id: 'conflicts' as ApprovalSubTab, label: 'Identity Conflicts (5)', icon: ShieldAlert },
          {
            id: 'missing' as ApprovalSubTab,
            label: `Missing Assets (${missingItems.length} + ${missingSubSegmentRows.length} Alt)`,
            icon: FileWarning,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#102C3A] text-white border-[#102C3A]'
                  : 'bg-white text-[#102C3A] border-[#102C3A]/15 hover:border-[#167D83]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {!completion ? (
        <div className="bg-white border border-[#102C3A]/12 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-bold text-[#102C3A]">
            V1.0.2.4 Kalite Kapısı Paketi Henüz Oluşturulmadı
          </div>
          <p className="text-xs text-[#536C79] max-w-xl mx-auto">
            IndexedDB içindeki 5 orijinal kaynak kullanılarak turkuaz zemin gölgeleri ve kapalı ceplerin temizlenmesi ile 38 varlığın kalite denetimini başlatmak için tıklayın.
          </p>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunPipeline()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>V1.0.2.4 Kalite Kapısını Çalıştır</span>
          </button>
        </div>
      ) : (
        <>
          {/* MASTER CHARACTER */}
          {subTab === 'master' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {masterItems.map(renderAssetCard)}
              <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3 text-xs">
                <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#167D83]" />
                  <span>V1.0.2.4 Master Character Düzeltme Raporu</span>
                </div>
                <ul className="space-y-1.5 text-[#536C79] list-disc pl-4">
                  <li>Orijinal <span className="font-mono">reference/master_crop.png</span> değiştirilmeden korundu.</li>
                  <li>Sağ kenardaki komşu köpek kesiti (x=129..143), alt turkuaz zemin gölgesi (y=158..165) ve kapalı arka plan cepleri temizlendi.</li>
                  <li>Beyaz alın şeridi, krem bacaklar, koyu kontur (#1E130D), mavi tasma ve altın madalyon tamamen korundu.</li>
                  <li>Doğal çözünürlük <span className="font-mono font-bold text-[#102C3A]">143×166 px</span> ve <span className="font-mono font-bold text-[#167D83]">CLEANED_REFERENCE</span> sınıfında tutulur (<span className="font-mono">productionReady=false</span>).</li>
                </ul>
              </div>
            </div>
          )}

          {/* FOUR-ANGLE TURNAROUND */}
          {subTab === 'turnaround' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2 text-xs">
                <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  <span>Programatik Turnaround Açı &amp; Zemin Gölgesi Denetimi</span>
                </div>
                <p className="text-[#536C79]">
                  {completion.turnaroundAudit?.verdictTr ??
                    'front.png ile three_quarter.png aynı sağa dönük 3/4 açı özelliği gösterdiği için front.png ANGLE_AMBIGUOUS işaretlendi.'}
                </p>
                <p className="text-[#536C79]">
                  <span className="font-mono font-semibold text-[#102C3A]">side.png</span> dahil 4 açının tamamındaki alt turkuaz zemin gölgeleri ve kapalı cepler temizlendi; <span className="font-mono font-semibold text-[#DC2626]">back.png</span> kürk lekesi çelişkisi (<span className="font-mono">CONFLICTED</span>) yapay çizim olmadan korundu.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {turnaroundItems.map(renderAssetCard)}
              </div>
            </div>
          )}

          {/* FACIAL EXPRESSIONS */}
          {subTab === 'expressions' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-1.5 text-xs">
                <div className="font-bold text-[#102C3A]">
                  12 Yüz İfadesi Semantik Kalite Kapısı (İlk Değerlendirme)
                </div>
                <p className="text-[#536C79]">
                  <span className="font-mono font-semibold text-[#16A34A]">neutral, happy, sleepy, relaxed</span> başlangıç referans değerlendirmesiyle <span className="font-mono">APPROVED_REFERENCE</span> işaretlenmiştir (nihai kullanıcı onayı kart üzerinden verilebilir). <span className="font-mono font-semibold text-[#D97706]">curious, worried</span> için <span className="font-mono">NEEDS_CLEANUP</span>; <span className="font-mono font-semibold text-[#D97706]">surprised, excited, sad, scared, angry, pain</span> için <span className="font-mono">EXPRESSION_AMBIGUOUS</span> uygulanmıştır.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {expressionItems.map(renderAssetCard)}
              </div>
            </div>
          )}

          {/* ANATOMICAL SPRITES */}
          {subTab === 'sprites' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-1.5 text-xs">
                <div className="font-bold text-[#102C3A]">
                  Anatomik Sprite Düzeltme &amp; Rig Uyumluluk Kapısı
                </div>
                <ul className="text-[#536C79] list-disc pl-4 space-y-1">
                  <li><span className="font-mono font-semibold text-[#102C3A]">left_eye / right_eye:</span> Varsayılan yeşil iris <span className="font-mono">CONFLICTED</span> kalır; yukarıdaki kart butonundan kullanıcı açık onayıyla siyah göz bebeği ve beyaz parlaklık korunarak koyu kahveye (<span className="font-mono">#3B2112</span>) dönüştürülebilir.</li>
                  <li><span className="font-mono font-semibold text-[#102C3A]">collar.png / pendant.png:</span> Tasma dikdörtgen arka planı ve iç halka turkuaz cebi temizlendi; mavi tasma ve altın madalyon 5 satır ortak kontur paylaştığı için <span className="font-mono">pendant.png</span> kayıp yaratmamak adına <span className="font-mono text-[#DC2626]">MISSING</span> bırakıldı.</li>
                  <li><span className="font-mono font-semibold text-[#102C3A]">head.png:</span> Kulaklar kafaya kaynamış olduğu için çift kulak çakışma riski nedeniyle <span className="font-mono">HEAD_NOT_RIG_READY</span> işaretlendi.</li>
                  <li><span className="font-mono font-semibold text-[#102C3A]">4 Bacak Parçası:</span> Tek parça çizim oldukları için <span className="font-mono">SINGLE_PIECE_NOT_RIG_READY</span> işaretlendi ve 8 eksik üst/alt bacak segmenti <span className="font-mono">MISSING</span> raporlandı.</li>
                  <li><span className="font-mono font-semibold text-[#102C3A]">torso.png &amp; muzzle.png:</span> Gövdede göğüs/pelvis soketleri eksik; somakta burun ile filtrum ortak konturlu olduğu için <span className="font-mono">nose.png</span> <span className="font-mono text-[#DC2626]">MISSING</span> bırakıldı.</li>
                </ul>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {spriteItems.map(renderAssetCard)}
              </div>
            </div>
          )}

          {/* IDENTITY CONFLICTS */}
          {subTab === 'conflicts' && (
            <div className="space-y-3">
              {state.conflicts.map((conflict) => (
                <div
                  key={conflict.id}
                  className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#102C3A]">
                        {conflict.conflictingAttributeTr}
                      </div>
                      <div className="font-mono text-[11px] text-[#167D83]">
                        {conflict.affectedAsset} ↔ {conflict.primaryReference}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        conflict.userApprovalStatus === 'CONFLICTED'
                          ? 'text-[#DC2626]'
                          : 'text-[#16A34A]'
                      }`}
                    >
                      {conflict.userApprovalStatus}
                    </span>
                  </div>
                  <p className="text-[#536C79]">{conflict.detailTr}</p>
                  <div className="text-[11px] text-[#102C3A]">
                    <strong>Standart:</strong> {conflict.recommendedStandardTr}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#102C3A]/10">
                    <span className="font-mono text-[11px] text-[#536C79]">
                      Üretim Kilidi: {conflict.blocksProduction ? 'BLOCKED' : 'Teknik Temizlik Onaylı'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateConflict(conflict.id, 'CONFLICTED')}
                        className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                          conflict.userApprovalStatus === 'CONFLICTED'
                            ? 'bg-[#DC2626] text-white border-[#DC2626]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        CONFLICTED
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateConflict(conflict.id, 'RESOLVED')}
                        className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                          conflict.userApprovalStatus === 'RESOLVED'
                            ? 'bg-[#16A34A] text-white border-[#16A34A]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        RESOLVED
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateConflict(conflict.id, 'USER_APPROVED_OVERRIDE')}
                        className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                          conflict.userApprovalStatus === 'USER_APPROVED_OVERRIDE'
                            ? 'bg-[#D97706] text-white border-[#D97706]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        İstisna Onayla
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* MISSING ASSETS + MISSING RIG SUB-SEGMENTS */}
          {subTab === 'missing' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB]">
                  <h3 className="text-sm font-bold text-[#102C3A]">
                    Eksik Ana Anatomik Varlıklar ({missingItems.length})
                  </h3>
                  <p className="text-xs text-[#536C79]">
                    Kaynak görsellerde bağımsız olmayan veya ortak konturu bozmadan ayrılamayan parçalar yapay olarak üretilmeden <span className="font-mono font-bold text-[#DC2626]">MISSING</span> tutulur.
                  </p>
                </div>
                <div className="divide-y divide-[#102C3A]/8">
                  {missingItems.map((m) => (
                    <div
                      key={m.assetId}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="font-mono font-bold text-[#102C3A]">
                          {m.exportFileName} · {m.anatomicalRegionTr}
                        </div>
                        <div className="text-[#536C79]">{m.missingReason}</div>
                      </div>
                      <span className="font-mono font-bold text-[#DC2626] shrink-0">MISSING</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB]">
                  <h3 className="text-sm font-bold text-[#102C3A]">
                    Eksik Rig Eklem &amp; Bacak Alt Segmentleri ({missingSubSegmentRows.length})
                  </h3>
                  <p className="text-xs text-[#536C79]">
                    Tek parça bacaklar ve birleşik gövde için çok eklemli rig’de gereken ancak kaynakta olmayan alt segmentler:
                  </p>
                </div>
                <div className="divide-y divide-[#102C3A]/8">
                  {missingSubSegmentRows.map((row) => (
                    <div
                      key={row.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="font-mono font-bold text-[#102C3A]">
                          {row.segmentKey} <span className="text-[#536C79] font-normal">({row.parentFile})</span>
                        </div>
                        <div className="text-[#536C79]">{row.reasonTr}</div>
                      </div>
                      <span className="font-mono font-bold text-[#DC2626] shrink-0">MISSING</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
