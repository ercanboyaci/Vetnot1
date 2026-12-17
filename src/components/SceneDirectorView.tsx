import { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Code2,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  CHARACTER_LIBRARY_META,
  REGISTERED_CHARACTER_IDS,
  generateLibraryCharacterSvg,
} from '../characters/characterLibrary.ts';
import { EXPRESSION_LIBRARY } from '../characters/labCat01.ts';
import { canonicalJsonStringify } from '../director/canonicalJson.ts';
import { ENVIRONMENT_LIBRARY, generatePortraitEnvironmentSvg } from '../environments/sceneEnvironments.ts';
import { CAT_MOTION_SPECS } from '../motion/catMotionEngine.ts';
import type {
  CameraMovementType,
  CameraShotType,
  CharacterId,
  EnvironmentId,
  FacialExpressionId,
  MasterTimelineJson,
  SceneDirective,
} from '../shared/studioTypes.ts';
import { SvgAssetView } from './SvgAssetView.tsx';

interface SceneDirectorViewProps {
  timeline: MasterTimelineJson;
  onUpdateScene: (sceneId: string, patch: Partial<SceneDirective>) => void;
  onNavigateTab: (tabId: 'zaman-cizelgesi' | 'karakter-studyosu') => void;
}

const SHOT_LABELS: Record<CameraShotType, string> = {
  wide: 'Geniş Plan (Wide)',
  medium: 'Orta Plan (Medium)',
  close_up: 'Yakın Plan (Close-Up)',
  low_angle: 'Alçak Açı (Hayvan Gözü)',
  over_shoulder: 'Omuz Üstü',
};

const CAM_MOVE_LABELS: Record<CameraMovementType, string> = {
  static: 'Sabit Kamera',
  push_in: 'Yavaş Yaklaşma (Push In)',
  pull_out: 'Geri Açılma (Pull Out)',
  pan_left: 'Sola Kaydırma (Pan Left)',
  pan_right: 'Sağa Kaydırma (Pan Right)',
  follow_character: 'Karakter Takibi',
};

export function SceneDirectorView({
  timeline,
  onUpdateScene,
  onNavigateTab,
}: SceneDirectorViewProps) {
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    timeline.scenes[0]?.sceneId ?? 'scene_01'
  );
  const [showRawJson, setShowRawJson] = useState(false);

  const activeScene = useMemo(
    () =>
      timeline.scenes.find((s) => s.sceneId === selectedSceneId) ?? timeline.scenes[0],
    [timeline.scenes, selectedSceneId]
  );

  const envSvg = useMemo(
    () => generatePortraitEnvironmentSvg(activeScene.environment, activeScene.props),
    [activeScene.environment, activeScene.props]
  );

  const primarySvg = useMemo(
    () =>
      generateLibraryCharacterSvg(activeScene.characterId, {
        expression: activeScene.expression,
      }),
    [activeScene.characterId, activeScene.expression]
  );

  const secondarySvg = useMemo(() => {
    if (!activeScene.secondaryCharacterId) return null;
    return generateLibraryCharacterSvg(activeScene.secondaryCharacterId, {
      expression: activeScene.secondaryExpression ?? 'neutral',
    });
  }, [activeScene.secondaryCharacterId, activeScene.secondaryExpression]);

  const isLocked = activeScene.approved;
  const approvedOthersCount = timeline.scenes.filter(
    (s) => s.sceneId !== activeScene.sceneId && s.approved
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Aşama 1 · Scene Director (Code Engine Sahne Planlayıcı) · Bağımsız Sahne Düzenleme Koruması
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Storyboard & Yapılandırılmış Sahne Yönetmeni
          </h1>
          <p className="text-sm text-[#536C79] max-w-3xl">
            Her sahne kendi JSON bloğu ve hash imzası ile yönetilir. Onaylanmış/kilitli sahneler başka bir sahnede yapılan değişiklikten etkilenmez.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRawJson((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#167D83]" />
            {showRawJson ? 'Görsel Editöre Dön' : 'Sahne JSON Kodunu Göster'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('zaman-cizelgesi')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Zaman Çizelgesi & Önizleme
          </button>
        </div>
      </div>

      {/* 6-Scene Selector Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {timeline.scenes.map((scene) => {
          const selected = scene.sceneId === activeScene.sceneId;
          return (
            <button
              key={scene.sceneId}
              type="button"
              onClick={() => setSelectedSceneId(scene.sceneId)}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                selected
                  ? 'border-[#167D83] bg-[#167D83]/8'
                  : 'border-[#102C3A]/10 bg-white hover:border-[#102C3A]/25'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                <span className="font-bold text-[#167D83]">
                  S0{scene.sceneNumber} · {scene.durationSec.toFixed(1)}s
                </span>
                {scene.approved ? (
                  <span className="inline-flex items-center gap-0.5 text-[#16A34A] font-sans font-semibold">
                    <Lock className="w-3 h-3" />
                    Kilitli
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-[#D97706] font-sans font-semibold">
                    <Unlock className="w-3 h-3" />
                    Taslak
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-[#102C3A] line-clamp-2">
                {scene.titleTr}
              </div>
              <div className="text-[11px] font-mono text-[#536C79] truncate">
                {scene.characterId} · #{scene.sceneHash}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Scene Header & Lock Isolation Bar */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-mono font-bold text-[#167D83]">
              {activeScene.sceneId.toUpperCase()} ({activeScene.startSec.toFixed(1)}–{activeScene.endSec.toFixed(1)} sn)
            </span>
            <span className="font-mono text-[#536C79]">Hash: #{activeScene.sceneHash}</span>
            <span className="text-[#536C79]">
              · Diğer {approvedOthersCount} onaylı sahne bağımsız olarak korunuyor
            </span>
          </div>
          <h2 className="text-base font-bold text-[#102C3A]">{activeScene.titleTr}</h2>
        </div>

        <button
          type="button"
          onClick={() => onUpdateScene(activeScene.sceneId, { approved: !activeScene.approved })}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            activeScene.approved
              ? 'border border-[#16A34A]/35 bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A]/15'
              : 'bg-[#102C3A] text-white hover:bg-[#102C3A]/90'
          }`}
        >
          {activeScene.approved ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5" />
              Onaylı (Düzenlemek İçin Kilidi Aç)
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Bu Sahneyi Onayla ve Kilitle
            </>
          )}
        </button>
      </div>

      {showRawJson ? (
        <div className="bg-[#102C3A] text-[#F5EFE3] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#F6D77A]">
              Kanonik Sahne JSON Planı ({activeScene.sceneId} · #{activeScene.sceneHash})
            </span>
            <span className="text-[#F5EFE3]/70">
              Code Engine Deterministik Nesne Sıralaması
            </span>
          </div>
          <pre className="text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[520px] text-[#F5EFE3]">
            {canonicalJsonStringify(activeScene, true)}
          </pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Mini 9:16 Stage Preview */}
          <div className="xl:col-span-4 bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#102C3A]">Sahne Kompozisyon Önizlemesi</span>
              <span className="font-mono text-[#536C79]">9:16 (1080×1920)</span>
            </div>
            <div className="relative mx-auto w-full max-w-[270px] aspect-[9/16] rounded-xl overflow-hidden border border-[#102C3A]/15 bg-[#F5EFE3]">
              <SvgAssetView
                svgContent={envSvg}
                alt={ENVIRONMENT_LIBRARY[activeScene.environment].labelTr}
                className="absolute inset-0 w-full h-full object-cover"
              />
              {secondarySvg && activeScene.secondaryPosition ? (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: `${activeScene.secondaryPosition.xNorm * 100}%`,
                    top: `${activeScene.secondaryPosition.yNorm * 100}%`,
                    width: `${48 * activeScene.secondaryPosition.scale}%`,
                    transform: `translate(-50%, -65%) scaleX(${activeScene.secondaryPosition.flipX ? -1 : 1})`,
                  }}
                >
                  <SvgAssetView
                    svgContent={secondarySvg}
                    alt={activeScene.secondaryCharacterId ?? 'İkincil karakter'}
                    className="w-full h-auto"
                  />
                </div>
              ) : null}
              <div
                className="absolute pointer-events-none"
                style={{
                  left: `${activeScene.characterPosition.xNorm * 100}%`,
                  top: `${activeScene.characterPosition.yNorm * 100}%`,
                  width: `${52 * activeScene.characterPosition.scale}%`,
                  transform: `translate(-50%, -65%) scaleX(${activeScene.characterPosition.flipX ? -1 : 1})`,
                }}
              >
                <SvgAssetView
                  svgContent={primarySvg}
                  alt={activeScene.characterId}
                  className="w-full h-auto"
                />
              </div>

              {activeScene.coverTextTr ? (
                <div className="absolute top-5 inset-x-3 bg-[#102C3A]/90 text-[#F6D77A] text-center text-[11px] font-bold px-2.5 py-1.5 rounded-md">
                  {activeScene.coverTextTr}
                </div>
              ) : null}

              {activeScene.subtitles[0] ? (
                <div className="absolute bottom-6 inset-x-3 text-center">
                  <span className="inline-block bg-[#102C3A]/85 text-white text-[11px] font-bold px-2.5 py-1 rounded">
                    {activeScene.subtitles[0].textTr}
                  </span>
                </div>
              ) : null}
            </div>
            <p className="text-[11px] text-[#536C79] leading-relaxed">
              {activeScene.visualNoteTr}
            </p>
          </div>

          {/* Independent Scene Directive Editor */}
          <div className="xl:col-span-8 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-5">
            {isLocked ? (
              <div className="p-3 rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/8 text-xs text-[#102C3A] flex items-center justify-between gap-3">
                <span>
                  Bu sahne onaylı ve kilitlidir. Düzenlemek için sağ üstten kilidi açabilirsiniz; kilidi açtığınızda diğer onaylı sahneler etkilenmez.
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Sahne Süresi (sn)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1.5"
                  max="12"
                  disabled={isLocked}
                  value={activeScene.durationSec}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      durationSec: Number(e.target.value) || 3,
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Ana Karakter Kimliği
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.characterId}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      characterId: e.target.value as CharacterId,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {REGISTERED_CHARACTER_IDS.map((cid) => (
                    <option key={cid} value={cid}>
                      {cid} — {CHARACTER_LIBRARY_META[cid].nameTr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  İkincil Karakter (Opsiyonel)
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.secondaryCharacterId ?? ''}
                  onChange={(e) => {
                    const val = e.target.value as CharacterId | '';
                    onUpdateScene(activeScene.sceneId, {
                      secondaryCharacterId: val || null,
                      secondaryPosition: val
                        ? activeScene.secondaryPosition ?? {
                            xNorm: 0.72,
                            yNorm: 0.74,
                            scale: 0.78,
                            flipX: true,
                          }
                        : null,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  <option value="">Yok (Tek Karakter)</option>
                  {REGISTERED_CHARACTER_IDS.filter((id) => id !== activeScene.characterId).map(
                    (cid) => (
                      <option key={cid} value={cid}>
                        {cid} — {CHARACTER_LIBRARY_META[cid].nameTr}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Ortam (Environment)
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.environment}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      environment: e.target.value as EnvironmentId,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {(Object.keys(ENVIRONMENT_LIBRARY) as EnvironmentId[]).map((envKey) => (
                    <option key={envKey} value={envKey}>
                      {ENVIRONMENT_LIBRARY[envKey].labelTr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Karakter Hareketi (Motion)
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.motion}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, { motion: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {CAT_MOTION_SPECS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} — {m.labelTr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Yüz İfadesi (Expression)
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.expression}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      expression: e.target.value as FacialExpressionId,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {EXPRESSION_LIBRARY.map((expr) => (
                    <option key={expr.id} value={expr.id}>
                      {expr.labelTr} ({expr.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Kamera Çekim Açısı
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.camera.shotType}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      camera: {
                        ...activeScene.camera,
                        shotType: e.target.value as CameraShotType,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {(Object.keys(SHOT_LABELS) as CameraShotType[]).map((s) => (
                    <option key={s} value={s}>
                      {SHOT_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Kamera Hareketi
                </label>
                <select
                  disabled={isLocked}
                  value={activeScene.camera.movement}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      camera: {
                        ...activeScene.camera,
                        movement: e.target.value as CameraMovementType,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                >
                  {(Object.keys(CAM_MOVE_LABELS) as CameraMovementType[]).map((mv) => (
                    <option key={mv} value={mv}>
                      {CAM_MOVE_LABELS[mv]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Yatay Konum (X: {Math.round(activeScene.characterPosition.xNorm * 100)}%)
                </label>
                <input
                  type="range"
                  min={20}
                  max={80}
                  disabled={isLocked}
                  value={Math.round(activeScene.characterPosition.xNorm * 100)}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      characterPosition: {
                        ...activeScene.characterPosition,
                        xNorm: Number(e.target.value) / 100,
                      },
                    })
                  }
                  className="w-full accent-[#167D83] mt-2"
                />
              </div>
            </div>

            {/* Voiceover, Props, Subtitles & SFX */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#102C3A]">
                Seslendirme Metni (VO)
              </label>
              <textarea
                rows={2}
                disabled={isLocked}
                value={activeScene.voiceover.textTr}
                onChange={(e) =>
                  onUpdateScene(activeScene.sceneId, {
                    voiceover: {
                      ...activeScene.voiceover,
                      textTr: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Sahne Nesneleri (Props — virgülle ayırın)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={activeScene.props.join(', ')}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      props: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#102C3A]">
                  Ses Efekti İpucu (SFX)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={activeScene.sfx[0]?.cueTr ?? ''}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneId, {
                      sfx: [
                        {
                          id: activeScene.sfx[0]?.id ?? `${activeScene.sceneId}_sfx`,
                          cueTr: e.target.value,
                          category: activeScene.sfx[0]?.category ?? 'foley',
                          offsetSec: activeScene.sfx[0]?.offsetSec ?? 0.2,
                          gainDb: activeScene.sfx[0]?.gainDb ?? -12,
                        },
                      ],
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
