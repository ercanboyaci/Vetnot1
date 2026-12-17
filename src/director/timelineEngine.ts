import { CHARACTER_LIBRARY_META } from '../characters/characterLibrary.ts';
import { evaluateMotionPose } from '../motion/catMotionEngine.ts';
import { solveCatRig } from '../rig/catRigEngine.ts';
import type {
  AiDirectorPlan,
  CatMotionId,
  CharacterId,
  MasterTimelineJson,
  SceneDirective,
  SceneSfxCue,
  SceneSubtitleCue,
  SolvedRigData,
} from '../shared/studioTypes.ts';
import { canonicalJsonStringify, deterministicHashHex } from './canonicalJson.ts';

const VALID_CAT_MOTIONS = new Set<string>([
  'walk',
  'trot',
  'run',
  'sit',
  'lie',
  'jump',
  'sniff',
  'stretch',
  'knead',
  'scared',
  'pain_idle',
]);

/**
 * Computes an immutable structural hash of a scene's creative & timing payload.
 * Excludes `startSec`, `endSec`, `approved`, and `sceneHash` itself so that:
 *  - Approving/locking a scene doesn't mutate its content hash
 *  - Editing scene B does not touch or invalidate approved scene A's hash.
 */
export function computeSceneHash(
  scene: Omit<SceneDirective, 'startSec' | 'endSec' | 'sceneHash'> | SceneDirective
): string {
  const payload = {
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    titleTr: scene.titleTr,
    narrativeBeat: scene.narrativeBeat,
    durationSec: Number(scene.durationSec.toFixed(2)),
    characterId: scene.characterId,
    secondaryCharacterId: scene.secondaryCharacterId ?? null,
    characterPosition: scene.characterPosition,
    secondaryPosition: scene.secondaryPosition ?? null,
    motion: scene.motion,
    expression: scene.expression,
    secondaryExpression: scene.secondaryExpression ?? null,
    environment: scene.environment,
    props: scene.props,
    camera: scene.camera,
    voiceover: scene.voiceover,
    subtitles: scene.subtitles,
    sfx: scene.sfx,
    coverTextTr: scene.coverTextTr ?? null,
    visualNoteTr: scene.visualNoteTr,
    transitionOut: scene.transitionOut,
  };
  return deterministicHashHex(canonicalJsonStringify(payload));
}

export function rebuildMasterTimeline(
  directorPlan: AiDirectorPlan,
  inputScenes: SceneDirective[]
): MasterTimelineJson {
  let cursor = 0;
  const normalizedScenes: SceneDirective[] = inputScenes.map((scene, idx) => {
    const duration = Math.max(1.5, Math.min(12, Number(scene.durationSec.toFixed(2))));
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + duration).toFixed(2));
    cursor = endSec;

    const updated: SceneDirective = {
      ...scene,
      sceneNumber: idx + 1,
      durationSec: duration,
      startSec,
      endSec,
      sceneHash: computeSceneHash({ ...scene, sceneNumber: idx + 1, durationSec: duration }),
    };
    return updated;
  });

  const totalDurationSec = Number(cursor.toFixed(2));
  const totalFrames30Fps = Math.round(totalDurationSec * 30);
  const approvedSceneCount = normalizedScenes.filter((s) => s.approved).length;
  const usedIds = Array.from(
    new Set(
      normalizedScenes.flatMap((s) =>
        s.secondaryCharacterId ? [s.characterId, s.secondaryCharacterId] : [s.characterId]
      )
    )
  ).filter((id): id is CharacterId => id in CHARACTER_LIBRARY_META);

  const nextDirectorPlan: AiDirectorPlan = {
    ...directorPlan,
    totalDurationSec,
  };

  const timelineDigest = deterministicHashHex(
    canonicalJsonStringify({
      projectId: nextDirectorPlan.projectId,
      sceneHashes: normalizedScenes.map((s) => `${s.sceneId}:${s.sceneHash}:${s.durationSec}`),
    })
  );

  return {
    schemaVersion: 'vetshort-master-timeline-v1',
    adaptedFromArchitecture:
      'doorlessai/stickman-video-director — Code Engine (B) Canonical JSON & Per-Scene Isolation',
    licenseAttribution:
      'MIT License (Copyright 2026 Stickman Video Director contributors) — Mimari uyarlama; sıfır stickman görseli.',
    renderSpec: {
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      fps: 30,
      plannedVideoCodec: 'H.264',
      plannedAudioCodec: 'AAC',
      fullRenderEnabled: false,
    },
    directorPlan: nextDirectorPlan,
    scenes: normalizedScenes,
    timelineSummary: {
      sceneCount: normalizedScenes.length,
      totalDurationSec,
      totalFrames30Fps,
      approvedSceneCount,
      characterIdsUsed: usedIds,
      timelineDigest,
    },
  };
}

/**
 * Updates a single unapproved scene cleanly without mutating any other scene objects or hashes.
 */
export function updateIndependentScene(
  timeline: MasterTimelineJson,
  sceneId: string,
  patch: Partial<SceneDirective>
): MasterTimelineJson {
  const nextScenes = timeline.scenes.map((scene) => {
    if (scene.sceneId !== sceneId) {
      return scene; // untouched reference
    }
    if (scene.approved && patch.approved !== false) {
      // Locked approved scenes cannot be mutated unless explicitly unlocked first
      return scene;
    }
    const merged: SceneDirective = {
      ...scene,
      ...patch,
    };
    return merged;
  });

  return rebuildMasterTimeline(timeline.directorPlan, nextScenes);
}

export interface TimelineFrameEvaluation {
  globalTimeSec: number;
  frameIndex30Fps: number;
  scene: SceneDirective;
  sceneLocalTimeSec: number;
  sceneProgress: number;
  cameraZoom: number;
  cameraPanX: number;
  cameraPanY: number;
  activeSubtitle: SceneSubtitleCue | null;
  activeSfxCues: SceneSfxCue[];
  primaryCatRig: SolvedRigData | null;
  secondaryCatRig: SolvedRigData | null;
}

export function evaluateMasterTimelineAtTime(
  timeline: MasterTimelineJson,
  rawTimeSec: number
): TimelineFrameEvaluation {
  const total = Math.max(0.1, timeline.timelineSummary.totalDurationSec);
  const globalTimeSec = Math.max(0, Math.min(total - 0.0001, rawTimeSec));
  const frameIndex30Fps = Math.floor(globalTimeSec * 30);

  const scene =
    timeline.scenes.find((s) => globalTimeSec >= s.startSec && globalTimeSec < s.endSec) ??
    timeline.scenes[timeline.scenes.length - 1];

  const sceneLocalTimeSec = Math.max(0, globalTimeSec - scene.startSec);
  const sceneProgress = Math.max(
    0,
    Math.min(1, sceneLocalTimeSec / Math.max(0.1, scene.durationSec))
  );

  // Smooth cubic ease for camera zoom & pan
  const ease = sceneProgress < 0.5
    ? 4 * sceneProgress * sceneProgress * sceneProgress
    : 1 - Math.pow(-2 * sceneProgress + 2, 3) / 2;

  const cameraZoom =
    scene.camera.startZoom + (scene.camera.endZoom - scene.camera.startZoom) * ease;
  const cameraPanX = scene.camera.panX * ease;
  const cameraPanY = scene.camera.panY * ease;

  const activeSubtitle =
    scene.subtitles.find(
      (sub) =>
        sceneLocalTimeSec >= sub.startOffsetSec && sceneLocalTimeSec <= sub.endOffsetSec
    ) ?? null;

  const activeSfxCues = scene.sfx.filter(
    (sfx) => Math.abs(sceneLocalTimeSec - sfx.offsetSec) <= 0.45
  );

  const solveCatIfPrimary = (charId: CharacterId | null, expr: SceneDirective['expression'], motionId: string): SolvedRigData | null => {
    if (charId !== 'LAB_CAT_01') return null;
    const safeMotion: CatMotionId = VALID_CAT_MOTIONS.has(motionId)
      ? (motionId as CatMotionId)
      : 'sit';
    const motionEval = evaluateMotionPose(safeMotion, sceneLocalTimeSec);
    return solveCatRig({
      ...motionEval.pose,
      expressionFrom: expr,
      expressionTo: expr,
      expressionBlend: 1,
    });
  };

  return {
    globalTimeSec,
    frameIndex30Fps,
    scene,
    sceneLocalTimeSec,
    sceneProgress,
    cameraZoom,
    cameraPanX,
    cameraPanY,
    activeSubtitle,
    activeSfxCues,
    primaryCatRig: solveCatIfPrimary(scene.characterId, scene.expression, scene.motion),
    secondaryCatRig: solveCatIfPrimary(
      scene.secondaryCharacterId,
      scene.secondaryExpression ?? 'neutral',
      'sit'
    ),
  };
}
