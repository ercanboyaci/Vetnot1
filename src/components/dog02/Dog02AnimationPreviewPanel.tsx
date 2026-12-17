import { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  Anchor,
  CheckCircle2,
  Eye,
  Layers,
  Lock,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sliders,
} from 'lucide-react';
import { DOG02_EXPRESSION_SLOTS } from '../../characters/dog02/dog02PackageStore.ts';
import {
  PixiDog02RigStage,
  runDog02AnimationVerificationTest,
  type Dog02CanineFrameEval,
  type Dog02PreviewControlsState,
} from '../../rig/dog02/pixiDog02RigStage.tsx';
import type {
  Dog02AnimationId,
  Dog02ExpressionId,
  Dog02PackageState,
  Dog02ValidationReport,
} from '../../shared/studioTypes.ts';

interface Dog02AnimationPreviewPanelProps {
  state: Dog02PackageState;
  validation: Dog02ValidationReport;
  onUpdateState: (next: Dog02PackageState) => void;
}

export function Dog02AnimationPreviewPanel({
  state,
  validation,
  onUpdateState,
}: Dog02AnimationPreviewPanelProps) {
  const [selectedAnimId, setSelectedAnimId] =
    useState<Dog02AnimationId>('dog.walk');
  const [controls, setControls] = useState<Dog02PreviewControlsState>({
    playing: true,
    loop: true,
    playbackSpeed: 1,
    timeSec: 0,
    showBones: true,
    showAnchors: false,
    showSpriteLayers: true,
    showGroundContact: true,
    expressionId: 'neutral',
  });
  const [liveEval, setLiveEval] = useState<Dog02CanineFrameEval | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const spriteParts = useMemo(
    () => Object.values(state.spriteParts),
    [state.spriteParts]
  );
  const approvedSpritesCount = spriteParts.filter(
    (p) => Boolean(p.imageUrl) && p.hasRealAlpha && p.approvalStatus === 'APPROVED'
  ).length;
  const allSpritesApproved = approvedSpritesCount === spriteParts.length;
  const rigUnlocked = allSpritesApproved && Boolean(state.atlasUrl);

  const activeClip = state.animations[selectedAnimId];
  const primaryClips = Object.values(state.animations).filter(
    (c) => c.tier === 'primary_validation'
  );
  const extensibleClips = Object.values(state.animations).filter(
    (c) => c.tier === 'post_validation_extensible'
  );

  const handleTimeAdvance = useCallback((nextSec: number) => {
    setControls((prev) => ({ ...prev, timeSec: nextSec }));
  }, []);

  const handleFrameMetrics = useCallback((ev: Dog02CanineFrameEval) => {
    setLiveEval(ev);
  }, []);

  const handleRunRigValidationTest = () => {
    setTestError(null);
    try {
      const report = runDog02AnimationVerificationTest(state);
      const nextAnimations = { ...state.animations };
      for (const id of [
        'dog.idle_breathing',
        'dog.blink',
        'dog.tail_wag',
        'dog.walk',
      ] as Dog02AnimationId[]) {
        nextAnimations[id] = {
          ...nextAnimations[id],
          status: report.passed ? 'PASS' : 'FAIL',
        };
      }
      onUpdateState({
        ...state,
        animations: nextAnimations,
        animationTestRunReport: report,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setTestError(
        err instanceof Error
          ? err.message
          : 'Animasyon testi çalıştırılamadı.'
      );
    }
  };

  if (!rigUnlocked) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#D97706]/35 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#102C3A]">
              <Lock className="w-5 h-5 text-[#D97706] shrink-0" />
              <h2 className="text-base font-bold">
                PixiJS 2D Rig & Animasyon Motoru — BLOCKED (Gerçek Sprite Eksik)
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#D97706]">
              rigStatus: {validation.rigStatus} · animationStatus: {validation.animationStatus}
            </span>
          </div>

          <p className="text-xs text-[#536C79] leading-relaxed max-w-3xl">
            Kurallar gereği rig ve animasyon testleri yalnızca onaylanmış, gerçek şeffaf alfa kanallı ve bağımsız 21 sprite parçası yüklendiğinde çalıştırılır. Statik veya düşük çözünürlüklü referans görsellerle sahte animasyon testi yapılmaz ve PASS raporu üretilmez.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3.5 space-y-1">
              <div className="font-bold text-[#102C3A]">
                1. Eksik Yüksek Çözünürlüklü Görünümler ({validation.missingHighResViews.length}/5)
              </div>
              <div className="font-mono text-[11px] text-[#536C79]">
                {validation.missingHighResViews.length > 0
                  ? validation.missingHighResViews.join(', ')
                  : 'Tamamlandı'}
              </div>
            </div>

            <div className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3.5 space-y-1">
              <div className="font-bold text-[#102C3A]">
                2. Onaylı Sprite Parçaları ({approvedSpritesCount}/21)
              </div>
              <div className="font-mono text-[11px] text-[#536C79]">
                {validation.missingSpriteParts.length > 0
                  ? `${validation.missingSpriteParts.slice(0, 6).join(', ')}${validation.missingSpriteParts.length > 6 ? ` (+${validation.missingSpriteParts.length - 6} parça)` : ''}`
                  : 'Tamamı onaylandı'}
              </div>
            </div>

            <div className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3.5 space-y-1">
              <div className="font-bold text-[#102C3A]">3. Gerçek Sprite Atlas</div>
              <div className="font-mono text-[11px] text-[#536C79]">
                {state.atlasUrl ? 'Üretildi' : 'Bekleniyor (atlas.png / atlas.json yok)'}
              </div>
            </div>
          </div>
        </div>

        {/* Show planned 4-beat canine gait + 16 animation library definitions transparently as NOT_VERIFIED */}
        <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#102C3A]">
                Hedef Köpek Animasyon Kütüphanesi (4 Ana Doğrulama + 12 Genişletilebilir Hareket)
              </h3>
              <p className="text-xs text-[#536C79]">
                Dört vuruşlu köpek yürüyüşü (Arka Sol → Ön Sol → Arka Sağ → Ön Sağ) ve mavi tasma / altın madalyon ikincil salınım şeması hazır; gerçek sprite parçaları onaylanana kadar durum NOT_VERIFIED olarak tutulur.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {primaryClips.map((clip) => (
              <div
                key={clip.id}
                className="rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] p-3 space-y-1"
              >
                <div className="font-bold text-[#102C3A]">{clip.id}</div>
                <div className="text-[11px] text-[#536C79]">{clip.labelTr}</div>
                <div className="font-mono text-[10px] text-[#D97706] font-semibold">
                  {clip.status} · {clip.durationSec}s · {clip.fps} FPS
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#102C3A]/10">
            <div className="text-xs font-semibold text-[#536C79] mb-2">
              Doğrulama Sonrası Genişletilebilir Köpek Hareketleri (12)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
              {extensibleClips.map((clip) => (
                <div
                  key={clip.id}
                  className="rounded-lg border border-[#102C3A]/10 bg-white px-2.5 py-2"
                >
                  <div className="font-mono font-semibold text-[#102C3A] truncate">
                    {clip.id}
                  </div>
                  <div className="text-[10px] text-[#536C79]">{clip.status}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Animation Selector */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#102C3A]">
              PixiJS 2D Köpek Rigi & Gerçek Zamanlı Animasyon Önizleme
            </h2>
            <p className="text-xs text-[#536C79]">
              Onaylanmış 21 bağımsız sprite parçası üzerinden 4-vuruşlu köpek yürüyüşü, nefes alma, göz kırpma, kuyruk ve tasma/madalyon ikincil salınımı canlı çalıştırılır.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunRigValidationTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>60 Kare Rig & Yürüyüş Testini Çalıştır</span>
          </button>
        </div>

        {testError ? (
          <div className="rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/10 px-3.5 py-2 text-xs text-[#991B1B]">
            {testError}
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[#536C79]">
            İlk Doğrulama Animasyonları (4)
          </div>
          <div className="flex flex-wrap gap-2">
            {primaryClips.map((clip) => (
              <button
                key={clip.id}
                type="button"
                onClick={() => {
                  setSelectedAnimId(clip.id);
                  setControls((c) => ({ ...c, timeSec: 0, playing: true }));
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  selectedAnimId === clip.id
                    ? 'bg-[#102C3A] text-white border-[#102C3A]'
                    : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                }`}
              >
                {clip.labelTr}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-semibold text-[#536C79] pt-1">
            Genişletilebilir Köpek Kütüphanesi (12)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {extensibleClips.map((clip) => (
              <button
                key={clip.id}
                type="button"
                onClick={() => {
                  setSelectedAnimId(clip.id);
                  setControls((c) => ({ ...c, timeSec: 0, playing: true }));
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                  selectedAnimId === clip.id
                    ? 'bg-[#167D83] text-white border-[#167D83]'
                    : 'bg-white text-[#536C79] border-[#102C3A]/12'
                }`}
              >
                {clip.id}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stage + Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <PixiDog02RigStage
            state={state}
            animationId={selectedAnimId}
            controls={controls}
            onTimeAdvance={handleTimeAdvance}
            onFrameMetrics={handleFrameMetrics}
          />

          {/* Transport Controls: Play, Pause, Restart, Loop, Playback Speed, Frame Step */}
          <div className="space-y-3 pt-2 border-t border-[#102C3A]/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setControls((c) => ({ ...c, playing: !c.playing }))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
                >
                  {controls.playing ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Duraklat</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Oynat</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setControls((c) => ({ ...c, timeSec: 0, playing: true }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setControls((c) => ({
                      ...c,
                      playing: false,
                      timeSec: Math.max(0, c.timeSec - 1 / activeClip.fps),
                    }))
                  }
                  title="Önceki Kare (-1f)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span>-1 Kare</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setControls((c) => ({
                      ...c,
                      playing: false,
                      timeSec: c.timeSec + 1 / activeClip.fps,
                    }))
                  }
                  title="Sonraki Kare (+1f)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold cursor-pointer"
                >
                  <span>+1 Kare</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setControls((c) => ({ ...c, loop: !c.loop }))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    controls.loop
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#536C79] border-[#102C3A]/15'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Loop</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#536C79]">Hız:</span>
                {[0.25, 0.5, 1, 1.5, 2].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() =>
                      setControls((c) => ({ ...c, playbackSpeed: spd }))
                    }
                    className={`px-2 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                      controls.playbackSpeed === spd
                        ? 'bg-[#167D83] text-white border-[#167D83]'
                        : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/12'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>

            {/* Overlay Toggles: Show Bones, Show Anchors, Show Sprite Layers, Show Ground Contact */}
            <div className="flex flex-wrap gap-2 text-xs">
              {[
                { key: 'showBones' as const, label: 'Kemikleri Göster (Bones)', icon: Activity },
                { key: 'showAnchors' as const, label: 'Çapaları Göster (Anchors)', icon: Anchor },
                { key: 'showSpriteLayers' as const, label: 'Sprite Katmanları', icon: Layers },
                { key: 'showGroundContact' as const, label: 'Zemin Teması (Ground)', icon: Sliders },
              ].map((t) => {
                const Icon = t.icon;
                const active = controls[t.key];
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() =>
                      setControls((c) => ({ ...c, [t.key]: !c[t.key] }))
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#167D83]/12 text-[#102C3A] border-[#167D83]'
                        : 'bg-white text-[#536C79] border-[#102C3A]/15'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Expression Override + Live Metrics + Verification Results */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#102C3A] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#167D83]" />
                Canlı Yüz İfadesi Seçici
              </h3>
              <select
                value={controls.expressionId}
                onChange={(e) =>
                  setControls((c) => ({
                    ...c,
                    expressionId: e.target.value as Dog02ExpressionId,
                  }))
                }
                className="text-xs border border-[#102C3A]/15 rounded-lg px-2.5 py-1 bg-[#F8FAFB]"
              >
                {DOG02_EXPRESSION_SLOTS.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.labelTr}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Kare / Süre</div>
                <div className="font-mono font-bold tabular-nums text-[#102C3A]">
                  {liveEval ? `F${liveEval.frameIndex} · ${liveEval.timeSec.toFixed(2)}s` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Nefes Mesh</div>
                <div className="font-mono font-bold tabular-nums text-[#102C3A]">
                  {liveEval ? `${liveEval.breathDeltaPx.toFixed(2)} px` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Pati Kayması</div>
                <div className="font-mono font-bold tabular-nums text-[#16A34A]">
                  {liveEval ? `${liveEval.pawSlipPx.toFixed(2)} px` : '—'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5">
                <div className="text-[11px] text-[#536C79]">Eklem Boşluğu</div>
                <div className="font-mono font-bold tabular-nums text-[#16A34A]">
                  {liveEval ? `${liveEval.jointGapPx.toFixed(2)} px` : '—'}
                </div>
              </div>
            </div>
          </div>

          {state.animationTestRunReport ? (
            <div className="bg-white border border-[#16A34A]/35 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-[#102C3A]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  Doğrulama Sonucu: {state.animationTestRunReport.passed ? 'PASS' : 'FAIL'}
                </span>
                <span className="font-mono text-[11px] text-[#536C79]">
                  {new Date(state.animationTestRunReport.ranAt).toLocaleTimeString('tr-TR')}
                </span>
              </div>
              <ul className="space-y-1 font-mono text-[11px] text-[#536C79]">
                {state.animationTestRunReport.notesTr.map((line) => (
                  <li key={line}>• {line}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
