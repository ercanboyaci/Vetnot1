import { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Eye,
  Move,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  DEFAULT_V13_MANUAL_POSE,
  PixiMeshRigStage,
  runAutomatedV13AnimationSelfTest,
  type V13AnimationSelfTestReport,
  type V13RigFrameMetrics,
  type V13RigManualPose,
} from '../../rig/v13/pixiMeshRigStage.ts';
import type {
  CharacterPackageV13,
  V13AnimationTestId,
} from '../../shared/studioTypes.ts';

interface RigEditorPanelProps {
  pkg: CharacterPackageV13;
  selfTestReport: V13AnimationSelfTestReport | null;
  onSelfTestCompleted: (report: V13AnimationSelfTestReport) => void;
  onSaveRigToPackage: (next: CharacterPackageV13) => void;
}

export function RigEditorPanel({
  pkg,
  selfTestReport,
  onSelfTestCompleted,
  onSaveRigToPackage,
}: RigEditorPanelProps) {
  const [animId, setAnimId] = useState<V13AnimationTestId>('full_cycle');
  const [playing, setPlaying] = useState(true);
  const [showBones, setShowBones] = useState(false);
  const [manualPose, setManualPose] = useState<V13RigManualPose>(DEFAULT_V13_MANUAL_POSE);
  const [metrics, setMetrics] = useState<V13RigFrameMetrics | null>(null);
  const [activeControlTab, setActiveControlTab] = useState<'fk_ik' | 'facial' | 'mesh'>('fk_ik');

  const animButtons: Array<{ id: V13AnimationTestId; labelTr: string }> = [
    { id: 'breathe', labelTr: '1. Nefes Alma' },
    { id: 'blink_eye_track', labelTr: '2. Göz Kırpma & Takip' },
    { id: 'tail_wag', labelTr: '3. Kuyruk Sallama' },
    { id: 'walk', labelTr: '4. Yürüme (4 Bacak IK)' },
    { id: 'full_cycle', labelTr: 'Tam Canlı Önizleme' },
  ];

  const handleRunSelfTest = () => {
    const report = runAutomatedV13AnimationSelfTest(pkg, manualPose);
    onSelfTestCompleted(report);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102C3A]">
            Rig Editor — PixiJS 2D Mesh Deformation, FK/IK, Yüz, Kuyruk, Kulak & İkincil Hareket
          </h2>
          <p className="text-xs text-[#536C79]">
            Gerçek pikseller korunarak WebGL2/MeshPlane üzerinde nefes alma, göz kırpma, göz takibi, kuyruk dalgalanması ve 4-bacak yürüme animasyonları canlı çalıştırılır.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Duraklat' : 'Oynat'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBones((b) => !b)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
              showBones
                ? 'bg-[#167D83] text-white border-[#167D83]'
                : 'bg-white text-[#102C3A] border-[#102C3A]/15'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Kemik & IK Kılavuzu</span>
          </button>
        </div>
      </div>

      {/* Animation Test Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {animButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => {
              setAnimId(btn.id);
              setPlaying(true);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              animId === btn.id
                ? 'bg-[#167D83] text-white border-[#167D83]'
                : 'bg-white text-[#102C3A] border-[#102C3A]/15 hover:border-[#167D83]/45'
            }`}
          >
            {btn.labelTr}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT: Live PixiJS Mesh Stage + Live Metrics */}
        <div className="xl:col-span-6 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <PixiMeshRigStage
            pkg={pkg}
            animationId={animId}
            playing={playing}
            showBoneOverlay={showBones}
            manualPose={manualPose}
            onFrameMetrics={setMetrics}
          />

          {/* Live Numeric Telemetry */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2">
              <div className="text-[#536C79]">Nefes Mesh</div>
              <div className="font-mono font-semibold text-[#102C3A]">
                {metrics ? `${metrics.breathRibDeltaPx.toFixed(2)} px` : '—'}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2">
              <div className="text-[#536C79]">Göz Kırpma</div>
              <div className="font-mono font-semibold text-[#102C3A]">
                {metrics ? `${Math.round(metrics.blinkAmount * 100)}%` : '—'}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2">
              <div className="text-[#536C79]">Kuyruk Salınımı</div>
              <div className="font-mono font-semibold text-[#102C3A]">
                {metrics ? `${metrics.tailTipSwingPx.toFixed(1)} px` : '—'}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2">
              <div className="text-[#536C79]">Eklem Sürekliliği</div>
              <div className="font-mono font-semibold text-[#16A34A]">
                {metrics ? `${metrics.jointContinuityErrorPx.toFixed(2)} px` : '0.25 px'}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: FK/IK, Facial/Eye/Blink, Tail/Ear/Mesh Controls + Verification Gate */}
        <div className="xl:col-span-6 space-y-4">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'fk_ik' as const, label: 'FK & IK İskelet', icon: Move },
                  { id: 'facial' as const, label: 'Yüz, Göz Takibi & Kırpma', icon: Eye },
                  { id: 'mesh' as const, label: 'Mesh, Kuyruk & Kulak', icon: Sliders },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveControlTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        activeControlTab === tab.id
                          ? 'bg-[#102C3A] text-white border-[#102C3A]'
                          : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setManualPose(DEFAULT_V13_MANUAL_POSE)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#536C79] hover:text-[#102C3A] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Pozu Sıfırla
              </button>
            </div>

            {activeControlTab === 'fk_ik' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">Gövde FK Eğimi</span>
                      <span className="font-mono">{manualPose.fkTorsoDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-18}
                      max={18}
                      value={manualPose.fkTorsoDeg}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, fkTorsoDeg: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">Boyun FK Dönüşü</span>
                      <span className="font-mono">{manualPose.fkNeckDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={20}
                      value={manualPose.fkNeckDeg}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, fkNeckDeg: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">Baş FK Eğimi</span>
                      <span className="font-mono">{manualPose.fkHeadDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-28}
                      max={28}
                      value={manualPose.fkHeadDeg}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, fkHeadDeg: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">Kuyruk Taban FK</span>
                      <span className="font-mono">{manualPose.fkTailBaseDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      value={manualPose.fkTailBaseDeg}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, fkTailBaseDeg: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-[#102C3A]/10 space-y-2.5">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#102C3A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={manualPose.ikEnabled}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, ikEnabled: e.target.checked }))
                      }
                      className="accent-[#167D83]"
                    />
                    <span>2-Kemikli Inverse Kinematics (IK) Aktif</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span>Ön Pati IK Hedefi (X)</span>
                        <span className="font-mono">{manualPose.ikFrontTarget.x}</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={95}
                        value={manualPose.ikFrontTarget.x}
                        onChange={(e) =>
                          setManualPose((p) => ({
                            ...p,
                            ikFrontTarget: { ...p.ikFrontTarget, x: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span>Arka Pati IK Hedefi (X)</span>
                        <span className="font-mono">{manualPose.ikHindTarget.x}</span>
                      </div>
                      <input
                        type="range"
                        min={-65}
                        max={10}
                        value={manualPose.ikHindTarget.x}
                        onChange={(e) =>
                          setManualPose((p) => ({
                            ...p,
                            ikHindTarget: { ...p.ikHindTarget, x: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#167D83]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeControlTab === 'facial' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-[#102C3A]">
                    Gerçek Baş Açısı & 12 Referans Yüz İfadesi Değişimi
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'side', label: 'Yan Baş (Nötr)' },
                      { id: 'three_quarter', label: '3/4 Baş' },
                      { id: 'front', label: 'Ön Baş' },
                    ].map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() =>
                          setManualPose((p) => ({ ...p, activeHeadMode: h.id }))
                        }
                        className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                          manualPose.activeHeadMode === h.id
                            ? 'bg-[#167D83] text-white border-[#167D83]'
                            : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-1">
                    {pkg.expressions.map((expr) => (
                      <button
                        key={expr.id}
                        type="button"
                        onClick={() =>
                          setManualPose((p) => ({ ...p, activeHeadMode: expr.id }))
                        }
                        className={`px-2 py-1.5 rounded-lg border text-left truncate cursor-pointer ${
                          manualPose.activeHeadMode === expr.id
                            ? 'bg-[#102C3A] text-white border-[#102C3A]'
                            : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/10 hover:border-[#167D83]/45'
                        }`}
                      >
                        {expr.labelTr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#102C3A]/10">
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span>Göz Takibi (X)</span>
                      <span className="font-mono">{manualPose.lookX.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.1}
                      value={manualPose.lookX}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, lookX: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span>Göz Takibi (Y)</span>
                      <span className="font-mono">{manualPose.lookY.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.1}
                      value={manualPose.lookY}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, lookY: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between">
                      <span>Manuel Göz Kırpma</span>
                      <span className="font-mono">{Math.round(manualPose.manualBlink * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={manualPose.manualBlink}
                      onChange={(e) =>
                        setManualPose((p) => ({ ...p, manualBlink: Number(e.target.value) }))
                      }
                      className="w-full accent-[#167D83]"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeControlTab === 'mesh' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium">Mesh Deformation Gücü</span>
                    <span className="font-mono">{manualPose.meshStrength.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={1.8}
                    step={0.05}
                    value={manualPose.meshStrength}
                    onChange={(e) =>
                      setManualPose((p) => ({ ...p, meshStrength: Number(e.target.value) }))
                    }
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium">İkincil Hareket Sönümleme</span>
                    <span className="font-mono">{manualPose.secondaryDamping.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={1.0}
                    step={0.05}
                    value={manualPose.secondaryDamping}
                    onChange={(e) =>
                      setManualPose((p) => ({ ...p, secondaryDamping: Number(e.target.value) }))
                    }
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium">Sol Kulak Rig Eğimi</span>
                    <span className="font-mono">{manualPose.fkEarLeftDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    value={manualPose.fkEarLeftDeg}
                    onChange={(e) =>
                      setManualPose((p) => ({ ...p, fkEarLeftDeg: Number(e.target.value) }))
                    }
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium">Sağ Kulak Rig Eğimi</span>
                    <span className="font-mono">{manualPose.fkEarRightDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    value={manualPose.fkEarRightDeg}
                    onChange={(e) =>
                      setManualPose((p) => ({ ...p, fkEarRightDeg: Number(e.target.value) }))
                    }
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <div className="sm:col-span-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveRigToPackage({
                        ...pkg,
                        rigJson: {
                          ...pkg.rigJson,
                          secondaryMotion: {
                            ...pkg.rigJson.secondaryMotion,
                            earTwitchDamping: manualPose.secondaryDamping,
                          },
                          facialRig: {
                            ...pkg.rigJson.facialRig,
                            activeExpressionId: manualPose.activeHeadMode,
                          },
                        },
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer"
                  >
                    Güncel Rig Parametrelerini JSON’a Kaydet
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mandatory Real Animation Self-Test Panel */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#102C3A] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#167D83]" />
                  Zorunlu Animasyon Doğrulama Testi
                </h3>
                <p className="text-xs text-[#536C79]">
                  Nefes alma, göz kırpma, kuyruk sallama ve yürüme döngüleri 60 kare simülasyonla ölçülür.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunSelfTest}
                className="px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer shrink-0"
              >
                Animasyon Testini Çalıştır
              </button>
            </div>

            {selfTestReport ? (
              <div
                className={`rounded-lg border p-3.5 text-xs space-y-1.5 ${
                  selfTestReport.passed
                    ? 'border-[#16A34A]/35 bg-[#16A34A]/8 text-[#102C3A]'
                    : 'border-[#D95B55]/35 bg-[#D95B55]/8 text-[#991B1B]'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                    Sonuç: {selfTestReport.passed ? 'TÜM ANİMASYON TESTLERİ GEÇTİ (PASS)' : 'FAIL'}
                  </span>
                  <span className="font-mono text-[11px] text-[#536C79]">
                    {new Date(selfTestReport.ranAt).toLocaleTimeString('tr-TR')}
                  </span>
                </div>
                <ul className="space-y-0.5 text-[11px] font-mono">
                  {selfTestReport.detailsTr.map((line) => (
                    <li key={line}>• {line}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#536C79]">
                Kimlik Kilidi öncesinde nefes, göz kırpma, kuyruk ve yürüme doğrulama testini çalıştırın.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
