import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';

interface PixiCatStageProps {
  svgContent: string;
  animateBreath: boolean;
}

export function PixiCatStage({ svgContent, animateBreath }: PixiCatStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const spriteRef = useRef<PIXI.Sprite | null>(null);
  const animateRef = useRef(animateBreath);
  const [rendererInfo, setRendererInfo] = useState<string>('Başlatılıyor...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  animateRef.current = animateBreath;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let destroyed = false;
    const app = new PIXI.Application();

    (async () => {
      try {
        await app.init({
          width: 340,
          height: 420,
          backgroundAlpha: 0,
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          autoDensity: true,
        });

        if (destroyed) {
          app.destroy(true);
          return;
        }

        container.innerHTML = '';
        container.appendChild(app.canvas);
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        app.canvas.style.display = 'block';
        appRef.current = app;

        const typeLabel =
          app.renderer.type === PIXI.RendererType.WEBGL
            ? 'WebGL2 Hızlandırmalı'
            : app.renderer.type === PIXI.RendererType.WEBGPU
            ? 'WebGPU Hızlandırmalı'
            : 'Canvas2D Yedek';
        setRendererInfo(`PixiJS v8 · ${typeLabel}`);

        let t = 0;
        app.ticker.add((ticker) => {
          const sprite = spriteRef.current;
          if (!sprite) return;
          if (animateRef.current) {
            t += ticker.deltaTime * 0.045;
            sprite.scale.set(0.76 + Math.sin(t) * 0.008, 0.76 - Math.sin(t) * 0.008);
            sprite.y = 218 + Math.sin(t) * 1.4;
          } else {
            sprite.scale.set(0.76, 0.76);
            sprite.y = 218;
          }
        });
      } catch (err) {
        if (!destroyed) {
          setErrorMsg(
            err instanceof Error ? err.message : 'PixiJS sahnesi başlatılamadı.'
          );
        }
      }
    })();

    return () => {
      destroyed = true;
      spriteRef.current = null;
      if (appRef.current) {
        appRef.current.destroy(true, { children: true, texture: true });
        appRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    if (!app) return;

    let cancelled = false;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgContent)}`;

    img.onload = () => {
      if (cancelled || !appRef.current) return;
      const texture = PIXI.Texture.from(img);
      const existing = spriteRef.current;
      if (existing) {
        appRef.current.stage.removeChild(existing);
        existing.destroy({ texture: true });
      }
      const sprite = new PIXI.Sprite(texture);
      sprite.anchor.set(0.5, 0.5);
      sprite.x = 170;
      sprite.y = 218;
      sprite.scale.set(0.76);
      appRef.current.stage.addChild(sprite);
      spriteRef.current = sprite;
    };

    return () => {
      cancelled = true;
    };
  }, [svgContent, rendererInfo]);

  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-[420px] w-[340px] mx-auto rounded-lg border border-[#102C3A]/12 studio-checker overflow-hidden">
        <div ref={hostRef} className="h-full w-full" />
        {errorMsg ? (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-[#D95B55] bg-white/90">
            {errorMsg}
          </div>
        ) : null}
      </div>
      <div className="flex items-center justify-between text-xs text-[#536C79] font-mono tabular-nums px-1">
        <span>{rendererInfo}</span>
        <span>340 × 420 px</span>
      </div>
    </div>
  );
}
