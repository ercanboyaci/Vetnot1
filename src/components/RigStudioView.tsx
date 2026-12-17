import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  Lock,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { EXPRESSION_LIBRARY } from '../characters/labCat01.ts';
import {
  DEFAULT_FRONT_POSE,
  DEFAULT_SIDE_POSE,
  RIG_GROUND_Y,
  RIG_PRESETS,
  generateRiggedCatSvg,
  solveCatRig,
} from '../rig/catRigEngine.ts';
import type { FacialExpressionId, RigPoseState } from '../shared/studioTypes.ts';
import { SvgAssetView } from './SvgAssetView.tsx';

interface RigStudioViewProps {
  phase1Approved: boolean;
  onGoToPhase1: () => void;
  onGoToQualityControl: () => void;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RigStudioView({
  phase1Approved,
  onGoToPhase1,
  onGoToQualityControl,
}: RigStudioViewProps) {
  const [pose, setPose] = useState<RigPoseState>(DEFAULT_SIDE_POSE);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showCelShading, setShowCelShading] = useState(true);
  const [showOutlines, setShowOutlines] = useState(true);
  const [secondaryMotionOn, setSecondaryMotionOn] = useState(false);
  const [draggingHandle, setDraggingHandle] = useState<'front' | 'hind' | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!secondaryMotionOn) return;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const blinkCycle = elapsed % 3.6;
      const blinkVal =
        blinkCycle > 3.2 && blinkCycle < 3.45
          ? Math.sin(((blinkCycle - 3.2) / 0.25) * Math.PI)
          : 0;
      const earPulse =
        elapsed % 4.2 > 3.7 ? Math.sin(((elapsed % 4.2) - 3.7) * 18) * 0.7 : 0;

      setPose((prev) => ({
        ...prev,
        tailWavePhase: elapsed * 2.6,
        blink: blinkVal,
        earTwitch: earPulse,
      }));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [secondaryMotionOn]);

  const solved = useMemo(() => solveCatRig(pose), [pose]);

  const riggedSvg = useMemo(
    () =>
      generateRiggedCatSvg(solved, {
        showCelShading,
        showOutlines,
        showSkeleton,
      }),
    [solved, showCelShading, showOutlines, showSkeleton]
  );

  if (!phase1Approved) {
    return (
      <div className="space-y-6">
        <div className="pb-5 border-b border-[#102C3A]/10 space-y-1.5">
          <p className="text-xs font-medium text-[#D97706]">
            PHASE 2 Kilitli · Önce PHASE 1 Karakter Onayı Gerekli
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A] flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#536C79]" />
            Animasyon ve Karakter Rig Stüdyosu
          </h1>
          <p className="text-sm text-[#536C79] max-w-2xl">
            Yol haritası kuralı gereği LAB_CAT_01 karakteri Kalite Kontrol ekranından onaylanmadan PHASE 2 iskelet ve rig sistemi açılmaz.
          </p>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-6 max-w-xl space-y-4">
          <p className="text-xs text-[#536C79] leading-relaxed">
            Kalite Kontrol sekmesinde görsel doğrulama maddelerini PASS olarak işaretleyip onayladığınızda PHASE 2 Rig Stüdyosu anında açılır.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onGoToQualityControl}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer"
            >
              Kalite Kontrol ve Onay Ekranına Git
            </button>
            <button
              type="button"
              onClick={onGoToPhase1}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 cursor-pointer"
            >
              LAB_CAT_01 Çizimlerini İncele
            </button>
          </div>
        </div>
      </div>
    );
  }

  const updateIkFromPointer = (clientX: number, clientY: number) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || !draggingHandle) return;
    const svgX = Math.max(40, Math.min(380, ((clientX - box.left) / box.width) * 420));
    const svgY = Math.max(180, Math.min(500, ((clientY - box.top) / box.height) * 520));
    setPose((prev) => ({
      ...prev,
      frontPawTarget:
        draggingHandle === 'front' ? { x: Math.round(svgX), y: Math.round(svgY) } : prev.frontPawTarget,
      hindPawTarget:
        draggingHandle === 'hind' ? { x: Math.round(svgX), y: Math.round(svgY) } : prev.hindPawTarget,
    }));
  };

  const switchView = (nextView: 'side' | 'front') => {
    setPose(nextView === 'side' ? DEFAULT_SIDE_POSE : DEFAULT_FRONT_POSE);
  };

  const applyPreset = (presetId: string) => {
    const found = RIG_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setPose((prev) => ({
      ...DEFAULT_SIDE_POSE,
      ...found.pose,
      view: 'side',
      tailWavePhase: prev.tailWavePhase,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            PHASE 2 Karakter Rig Sistemi · İskelet · 2-Kemikli IK · Kuyruk, Kulak ve Yüz Rigi
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#102C3A]">
            LAB_CAT_01 İskelet ve Kinematik Stüdyosu
          </h1>
          <p className="text-sm text-[#536C79] max-w-2xl">
            Tuval üzerindeki kırmızı (ön pati) ve turkuaz (arka/sağ pati) IK hedeflerini sürükleyerek eklem bükülmelerini, zemin temas kilidini ve ikincil hareketleri test edin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSecondaryMotionOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              secondaryMotionOn
                ? 'bg-[#D95B55] text-white hover:bg-[#c14d47]'
                : 'bg-[#167D83] text-white hover:bg-[#12666B]'
            }`}
          >
            {secondaryMotionOn ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {secondaryMotionOn ? 'İkincil Hareketi Durdur' : 'Kuyruk / Kulak / Kırpma Testi'}
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `LAB_CAT_01_rigged_${pose.view}.svg`,
                riggedSvg,
                'image/svg+xml;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Pozlu SVG İndir
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                'LAB_CAT_01_rig_spec.json',
                JSON.stringify(solved, null, 2),
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Rig JSON Dışa Aktar
          </button>
        </div>
      </div>

      {/* Main Rig Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive Canvas Stage */}
        <div className="xl:col-span-6 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F7] rounded-lg">
              <button
                type="button"
                onClick={() => switchView('side')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  pose.view === 'side' ? 'bg-white text-[#102C3A] shadow-xs' : 'text-[#536C79]'
                }`}
              >
                Yan Rig (Tam IK)
              </button>
              <button
                type="button"
                onClick={() => switchView('front')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  pose.view === 'front' ? 'bg-white text-[#102C3A] shadow-xs' : 'text-[#536C79]'
                }`}
              >
                Ön Rig (Yüz & Kollar)
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setPose(pose.view === 'side' ? DEFAULT_SIDE_POSE : DEFAULT_FRONT_POSE)
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#536C79] hover:text-[#102C3A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Pozu Sıfırla
            </button>
          </div>

          {/* Interactive SVG + Pointer Drag Overlay */}
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (draggingHandle) updateIkFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingHandle(null)}
            onPointerLeave={() => setDraggingHandle(null)}
            className="relative w-full max-w-[420px] aspect-[420/520] mx-auto rounded-lg border border-[#102C3A]/10 studio-checker select-none touch-none overflow-hidden"
          >
            <SvgAssetView
              svgContent={riggedSvg}
              alt="LAB_CAT_01 Rigged View"
              className="w-full h-full"
            />

            {/* Draggable IK Handles aligned to 420x520 viewBox */}
            <button
              type="button"
              aria-label="Ön pati IK hedefini sürükle"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingHandle('front');
              }}
              style={{
                left: `${(solved.frontIk.end.x / 420) * 100}%`,
                top: `${(solved.frontIk.end.y / 520) * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-[#D95B55] bg-[#D95B55]/20 hover:bg-[#D95B55]/35 cursor-grab active:cursor-grabbing"
              title="Sürükle: Ön Pati IK"
            />
            <button
              type="button"
              aria-label="Arka veya sağ pati IK hedefini sürükle"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingHandle('hind');
              }}
              style={{
                left: `${(solved.hindIk.end.x / 420) * 100}%`,
                top: `${(solved.hindIk.end.y / 520) * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-[#167D83] bg-[#167D83]/20 hover:bg-[#167D83]/35 cursor-grab active:cursor-grabbing"
              title="Sürükle: Arka/Sağ Pati IK"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#102C3A]/10 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSkeleton}
                  onChange={(e) => setShowSkeleton(e.target.checked)}
                  className="accent-[#167D83]"
                />
                İskelet & IK Katmanı
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pose.groundLock}
                  onChange={(e) => setPose((p) => ({ ...p, groundLock: e.target.checked }))}
                  className="accent-[#167D83]"
                />
                Zemin Temas Kilidi (y ≤ {RIG_GROUND_Y})
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCelShading}
                  onChange={(e) => setShowCelShading(e.target.checked)}
                  className="accent-[#167D83]"
                />
                Cel-Shading
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOutlines}
                  onChange={(e) => setShowOutlines(e.target.checked)}
                  className="accent-[#167D83]"
                />
                Kontur
              </label>
            </div>
          </div>

          {/* Rig Presets */}
          <div className="space-y-2 pt-2 border-t border-[#102C3A]/10">
            <div className="text-xs font-semibold text-[#102C3A]">
              Rig Doğrulama Pozları (Yan Profil Stres Testleri)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {RIG_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="p-2.5 rounded-lg border border-[#102C3A]/10 text-left hover:border-[#167D83] hover:bg-[#F8FAFB] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#102C3A]">{preset.labelTr}</div>
                  <div className="text-[11px] text-[#536C79] line-clamp-1">{preset.descTr}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls: Spine, Tail, Ears, Facial Rig, Telemetry */}
        <div className="xl:col-span-6 space-y-5">
          {/* Spine & Head */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[#102C3A]">
              Omurga, Boyun ve Kafa Rigi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Kafa Eğimi</span>
                  <span className="font-mono tabular-nums">{pose.headTiltDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={pose.headTiltDeg}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, headTiltDeg: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Boyun Esnemesi</span>
                  <span className="font-mono tabular-nums">{pose.neckFlexDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={35}
                  value={pose.neckFlexDeg}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, neckFlexDeg: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Omurga Kavisi</span>
                  <span className="font-mono tabular-nums">{pose.spineArch}</span>
                </div>
                <input
                  type="range"
                  min={-22}
                  max={18}
                  value={pose.spineArch}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, spineArch: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Squash & Stretch</span>
                  <span className="font-mono tabular-nums">{pose.squashStretch.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.92}
                  max={1.08}
                  step={0.01}
                  value={pose.squashStretch}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, squashStretch: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
            </div>
          </div>

          {/* Tail & Ear Rig */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[#102C3A]">
              5-Eklemli Kuyruk ve Bağımsız Kulak Rigi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Kuyruk Kök Açısı</span>
                  <span className="font-mono tabular-nums">{pose.tailBaseDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-75}
                  max={35}
                  value={pose.tailBaseDeg}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, tailBaseDeg: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Kuyruk Dalga Genliği</span>
                  <span className="font-mono tabular-nums">{pose.tailWaveAmp}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={32}
                  value={pose.tailWaveAmp}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, tailWaveAmp: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Sol / Ön Kulak Pivotu</span>
                  <span className="font-mono tabular-nums">{pose.earLeftDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-24}
                  max={36}
                  value={pose.earLeftDeg}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, earLeftDeg: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Sağ / Uzak Kulak Pivotu</span>
                  <span className="font-mono tabular-nums">{pose.earRightDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-24}
                  max={36}
                  value={pose.earRightDeg}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, earRightDeg: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
            </div>
          </div>

          {/* Facial Rig & Smooth Expression Interpolation */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[#102C3A]">
              Yüz Rigi: Bakış Takibi, Göz Kırpma ve İfade Geçişi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[#536C79]">Başlangıç İfadesi</label>
                <select
                  value={pose.expressionFrom}
                  onChange={(e) =>
                    setPose((p) => ({
                      ...p,
                      expressionFrom: e.target.value as FacialExpressionId,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB]"
                >
                  {EXPRESSION_LIBRARY.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.labelTr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[#536C79]">Hedef İfade</label>
                <select
                  value={pose.expressionTo}
                  onChange={(e) =>
                    setPose((p) => ({
                      ...p,
                      expressionTo: e.target.value as FacialExpressionId,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB]"
                >
                  {EXPRESSION_LIBRARY.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.labelTr}
                    </option>
                  ))}
                </select>
              </div>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Yumuşak Geçiş</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(pose.expressionBlend * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={pose.expressionBlend}
                  onChange={(e) =>
                    setPose((p) => ({ ...p, expressionBlend: Number(e.target.value) }))
                  }
                  className="w-full accent-[#167D83]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#102C3A]/8">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Göz Bakışı X</span>
                  <span className="font-mono tabular-nums">{pose.lookX.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={pose.lookX}
                  onChange={(e) => setPose((p) => ({ ...p, lookX: Number(e.target.value) }))}
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Göz Bakışı Y</span>
                  <span className="font-mono tabular-nums">{pose.lookY.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={pose.lookY}
                  onChange={(e) => setPose((p) => ({ ...p, lookY: Number(e.target.value) }))}
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>Göz Kırpma</span>
                  <span className="font-mono tabular-nums">{Math.round(pose.blink * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={pose.blink}
                  onChange={(e) => setPose((p) => ({ ...p, blink: Number(e.target.value) }))}
                  className="w-full accent-[#167D83]"
                />
              </label>
            </div>
          </div>

          {/* Real-Time IK & Joint Telemetry */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#102C3A]">
                Canlı İskelet ve IK Matematiksel Doğrulama
              </h2>
              <button
                type="button"
                onClick={onGoToQualityControl}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Faz 2 Kalite Kontrol Onayı
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-[#102C3A]/8">
              <div>
                <div className="text-[#536C79]">Ön Omuz / Dirsek</div>
                <div className="font-mono tabular-nums font-semibold text-[#102C3A]">
                  {solved.frontIk.upperAngleDeg.toFixed(1)}° / {solved.frontIk.lowerAngleDeg.toFixed(1)}°
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Arka Kalça / Topuk</div>
                <div className="font-mono tabular-nums font-semibold text-[#102C3A]">
                  {solved.hindIk.upperAngleDeg.toFixed(1)}° / {solved.hindIk.lowerAngleDeg.toFixed(1)}°
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Zemin Teması</div>
                <div className="font-mono font-semibold text-[#167D83]">
                  Ön: {solved.frontIk.grounded ? 'TEMAS' : 'HAVADA'} · Arka:{' '}
                  {solved.hindIk.grounded ? 'TEMAS' : 'HAVADA'}
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Eklem Kopukluk Hatası</div>
                <div className="font-mono tabular-nums font-semibold text-[#16A34A]">
                  {solved.jointContinuityErrorPx.toFixed(4)} px
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
