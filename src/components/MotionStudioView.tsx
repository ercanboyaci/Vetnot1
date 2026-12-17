import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  CAT_MOTION_SPECS,
  blendMotionResults,
  evaluateMotionPose,
  getMotionSpec,
} from '../motion/catMotionEngine.ts';
import { generateRiggedCatSvg, solveCatRig } from '../rig/catRigEngine.ts';
import type { CatMotionId, MotionEvaluationResult } from '../shared/studioTypes.ts';
import { SvgAssetView } from './SvgAssetView.tsx';

interface MotionStudioViewProps {
  onGoToQualityControl: () => void;
}

interface SequenceSegment {
  motionId: CatMotionId;
  durationSec: number;
}

const SEQUENCE_PRESETS: Array<{ id: string; labelTr: string; segments: SequenceSegment[] }> = [
  {
    id: 'core_5',
    labelTr: 'Oturma → Yürüyüş → Zıplama → Koşma → Yatma',
    segments: [
      { motionId: 'sit', durationSec: 1.4 },
      { motionId: 'walk', durationSec: 2.0 },
      { motionId: 'jump', durationSec: 1.6 },
      { motionId: 'run', durationSec: 1.7 },
      { motionId: 'lie', durationSec: 2.0 },
    ],
  },
  {
    id: 'daily_cat',
    labelTr: 'Yatma → Gerinme → Koklama → Yoğurma → Oturma',
    segments: [
      { motionId: 'lie', durationSec: 1.5 },
      { motionId: 'stretch', durationSec: 2.2 },
      { motionId: 'sniff', durationSec: 1.6 },
      { motionId: 'knead', durationSec: 1.8 },
      { motionId: 'sit', durationSec: 1.4 },
    ],
  },
];

const TRANSITION_SEC = 0.42;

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

export function MotionStudioView({ onGoToQualityControl }: MotionStudioViewProps) {
  const [mode, setMode] = useState<'single' | 'sequence'>('single');
  const [activeMotion, setActiveMotion] = useState<CatMotionId>('walk');
  const [prevMotion, setPrevMotion] = useState<CatMotionId | null>(null);
  const transitionStartTimeRef = useRef<number | null>(null);

  const [sequenceId, setSequenceId] = useState<string>('core_5');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [timeSec, setTimeSec] = useState<number>(0);

  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [showCelShading, setShowCelShading] = useState<boolean>(true);
  const [showOutlines, setShowOutlines] = useState<boolean>(true);

  const activeSeq = useMemo(
    () => SEQUENCE_PRESETS.find((s) => s.id === sequenceId) ?? SEQUENCE_PRESETS[0],
    [sequenceId]
  );

  const seqTotalDuration = useMemo(
    () => activeSeq.segments.reduce((acc, s) => acc + s.durationSec, 0),
    [activeSeq]
  );

  // Deterministic animation clock
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * speed;
      last = now;
      setTimeSec((prev) => {
        const next = prev + dt;
        if (mode === 'sequence' && next >= seqTotalDuration) {
          return next % seqTotalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, mode, seqTotalDuration]);

  const selectMotion = (nextId: CatMotionId) => {
    if (nextId === activeMotion && mode === 'single') return;
    setPrevMotion(activeMotion);
    transitionStartTimeRef.current = timeSec;
    setActiveMotion(nextId);
    setMode('single');
  };

  // Evaluate deterministic frame
  const evaluation = useMemo<{
    result: MotionEvaluationResult;
    transitionAlpha: number;
    activeLabelTr: string;
  }>(() => {
    if (mode === 'sequence') {
      const t = ((timeSec % seqTotalDuration) + seqTotalDuration) % seqTotalDuration;
      let acc = 0;
      for (let i = 0; i < activeSeq.segments.length; i++) {
        const seg = activeSeq.segments[i];
        if (t < acc + seg.durationSec || i === activeSeq.segments.length - 1) {
          const localT = t - acc;
          const currEval = evaluateMotionPose(seg.motionId, t);
          if (i > 0 && localT < TRANSITION_SEC) {
            const prevSeg = activeSeq.segments[i - 1];
            const prevEval = evaluateMotionPose(prevSeg.motionId, t);
            const alpha = localT / TRANSITION_SEC;
            return {
              result: blendMotionResults(prevEval, currEval, alpha),
              transitionAlpha: alpha,
              activeLabelTr: `${getMotionSpec(prevSeg.motionId).labelTr} → ${getMotionSpec(seg.motionId).labelTr}`,
            };
          }
          return {
            result: currEval,
            transitionAlpha: 1,
            activeLabelTr: getMotionSpec(seg.motionId).labelTr,
          };
        }
        acc += seg.durationSec;
      }
    }

    const currEval = evaluateMotionPose(activeMotion, timeSec);
    if (prevMotion && transitionStartTimeRef.current !== null) {
      const elapsedTrans = timeSec - transitionStartTimeRef.current;
      if (elapsedTrans >= 0 && elapsedTrans < TRANSITION_SEC) {
        const prevEval = evaluateMotionPose(prevMotion, timeSec);
        const alpha = elapsedTrans / TRANSITION_SEC;
        return {
          result: blendMotionResults(prevEval, currEval, alpha),
          transitionAlpha: alpha,
          activeLabelTr: `${getMotionSpec(prevMotion).labelTr} → ${getMotionSpec(activeMotion).labelTr}`,
        };
      }
    }
    return {
      result: currEval,
      transitionAlpha: 1,
      activeLabelTr: getMotionSpec(activeMotion).labelTr,
    };
  }, [mode, timeSec, seqTotalDuration, activeSeq, activeMotion, prevMotion]);

  const solved = useMemo(() => solveCatRig(evaluation.result.pose), [evaluation.result.pose]);

  const frameSvg = useMemo(
    () =>
      generateRiggedCatSvg(solved, {
        showCelShading,
        showOutlines,
        showSkeleton,
      }),
    [solved, showCelShading, showOutlines, showSkeleton]
  );

  const stepFrame = (deltaFrames: number) => {
    setIsPlaying(false);
    setTimeSec((t) => Math.max(0, t + deltaFrames / 30));
  };

  const handleExportMotionJson = () => {
    const fps = 30;
    const duration = mode === 'sequence' ? seqTotalDuration : getMotionSpec(activeMotion).cycleDurationSec;
    const totalFrames = Math.round(duration * fps);
    const frames = Array.from({ length: totalFrames }, (_, idx) => {
      const t = idx / fps;
      const evalFrame = evaluateMotionPose(activeMotion, t);
      const rigFrame = solveCatRig(evalFrame.pose);
      return {
        frame: idx,
        timeSec: Number(t.toFixed(4)),
        motionId: evalFrame.motionId,
        pawStates: evalFrame.pawStates,
        frontShoulderDeg: Number(rigFrame.frontIk.upperAngleDeg.toFixed(2)),
        frontElbowDeg: Number(rigFrame.frontIk.lowerAngleDeg.toFixed(2)),
        hindHipDeg: Number(rigFrame.hindIk.upperAngleDeg.toFixed(2)),
        hindHockDeg: Number(rigFrame.hindIk.lowerAngleDeg.toFixed(2)),
      };
    });
    triggerDownload(
      `LAB_CAT_01_motion_${activeMotion}_30fps.json`,
      JSON.stringify({ character: 'LAB_CAT_01', fps, totalFrames, frames }, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const singleDuration = getMotionSpec(activeMotion).cycleDurationSec;
  const scrubberMax = mode === 'sequence' ? seqTotalDuration : singleDuration;
  const scrubberVal = timeSec % scrubberMax;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            PHASE 3 Hayvan Hareket Motoru · 4-Bacaklı Lokomosyon · 30 FPS Deterministik Zamanlama
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#102C3A]">
            LAB_CAT_01 Hareket ve Geçiş Motoru
          </h1>
          <p className="text-sm text-[#536C79] max-w-2xl">
            Dört vuruşlu yürüyüş, tırıs, koşma, oturma, yatma, zıplama ve kedi davranışları arasında kübik yumuşak geçişlerle sıfır zemin kaymasını test edin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `LAB_CAT_01_${evaluation.result.motionId}_f${evaluation.result.frameIndex30Fps}.svg`,
                frameSvg,
                'image/svg+xml;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Aktif Kareyi SVG İndir
          </button>
          <button
            type="button"
            onClick={handleExportMotionJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            30 FPS Hareket JSON İndir
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Live Motion Viewport */}
        <div className="xl:col-span-6 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F7] rounded-lg">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mode === 'single' ? 'bg-white text-[#102C3A] shadow-xs' : 'text-[#536C79]'
                }`}
              >
                Tekil Hareket Döngüsü
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('sequence');
                  setTimeSec(0);
                  setIsPlaying(true);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mode === 'sequence' ? 'bg-white text-[#102C3A] shadow-xs' : 'text-[#536C79]'
                }`}
              >
                Doğal Geçiş Sekansı
              </button>
            </div>

            <div className="text-xs font-mono tabular-nums text-[#167D83] font-semibold">
              {evaluation.activeLabelTr}
            </div>
          </div>

          {/* Stage */}
          <div className="w-full max-w-[420px] aspect-[420/520] mx-auto rounded-lg border border-[#102C3A]/10 studio-checker overflow-hidden flex items-center justify-center">
            <SvgAssetView
              svgContent={frameSvg}
              alt={`LAB_CAT_01 ${evaluation.activeLabelTr}`}
              className="w-full h-full"
            />
          </div>

          {/* Playback Controls & Deterministic 30fps Scrubber */}
          <div className="space-y-3 pt-2 border-t border-[#102C3A]/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Duraklat' : 'Oynat'}
                </button>
                <button
                  type="button"
                  onClick={() => stepFrame(-1)}
                  className="p-1.5 rounded-md border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                  title="-1 Kare (30 FPS)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepFrame(1)}
                  className="p-1.5 rounded-md border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                  title="+1 Kare (30 FPS)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTimeSec(0)}
                  className="p-1.5 rounded-md border border-[#102C3A]/15 text-[#536C79] hover:text-[#102C3A] cursor-pointer"
                  title="Başa Sar"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 text-xs">
                {[0.25, 0.5, 1, 1.5].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`px-2 py-1 rounded font-mono tabular-nums cursor-pointer ${
                      speed === sp
                        ? 'bg-[#102C3A] text-white'
                        : 'bg-[#F1F5F7] text-[#536C79] hover:text-[#102C3A]'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={scrubberMax}
                step={1 / 30}
                value={scrubberVal}
                onChange={(e) => {
                  setIsPlaying(false);
                  setTimeSec(Number(e.target.value));
                }}
                className="w-full accent-[#167D83]"
              />
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#536C79]">
                <span>
                  Zaman: {scrubberVal.toFixed(2)}s / {scrubberMax.toFixed(2)}s
                </span>
                <span>Kare (30 FPS): #{evaluation.result.frameIndex30Fps}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSkeleton}
                  onChange={(e) => setShowSkeleton(e.target.checked)}
                  className="accent-[#167D83]"
                />
                İskelet & Pati IK Hedefleri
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
        </div>

        {/* Right: Motion Library, Sequence Switcher & Biomechanics Telemetry */}
        <div className="xl:col-span-6 space-y-5">
          {mode === 'sequence' ? (
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#102C3A]">
                Çoklu Hareket Geçiş Senaryoları (0.42 sn Kübik Geçiş)
              </h2>
              <div className="space-y-2">
                {SEQUENCE_PRESETS.map((seq) => (
                  <button
                    key={seq.id}
                    type="button"
                    onClick={() => {
                      setSequenceId(seq.id);
                      setTimeSec(0);
                    }}
                    className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      sequenceId === seq.id
                        ? 'border-[#167D83] bg-[#167D83]/8'
                        : 'border-[#102C3A]/10 hover:border-[#102C3A]/25'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#102C3A]">{seq.labelTr}</div>
                    <div className="text-[11px] font-mono tabular-nums text-[#536C79] mt-0.5">
                      Toplam Süre: {seq.segments.reduce((a, b) => a + b.durationSec, 0).toFixed(1)} sn ·{' '}
                      {seq.segments.length} kesintisiz aşama
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Motion Library Grid */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#102C3A]">
                Kedi Hareket ve Davranış Kütüphanesi ({CAT_MOTION_SPECS.length} Hareket)
              </h2>
              <span className="text-[11px] text-[#536C79]">
                Tıklandığında yumuşak geçişle bağlanır
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CAT_MOTION_SPECS.map((spec) => {
                const isActive =
                  mode === 'single'
                    ? activeMotion === spec.id
                    : evaluation.result.motionId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => selectMotion(spec.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#167D83] bg-[#167D83]/8'
                        : 'border-[#102C3A]/10 hover:border-[#102C3A]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#102C3A]">{spec.labelTr}</span>
                      <span className="text-[10px] font-mono text-[#536C79]">
                        {spec.categoryTr}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#536C79] mt-1 leading-snug">
                      {spec.descTr}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Biomechanics & Foot-Contact Telemetry */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#102C3A]">
                Canlı Pati Teması ve Biyomekanik Doğrulama
              </h2>
              <button
                type="button"
                onClick={onGoToQualityControl}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Faz 3 Kalite Kontrol Onayı
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-[#102C3A]/8">
              <div>
                <div className="text-[#536C79]">Ön Yakın Pati</div>
                <div
                  className={`font-mono font-semibold ${
                    evaluation.result.pawStates.nearFront === 'TEMAS'
                      ? 'text-[#16A34A]'
                      : 'text-[#D97706]'
                  }`}
                >
                  {evaluation.result.pawStates.nearFront}
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Ön Uzak Pati</div>
                <div
                  className={`font-mono font-semibold ${
                    evaluation.result.pawStates.farFront === 'TEMAS'
                      ? 'text-[#16A34A]'
                      : 'text-[#D97706]'
                  }`}
                >
                  {evaluation.result.pawStates.farFront}
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Arka Yakın Pati</div>
                <div
                  className={`font-mono font-semibold ${
                    evaluation.result.pawStates.nearHind === 'TEMAS'
                      ? 'text-[#16A34A]'
                      : 'text-[#D97706]'
                  }`}
                >
                  {evaluation.result.pawStates.nearHind}
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Arka Uzak Pati</div>
                <div
                  className={`font-mono font-semibold ${
                    evaluation.result.pawStates.farHind === 'TEMAS'
                      ? 'text-[#16A34A]'
                      : 'text-[#D97706]'
                  }`}
                >
                  {evaluation.result.pawStates.farHind}
                </div>
              </div>
            </div>
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[#536C79]">Zemin Kayması</div>
                <div className="font-mono tabular-nums font-semibold text-[#16A34A]">
                  {evaluation.result.footSlideErrorPx.toFixed(2)} px
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Eklem Sapması</div>
                <div className="font-mono tabular-nums font-semibold text-[#16A34A]">
                  {solved.jointContinuityErrorPx.toFixed(4)} px
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Gövde Eğimi / Omurga</div>
                <div className="font-mono tabular-nums font-semibold text-[#102C3A]">
                  {(evaluation.result.pose.bodyPitchDeg ?? 0).toFixed(1)}° /{' '}
                  {evaluation.result.pose.spineArch.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-[#536C79]">Geçiş Karışımı</div>
                <div className="font-mono tabular-nums font-semibold text-[#167D83]">
                  {Math.round(evaluation.transitionAlpha * 100)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
