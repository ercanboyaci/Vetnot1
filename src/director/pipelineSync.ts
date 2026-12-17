import { rebuildMasterTimeline } from '../director/timelineEngine.ts';
import type {
  HumanizerStructuredOutput,
  MasterTimelineJson,
  ProductionPipelineStep,
  SceneDirective,
} from '../shared/studioTypes.ts';

/**
 * Computes live 13-step Production Pipeline state linking
 * Humanized Storytelling Engine -> Voiceover -> Storyboard -> 2D Animation -> Master Timeline -> Render -> QC.
 */
export function getProductionPipelineSteps(
  humanizerOutput: HumanizerStructuredOutput | null,
  timeline: MasterTimelineJson
): ProductionPipelineStep[] {
  const approvedScript = Boolean(humanizerOutput?.userApproved);
  const validationOk = Boolean(humanizerOutput?.validationStatus.passed);
  const hasActualAudio = humanizerOutput?.actualAudioDuration !== null;

  return [
    {
      order: 1,
      id: 'scientific_research',
      titleTr: 'Scientific Research',
      status: humanizerOutput?.scientificClaims.length ? 'tamamlandi' : 'bekliyor',
      detailTr: `${humanizerOutput?.scientificClaims.length ?? 0} doğrulanmış bilimsel kaynak iddiası`,
    },
    {
      order: 2,
      id: 'initial_script',
      titleTr: 'Initial Script',
      status: humanizerOutput?.originalScript ? 'tamamlandi' : 'bekliyor',
      detailTr: `${humanizerOutput?.wordCount.original ?? 0} kelimelik ham taslak`,
    },
    {
      order: 3,
      id: 'scientific_meaning_lock',
      titleTr: 'Scientific Meaning Lock',
      status: humanizerOutput ? 'tamamlandi' : 'bekliyor',
      detailTr: 'Çekirdek anlam tokenleri ve zorunlu sağlık uyarıları kilitlendi',
    },
    {
      order: 4,
      id: 'humanizer',
      titleTr: 'Humanizer',
      status: humanizerOutput?.humanizedScript ? 'tamamlandi' : 'bekliyor',
      detailTr: `Yoğunluk: ${humanizerOutput?.intensity ?? 'dengeli'} · ${humanizerOutput?.changeLog.length ?? 0} iyileştirme`,
    },
    {
      order: 5,
      id: 'voiceover_optimization',
      titleTr: 'Voiceover Optimization',
      status: humanizerOutput?.pausePoints.length ? 'tamamlandi' : 'bekliyor',
      detailTr: `${humanizerOutput?.wordCount.humanized ?? 0} kelime · ${humanizerOutput?.emphasisWords.length ?? 0} vurgu · ${humanizerOutput?.pausePoints.length ?? 0} durak`,
    },
    {
      order: 6,
      id: 'scientific_validation',
      titleTr: 'Scientific Validation',
      status: validationOk ? 'tamamlandi' : 'aktif',
      detailTr: humanizerOutput?.validationStatus.statusCode ?? 'BEKLIYOR',
    },
    {
      order: 7,
      id: 'user_approval',
      titleTr: 'User Approval',
      status: approvedScript ? 'tamamlandi' : 'aktif',
      detailTr: approvedScript ? 'Senaryo kullanıcı tarafından onaylandı' : 'İnceleme ve onay bekleniyor',
    },
    {
      order: 8,
      id: 'voiceover_generation',
      titleTr: 'Voiceover Generation',
      status: hasActualAudio ? 'tamamlandi' : approvedScript ? 'aktif' : 'kilitli',
      detailTr: hasActualAudio
        ? `Gerçek ses süresi: ${humanizerOutput?.actualAudioDuration?.toFixed(2)} sn`
        : 'Gerçek ses üretildiğinde süre kilitlenir',
    },
    {
      order: 9,
      id: 'storyboard',
      titleTr: 'Storyboard',
      status: timeline.scenes.length === 6 ? 'tamamlandi' : 'bekliyor',
      detailTr: `${timeline.scenes.length} sahne · ${timeline.directorPlan.titleTr}`,
    },
    {
      order: 10,
      id: 'premium_2d_animation',
      titleTr: 'Premium 2D Animation',
      status: 'tamamlandi',
      detailTr: 'LAB_CAT_01 + 5 kalıcı 2D karakter korundu (değiştirilmedi)',
    },
    {
      order: 11,
      id: 'master_timeline',
      titleTr: 'Master Timeline',
      status: 'tamamlandi',
      detailTr: `${timeline.timelineSummary.totalDurationSec.toFixed(1)} sn (${timeline.timelineSummary.totalFrames30Fps} kare @ 30 FPS)`,
    },
    {
      order: 12,
      id: 'video_render',
      titleTr: 'Video Render',
      status: 'kilitli',
      detailTr: 'Tam MP4 render Aşama 2 onayı bekliyor',
    },
    {
      order: 13,
      id: 'final_qc',
      titleTr: 'Final Quality Control',
      status: validationOk ? 'aktif' : 'bekliyor',
      detailTr: 'Kalite kontrol ve görsel onay kapısı',
    },
  ];
}

/**
 * When an approved humanized script updates, automatically regenerates
 * scene voiceovers, kinetic subtitles, and scene durations across the Master Timeline
 * (preserving 2D character rigs and assets cleanly).
 */
export function syncApprovedScriptToTimeline(
  timeline: MasterTimelineJson,
  humanizer: HumanizerStructuredOutput
): MasterTimelineJson {
  const targetTotalSec = humanizer.actualAudioDuration ?? humanizer.estimatedDuration;
  const rawBeats = humanizer.sceneNarration;
  const rawSum = rawBeats.reduce((acc, b) => acc + Math.max(2, b.estimatedSec), 0) || 28;
  const scaleFactor =
    humanizer.actualAudioDuration !== null
      ? humanizer.actualAudioDuration / rawSum
      : Math.max(25, Math.min(35, targetTotalSec)) / rawSum;

  const updatedScenes: SceneDirective[] = timeline.scenes.map((scene, idx) => {
    const beat = rawBeats[idx];
    if (!beat) return scene;

    const nextDur = Math.max(2.5, Number((beat.estimatedSec * scaleFactor).toFixed(1)));
    const words = beat.narrationTr.trim().split(/\s+/);
    const mid = Math.ceil(words.length / 2);
    const sub1 = words.slice(0, mid).join(' ');
    const sub2 = words.slice(mid).join(' ');
    const halfDur = Number((nextDur / 2).toFixed(2));

    const highlightPick = (txt: string): string[] => {
      const match = humanizer.emphasisWords.find((ew) =>
        txt.toLowerCase().includes(ew.toLowerCase())
      );
      if (match) return [match];
      const last = txt.split(/\s+/).slice(-1)[0];
      return last ? [last] : [];
    };

    return {
      ...scene,
      durationSec: nextDur,
      coverTextTr: idx === 0 ? humanizer.selectedHook.split(/\s+/).slice(0, 5).join(' ').toUpperCase() : scene.coverTextTr,
      voiceover: {
        textTr: beat.narrationTr,
        startOffsetSec: 0.1,
        durationSec: Math.max(1, Number((nextDur - 0.2).toFixed(2))),
      },
      subtitles: [
        {
          id: `${scene.sceneId}_sub_a`,
          textTr: sub1,
          highlightWords: highlightPick(sub1),
          startOffsetSec: 0.1,
          endOffsetSec: sub2 ? halfDur : Number((nextDur - 0.1).toFixed(2)),
        },
        ...(sub2
          ? [
              {
                id: `${scene.sceneId}_sub_b`,
                textTr: sub2,
                highlightWords: highlightPick(sub2),
                startOffsetSec: halfDur,
                endOffsetSec: Number((nextDur - 0.1).toFixed(2)),
              },
            ]
          : []),
      ],
    };
  });

  const nextDirectorPlan = {
    ...timeline.directorPlan,
    topicTr: humanizer.topicTr,
    titleTr: humanizer.topicTr,
    hookFormulaTr: humanizer.selectedHook,
    clinicalWarningTr:
      humanizer.preservedWarnings.length > 0
        ? `Korunan uyarılar: ${humanizer.preservedWarnings.join(', ')}`
        : timeline.directorPlan.clinicalWarningTr,
    voiceoverPlan: {
      ...timeline.directorPlan.voiceoverPlan,
      totalWordCount: humanizer.wordCount.humanized,
    },
  };

  return rebuildMasterTimeline(nextDirectorPlan, updatedScenes);
}
