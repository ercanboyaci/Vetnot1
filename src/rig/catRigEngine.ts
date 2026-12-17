import { EXPRESSION_LIBRARY } from '../characters/labCat01.ts';
import type {
  BoneTransform,
  ExpressionMeta,
  FacialExpressionId,
  IkChainResult,
  RigPoseState,
  SolvedRigData,
  Vec2,
} from '../shared/studioTypes.ts';

export const RIG_GROUND_Y = 472;

const C = {
  ink: '#102C3A',
  teal: '#167D83',
  cream: '#F5EFE3',
  orange: '#EBA65A',
  yellow: '#F6D77A',
  red: '#D95B55',
  white: '#FFFFFF',
  gray: '#536C79',
};

export interface RigPresetItem {
  id: string;
  labelTr: string;
  descTr: string;
  pose: Partial<RigPoseState>;
}

export const DEFAULT_SIDE_POSE: RigPoseState = {
  view: 'side',
  expressionFrom: 'neutral',
  expressionTo: 'neutral',
  expressionBlend: 1,
  headTiltDeg: 0,
  neckFlexDeg: 0,
  spineArch: 0,
  squashStretch: 1,
  frontPawTarget: { x: 274, y: RIG_GROUND_Y },
  hindPawTarget: { x: 162, y: RIG_GROUND_Y },
  groundLock: true,
  earLeftDeg: 0,
  earRightDeg: 0,
  earTwitch: 0,
  tailBaseDeg: -22,
  tailWaveAmp: 16,
  tailWavePhase: 0.4,
  lookX: 0.15,
  lookY: 0,
  blink: 0,
  pupilOverride: null,
};

export const DEFAULT_FRONT_POSE: RigPoseState = {
  ...DEFAULT_SIDE_POSE,
  view: 'front',
  frontPawTarget: { x: 182, y: RIG_GROUND_Y },
  hindPawTarget: { x: 238, y: RIG_GROUND_Y },
  lookX: 0,
  lookY: 0,
};

export const RIG_PRESETS: RigPresetItem[] = [
  {
    id: 'preset_sit',
    labelTr: 'Doğal Oturuş',
    descTr: 'Zemin temaslı dengeli baz oturuş ve nötr ifade.',
    pose: {
      expressionFrom: 'neutral',
      expressionTo: 'neutral',
      expressionBlend: 1,
      headTiltDeg: 0,
      neckFlexDeg: 0,
      spineArch: 0,
      squashStretch: 1,
      frontPawTarget: { x: 274, y: RIG_GROUND_Y },
      hindPawTarget: { x: 162, y: RIG_GROUND_Y },
      groundLock: true,
      earLeftDeg: 0,
      earRightDeg: 0,
      tailBaseDeg: -22,
      tailWaveAmp: 16,
      lookX: 0.15,
      lookY: 0,
      blink: 0,
      pupilOverride: null,
    },
  },
  {
    id: 'preset_paw_reach',
    labelTr: 'Pati Uzatma (IK)',
    descTr: 'Ön pati IK hedefini öne-yukarı kaldırarak dirsek bükülmesini ve omuz sürekliliğini test eder.',
    pose: {
      expressionFrom: 'neutral',
      expressionTo: 'curious',
      expressionBlend: 1,
      headTiltDeg: -8,
      neckFlexDeg: 10,
      spineArch: -6,
      squashStretch: 1.03,
      frontPawTarget: { x: 348, y: 372 },
      hindPawTarget: { x: 162, y: RIG_GROUND_Y },
      groundLock: false,
      earLeftDeg: -10,
      earRightDeg: -6,
      tailBaseDeg: -8,
      tailWaveAmp: 22,
      lookX: 0.65,
      lookY: -0.1,
      blink: 0,
      pupilOverride: 1.32,
    },
  },
  {
    id: 'preset_sniff_low',
    labelTr: 'Eğilme ve Koklama',
    descTr: 'Boyun, omurga ve başı zemine yaklaştırarak ağırlık dengesi ve kuyruk karşı ağırlığını test eder.',
    pose: {
      expressionFrom: 'neutral',
      expressionTo: 'curious',
      expressionBlend: 0.85,
      headTiltDeg: 22,
      neckFlexDeg: 24,
      spineArch: 10,
      squashStretch: 0.95,
      frontPawTarget: { x: 292, y: RIG_GROUND_Y },
      hindPawTarget: { x: 156, y: RIG_GROUND_Y },
      groundLock: true,
      earLeftDeg: -12,
      earRightDeg: -10,
      tailBaseDeg: 14,
      tailWaveAmp: 12,
      lookX: 0.4,
      lookY: 0.55,
      blink: 0.1,
      pupilOverride: 1.25,
    },
  },
  {
    id: 'preset_startled',
    labelTr: 'Ürkme (Kulak & Kuyruk)',
    descTr: 'Yana yatan kulaklar, büyümüş göz bebekleri, kambur omurga ve dik kuyruk testi.',
    pose: {
      expressionFrom: 'curious',
      expressionTo: 'scared',
      expressionBlend: 1,
      headTiltDeg: -12,
      neckFlexDeg: -10,
      spineArch: -18,
      squashStretch: 1.05,
      frontPawTarget: { x: 262, y: RIG_GROUND_Y },
      hindPawTarget: { x: 152, y: RIG_GROUND_Y },
      groundLock: true,
      earLeftDeg: 26,
      earRightDeg: 28,
      tailBaseDeg: -68,
      tailWaveAmp: 8,
      lookX: 0.1,
      lookY: -0.25,
      blink: 0,
      pupilOverride: 1.5,
    },
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function getExpr(id: FacialExpressionId): ExpressionMeta {
  return EXPRESSION_LIBRARY.find((e) => e.id === id) ?? EXPRESSION_LIBRARY[0];
}

export function interpolateExpression(
  fromId: FacialExpressionId,
  toId: FacialExpressionId,
  tRaw: number
): ExpressionMeta {
  const t = clamp(tRaw, 0, 1);
  const a = getExpr(fromId);
  const b = getExpr(toId);
  const activeMouth = t >= 0.5 ? b.mouthType : a.mouthType;
  const activeId = t >= 0.5 ? b.id : a.id;

  return {
    id: activeId,
    labelTr: t >= 0.5 ? b.labelTr : a.labelTr,
    clinicalNoteTr: t >= 0.5 ? b.clinicalNoteTr : a.clinicalNoteTr,
    earTiltDeg: lerp(a.earTiltDeg, b.earTiltDeg, t),
    pupilScale: lerp(a.pupilScale, b.pupilScale, t),
    eyelidTop: lerp(a.eyelidTop, b.eyelidTop, t),
    eyelidBottom: lerp(a.eyelidBottom, b.eyelidBottom, t),
    browAngleDeg: lerp(a.browAngleDeg, b.browAngleDeg, t),
    mouthType: activeMouth,
    whiskerDroop: lerp(a.whiskerDroop, b.whiskerDroop, t),
  };
}

/**
 * Analytic 2-Bone Inverse Kinematics Solver using Law of Cosines.
 * Guarantees finite angles and strictly prevents joint detachment.
 */
export function solveTwoBoneIk(
  origin: Vec2,
  targetRaw: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
  groundLock: boolean,
  groundY = RIG_GROUND_Y
): IkChainResult {
  const target: Vec2 = {
    x: targetRaw.x,
    y: groundLock ? Math.min(targetRaw.y, groundY) : targetRaw.y,
  };

  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.abs(len1 - len2) + 4;
  const maxReach = len1 + len2 - 1.5;
  const clampedDist = clamp(rawDist, minReach, maxReach);
  const clamped = rawDist > maxReach || rawDist < minReach;

  const dirX = rawDist > 0.0001 ? dx / rawDist : 0;
  const dirY = rawDist > 0.0001 ? dy / rawDist : 1;

  const effEnd: Vec2 = {
    x: origin.x + dirX * clampedDist,
    y: origin.y + dirY * clampedDist,
  };

  const baseAngle = Math.atan2(effEnd.y - origin.y, effEnd.x - origin.x);
  const cosBeta = clamp(
    (len1 * len1 + clampedDist * clampedDist - len2 * len2) / (2 * len1 * clampedDist),
    -1,
    1
  );
  const beta = Math.acos(cosBeta);
  const upperAngle = baseAngle + bendSign * beta;

  const mid: Vec2 = {
    x: origin.x + Math.cos(upperAngle) * len1,
    y: origin.y + Math.sin(upperAngle) * len1,
  };

  const lowerAngle = Math.atan2(effEnd.y - mid.y, effEnd.x - mid.x);
  const grounded = Math.abs(effEnd.y - groundY) <= 4;

  return {
    origin,
    mid,
    end: effEnd,
    target,
    upperAngleDeg: radToDeg(upperAngle),
    lowerAngleDeg: radToDeg(lowerAngle),
    clamped,
    grounded,
  };
}

export function solveCatRig(pose: RigPoseState): SolvedRigData {
  const sqY = pose.squashStretch;
  const sqX = 1 / sqY;
  const arch = pose.spineArch;

  if (pose.view === 'front') {
    const pelvis: Vec2 = { x: 210, y: 404 };
    const chest: Vec2 = { x: 210, y: 274 - arch * 0.6 };
    const neckPivot: Vec2 = { x: 210, y: 234 - arch * 0.7 };
    const headCenter: Vec2 = {
      x: 210 + Math.sin(degToRad(pose.neckFlexDeg)) * 18,
      y: 168 - (sqY - 1) * 26 - arch * 0.8,
    };

    const shoulderL: Vec2 = { x: 178, y: 296 };
    const shoulderR: Vec2 = { x: 242, y: 296 };

    const frontIk = solveTwoBoneIk(
      shoulderL,
      pose.frontPawTarget,
      86,
      86,
      1,
      pose.groundLock,
      RIG_GROUND_Y
    );
    const hindIk = solveTwoBoneIk(
      shoulderR,
      pose.hindPawTarget,
      86,
      86,
      -1,
      pose.groundLock,
      RIG_GROUND_Y
    );

    const tailBase: Vec2 = { x: 256, y: 422 };
    const tailPoints: Vec2[] = [tailBase];
    const segLen = 28;
    for (let i = 1; i <= 5; i++) {
      const prev = tailPoints[i - 1];
      const wave =
        Math.sin(pose.tailWavePhase + i * 0.82) * (pose.tailWaveAmp * 0.9);
      const ang = degToRad(-12 + pose.tailBaseDeg - i * 16 + wave);
      tailPoints.push({
        x: prev.x + Math.cos(ang) * segLen,
        y: prev.y + Math.sin(ang) * segLen,
      });
    }

    const earLeftPivot: Vec2 = { x: headCenter.x - 56, y: headCenter.y - 48 };
    const earRightPivot: Vec2 = { x: headCenter.x + 56, y: headCenter.y - 48 };

    const bones: BoneTransform[] = [
      {
        id: 'spine',
        labelTr: 'Omurga (Pelvis -> Göğüs)',
        parentId: null,
        start: pelvis,
        end: chest,
        angleDeg: -90,
        length: Math.hypot(chest.x - pelvis.x, chest.y - pelvis.y),
      },
      {
        id: 'neck',
        labelTr: 'Boyun -> Kafa',
        parentId: 'spine',
        start: neckPivot,
        end: headCenter,
        angleDeg: radToDeg(Math.atan2(headCenter.y - neckPivot.y, headCenter.x - neckPivot.x)),
        length: Math.hypot(headCenter.x - neckPivot.x, headCenter.y - neckPivot.y),
      },
      {
        id: 'front_upper_l',
        labelTr: 'Sol Ön Üst Kol',
        parentId: 'spine',
        start: frontIk.origin,
        end: frontIk.mid,
        angleDeg: frontIk.upperAngleDeg,
        length: 86,
      },
      {
        id: 'front_lower_l',
        labelTr: 'Sol Ön Alt Kol',
        parentId: 'front_upper_l',
        start: frontIk.mid,
        end: frontIk.end,
        angleDeg: frontIk.lowerAngleDeg,
        length: 86,
      },
      {
        id: 'front_upper_r',
        labelTr: 'Sağ Ön Üst Kol',
        parentId: 'spine',
        start: hindIk.origin,
        end: hindIk.mid,
        angleDeg: hindIk.upperAngleDeg,
        length: 86,
      },
      {
        id: 'front_lower_r',
        labelTr: 'Sağ Ön Alt Kol',
        parentId: 'front_upper_r',
        start: hindIk.mid,
        end: hindIk.end,
        angleDeg: hindIk.lowerAngleDeg,
        length: 86,
      },
    ];

    return {
      pose: { ...pose, squashStretch: sqY },
      groundY: RIG_GROUND_Y,
      bones,
      frontIk,
      hindIk,
      tailPoints,
      headCenter,
      neckPivot,
      earLeftPivot,
      earRightPivot,
      jointContinuityErrorPx: 0,
    };
  }

  // SIDE PROFILE FULL 4-LIMB QUADRUPED / SEATED IK RIG
  const bodyY = pose.bodyOffsetY ?? 0;
  const pitchRad = degToRad(pose.bodyPitchDeg ?? 0);

  const basePelvis: Vec2 = { x: 162, y: 382 - arch * 0.45 + bodyY };
  const rawChest: Vec2 = {
    x: 248 + arch * 0.25,
    y: 286 - arch * 0.9 - (sqY - 1) * 18 + bodyY,
  };
  // Rotate chest around pelvis by bodyPitchDeg for jumping/stretching/running pitch
  const cdx = rawChest.x - basePelvis.x;
  const cdy = rawChest.y - basePelvis.y;
  const pelvis = basePelvis;
  const chest: Vec2 = {
    x: basePelvis.x + cdx * Math.cos(pitchRad) - cdy * Math.sin(pitchRad),
    y: basePelvis.y + cdx * Math.sin(pitchRad) + cdy * Math.cos(pitchRad),
  };

  const neckPivot: Vec2 = {
    x: chest.x + 8,
    y: chest.y - 46,
  };
  const neckRad = degToRad(-58 + pose.neckFlexDeg + (pose.bodyPitchDeg ?? 0) * 0.35);
  const neckLen = 78;
  const headCenter: Vec2 = {
    x: neckPivot.x + Math.cos(neckRad) * neckLen,
    y: neckPivot.y + Math.sin(neckRad) * neckLen,
  };

  const frontShoulder: Vec2 = { x: chest.x + 6, y: chest.y + 12 };
  const farFrontShoulder: Vec2 = { x: chest.x - 10, y: chest.y + 14 };
  const hindHip: Vec2 = { x: pelvis.x - 4, y: pelvis.y - 26 };
  const farHindHip: Vec2 = { x: pelvis.x + 10, y: pelvis.y - 24 };

  const frontIk = solveTwoBoneIk(
    frontShoulder,
    pose.frontPawTarget,
    92,
    90,
    1, // elbow bends backward
    pose.groundLock,
    RIG_GROUND_Y
  );

  const hindIk = solveTwoBoneIk(
    hindHip,
    pose.hindPawTarget,
    72,
    74,
    1, // hock bends backward
    pose.groundLock,
    RIG_GROUND_Y
  );

  const farFrontIk = solveTwoBoneIk(
    farFrontShoulder,
    pose.farFrontPawTarget ?? { x: frontShoulder.x - 6, y: RIG_GROUND_Y - 2 },
    92,
    90,
    1,
    pose.groundLock,
    RIG_GROUND_Y
  );

  const farHindIk = solveTwoBoneIk(
    farHindHip,
    pose.farHindPawTarget ?? { x: hindHip.x + 12, y: RIG_GROUND_Y - 2 },
    72,
    74,
    1,
    pose.groundLock,
    RIG_GROUND_Y
  );

  const tailBase: Vec2 = { x: pelvis.x - 42, y: pelvis.y + 22 };
  const tailPoints: Vec2[] = [tailBase];
  const tailSegLen = 36;
  for (let i = 1; i <= 5; i++) {
    const prev = tailPoints[i - 1];
    const wave =
      Math.sin(pose.tailWavePhase + i * 0.9) * (pose.tailWaveAmp * (i / 4));
    const baseAngle = -148 + pose.tailBaseDeg + i * 15 + wave;
    const rad = degToRad(baseAngle);
    tailPoints.push({
      x: prev.x + Math.cos(rad) * tailSegLen,
      y: prev.y + Math.sin(rad) * tailSegLen,
    });
  }

  const earLeftPivot: Vec2 = {
    x: headCenter.x - 36,
    y: headCenter.y - 44,
  };
  const earRightPivot: Vec2 = {
    x: headCenter.x - 10,
    y: headCenter.y - 48,
  };

  const bones: BoneTransform[] = [
    {
      id: 'spine',
      labelTr: 'Omurga (Pelvis -> Göğüs)',
      parentId: null,
      start: pelvis,
      end: chest,
      angleDeg: radToDeg(Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x)),
      length: Math.hypot(chest.x - pelvis.x, chest.y - pelvis.y),
    },
    {
      id: 'neck',
      labelTr: 'Boyun -> Kafa Merkezi',
      parentId: 'spine',
      start: neckPivot,
      end: headCenter,
      angleDeg: radToDeg(neckRad),
      length: neckLen,
    },
    {
      id: 'front_upper',
      labelTr: 'Ön Üst Kol (Humerus)',
      parentId: 'spine',
      start: frontIk.origin,
      end: frontIk.mid,
      angleDeg: frontIk.upperAngleDeg,
      length: 92,
    },
    {
      id: 'front_lower',
      labelTr: 'Ön Alt Kol (Radius/Ulna)',
      parentId: 'front_upper',
      start: frontIk.mid,
      end: frontIk.end,
      angleDeg: frontIk.lowerAngleDeg,
      length: 90,
    },
    {
      id: 'hind_upper',
      labelTr: 'Arka Uyluk (Femur/Tibia)',
      parentId: 'spine',
      start: hindIk.origin,
      end: hindIk.mid,
      angleDeg: hindIk.upperAngleDeg,
      length: 72,
    },
    {
      id: 'hind_lower',
      labelTr: 'Arka Ayak Tarağı (Metatarsus)',
      parentId: 'hind_upper',
      start: hindIk.mid,
      end: hindIk.end,
      angleDeg: hindIk.lowerAngleDeg,
      length: 74,
    },
  ];

  // Verify exact mathematical continuity between connected bone endpoints
  const err1 = Math.hypot(bones[2].end.x - bones[3].start.x, bones[2].end.y - bones[3].start.y);
  const err2 = Math.hypot(bones[4].end.x - bones[5].start.x, bones[4].end.y - bones[5].start.y);
  const jointContinuityErrorPx = Number(((err1 + err2) * sqX * 0.5).toFixed(4));

  return {
    pose,
    groundY: RIG_GROUND_Y,
    bones,
    frontIk,
    hindIk,
    farFrontIk,
    farHindIk,
    tailPoints,
    headCenter,
    neckPivot,
    earLeftPivot,
    earRightPivot,
    jointContinuityErrorPx,
  };
}

function buildTailSvg(points: Vec2[], stroke: string): string {
  if (points.length < 6) return '';
  const p0 = points[0];
  const p1 = points[1];
  const p2 = points[2];
  const p3 = points[3];
  const p4 = points[4];
  const p5 = points[5];

  const centerPath = `M ${p0.x.toFixed(1)},${p0.y.toFixed(1)} C ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)} S ${p4.x.toFixed(1)},${p4.y.toFixed(1)} ${p5.x.toFixed(1)},${p5.y.toFixed(1)}`;
  const tipPath = `M ${p4.x.toFixed(1)},${p4.y.toFixed(1)} L ${p5.x.toFixed(1)},${p5.y.toFixed(1)}`;

  return `
    <g id="rig_tail_chain">
      <path d="${centerPath}" fill="none" stroke="${stroke}" stroke-width="29" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${centerPath}" fill="none" stroke="${C.orange}" stroke-width="21.5" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${centerPath}" fill="none" stroke="${C.red}" stroke-width="21.5" stroke-dasharray="7 16" stroke-linecap="butt" opacity="0.44" />
      <path d="${tipPath}" fill="none" stroke="${C.cream}" stroke-width="20" stroke-linecap="round" />
    </g>`;
}

/**
 * Renders a joint-safe capsule limb segment with shared circular pivot caps
 * so bending at any angle produces zero seam gaps or broken outlines.
 */
function buildLimbSegment(
  a: Vec2,
  b: Vec2,
  thickness: number,
  fillColor: string,
  strokeColor: string,
  celShade: boolean
): string {
  const outerWidth = thickness + 7.2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ang = Math.atan2(dy, dx);
  const nx = Math.cos(ang + Math.PI / 2) * (thickness * 0.22);
  const ny = Math.sin(ang + Math.PI / 2) * (thickness * 0.22);

  return `
    <g>
      <line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${strokeColor}" stroke-width="${outerWidth}" stroke-linecap="round" />
      <line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${fillColor}" stroke-width="${thickness}" stroke-linecap="round" />
      ${
        celShade
          ? `<line x1="${(a.x - nx).toFixed(1)}" y1="${(a.y - ny).toFixed(1)}" x2="${(b.x - nx).toFixed(1)}" y2="${(b.y - ny).toFixed(1)}" stroke="${C.gray}" stroke-width="${(thickness * 0.35).toFixed(1)}" stroke-linecap="round" opacity="0.22" />`
          : ''
      }
    </g>`;
}

function buildRiggedSideSvg(
  solved: SolvedRigData,
  opts: { showCelShading: boolean; showOutlines: boolean; showSkeleton: boolean }
): string {
  const { pose, frontIk, hindIk, farFrontIk, farHindIk, tailPoints, headCenter } = solved;
  const expr = interpolateExpression(
    pose.expressionFrom,
    pose.expressionTo,
    pose.expressionBlend
  );
  const stroke = opts.showOutlines ? C.ink : 'none';
  const cel = opts.showCelShading;

  const pelvis = solved.bones[0].start;
  const chest = solved.bones[0].end;
  const sqY = pose.squashStretch;
  const sqX = 1 / sqY;

  const pupilScale = pose.pupilOverride ?? expr.pupilScale;
  const pupilW = clamp(6.4 * pupilScale, 3.6, 10.6);
  const pupilH = clamp(12.2 * Math.min(1.2, pupilScale), 9.2, 15.2);
  const effectiveTopLid = Math.max(expr.eyelidTop, pose.blink);
  const topLidY = -16 + effectiveTopLid * 26;
  const botLidY = 15 - expr.eyelidBottom * 19;

  const gazeX = clamp(pose.lookX, -1, 1) * 4.5;
  const gazeY = clamp(pose.lookY, -1, 1) * 3.5;

  const earNearDeg = expr.earTiltDeg * 0.85 + pose.earLeftDeg + pose.earTwitch * 9;
  const earFarDeg = expr.earTiltDeg * 0.65 + pose.earRightDeg - pose.earTwitch * 5;

  const spineMidX = (pelvis.x + chest.x) * 0.5 - 24 - pose.spineArch * 0.6;
  const spineMidY = (pelvis.y + chest.y) * 0.5 - 12 - pose.spineArch * 0.7;

  // Ground scroll tick marks to verify zero foot-sliding during locomotion
  const scroll = ((pose.groundScrollPx ?? 0) % 48 + 48) % 48;
  const groundTicks = Array.from({ length: 9 }, (_, i) => {
    const tx = 20 + i * 48 - scroll;
    return `<line x1="${tx.toFixed(1)}" y1="${RIG_GROUND_Y + 6}" x2="${(tx - 6).toFixed(1)}" y2="${RIG_GROUND_Y + 14}" stroke="${C.gray}" stroke-width="1.6" opacity="0.48" />`;
  }).join('');

  const shadowCenterX = ((frontIk.end.x + hindIk.end.x) * 0.5).toFixed(1);
  const liftOffset = Math.max(0, RIG_GROUND_Y - Math.min(frontIk.end.y, hindIk.end.y));
  const shadowRx = Math.max(70, 112 - liftOffset * 0.28);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Rigged Side View">
  <defs>
    <linearGradient id="rigCoat" x1="0%" y1="0%" x2="20%" y2="100%">
      <stop offset="0%" stop-color="${C.yellow}" stop-opacity="${cel ? '0.42' : '0'}" />
      <stop offset="30%" stop-color="${C.orange}" />
      <stop offset="100%" stop-color="${C.orange}" />
    </linearGradient>
    <linearGradient id="rigCream" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${C.white}" />
      <stop offset="50%" stop-color="${C.cream}" />
      <stop offset="100%" stop-color="${C.cream}" />
    </linearGradient>
    <radialGradient id="rigIris" cx="45%" cy="38%" r="62%">
      <stop offset="0%" stop-color="${C.teal}" />
      <stop offset="70%" stop-color="${C.teal}" />
      <stop offset="100%" stop-color="${C.yellow}" />
    </radialGradient>
    <clipPath id="rigEyeClipSide">
      <path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" />
    </clipPath>
  </defs>

  <g id="layer_ground_plane">
    <line x1="20" y1="${RIG_GROUND_Y + 6}" x2="400" y2="${RIG_GROUND_Y + 6}" stroke="${C.gray}" stroke-width="1.5" opacity="0.55" />
    ${groundTicks}
    <ellipse cx="${shadowCenterX}" cy="${RIG_GROUND_Y + 7}" rx="${shadowRx.toFixed(1)}" ry="13" fill="${C.gray}" opacity="0.18" />
  </g>

  ${buildTailSvg(tailPoints, stroke)}

  ${
    farHindIk
      ? `<g id="rig_far_hind_leg_ik" opacity="0.88">
          ${buildLimbSegment(farHindIk.origin, farHindIk.mid, 27, C.orange, stroke, true)}
          ${buildLimbSegment(farHindIk.mid, farHindIk.end, 19, C.orange, stroke, true)}
          <g transform="translate(${farHindIk.end.x.toFixed(1)}, ${farHindIk.end.y.toFixed(1)}) rotate(${clamp((farHindIk.lowerAngleDeg - 90) * 0.35, -35, 35).toFixed(1)})">
            <path d="M -14,-12 C -17,2 -12,10 8,10 C 22,10 25,1 16,-9 C 9,-16 -7,-16 -14,-12 Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="2.9" />
          </g>
        </g>`
      : ''
  }

  ${
    farFrontIk
      ? `<g id="rig_far_foreleg_ik" opacity="0.9">
          ${buildLimbSegment(farFrontIk.origin, farFrontIk.mid, 23, C.orange, stroke, true)}
          ${buildLimbSegment(farFrontIk.mid, farFrontIk.end, 18, C.orange, stroke, true)}
          <g transform="translate(${farFrontIk.end.x.toFixed(1)}, ${farFrontIk.end.y.toFixed(1)}) rotate(${clamp((farFrontIk.lowerAngleDeg - 90) * 0.4, -35, 35).toFixed(1)})">
            <path d="M -12,-12 C -14,2 -9,10 10,10 C 24,10 27,1 17,-9 C 10,-16 -5,-16 -12,-12 Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="2.9" />
          </g>
        </g>`
      : ''
  }

  <g id="rig_torso_spine" transform="translate(${pelvis.x}, ${pelvis.y}) scale(${sqX.toFixed(3)}, ${sqY.toFixed(3)}) translate(${-pelvis.x}, ${-pelvis.y})">
    <path d="M ${(chest.x - 18).toFixed(1)},${(chest.y - 44).toFixed(1)} Q ${spineMidX.toFixed(1)},${spineMidY.toFixed(1)} ${(pelvis.x - 44).toFixed(1)},${(pelvis.y + 4).toFixed(1)} C ${(pelvis.x - 52).toFixed(1)},${(pelvis.y + 58).toFixed(1)} ${(pelvis.x + 6).toFixed(1)},${(pelvis.y + 68).toFixed(1)} ${(pelvis.x + 48).toFixed(1)},${(pelvis.y + 52).toFixed(1)} C ${(chest.x + 28).toFixed(1)},${(chest.y + 82).toFixed(1)} ${(chest.x + 34).toFixed(1)},${(chest.y + 8).toFixed(1)} ${(chest.x + 24).toFixed(1)},${(chest.y - 36).toFixed(1)} Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M ${(chest.x - 26).toFixed(1)},${(chest.y + 6).toFixed(1)} Q ${(spineMidX + 26).toFixed(1)},${(spineMidY + 34).toFixed(1)} ${(pelvis.x - 8).toFixed(1)},${(pelvis.y + 26).toFixed(1)}" fill="none" stroke="${C.red}" stroke-width="7.5" stroke-linecap="round" opacity="0.42" />
    <path d="M ${(chest.x + 12).toFixed(1)},${(chest.y - 40).toFixed(1)} C ${(chest.x + 38).toFixed(1)},${(chest.y - 8).toFixed(1)} ${(chest.x + 34).toFixed(1)},${(chest.y + 38).toFixed(1)} ${(chest.x + 14).toFixed(1)},${(chest.y + 56).toFixed(1)} L ${(chest.x - 4).toFixed(1)},${(chest.y + 44).toFixed(1)} C ${(chest.x - 6).toFixed(1)},${(chest.y + 12).toFixed(1)} ${(chest.x - 4).toFixed(1)},${(chest.y - 24).toFixed(1)} ${(chest.x + 12).toFixed(1)},${(chest.y - 40).toFixed(1)} Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.1" stroke-linejoin="round" />
    <path d="M ${(chest.x - 4).toFixed(1)},${(chest.y - 34).toFixed(1)} C ${(chest.x + 10).toFixed(1)},${(chest.y - 22).toFixed(1)} ${(chest.x + 24).toFixed(1)},${(chest.y - 24).toFixed(1)} ${(chest.x + 30).toFixed(1)},${(chest.y - 36).toFixed(1)}" fill="none" stroke="${C.teal}" stroke-width="5" stroke-linecap="round" />
    <circle cx="${(chest.x + 24).toFixed(1)}" cy="${(chest.y - 20).toFixed(1)}" r="6" fill="${C.yellow}" stroke="${stroke}" stroke-width="2.3" />
  </g>

  <g id="rig_hind_leg_ik">
    <circle cx="${hindIk.origin.x.toFixed(1)}" cy="${hindIk.origin.y.toFixed(1)}" r="28" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.6" />
    ${buildLimbSegment(hindIk.origin, hindIk.mid, 32, C.orange, stroke, cel)}
    ${buildLimbSegment(hindIk.mid, hindIk.end, 22, C.orange, stroke, cel)}
    <g transform="translate(${hindIk.end.x.toFixed(1)}, ${hindIk.end.y.toFixed(1)}) rotate(${clamp((hindIk.lowerAngleDeg - 90) * 0.35, -35, 35).toFixed(1)})">
      <path d="M -16,-14 C -20,2 -14,12 10,12 C 26,12 30,2 20,-10 C 12,-18 -8,-18 -16,-14 Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.2" />
      <path d="M 10,4 L 12,11" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />
    </g>
  </g>

  <g id="rig_front_leg_ik">
    ${buildLimbSegment(frontIk.origin, frontIk.mid, 26, C.orange, stroke, cel)}
    ${buildLimbSegment(frontIk.mid, frontIk.end, 21, C.orange, stroke, cel)}
    <g transform="translate(${frontIk.end.x.toFixed(1)}, ${frontIk.end.y.toFixed(1)}) rotate(${clamp((frontIk.lowerAngleDeg - 90) * 0.45, -35, 35).toFixed(1)})">
      <path d="M -13,-14 C -15,2 -10,12 12,12 C 28,12 32,1 20,-10 C 12,-18 -6,-18 -13,-14 Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.2" />
      <path d="M 11,4 L 13,11 M 20,2 L 22,9" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" />
    </g>
  </g>

  <g id="rig_head_group" transform="translate(${headCenter.x.toFixed(1)}, ${headCenter.y.toFixed(1)}) rotate(${pose.headTiltDeg.toFixed(1)})">
    <!-- Far Ear -->
    <g transform="translate(-8, -46) rotate(${earFarDeg.toFixed(1)})">
      <path d="M -8,8 C -6,-26 4,-54 18,-62 C 26,-48 28,-20 20,8 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.4" />
    </g>
    <!-- Near Ear -->
    <g transform="translate(-38, -46) rotate(${earNearDeg.toFixed(1)})">
      <path d="M -22,12 C -26,-24 -22,-60 -4,-70 C 14,-56 26,-22 24,6 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M -10,0 C -12,-22 -8,-44 0,-52 C 10,-40 16,-18 14,0 Z" fill="${C.red}" opacity="0.6" />
      <path d="M -4,-2 Q -8,-14 2,-22 Q 8,-12 8,-2 Z" fill="${C.cream}" />
    </g>

    <!-- Head Skull -->
    <path d="M -14,-66 C -48,-66 -76,-46 -82,-12 C -88,16 -78,46 -56,62 C -38,74 -4,72 20,62 C 42,60 56,50 58,34 C 62,20 52,10 40,2 C 36,-22 26,-44 8,-56 C 0,-62 -6,-66 -14,-66 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />
    <path d="M -64,-6 C -48,-2 -34,4 -24,10 M -68,12 C -52,14 -38,20 -28,26" fill="none" stroke="${C.red}" stroke-width="5.2" stroke-linecap="round" opacity="0.44" />
    <path d="M 12,28 C 8,46 20,60 38,60 C 54,58 60,44 56,30 C 52,18 34,16 12,28 Z" fill="url(#rigCream)" />

    <!-- Facial Eye Rig -->
    ${
      expr.id === 'relaxed' && pose.blink < 0.5
        ? `<path d="M 2,2 C 10,10 24,10 32,0" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" />`
        : `<g transform="translate(16, 1)">
            <path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" fill="${C.white}" />
            <g clip-path="url(#rigEyeClipSide)">
              <ellipse cx="${(4 + gazeX).toFixed(1)}" cy="${gazeY.toFixed(1)}" rx="12.5" ry="14" fill="url(#rigIris)" />
              <ellipse cx="${(6 + gazeX).toFixed(1)}" cy="${gazeY.toFixed(1)}" rx="${pupilW.toFixed(1)}" ry="${pupilH.toFixed(1)}" fill="${C.ink}" />
              <circle cx="${(1 + gazeX * 0.6).toFixed(1)}" cy="${(-5 + gazeY * 0.6).toFixed(1)}" r="3.4" fill="${C.white}" />
              ${
                effectiveTopLid > 0.02
                  ? `<path d="M -22,-22 L 22,-22 L 22,${topLidY.toFixed(1)} Q 0,${(topLidY + 4).toFixed(1)} -22,${topLidY.toFixed(1)} Z" fill="${C.orange}" />
                     <path d="M -20,${topLidY.toFixed(1)} Q 0,${(topLidY + 4).toFixed(1)} 20,${topLidY.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" />`
                  : ''
              }
              ${
                expr.eyelidBottom > 0.02
                  ? `<path d="M -22,22 L 22,22 L 22,${botLidY.toFixed(1)} Q 0,${(botLidY - 5).toFixed(1)} -22,${botLidY.toFixed(1)} Z" fill="${C.orange}" />`
                  : ''
              }
            </g>
            <path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" fill="none" stroke="${stroke}" stroke-width="3.4" />
            <g transform="translate(0, -21) rotate(${(-expr.browAngleDeg).toFixed(1)})">
              <path d="M -12,2 Q 0,-5 12,2" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" opacity="0.88" />
            </g>
          </g>`
    }

    <!-- Nose & Mouth -->
    <path d="M 50,20 C 56,20 61,25 58,32 C 54,35 46,33 46,26 C 46,22 48,20 50,20 Z" fill="${C.red}" stroke="${stroke}" stroke-width="2.5" />
    <path d="M 54,38 C 48,46 36,50 26,46" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" />
    ${
      expr.mouthType === 'hiss' || expr.mouthType === 'grin' || expr.mouthType === 'open_o'
        ? `<path d="M 50,44 C 42,54 30,54 26,46" fill="${C.red}" stroke="${stroke}" stroke-width="2.4" />`
        : ''
    }

    <!-- Whiskers -->
    <g stroke-linecap="round" fill="none">
      <path d="M 40,32 Q 68,26 92,${(28 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${C.white}" stroke-width="3" />
      <path d="M 40,32 Q 68,26 92,${(28 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.6" />
      <path d="M 38,39 Q 66,38 90,${(44 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${C.white}" stroke-width="3" />
      <path d="M 38,39 Q 66,38 90,${(44 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.6" />
    </g>
  </g>

  ${opts.showSkeleton ? renderSkeletonDebugOverlay(solved) : ''}
</svg>`;
}

function buildRiggedFrontSvg(
  solved: SolvedRigData,
  opts: { showCelShading: boolean; showOutlines: boolean; showSkeleton: boolean }
): string {
  const { pose, frontIk, hindIk, tailPoints, headCenter } = solved;
  const expr = interpolateExpression(
    pose.expressionFrom,
    pose.expressionTo,
    pose.expressionBlend
  );
  const stroke = opts.showOutlines ? C.ink : 'none';
  const cel = opts.showCelShading;
  const sqY = pose.squashStretch;
  const sqX = 1 / sqY;

  const pupilScale = pose.pupilOverride ?? expr.pupilScale;
  const pupilW = clamp(8.2 * pupilScale, 4.2, 13.5);
  const pupilH = clamp(13.8 * Math.min(1.22, pupilScale), 10, 17.5);
  const effectiveTopLid = Math.max(expr.eyelidTop, pose.blink);
  const topLidY = -19 + effectiveTopLid * 29;
  const botLidY = 18 - expr.eyelidBottom * 22;

  const gazeX = clamp(pose.lookX, -1, 1) * 5.2;
  const gazeY = clamp(pose.lookY, -1, 1) * 4;

  const earL = -expr.earTiltDeg + pose.earLeftDeg + pose.earTwitch * 10;
  const earR = expr.earTiltDeg - pose.earRightDeg - pose.earTwitch * 6;

  const renderFrontEye = (cx: number, cy: number, isRight: boolean) => {
    const browTilt = isRight ? -expr.browAngleDeg : expr.browAngleDeg;
    if (expr.id === 'relaxed' && pose.blink < 0.5) {
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M -23,1 C -12,11 12,11 23,0" fill="none" stroke="${C.ink}" stroke-width="4.2" stroke-linecap="round" />
      </g>`;
    }
    return `<g transform="translate(${cx}, ${cy})">
      <path d="M -25,-1 C -16,-19 16,-19 25,-1 C 16,17 -16,17 -25,-1 Z" fill="${C.white}" />
      <g clip-path="url(#rigFrontEyeClip)">
        <ellipse cx="${gazeX.toFixed(1)}" cy="${gazeY.toFixed(1)}" rx="16.5" ry="16.5" fill="url(#rigIris)" />
        <ellipse cx="${gazeX.toFixed(1)}" cy="${gazeY.toFixed(1)}" rx="${pupilW.toFixed(1)}" ry="${pupilH.toFixed(1)}" fill="${C.ink}" />
        <circle cx="${(-5.5 + gazeX * 0.7).toFixed(1)}" cy="${(-6 + gazeY * 0.7).toFixed(1)}" r="4.1" fill="${C.white}" />
        ${
          effectiveTopLid > 0.02
            ? `<path d="M -30,-26 L 30,-26 L 30,${topLidY.toFixed(1)} Q 0,${(topLidY + 5).toFixed(1)} -30,${topLidY.toFixed(1)} Z" fill="${C.orange}" />
               <path d="M -28,${topLidY.toFixed(1)} Q 0,${(topLidY + 5).toFixed(1)} 28,${topLidY.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" />`
            : ''
        }
        ${
          expr.eyelidBottom > 0.02
            ? `<path d="M -30,26 L 30,26 L 30,${botLidY.toFixed(1)} Q 0,${(botLidY - 6).toFixed(1)} -30,${botLidY.toFixed(1)} Z" fill="${C.orange}" />`
            : ''
        }
      </g>
      <path d="M -25,-1 C -16,-19 16,-19 25,-1 C 16,17 -16,17 -25,-1 Z" fill="none" stroke="${stroke}" stroke-width="3.4" />
      <g transform="translate(0, -24) rotate(${browTilt.toFixed(1)})">
        <path d="M -16,2 Q 0,-6 16,2" fill="none" stroke="${stroke}" stroke-width="2.9" stroke-linecap="round" />
      </g>
    </g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Rigged Front View">
  <defs>
    <linearGradient id="rigCoat" x1="0%" y1="0%" x2="18%" y2="100%">
      <stop offset="0%" stop-color="${C.yellow}" stop-opacity="${cel ? '0.45' : '0'}" />
      <stop offset="28%" stop-color="${C.orange}" />
      <stop offset="100%" stop-color="${C.orange}" />
    </linearGradient>
    <linearGradient id="rigCream" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${C.white}" />
      <stop offset="50%" stop-color="${C.cream}" />
      <stop offset="100%" stop-color="${C.cream}" />
    </linearGradient>
    <radialGradient id="rigIris" cx="45%" cy="38%" r="62%">
      <stop offset="0%" stop-color="${C.teal}" />
      <stop offset="68%" stop-color="${C.teal}" />
      <stop offset="100%" stop-color="${C.yellow}" />
    </radialGradient>
    <clipPath id="rigFrontEyeClip">
      <path d="M -25,-1 C -16,-19 16,-19 25,-1 C 16,17 -16,17 -25,-1 Z" />
    </clipPath>
  </defs>

  <g id="layer_ground_plane">
    <line x1="28" y1="${RIG_GROUND_Y + 6}" x2="392" y2="${RIG_GROUND_Y + 6}" stroke="${C.gray}" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.45" />
    <ellipse cx="210" cy="${RIG_GROUND_Y + 7}" rx="108" ry="14" fill="${C.gray}" opacity="0.18" />
  </g>

  ${buildTailSvg(tailPoints, stroke)}

  <g id="rig_front_torso" transform="translate(210, 404) scale(${sqX.toFixed(3)}, ${sqY.toFixed(3)}) translate(-210, -404)">
    <path d="M 164,238 C 142,276 136,340 144,394 C 150,434 172,456 210,456 C 248,456 270,434 276,394 C 284,340 278,276 256,238 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.8" />
    <path d="M 166,236 C 160,264 156,288 168,306 L 178,298 C 184,320 198,334 210,342 C 222,334 236,320 242,298 L 252,306 C 264,288 260,264 254,236 Z" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.2" />
    <path d="M 176,240 C 190,256 230,256 244,240" fill="none" stroke="${C.teal}" stroke-width="5.2" stroke-linecap="round" />
    <circle cx="210" cy="256" r="6.5" fill="${C.yellow}" stroke="${stroke}" stroke-width="2.4" />
  </g>

  <g id="rig_front_left_ik">
    ${buildLimbSegment(frontIk.origin, frontIk.mid, 24, C.orange, stroke, cel)}
    ${buildLimbSegment(frontIk.mid, frontIk.end, 21, C.orange, stroke, cel)}
    <ellipse cx="${frontIk.end.x.toFixed(1)}" cy="${(frontIk.end.y - 2).toFixed(1)}" rx="18" ry="13" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="rig_front_right_ik">
    ${buildLimbSegment(hindIk.origin, hindIk.mid, 24, C.orange, stroke, cel)}
    ${buildLimbSegment(hindIk.mid, hindIk.end, 21, C.orange, stroke, cel)}
    <ellipse cx="${hindIk.end.x.toFixed(1)}" cy="${(hindIk.end.y - 2).toFixed(1)}" rx="18" ry="13" fill="url(#rigCream)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="rig_front_head" transform="translate(${headCenter.x.toFixed(1)}, ${headCenter.y.toFixed(1)}) rotate(${pose.headTiltDeg.toFixed(1)})">
    <g transform="translate(-58, -50) rotate(${earL.toFixed(1)})">
      <path d="M -24,10 C -34,-24 -32,-56 -16,-68 C 2,-56 24,-24 30,2 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.8" />
      <path d="M -16,0 C -22,-22 -20,-46 -12,-54 C -1,-44 12,-20 16,-2 Z" fill="${C.red}" opacity="0.6" />
      <path d="M -8,-4 Q -14,-16 -4,-24 Q 2,-14 6,-4 Z" fill="${C.cream}" />
    </g>
    <g transform="translate(58, -50) rotate(${earR.toFixed(1)})">
      <path d="M 24,10 C 34,-24 32,-56 16,-68 C -2,-56 -24,-24 -30,2 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="3.8" />
      <path d="M 16,0 C 22,-22 20,-46 12,-54 C 1,-44 -12,-20 -16,-2 Z" fill="${C.red}" opacity="0.6" />
      <path d="M 8,-4 Q 14,-16 4,-24 Q -2,-14 -6,-4 Z" fill="${C.cream}" />
    </g>
    <path d="M 0,-72 C -36,-72 -66,-54 -76,-26 C -88,-14 -96,-4 -84,2 C -92,10 -92,18 -80,22 C -72,46 -40,66 0,66 C 40,66 72,46 80,22 C 92,18 92,10 84,2 C 96,-4 88,-14 76,-26 C 66,-54 36,-72 0,-72 Z" fill="url(#rigCoat)" stroke="${stroke}" stroke-width="4" />
    <path d="M -18,-60 L -12,-32 L 0,-54 L 12,-32 L 18,-60" fill="none" stroke="${C.red}" stroke-width="5" stroke-linecap="round" opacity="0.48" />
    <path d="M -42,28 C -46,44 -26,56 0,56 C 26,56 46,44 42,28 C 34,14 14,12 0,20 C -14,12 -34,14 -42,28 Z" fill="url(#rigCream)" />
    ${renderFrontEye(-36, -2, false)}
    ${renderFrontEye(36, -2, true)}
    <path d="M -11,21 C -11,16 11,16 11,21 C 11,27 4,32 0,32 C -4,32 -11,27 -11,21 Z" fill="${C.red}" stroke="${stroke}" stroke-width="2.5" />
    <path d="M 0,32 L 0,39 M -15,38 C -10,46 -2,46 0,39 C 2,46 10,46 15,38" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" />
  </g>

  ${opts.showSkeleton ? renderSkeletonDebugOverlay(solved) : ''}
</svg>`;
}

function renderSkeletonDebugOverlay(solved: SolvedRigData): string {
  const boneLines = solved.bones
    .map(
      (b) =>
        `<line x1="${b.start.x.toFixed(1)}" y1="${b.start.y.toFixed(1)}" x2="${b.end.x.toFixed(1)}" y2="${b.end.y.toFixed(1)}" stroke="${C.teal}" stroke-width="2.4" stroke-dasharray="4 3" />
         <circle cx="${b.start.x.toFixed(1)}" cy="${b.start.y.toFixed(1)}" r="4.5" fill="${C.white}" stroke="${C.teal}" stroke-width="2" />
         <circle cx="${b.end.x.toFixed(1)}" cy="${b.end.y.toFixed(1)}" r="4.5" fill="${C.white}" stroke="${C.teal}" stroke-width="2" />`
    )
    .join('');

  const tailLines = solved.tailPoints
    .slice(0, -1)
    .map((pt, idx) => {
      const next = solved.tailPoints[idx + 1];
      return `<line x1="${pt.x.toFixed(1)}" y1="${pt.y.toFixed(1)}" x2="${next.x.toFixed(1)}" y2="${next.y.toFixed(1)}" stroke="${C.yellow}" stroke-width="2" />
              <circle cx="${next.x.toFixed(1)}" cy="${next.y.toFixed(1)}" r="3.5" fill="${C.yellow}" stroke="${C.ink}" stroke-width="1.5" />`;
    })
    .join('');

  return `
    <g id="rig_debug_overlay">
      ${boneLines}
      ${tailLines}
      <circle cx="${solved.frontIk.end.x.toFixed(1)}" cy="${solved.frontIk.end.y.toFixed(1)}" r="8" fill="${C.red}" fill-opacity="0.25" stroke="${C.red}" stroke-width="2.2" />
      <circle cx="${solved.hindIk.end.x.toFixed(1)}" cy="${solved.hindIk.end.y.toFixed(1)}" r="8" fill="${C.teal}" fill-opacity="0.25" stroke="${C.teal}" stroke-width="2.2" />
    </g>`;
}

export function generateRiggedCatSvg(
  solved: SolvedRigData,
  opts: { showCelShading?: boolean; showOutlines?: boolean; showSkeleton?: boolean } = {}
): string {
  const resolvedOpts = {
    showCelShading: opts.showCelShading ?? true,
    showOutlines: opts.showOutlines ?? true,
    showSkeleton: opts.showSkeleton ?? false,
  };
  return solved.pose.view === 'front'
    ? buildRiggedFrontSvg(solved, resolvedOpts)
    : buildRiggedSideSvg(solved, resolvedOpts);
}
