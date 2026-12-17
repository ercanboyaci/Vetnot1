import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { generateLibraryCharacterSvg } from '../characters/characterLibrary.ts';
import { canonicalJsonStringify } from '../director/canonicalJson.ts';
import { evaluateMasterTimelineAtTime } from '../director/timelineEngine.ts';
import { generatePortraitEnvironmentSvg } from '../environments/sceneEnvironments.ts';
import { generateRiggedCatSvg } from '../rig/catRigEngine.ts';
import type {
  CharacterPackageV13,
  Dog02PackageState,
  FacialExpressionId,
  MasterTimelineJson,
} from '../shared/studioTypes.ts';
import { SvgAssetView } from './SvgAssetView.tsx';

interface MasterTimelineViewProps {
  timeline: MasterTimelineJson;
  lockedLabCatV13?: CharacterPackageV13 | null;
  dog02Package?: Dog02PackageState | null;
  onDownloadMasterJson: () => void;
  onNavigateTab: (tabId: 'storyboard' | 'kalite-kontrol') => void;
}

function resolveLockedCatImageUrl(
  pkg: CharacterPackageV13,
  expression: FacialExpressionId
): string {
  const matchedExpr = pkg.expressions.find(
    (e) => e.mappedExpressionId === expression
  );
  if (matchedExpr && expression !== 'neutral') {
    return matchedExpr.imageUrl;
  }
  return pkg.views.three_quarter?.imageUrl ?? pkg.views.side.imageUrl;
}

function resolveApprovedDog02ImageUrl(
  pkg: Dog02PackageState | null | undefined,
  expression: FacialExpressionId
): string | null {
  if (!pkg || !pkg.userApprovedForProduction) return null;
  if ((pkg.conflicts ?? []).some((c) => c.userApprovalStatus === 'CONFLICTED')) {
    return null;
  }
  const exprSlot = pkg.expressions[expression];
  if (
    exprSlot?.imageUrl &&
    exprSlot.qualityStatus === 'PASS' &&
    exprSlot.approvalStatus === 'APPROVED'
  ) {
    return exprSlot.imageUrl;
  }
  const threeQ = pkg.views.three_quarter;
  if (threeQ?.imageUrl && threeQ.qualityStatus === 'PASS' && threeQ.approvalStatus === 'APPROVED') {
    return threeQ.imageUrl;
  }
  const master = pkg.views.master;
  if (master?.imageUrl && master.qualityStatus === 'PASS' && master.approvalStatus === 'APPROVED') {
    return master.imageUrl;
  }
  return null;
}

export function MasterTimelineView({
  timeline,
  lockedLabCatV13,
  dog02Package,
  onDownloadMasterJson,
  onNavigateTab,
}: MasterTimelineViewProps) {
  const [playheadSec, setPlayheadSec] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showJsonPanel, setShowJsonPanel] = useState(true);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  const totalDuration = timeline.timelineSummary.totalDurationSec;

  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTickRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current !== null) {
        const dt = (now - lastTickRef.current) / 1000;
        setPlayheadSec((prev) => {
          const next = prev + dt;
          return next >= totalDuration ? 0 : next;
        });
      }
      lastTickRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, totalDuration]);

  const frameEval = useMemo(
    () => evaluateMasterTimelineAtTime(timeline, playheadSec),
    [timeline, playheadSec]
  );

  const activeScene = frameEval.scene;

  const envSvg = useMemo(
    () => generatePortraitEnvironmentSvg(activeScene.environment, activeScene.props),
    [activeScene.environment, activeScene.props]
  );

  const primaryCharacterSvg = useMemo(() => {
    if (frameEval.primaryCatRig) {
      return generateRiggedCatSvg(frameEval.primaryCatRig, {
        showSkeleton: false,
      });
    }
    return generateLibraryCharacterSvg(activeScene.characterId, {
      expression: activeScene.expression,
    });
  }, [frameEval.primaryCatRig, activeScene.characterId, activeScene.expression]);

  const secondaryCharacterSvg = useMemo(() => {
    if (!activeScene.secondaryCharacterId) return null;
    if (frameEval.secondaryCatRig) {
      return generateRiggedCatSvg(frameEval.secondaryCatRig, {
        showSkeleton: false,
      });
    }
    return generateLibraryCharacterSvg(activeScene.secondaryCharacterId, {
      expression: activeScene.secondaryExpression ?? 'neutral',
    });
  }, [
    activeScene.secondaryCharacterId,
    activeScene.secondaryExpression,
    frameEval.secondaryCatRig,
  ]);

  const canonicalMasterJson = useMemo(
    () => canonicalJsonStringify(timeline, true),
    [timeline]
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(canonicalMasterJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Aşama 1 · JSON Master Timeline & Çalışan 9:16 Önizleme · Tam Video Render Henüz Kapalı (Aşama 2 Bekliyor)
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Master Zaman Çizelgesi ve 9:16 Sahne Önizleme
          </h1>
          <p className="text-sm text-[#536C79] max-w-3xl">
            {timeline.directorPlan.titleTr} — 30 FPS deterministik kare değerlendirmesi, gerçek zamanlı kamera hareketi, bağlı 2D karakter animasyonu ve altyazı senkronizasyonu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('storyboard')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            Sahneleri Düzenle
          </button>
          <button
            type="button"
            onClick={onDownloadMasterJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Master Timeline JSON İndir
          </button>
        </div>
      </div>

      {/* Main Split: 9:16 Stage Preview + Multi-Track Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 9:16 Live Preview Player */}
        <div className="xl:col-span-4 bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#102C3A]">
              Canlı 9:16 Önizleme (Render Yok)
            </span>
            <span className="font-mono tabular-nums text-[#167D83] font-semibold">
              {playheadSec.toFixed(2)} / {totalDuration.toFixed(2)} sn
            </span>
          </div>

          <div className="relative mx-auto w-full max-w-[295px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#102C3A]/20 bg-[#F5EFE3] shadow-sm">
            {/* Camera transform layer */}
            <div
              className="absolute inset-0 origin-center transition-none"
              style={{
                transform: `scale(${frameEval.cameraZoom.toFixed(4)}) translate(${frameEval.cameraPanX.toFixed(1)}px, ${frameEval.cameraPanY.toFixed(1)}px)`,
              }}
            >
              <SvgAssetView
                svgContent={envSvg}
                alt={activeScene.environment}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {secondaryCharacterSvg && activeScene.secondaryPosition ? (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: `${activeScene.secondaryPosition.xNorm * 100}%`,
                    top: `${activeScene.secondaryPosition.yNorm * 100}%`,
                    width: `${46 * activeScene.secondaryPosition.scale}%`,
                    transform: `translate(-50%, -65%) scaleX(${activeScene.secondaryPosition.flipX ? -1 : 1})`,
                  }}
                >
                  {activeScene.secondaryCharacterId === 'LAB_CAT_01' &&
                  lockedLabCatV13?.identityLocked ? (
                    <img
                      src={resolveLockedCatImageUrl(
                        lockedLabCatV13,
                        activeScene.secondaryExpression ?? 'neutral'
                      )}
                      alt="LAB_CAT_01 V1.3 Kimlik Kilitli"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto drop-shadow-md"
                    />
                  ) : activeScene.secondaryCharacterId === 'LAB_DOG_02' &&
                    resolveApprovedDog02ImageUrl(
                      dog02Package,
                      activeScene.secondaryExpression ?? 'neutral'
                    ) ? (
                    <img
                      src={
                        resolveApprovedDog02ImageUrl(
                          dog02Package,
                          activeScene.secondaryExpression ?? 'neutral'
                        )!
                      }
                      alt="LAB_DOG_02 V1.0.2 Onaylı"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto drop-shadow-md"
                    />
                  ) : (
                    <SvgAssetView
                      svgContent={secondaryCharacterSvg}
                      alt={activeScene.secondaryCharacterId ?? 'İkincil Karakter'}
                      className="w-full h-auto"
                    />
                  )}
                </div>
              ) : null}

              <div
                className="absolute pointer-events-none"
                style={{
                  left: `${activeScene.characterPosition.xNorm * 100}%`,
                  top: `${activeScene.characterPosition.yNorm * 100}%`,
                  width: `${56 * activeScene.characterPosition.scale}%`,
                  transform: `translate(-50%, -65%) scaleX(${activeScene.characterPosition.flipX ? -1 : 1}) scaleY(${
                    1 + Math.sin(playheadSec * 2.5) * 0.015
                  })`,
                }}
              >
                {activeScene.characterId === 'LAB_CAT_01' &&
                lockedLabCatV13?.identityLocked ? (
                  <img
                    src={resolveLockedCatImageUrl(
                      lockedLabCatV13,
                      activeScene.expression
                    )}
                    alt="LAB_CAT_01 V1.3 Kimlik Kilitli"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto drop-shadow-md"
                  />
                ) : activeScene.characterId === 'LAB_DOG_02' &&
                  resolveApprovedDog02ImageUrl(
                    dog02Package,
                    activeScene.expression
                  ) ? (
                  <img
                    src={
                      resolveApprovedDog02ImageUrl(
                        dog02Package,
                        activeScene.expression
                      )!
                    }
                    alt="LAB_DOG_02 V1.0.2 Onaylı"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto drop-shadow-md"
                  />
                ) : (
                  <SvgAssetView
                    svgContent={primaryCharacterSvg}
                    alt={activeScene.characterId}
                    className="w-full h-auto"
                  />
                )}
              </div>
            </div>

            {/* Top Stage Readout */}
            <div className="absolute top-3 inset-x-3 flex items-center justify-between text-[10px] font-mono bg-[#102C3A]/75 text-white px-2.5 py-1 rounded-md">
              <span>S0{activeScene.sceneNumber} · {activeScene.camera.shotType}</span>
              <span className="tabular-nums">
                Kare {String(frameEval.frameIndex30Fps).padStart(3, '0')}/{timeline.timelineSummary.totalFrames30Fps}
              </span>
            </div>

            {/* Cover Banner (Scene 1 Hook) */}
            {activeScene.coverTextTr ? (
              <div className="absolute top-12 inset-x-4 bg-[#102C3A]/90 border border-[#F6D77A]/50 text-[#F6D77A] text-center text-xs font-bold px-3 py-2 rounded-lg tracking-wide">
                {activeScene.coverTextTr}
              </div>
            ) : null}

            {/* Active SFX Trigger Indicator */}
            {frameEval.activeSfxCues.length > 0 ? (
              <div className="absolute bottom-24 left-3 right-3 flex justify-center">
                <span className="inline-flex items-center gap-1.5 bg-[#167D83]/92 text-white text-[10px] font-medium px-2.5 py-1 rounded-md">
                  <Volume2 className="w-3 h-3" />
                  SFX: {frameEval.activeSfxCues[0].cueTr}
                </span>
              </div>
            ) : null}

            {/* Kinetic Subtitles */}
            {frameEval.activeSubtitle ? (
              <div className="absolute bottom-7 inset-x-4 text-center">
                <div className="inline-block bg-[#102C3A]/88 text-white text-sm font-bold px-3 py-1.5 rounded-lg leading-snug">
                  {frameEval.activeSubtitle.textTr.split(' ').map((word, idx) => {
                    const isHi = frameEval.activeSubtitle?.highlightWords.some((hw) =>
                      word.toLowerCase().includes(hw.toLowerCase().replace(/[!?.,]/g, ''))
                    );
                    return (
                      <span
                        key={`${word}_${idx}`}
                        className={isHi ? 'text-[#F6D77A] mr-1' : 'text-white mr-1'}
                      >
                        {word}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* Transport Controls */}
          <div className="space-y-2.5 pt-2 border-t border-[#102C3A]/10">
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.round(totalDuration * 30) - 1)}
              value={frameEval.frameIndex30Fps}
              onChange={(e) => {
                setPlaying(false);
                setPlayheadSec(Number(e.target.value) / 30);
              }}
              aria-label="Master Timeline Kare Kaydırıcısı"
              className="w-full accent-[#167D83]"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Duraklat' : 'Oynat'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPlayheadSec((t) => Math.max(0, t - 1 / 30));
                  }}
                  title="-1 Kare (30 FPS)"
                  className="p-1.5 rounded-lg border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPlayheadSec((t) => Math.min(totalDuration - 0.03, t + 1 / 30));
                  }}
                  title="+1 Kare (30 FPS)"
                  className="p-1.5 rounded-lg border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPlayheadSec(0);
                  }}
                  title="Başa Sar"
                  className="p-1.5 rounded-lg border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[11px] font-mono text-[#536C79]">
                Zoom: ×{frameEval.cameraZoom.toFixed(2)}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 text-[11px] text-[#536C79]">
              <strong className="text-[#102C3A]">Aktif VO:</strong> “{activeScene.voiceover.textTr}”
            </div>
          </div>
        </div>

        {/* Multi-Track Master Timeline & Canonical JSON */}
        <div className="xl:col-span-8 space-y-5">
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A]">
                  Çok Kanallı Master Zaman Çizelgesi ({totalDuration.toFixed(1)} sn · {timeline.timelineSummary.totalFrames30Fps} kare)
                </h2>
                <p className="text-xs text-[#536C79]">
                  İstediğiniz sahne bloğuna tıklayarak oynatma imlecini o sahnenin başına atlatabilirsiniz.
                </p>
              </div>
              <span className="text-xs font-mono text-[#167D83]">
                Digest: #{timeline.timelineSummary.timelineDigest}
              </span>
            </div>

            {/* Track Rows */}
            <div className="space-y-3">
              {/* Track 1: Scenes */}
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#536C79]">
                  01 · Sahne Akışı & Onay Kilidi
                </div>
                <div className="flex w-full h-12 rounded-lg overflow-hidden border border-[#102C3A]/15 bg-[#F8FAFB]">
                  {timeline.scenes.map((scene) => {
                    const widthPct = (scene.durationSec / totalDuration) * 100;
                    const isCurrent = scene.sceneId === activeScene.sceneId;
                    return (
                      <button
                        key={scene.sceneId}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setPlayheadSec(scene.startSec + 0.05);
                        }}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full px-2 py-1 text-left border-r border-[#102C3A]/15 last:border-r-0 transition-colors cursor-pointer overflow-hidden ${
                          isCurrent
                            ? 'bg-[#167D83] text-white'
                            : scene.approved
                            ? 'bg-[#167D83]/15 text-[#102C3A] hover:bg-[#167D83]/25'
                            : 'bg-[#F5EFE3] text-[#102C3A] hover:bg-[#EBA65A]/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                          <span>S0{scene.sceneNumber}</span>
                          {scene.approved ? <Lock className="w-2.5 h-2.5" /> : null}
                        </div>
                        <div className="text-[10px] truncate font-medium">
                          {scene.durationSec.toFixed(1)}s · {scene.narrativeBeat}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Track 2: Characters & Motion */}
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#536C79]">
                  02 · Karakter & Hareket (Premium 2D Kütüphane)
                </div>
                <div className="flex w-full h-9 rounded-lg overflow-hidden border border-[#102C3A]/12 bg-white">
                  {timeline.scenes.map((scene) => {
                    const widthPct = (scene.durationSec / totalDuration) * 100;
                    return (
                      <div
                        key={`char_${scene.sceneId}`}
                        style={{ width: `${widthPct}%` }}
                        className="h-full px-2 flex flex-col justify-center border-r border-[#102C3A]/10 last:border-r-0 text-[10px] overflow-hidden"
                      >
                        <span className="font-mono font-semibold text-[#102C3A] truncate">
                          {scene.characterId}
                        </span>
                        <span className="text-[#536C79] truncate">
                          {scene.motion} · {scene.expression}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Track 3: Camera */}
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#536C79]">
                  03 · Kamera Çekimi & Zoom
                </div>
                <div className="flex w-full h-8 rounded-lg overflow-hidden border border-[#102C3A]/12 bg-[#F8FAFB]">
                  {timeline.scenes.map((scene) => {
                    const widthPct = (scene.durationSec / totalDuration) * 100;
                    return (
                      <div
                        key={`cam_${scene.sceneId}`}
                        style={{ width: `${widthPct}%` }}
                        className="h-full px-2 flex items-center justify-between border-r border-[#102C3A]/10 last:border-r-0 text-[10px] font-mono text-[#536C79] overflow-hidden"
                      >
                        <span className="truncate text-[#102C3A]">{scene.camera.shotType}</span>
                        <span className="hidden sm:inline">{scene.camera.movement}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Track 4: Subtitles & VO */}
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#536C79]">
                  04 · Seslendirme (VO) & Altyazı Senkronizasyonu
                </div>
                <div className="flex w-full h-8 rounded-lg overflow-hidden border border-[#102C3A]/12 bg-white">
                  {timeline.scenes.map((scene) => {
                    const widthPct = (scene.durationSec / totalDuration) * 100;
                    return (
                      <div
                        key={`vo_${scene.sceneId}`}
                        style={{ width: `${widthPct}%` }}
                        className="h-full px-2 flex items-center border-r border-[#102C3A]/10 last:border-r-0 text-[10px] text-[#102C3A] overflow-hidden"
                      >
                        <span className="truncate">{scene.voiceover.textTr}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Track 5: SFX */}
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#536C79]">
                  05 · Ses Efektleri (SFX / Foley)
                </div>
                <div className="flex w-full h-8 rounded-lg overflow-hidden border border-[#102C3A]/12 bg-[#F8FAFB]">
                  {timeline.scenes.map((scene) => {
                    const widthPct = (scene.durationSec / totalDuration) * 100;
                    return (
                      <div
                        key={`sfx_${scene.sceneId}`}
                        style={{ width: `${widthPct}%` }}
                        className="h-full px-2 flex items-center border-r border-[#102C3A]/10 last:border-r-0 text-[10px] text-[#167D83] overflow-hidden"
                      >
                        <span className="truncate">{scene.sfx[0]?.cueTr ?? '—'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#102C3A]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#536C79]">
              <span>
                Render Motoru Durumu:{' '}
                <strong className="text-[#102C3A]">
                  1080×1920 · 30 FPS · H.264/AAC (Tam MP4 Render Aşama 2 Onayı Bekliyor)
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('kalite-kontrol')}
                className="font-semibold text-[#167D83] hover:underline cursor-pointer"
              >
                Kalite Kontrol Sonuçlarına Git
              </button>
            </div>
          </div>

          {/* Canonical JSON Master Timeline Output */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#102C3A]">
                JSON Master Timeline Çıktısı ({timeline.schemaVersion})
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                      Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      JSON Kopyala
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowJsonPanel((s) => !s)}
                  className="text-[11px] font-semibold text-[#167D83] hover:underline cursor-pointer"
                >
                  {showJsonPanel ? 'Gizle' : 'Göster'}
                </button>
              </div>
            </div>
            {showJsonPanel ? (
              <pre className="p-4 bg-[#102C3A] text-[#F5EFE3] text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[380px]">
                {canonicalMasterJson}
              </pre>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
