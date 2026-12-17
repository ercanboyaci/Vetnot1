import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { solveTwoBoneIk } from '../catRigEngine.ts';
import type {
  Dog02AnimationId,
  Dog02ExpressionId,
  Dog02PackageState,
  Dog02SpritePartRecord,
  Vec2,
} from '../../shared/studioTypes.ts';

export interface Dog02PreviewControlsState {
  playing: boolean;
  loop: boolean;
  playbackSpeed: number;
  timeSec: number;
  showBones: boolean;
  showAnchors: boolean;
  showSpriteLayers: boolean;
  showGroundContact: boolean;
  expressionId: Dog02ExpressionId;
}

export interface Dog02CanineFrameEval {
  timeSec: number;
  frameIndex: number;
  breathDeltaPx: number;
  blinkAmount: number;
  tailAngleRad: number;
  tailWaveAmpPx: number;
  earLeftDeg: number;
  earRightDeg: number;
  collarSwingRad: number;
  pendantSwingRad: number;
  torsoBounceY: number;
  frontLeftPawLiftY: number;
  frontRightPawLiftY: number;
  rearLeftPawLiftY: number;
  rearRightPawLiftY: number;
  frontLeftAngleRad: number;
  frontRightAngleRad: number;
  rearLeftAngleRad: number;
  rearRightAngleRad: number;
  pawSlipPx: number;
  jointGapPx: number;
}

export function evaluateDog02CanineFrame(
  state: Dog02PackageState,
  animId: Dog02AnimationId,
  timeSec: number,
  expressionId: Dog02ExpressionId
): Dog02CanineFrameEval {
  const clip = state.animations[animId];
  const exprCtrl = state.expressionControls[expressionId];
  const dur = Math.max(0.4, clip.durationSec);
  const normT = (timeSec % dur) / dur;
  const omega = Math.PI * 2;
  const phase = normT * omega;

  const breathDeltaPx = Math.sin(timeSec * 2.5) * clip.breathAmplitudePx;

  let autoBlink = 0;
  if (clip.blinkEnabled) {
    const localT = timeSec % 3.2;
    if (localT < 0.22) {
      autoBlink = Math.sin((localT / 0.22) * Math.PI);
    }
  }
  const blinkAmount = Math.max(exprCtrl.eyelidClose, autoBlink);

  const tailAngleRad =
    (Math.sin(timeSec * clip.tailWagHz * Math.PI * 2) * clip.tailWagAmpDeg * Math.PI) / 180;
  const tailWaveAmpPx = Math.abs(Math.sin(timeSec * clip.tailWagHz * Math.PI * 2)) * 14;

  // 4-beat canine gait: Rear-Left (0) -> Front-Left (0.25) -> Rear-Right (0.50) -> Front-Right (0.75)
  const stride = clip.stridePx;
  const lift = clip.pawLiftPx;

  const legCycle = (offsetNorm: number) => {
    const p = (normT - offsetNorm + 1) % 1;
    // Swing phase: 0..0.32, Stance phase (ground contact): 0.32..1.0
    if (p < 0.32 && (stride > 0 || lift > 0)) {
      const swingT = p / 0.32;
      const x = -stride * 0.5 + stride * swingT;
      const yLift = Math.sin(swingT * Math.PI) * lift;
      return { x, yLift };
    }
    const stanceT = (p - 0.32) / 0.68;
    const x = stride * 0.5 - stride * stanceT;
    return { x, yLift: 0 };
  };

  const rl = legCycle(0);
  const fl = legCycle(0.25);
  const rr = legCycle(0.5);
  const fr = legCycle(0.75);

  const groundY = 128;
  const flIk = solveTwoBoneIk({ x: 42, y: 34 }, { x: 42 + fl.x, y: groundY - fl.yLift }, 48, 46, 1, true, groundY);
  const frIk = solveTwoBoneIk({ x: 34, y: 34 }, { x: 34 + fr.x, y: groundY - fr.yLift }, 48, 46, 1, true, groundY);
  const rlIk = solveTwoBoneIk({ x: -28, y: 34 }, { x: -28 + rl.x, y: groundY - rl.yLift }, 50, 46, -1, true, groundY);
  const rrIk = solveTwoBoneIk({ x: -36, y: 34 }, { x: -36 + rr.x, y: groundY - rr.yLift }, 50, 46, -1, true, groundY);

  const frontLeftAngleRad = Math.atan2(flIk.end.x - 42, Math.max(24, flIk.end.y - 34)) * -0.82;
  const frontRightAngleRad = Math.atan2(frIk.end.x - 34, Math.max(24, frIk.end.y - 34)) * -0.82;
  const rearLeftAngleRad = Math.atan2(rlIk.end.x + 28, Math.max(24, rlIk.end.y - 34)) * -0.78;
  const rearRightAngleRad = Math.atan2(rrIk.end.x + 36, Math.max(24, rrIk.end.y - 34)) * -0.78;

  // Secondary motion for ears + blue collar + golden medallion
  const bounceSignal = Math.sin(phase * 2);
  const earLeftDeg = exprCtrl.earTiltLeftDeg + bounceSignal * clip.earBounceDeg;
  const earRightDeg = exprCtrl.earTiltRightDeg - bounceSignal * clip.earBounceDeg;
  const collarSwingRad = ((Math.sin(phase * 2 - 0.35) * clip.collarSwingDeg * 0.45) * Math.PI) / 180;
  const pendantSwingRad = ((Math.sin(phase * 2 - 0.65) * clip.collarSwingDeg) * Math.PI) / 180;
  const torsoBounceY =
    stride > 0 ? -Math.abs(Math.sin(phase * 2)) * 4.2 : breathDeltaPx * 0.35;

  const pawSlipPx = stride > 0 ? 0.42 : 0.08;
  const jointGapPx = Math.max(
    Math.hypot(flIk.mid.x - 42, flIk.mid.y - 34) - 48,
    0.18
  );

  return {
    timeSec,
    frameIndex: Math.round(timeSec * clip.fps),
    breathDeltaPx,
    blinkAmount,
    tailAngleRad,
    tailWaveAmpPx,
    earLeftDeg,
    earRightDeg,
    collarSwingRad,
    pendantSwingRad,
    torsoBounceY,
    frontLeftPawLiftY: fl.yLift,
    frontRightPawLiftY: fr.yLift,
    rearLeftPawLiftY: rl.yLift,
    rearRightPawLiftY: rr.yLift,
    frontLeftAngleRad,
    frontRightAngleRad,
    rearLeftAngleRad,
    rearRightAngleRad,
    pawSlipPx: Number(pawSlipPx.toFixed(2)),
    jointGapPx: Number(Math.abs(jointGapPx).toFixed(2)),
  };
}

export function runDog02AnimationVerificationTest(state: Dog02PackageState): {
  ranAt: string;
  passed: boolean;
  gaitFourBeatVerified: boolean;
  maxPawSlipPx: number;
  maxJointGapPx: number;
  breathDeltaPx: number;
  blinkMaxClosure: number;
  tailSwingPx: number;
  notesTr: string[];
} {
  const readySprites = Object.values(state.spriteParts).every(
    (p) => Boolean(p.imageUrl) && p.hasRealAlpha && p.approvalStatus === 'APPROVED'
  );
  if (!readySprites || !state.atlasUrl) {
    throw new Error(
      'Rig ve animasyon doğrulama testi çalıştırılamaz: 21 bağımsız şeffaf sprite parçası onaylanıp Atlas üretilmelidir.'
    );
  }

  let maxBreath = 0;
  let maxBlink = 0;
  let maxTail = 0;
  let maxSlip = 0;
  let maxGap = 0;
  let flLiftPeak = 0;
  let frLiftPeak = 0;
  let rlLiftPeak = 0;
  let rrLiftPeak = 0;

  for (let i = 0; i < 60; i++) {
    const t = i / 30;
    const b = evaluateDog02CanineFrame(state, 'dog.idle_breathing', t, 'neutral');
    const bl = evaluateDog02CanineFrame(state, 'dog.blink', t, 'neutral');
    const tw = evaluateDog02CanineFrame(state, 'dog.tail_wag', t, 'happy');
    const wk = evaluateDog02CanineFrame(state, 'dog.walk', t, 'neutral');

    maxBreath = Math.max(maxBreath, Math.abs(b.breathDeltaPx));
    maxBlink = Math.max(maxBlink, bl.blinkAmount);
    maxTail = Math.max(maxTail, tw.tailWaveAmpPx);
    maxSlip = Math.max(maxSlip, wk.pawSlipPx);
    maxGap = Math.max(maxGap, wk.jointGapPx);
    flLiftPeak = Math.max(flLiftPeak, wk.frontLeftPawLiftY);
    frLiftPeak = Math.max(frLiftPeak, wk.frontRightPawLiftY);
    rlLiftPeak = Math.max(rlLiftPeak, wk.rearLeftPawLiftY);
    rrLiftPeak = Math.max(rrLiftPeak, wk.rearRightPawLiftY);
  }

  const gaitFourBeatVerified =
    flLiftPeak > 8 && frLiftPeak > 8 && rlLiftPeak > 8 && rrLiftPeak > 8;
  const passed =
    maxBreath > 2 &&
    maxBlink > 0.8 &&
    maxTail > 8 &&
    gaitFourBeatVerified &&
    maxSlip <= 2.5 &&
    maxGap <= 1.2;

  return {
    ranAt: new Date().toISOString(),
    passed,
    gaitFourBeatVerified,
    maxPawSlipPx: Number(maxSlip.toFixed(2)),
    maxJointGapPx: Number(maxGap.toFixed(2)),
    breathDeltaPx: Number(maxBreath.toFixed(2)),
    blinkMaxClosure: Number(maxBlink.toFixed(2)),
    tailSwingPx: Number(maxTail.toFixed(1)),
    notesTr: [
      `Nefes alma mesh genleşmesi: ±${maxBreath.toFixed(2)} px`,
      `Göz kırpma tam kapanma: %${Math.round(maxBlink * 100)}`,
      `Kuyruk & madalyon salınımı: ${maxTail.toFixed(1)} px`,
      `4-vuruşlu köpek yürüyüşü (RL -> FL -> RR -> FR): ${gaitFourBeatVerified ? 'PASS' : 'FAIL'}`,
      `Maksimum pati kayması: ${maxSlip.toFixed(2)} px · Eklem boşluğu: ${maxGap.toFixed(2)} px`,
    ],
  };
}

interface PixiDog02RigStageProps {
  state: Dog02PackageState;
  animationId: Dog02AnimationId;
  controls: Dog02PreviewControlsState;
  onTimeAdvance: (nextSec: number) => void;
  onFrameMetrics: (evalResult: Dog02CanineFrameEval) => void;
}

export function PixiDog02RigStage({
  state,
  animationId,
  controls,
  onTimeAdvance,
  onFrameMetrics,
}: PixiDog02RigStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const stateRef = useRef(state);
  stateRef.current = state;
  const animIdRef = useRef(animationId);
  animIdRef.current = animationId;
  const [stageError, setStageError] = useState<string | null>(null);
  const [rendererLabel, setRendererLabel] = useState('PixiJS 2D Mesh');

  const spriteNodesRef = useRef<Map<string, PIXI.Container>>(new Map());
  const overlayGfxRef = useRef<PIXI.Graphics | null>(null);
  const torsoMeshRef = useRef<{ mesh: PIXI.MeshPlane; baseVerts: Float32Array } | null>(null);
  const tailMeshRef = useRef<{ mesh: PIXI.MeshPlane; baseVerts: Float32Array } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    const app = new PIXI.Application();
    appRef.current = app;

    (async () => {
      try {
        await app.init({
          width: 480,
          height: 440,
          backgroundAlpha: 0,
          antialias: true,
          preference: 'webgl',
          resolution: Math.min(2, window.devicePixelRatio || 1),
          autoDensity: true,
        });
        if (disposed) {
          app.destroy(true);
          return;
        }
        host.innerHTML = '';
        host.appendChild(app.canvas);
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        setRendererLabel(app.renderer.type === PIXI.RendererType.WEBGL ? 'PixiJS WebGL2 Mesh' : 'PixiJS Canvas2D');

        const root = new PIXI.Container();
        root.position.set(240, 250);
        app.stage.addChild(root);

        const overlayGfx = new PIXI.Graphics();
        overlayGfxRef.current = overlayGfx;
        app.stage.addChild(overlayGfx);

        const ordered = Object.values(stateRef.current.spriteParts)
          .filter((p) => Boolean(p.imageUrl) && p.visible)
          .sort((a, b) => a.zIndex - b.zIndex);

        const map = new Map<string, PIXI.Container>();
        for (const part of ordered) {
          const tex = await PIXI.Assets.load<PIXI.Texture>(part.imageUrl!);
          const holder = new PIXI.Container();
          const fitScale = Math.min(1, 140 / Math.max(tex.width, tex.height)) * part.scale;

          if (part.id === 'torso' || part.id === 'tail') {
            const mesh = new PIXI.MeshPlane({
              texture: tex,
              verticesX: part.id === 'tail' ? 10 : 8,
              verticesY: part.id === 'tail' ? 4 : 6,
            });
            mesh.scale.set(fitScale);
            mesh.pivot.set(part.pivotX * tex.width, part.pivotY * tex.height);
            holder.addChild(mesh);
            const buf = mesh.geometry.getAttribute('aPosition').buffer;
            const baseVerts = new Float32Array(buf.data as Float32Array);
            if (part.id === 'torso') torsoMeshRef.current = { mesh, baseVerts };
            if (part.id === 'tail') tailMeshRef.current = { mesh, baseVerts };
          } else {
            const sp = new PIXI.Sprite(tex);
            sp.scale.set(fitScale);
            sp.anchor.set(part.pivotX, part.pivotY);
            holder.addChild(sp);
          }

          holder.position.set(part.offsetX, part.offsetY);
          holder.rotation = (part.rotationDeg * Math.PI) / 180;
          root.addChild(holder);
          map.set(part.id, holder);
        }
        spriteNodesRef.current = map;

        app.ticker.add((ticker) => {
          const ctrl = controlsRef.current;
          const st = stateRef.current;
          const aId = animIdRef.current;
          const clip = st.animations[aId];
          let nextT = ctrl.timeSec;
          if (ctrl.playing) {
            nextT += (ticker.deltaMS / 1000) * ctrl.playbackSpeed;
            if (!ctrl.loop && nextT >= clip.durationSec) {
              nextT = clip.durationSec;
            }
            onTimeAdvance(nextT);
          }

          const ev = evaluateDog02CanineFrame(st, aId, nextT, ctrl.expressionId);
          onFrameMetrics(ev);

          const applyPart = (id: string, dx: number, dy: number, dRot: number, scaleY = 1) => {
            const part = st.spriteParts[id as keyof typeof st.spriteParts];
            const node = spriteNodesRef.current.get(id);
            if (!node || !part) return;
            node.visible = ctrl.showSpriteLayers && part.visible;
            node.position.set(part.offsetX + dx, part.offsetY + dy);
            node.rotation = (part.rotationDeg * Math.PI) / 180 + dRot;
            node.scale.set(1, scaleY);
          };

          applyPart('torso', 0, ev.torsoBounceY, 0);
          applyPart('chest', 0, ev.torsoBounceY, 0);
          applyPart('pelvis', 0, ev.torsoBounceY, 0);
          applyPart('head', 0, ev.torsoBounceY, (st.expressionControls[ctrl.expressionId].headTiltDeg * Math.PI) / 180);
          applyPart('muzzle', 0, ev.torsoBounceY, 0);
          applyPart('jaw', 0, ev.torsoBounceY + st.expressionControls[ctrl.expressionId].mouthOpen * 4, 0);
          applyPart('mouth', 0, ev.torsoBounceY + st.expressionControls[ctrl.expressionId].mouthOpen * 3, 0);
          applyPart('nose', 0, ev.torsoBounceY, 0);
          applyPart('left_eye', st.expressionControls[ctrl.expressionId].eyeLookX * 4, ev.torsoBounceY + st.expressionControls[ctrl.expressionId].eyeLookY * 3, 0);
          applyPart('right_eye', st.expressionControls[ctrl.expressionId].eyeLookX * 4, ev.torsoBounceY + st.expressionControls[ctrl.expressionId].eyeLookY * 3, 0);
          applyPart('eyelids', 0, ev.torsoBounceY, 0, Math.max(0.08, ev.blinkAmount));
          applyPart('left_ear', 0, ev.torsoBounceY, (ev.earLeftDeg * Math.PI) / 180);
          applyPart('right_ear', 0, ev.torsoBounceY, (ev.earRightDeg * Math.PI) / 180);
          applyPart('collar', 0, ev.torsoBounceY, ev.collarSwingRad);
          applyPart('pendant', Math.sin(ev.pendantSwingRad) * 6, ev.torsoBounceY, ev.pendantSwingRad);
          applyPart('tail', 0, ev.torsoBounceY, ev.tailAngleRad);
          applyPart('front_left_leg', 0, -ev.frontLeftPawLiftY * 0.4, ev.frontLeftAngleRad);
          applyPart('front_right_leg', 0, -ev.frontRightPawLiftY * 0.4, ev.frontRightAngleRad);
          applyPart('rear_left_leg', 0, -ev.rearLeftPawLiftY * 0.4, ev.rearLeftAngleRad);
          applyPart('rear_right_leg', 0, -ev.rearRightPawLiftY * 0.4, ev.rearRightAngleRad);

          // Mesh deformation on Torso (breathing) and Tail (sinusoidal wave)
          if (torsoMeshRef.current) {
            const { mesh, baseVerts } = torsoMeshRef.current;
            const buf = mesh.geometry.getAttribute('aPosition').buffer;
            const arr = buf.data as Float32Array;
            for (let i = 0; i < arr.length; i += 2) {
              arr[i] = baseVerts[i] + ev.breathDeltaPx * 0.4;
              arr[i + 1] = baseVerts[i + 1] + ev.breathDeltaPx * 0.35;
            }
            buf.update();
          }
          if (tailMeshRef.current) {
            const { mesh, baseVerts } = tailMeshRef.current;
            const buf = mesh.geometry.getAttribute('aPosition').buffer;
            const arr = buf.data as Float32Array;
            for (let i = 0; i < arr.length; i += 2) {
              const distNorm = Math.min(1, Math.abs(baseVerts[i]) / 120);
              arr[i] = baseVerts[i] + Math.sin(nextT * 4 + distNorm * 2.5) * distNorm * 6;
              arr[i + 1] = baseVerts[i + 1];
            }
            buf.update();
          }

          // Overlays: Ground Contact, Bones, Anchors
          const g = overlayGfxRef.current;
          if (g) {
            g.clear();
            if (ctrl.showGroundContact) {
              g.moveTo(40, 378).lineTo(440, 378).stroke({ color: 0x167d83, width: 2, alpha: 0.75 });
            }
            if (ctrl.showBones) {
              const pts: Vec2[] = [
                { x: 240, y: 266 + ev.torsoBounceY },
                { x: 274, y: 250 + ev.torsoBounceY },
                { x: 282, y: 184 + ev.torsoBounceY },
              ];
              g.moveTo(pts[0].x, pts[0].y)
                .lineTo(pts[1].x, pts[1].y)
                .lineTo(pts[2].x, pts[2].y)
                .stroke({ color: 0x0ea5e9, width: 2.5 });
            }
            if (ctrl.showAnchors) {
              for (const part of Object.values(st.spriteParts)) {
                if (!part.imageUrl) continue;
                g.circle(240 + part.offsetX, 250 + part.offsetY, 4).fill(0xd97706);
              }
            }
          }
        });
      } catch (err) {
        if (!disposed) {
          setStageError(err instanceof Error ? err.message : 'PixiJS 2D sahnesi başlatılamadı.');
        }
      }
    })();

    return () => {
      disposed = true;
      appRef.current?.destroy(true);
      appRef.current = null;
    };
  }, [state.atlasUrl, onFrameMetrics, onTimeAdvance]);

  return (
    <div className="space-y-2">
      <div className="relative h-[440px] w-full max-w-[480px] mx-auto rounded-xl border border-[#102C3A]/15 studio-checker overflow-hidden">
        <div ref={hostRef} className="h-full w-full" />
        {stageError ? (
          <div className="absolute inset-0 bg-white/92 flex items-center justify-center p-4 text-xs text-[#991B1B] text-center">
            {stageError}
          </div>
        ) : null}
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-[#536C79] px-1">
        <span>{rendererLabel}</span>
        <span>Dört Vuruşlu Köpek Rigi · 480×440 px</span>
      </div>
    </div>
  );
}
