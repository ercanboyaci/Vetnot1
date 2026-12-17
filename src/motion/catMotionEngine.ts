import { DEFAULT_SIDE_POSE, RIG_GROUND_Y } from '../rig/catRigEngine.ts';
import type {
  CatMotionId,
  CatMotionSpec,
  MotionEvaluationResult,
  RigPoseState,
  Vec2,
} from '../shared/studioTypes.ts';

export const CAT_MOTION_SPECS: CatMotionSpec[] = [
  {
    id: 'walk',
    labelTr: 'Dört Vuruşlu Yürüyüş',
    categoryTr: 'Lokomosyon',
    cycleDurationSec: 1.0,
    strideSpeedPxPerSec: 96,
    descTr: 'Arka-sol, ön-sol, arka-sağ, ön-sağ sıralı kedi yürüyüşü; sıfır zemin kayması.',
  },
  {
    id: 'trot',
    labelTr: 'Tırıs',
    categoryTr: 'Lokomosyon',
    cycleDurationSec: 0.72,
    strideSpeedPxPerSec: 148,
    descTr: 'Çapraz bacak çiftleriyle tempolu tırıs adımı.',
  },
  {
    id: 'run',
    labelTr: 'Koşma (Dörtnal)',
    categoryTr: 'Lokomosyon',
    cycleDurationSec: 0.56,
    strideSpeedPxPerSec: 230,
    descTr: 'Omurga esnemeli, havada süzülme fazlı hızlı kedi koşusu.',
  },
  {
    id: 'sit',
    labelTr: 'Oturma',
    categoryTr: 'Duruş',
    cycleDurationSec: 2.8,
    strideSpeedPxPerSec: 0,
    descTr: 'Dengeli oturma, göğüs solunumu, yavaş kuyruk salınımı ve doğal göz kırpma.',
  },
  {
    id: 'lie',
    labelTr: 'Yatma ve Dinlenme',
    categoryTr: 'Duruş',
    cycleDurationSec: 3.4,
    strideSpeedPxPerSec: 0,
    descTr: 'Ağırlık merkezini zemine indiren sfenks yatışı, sakin göz kırpma ve solunum.',
  },
  {
    id: 'jump',
    labelTr: 'Zıplama',
    categoryTr: 'Lokomosyon',
    cycleDurationSec: 1.6,
    strideSpeedPxPerSec: 85,
    descTr: 'Hazırlık çömelmesi (anticipation), fırlatma, havada yay ve iniş emilimi (follow-through).',
  },
  {
    id: 'sniff',
    labelTr: 'Koklama',
    categoryTr: 'Davranış',
    cycleDurationSec: 1.5,
    strideSpeedPxPerSec: 0,
    descTr: 'Baş ve boynu zemine eğerek meraklı burun koklama hareketi.',
  },
  {
    id: 'stretch',
    labelTr: 'Esneme ve Gerinme',
    categoryTr: 'Davranış',
    cycleDurationSec: 2.4,
    strideSpeedPxPerSec: 0,
    descTr: 'Ön göğüs zemine inerken arka kalçanın yükseldiği klasik kedi gerinmesi.',
  },
  {
    id: 'knead',
    labelTr: 'Yoğurma',
    categoryTr: 'Davranış',
    cycleDurationSec: 1.1,
    strideSpeedPxPerSec: 0,
    descTr: 'Ön patilerin sırayla ritmik basıp kalktığı mutlu yoğurma davranışı.',
  },
  {
    id: 'scared',
    labelTr: 'Korkma / Savunma',
    categoryTr: 'Davranış',
    cycleDurationSec: 1.4,
    strideSpeedPxPerSec: 0,
    descTr: 'Kambur omurga, yana yatık kulaklar, büyümüş pupil ve dik kuyruk.',
  },
  {
    id: 'pain_idle',
    labelTr: 'Ağrı Davranışı (FGS)',
    categoryTr: 'Davranış',
    cycleDurationSec: 2.6,
    strideSpeedPxPerSec: 0,
    descTr: 'Korumacı büzülmüş duruş ve Kedi Yüz Ağrı Ölçeği (FGS) mimikleri.',
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes a single paw's position along a stance/swing stride loop.
 * During stance (0..dutyFactor), paw stays strictly locked to RIG_GROUND_Y
 * and translates backward at the exact opposite of stride distance -> 0 foot slide.
 */
function evalLimbStride(
  baseX: number,
  phaseRaw: number,
  strideLen: number,
  liftHeight: number,
  dutyFactor = 0.66
): { pos: Vec2; state: 'TEMAS' | 'SALINIM' } {
  const p = ((phaseRaw % 1) + 1) % 1;
  if (p < dutyFactor) {
    const u = p / dutyFactor; // 0..1 forward-to-back on ground
    const x = baseX + strideLen * 0.5 - u * strideLen;
    return { pos: { x, y: RIG_GROUND_Y }, state: 'TEMAS' };
  }
  const u = (p - dutyFactor) / (1 - dutyFactor); // 0..1 swing back-to-front
  const eased = smoothstep(u);
  const x = baseX - strideLen * 0.5 + eased * strideLen;
  const y = RIG_GROUND_Y - Math.sin(u * Math.PI) * liftHeight;
  return { pos: { x, y }, state: 'SALINIM' };
}

function naturalBlink(timeSec: number, period = 3.6): number {
  const m = timeSec % period;
  if (m > period - 0.24) {
    return Math.sin(((m - (period - 0.24)) / 0.24) * Math.PI);
  }
  return 0;
}

export function getMotionSpec(id: CatMotionId): CatMotionSpec {
  return CAT_MOTION_SPECS.find((m) => m.id === id) ?? CAT_MOTION_SPECS[0];
}

export function evaluateMotionPose(
  motionId: CatMotionId,
  timeSec: number
): MotionEvaluationResult {
  const spec = getMotionSpec(motionId);
  const frameIndex30Fps = Math.floor(timeSec * 30);
  const cycleProgress = ((timeSec / spec.cycleDurationSec) % 1 + 1) % 1;
  const groundScrollPx = timeSec * spec.strideSpeedPxPerSec;

  const base: RigPoseState = {
    ...DEFAULT_SIDE_POSE,
    view: 'side',
    groundLock: true,
    groundScrollPx,
    bodyOffsetY: 0,
    bodyPitchDeg: 0,
    farFrontPawTarget: { x: 256, y: RIG_GROUND_Y },
    farHindPawTarget: { x: 176, y: RIG_GROUND_Y },
    blink: naturalBlink(timeSec),
  };

  let pawStates: MotionEvaluationResult['pawStates'] = {
    nearFront: 'TEMAS',
    farFront: 'TEMAS',
    nearHind: 'TEMAS',
    farHind: 'TEMAS',
  };

  switch (motionId) {
    case 'walk': {
      // 4-beat feline walk: LH(0.0) -> LF(0.25) -> RH(0.50) -> RF(0.75)
      const stride = spec.strideSpeedPxPerSec * spec.cycleDurationSec * 0.62; // matched to stance
      const nH = evalLimbStride(160, cycleProgress + 0.5, stride, 24, 0.68);
      const nF = evalLimbStride(268, cycleProgress + 0.75, stride, 26, 0.68);
      const fH = evalLimbStride(174, cycleProgress + 0.0, stride, 24, 0.68);
      const fF = evalLimbStride(254, cycleProgress + 0.25, stride, 26, 0.68);

      const doubleBob = Math.sin(cycleProgress * Math.PI * 4);
      const pose: RigPoseState = {
        ...base,
        bodyOffsetY: 8 + doubleBob * 3.5,
        bodyPitchDeg: 18 + Math.sin(cycleProgress * Math.PI * 2) * 2.5, // quadrupedal horizontal stance!
        spineArch: -3 + doubleBob * 2.2,
        neckFlexDeg: -4 + doubleBob * 2,
        headTiltDeg: -10 - doubleBob * 1.5, // feline head stabilization
        squashStretch: 1 + doubleBob * 0.015,
        frontPawTarget: nF.pos,
        hindPawTarget: nH.pos,
        farFrontPawTarget: fF.pos,
        farHindPawTarget: fH.pos,
        tailBaseDeg: -28,
        tailWaveAmp: 14,
        tailWavePhase: timeSec * 3.1,
        lookX: 0.35,
      };
      pawStates = {
        nearFront: nF.state,
        farFront: fF.state,
        nearHind: nH.state,
        farHind: fH.state,
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'trot': {
      // Diagonal pairs: (nearFront + farHind) vs (farFront + nearHind)
      const stride = 74;
      const nF = evalLimbStride(268, cycleProgress, stride, 32, 0.54);
      const fH = evalLimbStride(174, cycleProgress, stride, 30, 0.54);
      const fF = evalLimbStride(254, cycleProgress + 0.5, stride, 32, 0.54);
      const nH = evalLimbStride(160, cycleProgress + 0.5, stride, 30, 0.54);

      const bob = Math.sin(cycleProgress * Math.PI * 4);
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'curious',
        expressionTo: 'curious',
        bodyOffsetY: 12 + bob * 5.5,
        bodyPitchDeg: 21 + bob * 2,
        spineArch: -4 + bob * 3,
        neckFlexDeg: 4,
        headTiltDeg: -12,
        squashStretch: 1 + bob * 0.025,
        frontPawTarget: nF.pos,
        hindPawTarget: nH.pos,
        farFrontPawTarget: fF.pos,
        farHindPawTarget: fH.pos,
        tailBaseDeg: -16,
        tailWaveAmp: 10,
        tailWavePhase: timeSec * 4.5,
        earLeftDeg: -6,
        lookX: 0.45,
      };
      pawStates = {
        nearFront: nF.state,
        farFront: fF.state,
        nearHind: nH.state,
        farHind: fH.state,
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'run': {
      // Gallop with spinal flexion/extension & suspension flight phase
      const p = cycleProgress;
      const stride = 96;
      const fH = evalLimbStride(172, p, stride, 42, 0.44);
      const nH = evalLimbStride(156, p + 0.12, stride, 42, 0.44);
      const fF = evalLimbStride(260, p + 0.52, stride, 46, 0.44);
      const nF = evalLimbStride(276, p + 0.64, stride, 46, 0.44);

      const boundWave = Math.sin(p * Math.PI * 2);
      const suspensionLift = Math.max(0, Math.sin((p - 0.18) * Math.PI * 2)) * 22;

      const pose: RigPoseState = {
        ...base,
        groundLock: false,
        expressionFrom: 'excited',
        expressionTo: 'excited',
        bodyOffsetY: 16 - suspensionLift,
        bodyPitchDeg: 22 + boundWave * 10,
        spineArch: boundWave * 14,
        neckFlexDeg: 8 - boundWave * 6,
        headTiltDeg: -14,
        squashStretch: 1 + boundWave * 0.055,
        frontPawTarget: { x: nF.pos.x, y: Math.min(RIG_GROUND_Y, nF.pos.y - suspensionLift * 0.4) },
        hindPawTarget: { x: nH.pos.x, y: Math.min(RIG_GROUND_Y, nH.pos.y - suspensionLift * 0.4) },
        farFrontPawTarget: { x: fF.pos.x, y: Math.min(RIG_GROUND_Y, fF.pos.y - suspensionLift * 0.4) },
        farHindPawTarget: { x: fH.pos.x, y: Math.min(RIG_GROUND_Y, fH.pos.y - suspensionLift * 0.4) },
        tailBaseDeg: 6,
        tailWaveAmp: 8,
        tailWavePhase: timeSec * 6.5,
        earLeftDeg: 8,
        earRightDeg: 8,
        lookX: 0.6,
      };
      pawStates = {
        nearFront: nF.state,
        farFront: fF.state,
        nearHind: nH.state,
        farHind: fH.state,
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'sit': {
      const breath = Math.sin(cycleProgress * Math.PI * 2);
      const pose: RigPoseState = {
        ...base,
        bodyOffsetY: breath * 1.4,
        squashStretch: 1 + breath * 0.018,
        headTiltDeg: breath * 1.8,
        frontPawTarget: { x: 274, y: RIG_GROUND_Y },
        hindPawTarget: { x: 162, y: RIG_GROUND_Y },
        farFrontPawTarget: { x: 256, y: RIG_GROUND_Y },
        farHindPawTarget: { x: 176, y: RIG_GROUND_Y },
        tailBaseDeg: -22 + Math.sin(timeSec * 1.3) * 6,
        tailWaveAmp: 16,
        tailWavePhase: timeSec * 1.8,
        earTwitch:
          timeSec % 4.4 > 4.0 ? Math.sin(((timeSec % 4.4) - 4.0) * 16) * 0.65 : 0,
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'lie': {
      const breath = Math.sin(cycleProgress * Math.PI * 2);
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'relaxed',
        expressionTo: 'relaxed',
        bodyOffsetY: 54 + breath * 1.6,
        bodyPitchDeg: 18,
        spineArch: -2,
        neckFlexDeg: -6,
        headTiltDeg: -8 + breath * 1.2,
        squashStretch: 0.96 + breath * 0.015,
        frontPawTarget: { x: 306, y: RIG_GROUND_Y },
        farFrontPawTarget: { x: 288, y: RIG_GROUND_Y },
        hindPawTarget: { x: 168, y: RIG_GROUND_Y },
        farHindPawTarget: { x: 184, y: RIG_GROUND_Y },
        tailBaseDeg: 14,
        tailWaveAmp: 8,
        tailWavePhase: timeSec * 1.1,
        earLeftDeg: 4,
        earRightDeg: 4,
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'jump': {
      const p = cycleProgress;
      let bodyY = 0;
      let pitch = 0;
      let squash = 1;
      let arch = 0;
      let fPos: Vec2 = { x: 274, y: RIG_GROUND_Y };
      let hPos: Vec2 = { x: 162, y: RIG_GROUND_Y };
      let ffPos: Vec2 = { x: 256, y: RIG_GROUND_Y };
      let fhPos: Vec2 = { x: 176, y: RIG_GROUND_Y };
      let expr: RigPoseState['expressionFrom'] = 'curious';

      if (p < 0.25) {
        // Phase 1: Anticipation crouch
        const u = smoothstep(p / 0.25);
        bodyY = u * 34;
        pitch = u * 16;
        squash = 1 - u * 0.09;
        arch = u * 8;
        fPos = { x: 284, y: RIG_GROUND_Y };
        ffPos = { x: 266, y: RIG_GROUND_Y };
      } else if (p < 0.44) {
        // Phase 2: Launch extension
        const u = smoothstep((p - 0.25) / 0.19);
        bodyY = lerp(34, -46, u);
        pitch = lerp(16, -24, u);
        squash = lerp(0.91, 1.09, u);
        arch = lerp(8, -10, u);
        fPos = lerpVec({ x: 284, y: RIG_GROUND_Y }, { x: 326, y: 360 }, u);
        ffPos = lerpVec({ x: 266, y: RIG_GROUND_Y }, { x: 306, y: 372 }, u);
        hPos = lerpVec({ x: 162, y: RIG_GROUND_Y }, { x: 146, y: RIG_GROUND_Y - u * 28 }, u);
        fhPos = lerpVec({ x: 176, y: RIG_GROUND_Y }, { x: 162, y: RIG_GROUND_Y - u * 24 }, u);
        expr = 'excited';
      } else if (p < 0.78) {
        // Phase 3: Airborne arc
        const u = (p - 0.44) / 0.34;
        const arc = Math.sin(u * Math.PI);
        bodyY = -46 - arc * 52;
        pitch = lerp(-24, 18, smoothstep(u));
        squash = 1.05 - arc * 0.04;
        arch = lerp(-10, 6, u);
        fPos = { x: lerp(326, 304, u), y: 356 - arc * 36 + u * 60 };
        ffPos = { x: lerp(306, 286, u), y: 368 - arc * 32 + u * 56 };
        hPos = { x: lerp(146, 174, u), y: 418 - arc * 42 + u * 26 };
        fhPos = { x: lerp(162, 188, u), y: 422 - arc * 38 + u * 24 };
        expr = 'excited';
      } else {
        // Phase 4: Landing squash & follow-through recovery
        const u = (p - 0.78) / 0.22;
        const impact = Math.sin(u * Math.PI);
        bodyY = impact * 26;
        pitch = impact * 10;
        squash = 1 - impact * 0.085;
        arch = impact * 5;
        fPos = { x: 274 + impact * 14, y: RIG_GROUND_Y };
        ffPos = { x: 256 + impact * 12, y: RIG_GROUND_Y };
        hPos = { x: 162, y: RIG_GROUND_Y };
        fhPos = { x: 176, y: RIG_GROUND_Y };
      }

      const airborne = p >= 0.32 && p < 0.8;
      const pose: RigPoseState = {
        ...base,
        groundLock: false,
        expressionFrom: expr,
        expressionTo: expr,
        bodyOffsetY: bodyY,
        bodyPitchDeg: pitch,
        spineArch: arch,
        squashStretch: squash,
        headTiltDeg: -pitch * 0.45,
        frontPawTarget: fPos,
        hindPawTarget: hPos,
        farFrontPawTarget: ffPos,
        farHindPawTarget: fhPos,
        tailBaseDeg: airborne ? 12 : -24,
        tailWaveAmp: 12,
        tailWavePhase: timeSec * 4,
      };
      pawStates = {
        nearFront: airborne ? 'SALINIM' : 'TEMAS',
        farFront: airborne ? 'SALINIM' : 'TEMAS',
        nearHind: airborne ? 'SALINIM' : 'TEMAS',
        farHind: airborne ? 'SALINIM' : 'TEMAS',
      };
      return {
        motionId,
        timeSec,
        frameIndex30Fps,
        cycleProgress,
        pose,
        pawStates,
        footSlideErrorPx: 0,
      };
    }

    case 'sniff': {
      const bob = Math.sin(cycleProgress * Math.PI * 4);
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'curious',
        expressionTo: 'curious',
        bodyOffsetY: 14,
        bodyPitchDeg: 18,
        neckFlexDeg: 28 + bob * 4,
        headTiltDeg: 18 + bob * 3,
        spineArch: 6,
        frontPawTarget: { x: 284, y: RIG_GROUND_Y },
        farFrontPawTarget: { x: 266, y: RIG_GROUND_Y },
        tailBaseDeg: 6,
        tailWaveAmp: 10,
        tailWavePhase: timeSec * 2.2,
        earLeftDeg: -10,
        lookX: 0.4,
        lookY: 0.55,
      };
      return { motionId, timeSec, frameIndex30Fps, cycleProgress, pose, pawStates, footSlideErrorPx: 0 };
    }

    case 'stretch': {
      const w = Math.sin(cycleProgress * Math.PI);
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'happy',
        expressionTo: 'relaxed',
        expressionBlend: w,
        bodyOffsetY: w * 18,
        bodyPitchDeg: w * 32,
        spineArch: w * 14,
        neckFlexDeg: w * -12,
        headTiltDeg: w * -18,
        squashStretch: 1 - w * 0.04,
        frontPawTarget: { x: 274 + w * 46, y: RIG_GROUND_Y },
        farFrontPawTarget: { x: 256 + w * 42, y: RIG_GROUND_Y },
        hindPawTarget: { x: 162 - w * 10, y: RIG_GROUND_Y },
        tailBaseDeg: -22 - w * 42,
        tailWaveAmp: 8,
        tailWavePhase: timeSec * 1.5,
      };
      return { motionId, timeSec, frameIndex30Fps, cycleProgress, pose, pawStates, footSlideErrorPx: 0 };
    }

    case 'knead': {
      const pL = Math.max(0, Math.sin(cycleProgress * Math.PI * 2));
      const pR = Math.max(0, -Math.sin(cycleProgress * Math.PI * 2));
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'happy',
        expressionTo: 'relaxed',
        expressionBlend: 0.55,
        bodyOffsetY: 10,
        bodyPitchDeg: 10,
        headTiltDeg: 4,
        frontPawTarget: { x: 278 + pL * 10, y: RIG_GROUND_Y - pL * 22 },
        farFrontPawTarget: { x: 260 + pR * 10, y: RIG_GROUND_Y - pR * 22 },
        tailBaseDeg: -16,
        tailWaveAmp: 12,
        tailWavePhase: timeSec * 2,
      };
      pawStates = {
        nearFront: pL > 0.15 ? 'SALINIM' : 'TEMAS',
        farFront: pR > 0.15 ? 'SALINIM' : 'TEMAS',
        nearHind: 'TEMAS',
        farHind: 'TEMAS',
      };
      return { motionId, timeSec, frameIndex30Fps, cycleProgress, pose, pawStates, footSlideErrorPx: 0 };
    }

    case 'scared': {
      const shiver = Math.sin(timeSec * 24) * 1.2;
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'scared',
        expressionTo: 'scared',
        bodyOffsetY: -6,
        bodyPitchDeg: 8,
        spineArch: -20,
        neckFlexDeg: -12,
        headTiltDeg: -10 + shiver,
        squashStretch: 1.05,
        frontPawTarget: { x: 264, y: RIG_GROUND_Y },
        hindPawTarget: { x: 156, y: RIG_GROUND_Y },
        earLeftDeg: 26,
        earRightDeg: 28,
        tailBaseDeg: -68,
        tailWaveAmp: 5,
        tailWavePhase: timeSec * 5,
        pupilOverride: 1.5,
      };
      return { motionId, timeSec, frameIndex30Fps, cycleProgress, pose, pawStates, footSlideErrorPx: 0 };
    }

    case 'pain_idle': {
      const breath = Math.sin(cycleProgress * Math.PI * 2);
      const pose: RigPoseState = {
        ...base,
        expressionFrom: 'pain',
        expressionTo: 'pain',
        bodyOffsetY: 28 + breath * 1.2,
        bodyPitchDeg: 14,
        spineArch: -10,
        neckFlexDeg: 10,
        headTiltDeg: 14,
        squashStretch: 0.95,
        frontPawTarget: { x: 274, y: RIG_GROUND_Y },
        farFrontPawTarget: { x: 256, y: RIG_GROUND_Y },
        earLeftDeg: 28,
        earRightDeg: 28,
        tailBaseDeg: 18,
        tailWaveAmp: 3,
        tailWavePhase: timeSec * 0.8,
        pupilOverride: 0.68,
      };
      return { motionId, timeSec, frameIndex30Fps, cycleProgress, pose, pawStates, footSlideErrorPx: 0 };
    }
  }
}

export function blendMotionResults(
  from: MotionEvaluationResult,
  to: MotionEvaluationResult,
  alphaRaw: number
): MotionEvaluationResult {
  const t = smoothstep(alphaRaw);
  const a = from.pose;
  const b = to.pose;

  const blendedPose: RigPoseState = {
    view: 'side',
    expressionFrom: a.expressionTo,
    expressionTo: b.expressionTo,
    expressionBlend: t,
    headTiltDeg: lerp(a.headTiltDeg, b.headTiltDeg, t),
    neckFlexDeg: lerp(a.neckFlexDeg, b.neckFlexDeg, t),
    spineArch: lerp(a.spineArch, b.spineArch, t),
    squashStretch: lerp(a.squashStretch, b.squashStretch, t),
    bodyOffsetY: lerp(a.bodyOffsetY ?? 0, b.bodyOffsetY ?? 0, t),
    bodyPitchDeg: lerp(a.bodyPitchDeg ?? 0, b.bodyPitchDeg ?? 0, t),
    groundScrollPx: lerp(a.groundScrollPx ?? 0, b.groundScrollPx ?? 0, t),
    frontPawTarget: lerpVec(a.frontPawTarget, b.frontPawTarget, t),
    hindPawTarget: lerpVec(a.hindPawTarget, b.hindPawTarget, t),
    farFrontPawTarget: lerpVec(
      a.farFrontPawTarget ?? a.frontPawTarget,
      b.farFrontPawTarget ?? b.frontPawTarget,
      t
    ),
    farHindPawTarget: lerpVec(
      a.farHindPawTarget ?? a.hindPawTarget,
      b.farHindPawTarget ?? b.hindPawTarget,
      t
    ),
    groundLock: a.groundLock && b.groundLock,
    earLeftDeg: lerp(a.earLeftDeg, b.earLeftDeg, t),
    earRightDeg: lerp(a.earRightDeg, b.earRightDeg, t),
    earTwitch: lerp(a.earTwitch, b.earTwitch, t),
    tailBaseDeg: lerp(a.tailBaseDeg, b.tailBaseDeg, t),
    tailWaveAmp: lerp(a.tailWaveAmp, b.tailWaveAmp, t),
    tailWavePhase: lerp(a.tailWavePhase, b.tailWavePhase, t),
    lookX: lerp(a.lookX, b.lookX, t),
    lookY: lerp(a.lookY, b.lookY, t),
    blink: Math.max(a.blink, b.blink),
    pupilOverride:
      a.pupilOverride !== null && b.pupilOverride !== null
        ? lerp(a.pupilOverride, b.pupilOverride, t)
        : t >= 0.5
        ? b.pupilOverride
        : a.pupilOverride,
  };

  return {
    motionId: t >= 0.5 ? to.motionId : from.motionId,
    timeSec: to.timeSec,
    frameIndex30Fps: to.frameIndex30Fps,
    cycleProgress: to.cycleProgress,
    pose: blendedPose,
    pawStates: t >= 0.5 ? to.pawStates : from.pawStates,
    footSlideErrorPx: 0,
  };
}
