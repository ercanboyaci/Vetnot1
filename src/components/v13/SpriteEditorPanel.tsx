import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brush,
  CheckCircle2,
  Crosshair,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  loadHtmlImage,
  packPartsIntoAtlas,
} from '../../characters/v13/characterPackageStore.ts';
import type {
  CharacterPackageV13,
  CharacterSpritePart,
} from '../../shared/studioTypes.ts';

interface SpriteEditorPanelProps {
  pkg: CharacterPackageV13;
  onUpdatePackage: (next: CharacterPackageV13) => void;
}

type ToolMode = 'pivot' | 'joint' | 'erase_alpha' | 'restore_alpha';
type CropSourceMode = 'reference' | 'side' | 'front' | 'three_quarter' | 'back';

export function SpriteEditorPanel({ pkg, onUpdatePackage }: SpriteEditorPanelProps) {
  const orderedParts = useMemo(
    () => [...pkg.parts].sort((a, b) => a.zIndex - b.zIndex),
    [pkg.parts]
  );

  const [selectedPartId, setSelectedPartId] = useState<string>(
    orderedParts.find((p) => p.id === 'head_side')?.id ?? orderedParts[0]?.id ?? ''
  );
  const [toolMode, setToolMode] = useState<ToolMode>('pivot');
  const [brushSizePx, setBrushSizePx] = useState<number>(14);
  const [maskTolerance, setMaskTolerance] = useState<number>(28);
  const [maskMode, setMaskMode] = useState<'white' | 'checkerboard'>('white');
  const [atlasBusy, setAtlasBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Cropper source & rect
  const [cropSource, setCropSource] = useState<CropSourceMode>('side');
  const [cropRect, setCropRect] = useState<{ x: number; y: number; w: number; h: number }>({
    x: 40,
    y: 40,
    w: 180,
    h: 180,
  });
  const [cropDragging, setCropDragging] = useState<{
    startX: number;
    startY: number;
  } | null>(null);

  const partCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const originalPartBackupRef = useRef<Record<string, string>>({});
  const isPaintingRef = useRef(false);

  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assemblyCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activePart = useMemo(
    () => pkg.parts.find((p) => p.id === selectedPartId) ?? orderedParts[0],
    [pkg.parts, selectedPartId, orderedParts]
  );

  const cropSourceUrl = useMemo(() => {
    if (cropSource === 'reference') return pkg.referenceSheetUrl;
    return pkg.views[cropSource].imageUrl;
  }, [cropSource, pkg]);

  // Draw active part on interactive editor canvas (with pivot & joint markers)
  const redrawPartCanvas = useCallback(async () => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart) return;
    try {
      const img = await loadHtmlImage(activePart.imageUrl);
      if (!originalPartBackupRef.current[activePart.id]) {
        originalPartBackupRef.current[activePart.id] = activePart.imageUrl;
      }
      sourceImageRef.current = img;
      const w = img.naturalWidth || activePart.width || 240;
      const h = img.naturalHeight || activePart.height || 240;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    } catch {
      // ignore image load hiccup
    }
  }, [activePart]);

  useEffect(() => {
    redrawPartCanvas();
  }, [redrawPartCanvas]);

  // Draw cropper source canvas
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = cropCanvasRef.current;
      if (!canvas) return;
      try {
        const img = await loadHtmlImage(cropSourceUrl);
        if (cancelled) return;
        const maxW = 540;
        const scale = Math.min(1, maxW / (img.naturalWidth || 1));
        const dw = Math.max(120, Math.round((img.naturalWidth || 300) * scale));
        const dh = Math.max(120, Math.round((img.naturalHeight || 300) * scale));
        canvas.width = dw;
        canvas.height = dh;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, dw, dh);
        ctx.drawImage(img, 0, 0, dw, dh);

        // Draw crop overlay
        const clampedX = Math.max(0, Math.min(dw - 10, cropRect.x));
        const clampedY = Math.max(0, Math.min(dh - 10, cropRect.y));
        const clampedW = Math.max(12, Math.min(dw - clampedX, cropRect.w));
        const clampedH = Math.max(12, Math.min(dh - clampedY, cropRect.h));

        ctx.fillStyle = 'rgba(16, 44, 58, 0.22)';
        ctx.fillRect(0, 0, dw, clampedY);
        ctx.fillRect(0, clampedY + clampedH, dw, dh - (clampedY + clampedH));
        ctx.fillRect(0, clampedY, clampedX, clampedH);
        ctx.fillRect(clampedX + clampedW, clampedY, dw - (clampedX + clampedW), clampedH);

        ctx.strokeStyle = '#167D83';
        ctx.lineWidth = 2;
        ctx.strokeRect(clampedX, clampedY, clampedW, clampedH);
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cropSourceUrl, cropRect]);

  // Draw assembled character preview from current ordered parts
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = assemblyCanvasRef.current;
      if (!canvas) return;
      canvas.width = 420;
      canvas.height = 460;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Ground guide
      ctx.strokeStyle = 'rgba(16, 44, 58, 0.14)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(24, 390);
      ctx.lineTo(396, 390);
      ctx.stroke();
      ctx.setLineDash([]);

      const rootX = 210;
      const rootY = 250;

      for (const part of orderedParts) {
        if (!part.visible) continue;
        try {
          const img = await loadHtmlImage(part.imageUrl);
          if (cancelled) return;
          const w = img.naturalWidth || part.width;
          const h = img.naturalHeight || part.height;
          ctx.save();
          ctx.translate(rootX + part.offsetX, rootY + part.offsetY);
          ctx.rotate((part.rotationDeg * Math.PI) / 180);
          ctx.scale(part.scale, part.scale);
          ctx.drawImage(img, -part.pivotX * w, -part.pivotY * h, w, h);

          if (part.id === selectedPartId) {
            ctx.strokeStyle = '#167D83';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(-part.pivotX * w, -part.pivotY * h, w, h);
            ctx.fillStyle = '#167D83';
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderedParts, selectedPartId]);

  const updateActivePart = (patch: Partial<CharacterSpritePart>) => {
    if (!activePart) return;
    onUpdatePackage({
      ...pkg,
      parts: pkg.parts.map((p) => (p.id === activePart.id ? { ...p, ...patch } : p)),
      updatedAt: new Date().toISOString(),
    });
  };

  const commitPartCanvasToState = () => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart) return;
    const dataUrl = canvas.toDataURL('image/png');
    updateActivePart({
      imageUrl: dataUrl,
      width: canvas.width,
      height: canvas.height,
    });
  };

  const getCanvasCoords = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const applyBrushAt = (x: number, y: number) => {
    const canvas = partCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = Math.max(2, brushSizePx / 2);

    if (toolMode === 'erase_alpha') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (toolMode === 'restore_alpha' && activePart) {
      const backupUrl = originalPartBackupRef.current[activePart.id];
      if (!backupUrl) return;
      const img = sourceImageRef.current;
      if (!img) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  };

  const handlePartPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart) return;
    const { x, y } = getCanvasCoords(canvas, e.clientX, e.clientY);

    if (toolMode === 'pivot') {
      const px = Number(Math.max(0, Math.min(1, x / canvas.width)).toFixed(3));
      const py = Number(Math.max(0, Math.min(1, y / canvas.height)).toFixed(3));
      updateActivePart({ pivotX: px, pivotY: py });
      setStatusMsg(`${activePart.labelTr} pivot noktası (${px}, ${py}) olarak güncellendi.`);
      return;
    }

    if (toolMode === 'joint') {
      const jx = Number(Math.max(0, Math.min(1, x / canvas.width)).toFixed(3));
      const jy = Number(Math.max(0, Math.min(1, y / canvas.height)).toFixed(3));
      updateActivePart({ jointX: jx, jointY: jy });
      setStatusMsg(`${activePart.labelTr} eklem noktası (${jx}, ${jy}) olarak güncellendi.`);
      return;
    }

    isPaintingRef.current = true;
    applyBrushAt(x, y);
  };

  const handlePartPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingRef.current) return;
    const canvas = partCanvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCoords(canvas, e.clientX, e.clientY);
    applyBrushAt(x, y);
  };

  const handlePartPointerUp = () => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    commitPartCanvasToState();
    setStatusMsg('Manuel alpha maske düzeltmesi uygulandı.');
  };

  const handleAutoBackgroundMask = () => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    const w = canvas.width;
    const h = canvas.height;
    const tol = maskTolerance;

    // Edge-connected flood-fill background masking so inner cream fur is NEVER erased!
    const visited = new Uint8Array(w * h);
    const queue: number[] = [];

    const isBgPixel = (idx: number): boolean => {
      const a = data[idx + 3];
      if (a < 15) return true;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      if (maskMode === 'white') {
        return r >= 255 - tol && g >= 255 - tol && b >= 255 - tol && sat <= 30;
      }
      // Checkerboard mode: neutral grey/white squares (low saturation, lightness > 165)
      return sat <= 20 && minC >= 170 - tol * 0.6;
    };

    for (let x = 0; x < w; x++) {
      queue.push(x);
      queue.push((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      queue.push(y * w);
      queue.push(y * w + (w - 1));
    }

    let removed = 0;
    while (queue.length > 0) {
      const pos = queue.pop()!;
      if (visited[pos]) continue;
      visited[pos] = 1;
      const idx = pos * 4;
      if (!isBgPixel(idx)) continue;
      if (data[idx + 3] > 0) {
        data[idx + 3] = 0;
        removed++;
      }
      const x = pos % w;
      const y = (pos - x) / w;
      if (x > 0 && !visited[pos - 1]) queue.push(pos - 1);
      if (x < w - 1 && !visited[pos + 1]) queue.push(pos + 1);
      if (y > 0 && !visited[pos - w]) queue.push(pos - w);
      if (y < h - 1 && !visited[pos + w]) queue.push(pos + w);
    }

    ctx.putImageData(imgData, 0, 0);
    commitPartCanvasToState();
    setStatusMsg(`Arka plan maskeleme tamamlandı (${removed} kenar pikseli temizlendi).`);
  };

  const handleMoveLayer = (direction: 'up' | 'down') => {
    if (!activePart) return;
    const idx = orderedParts.findIndex((p) => p.id === activePart.id);
    const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= orderedParts.length) return;
    const target = orderedParts[swapIdx];
    const nextParts = pkg.parts.map((p) => {
      if (p.id === activePart.id) return { ...p, zIndex: target.zIndex };
      if (p.id === target.id) return { ...p, zIndex: activePart.zIndex };
      return p;
    });
    onUpdatePackage({
      ...pkg,
      parts: nextParts,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleApplyCropToPart = async (createNewPart: boolean) => {
    const cropCanvas = cropCanvasRef.current;
    if (!cropCanvas || !activePart) return;
    try {
      const fullImg = await loadHtmlImage(cropSourceUrl);
      const scaleX = (fullImg.naturalWidth || cropCanvas.width) / cropCanvas.width;
      const scaleY = (fullImg.naturalHeight || cropCanvas.height) / cropCanvas.height;

      const sx = Math.max(0, Math.round(cropRect.x * scaleX));
      const sy = Math.max(0, Math.round(cropRect.y * scaleY));
      const sw = Math.max(16, Math.round(cropRect.w * scaleX));
      const sh = Math.max(16, Math.round(cropRect.h * scaleY));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(fullImg, sx, sy, sw, sh, 0, 0, sw, sh);
      const dataUrl = outCanvas.toDataURL('image/png');

      if (createNewPart) {
        const newId = `custom_part_${Date.now().toString(36)}`;
        const maxZ = Math.max(0, ...pkg.parts.map((p) => p.zIndex));
        const newPart: CharacterSpritePart = {
          id: newId,
          labelTr: `Özel Parça (${pkg.parts.length + 1})`,
          boneId: 'torso',
          imageUrl: dataUrl,
          width: sw,
          height: sh,
          visible: true,
          zIndex: maxZ + 1,
          pivotX: 0.5,
          pivotY: 0.5,
          jointX: 0.5,
          jointY: 0.5,
          offsetX: 0,
          offsetY: 0,
          scale: 1,
          rotationDeg: 0,
          meshSubdivisionsX: 4,
          meshSubdivisionsY: 4,
          blendSeamlessOverlapPx: 8,
          cropBox: { x: sx, y: sy, w: sw, h: sh },
          maskTolerance,
          maskFeatherPx: 1,
        };
        onUpdatePackage({
          ...pkg,
          parts: [...pkg.parts, newPart],
          updatedAt: new Date().toISOString(),
        });
        setSelectedPartId(newId);
        setStatusMsg(`Yeni sprite parçası (${sw}×${sh} px) kırpılarak katmanlara eklendi.`);
      } else {
        updateActivePart({
          imageUrl: dataUrl,
          width: sw,
          height: sh,
          cropBox: { x: sx, y: sy, w: sw, h: sh },
        });
        setStatusMsg(`${activePart.labelTr} kırpılan yeni alanla (${sw}×${sh} px) güncellendi.`);
      }
    } catch {
      setStatusMsg('Görsel kırpma uygulanamadı.');
    }
  };

  const handleRebuildAtlas = async () => {
    setAtlasBusy(true);
    setStatusMsg(null);
    try {
      const { spriteAtlasUrl, spriteAtlasJson } = await packPartsIntoAtlas(
        pkg.id,
        pkg.version,
        pkg.parts
      );
      onUpdatePackage({
        ...pkg,
        spriteAtlasUrl,
        spriteAtlasJson,
        updatedAt: new Date().toISOString(),
      });
      setStatusMsg(
        `Sprite Atlas yeniden paketlendi (${spriteAtlasJson.atlasWidth}×${spriteAtlasJson.atlasHeight} px · ${Object.keys(spriteAtlasJson.frames).length} parça).`
      );
    } catch {
      setStatusMsg('Sprite Atlas oluşturulamadı.');
    } finally {
      setAtlasBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102C3A]">
            Sprite Editor — Kırpma, Alpha Maskeleme, Katman Sıralaması, Pivot & Atlas
          </h2>
          <p className="text-xs text-[#536C79]">
            Otomatik ayrıştırılan parçaları manuel fırça ile düzeltin, pivot/eklem noktalarını işaretleyin, katmanları konumlandırın ve şeffaf Sprite Atlas’ı güncelleyin.
          </p>
        </div>
        <button
          type="button"
          disabled={atlasBusy}
          onClick={handleRebuildAtlas}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] disabled:opacity-60 cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{atlasBusy ? 'Atlas Paketleniyor...' : 'Sprite Atlas Oluştur / Güncelle'}</span>
        </button>
      </div>

      {statusMsg ? (
        <div className="rounded-lg border border-[#167D83]/30 bg-[#167D83]/8 px-4 py-2.5 text-xs text-[#102C3A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#167D83] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Layer Management */}
        <div className="xl:col-span-3 bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#102C3A] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#167D83]" />
              Katman Yönetimi ({orderedParts.length})
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleMoveLayer('up')}
                title="Katmanı Öne Al"
                className="p-1 rounded border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveLayer('down')}
                title="Katmanı Arkaya Al"
                className="p-1 rounded border border-[#102C3A]/15 text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
            {[...orderedParts].reverse().map((part) => {
              const selected = part.id === activePart?.id;
              return (
                <div
                  key={part.id}
                  onClick={() => setSelectedPartId(part.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#167D83] bg-[#167D83]/8 text-[#102C3A] font-semibold'
                      : 'border-[#102C3A]/10 bg-[#F8FAFB] text-[#102C3A] hover:border-[#167D83]/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={part.imageUrl}
                      alt={part.labelTr}
                      className="w-8 h-8 object-contain rounded bg-white border border-[#102C3A]/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="truncate">{part.labelTr}</div>
                      <div className="text-[10px] font-mono text-[#536C79]">
                        Z:{part.zIndex} · {part.width}×{part.height}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdatePackage({
                        ...pkg,
                        parts: pkg.parts.map((p) =>
                          p.id === part.id ? { ...p, visible: !p.visible } : p
                        ),
                      });
                    }}
                    className="p-1 text-[#536C79] hover:text-[#102C3A]"
                    aria-label="Görünürlüğü değiştir"
                  >
                    {part.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER COLUMN: Active Part Canvas, Brush, Masking, Pivot & Joint */}
        <div className="xl:col-span-5 bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#102C3A]">
                {activePart?.labelTr ?? 'Parça Seçin'}
              </h3>
              <div className="text-[11px] font-mono text-[#536C79]">
                Pivot: ({activePart?.pivotX.toFixed(2)}, {activePart?.pivotY.toFixed(2)}) · Eklem: (
                {activePart?.jointX.toFixed(2)}, {activePart?.jointY.toFixed(2)})
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (activePart && originalPartBackupRef.current[activePart.id]) {
                  updateActivePart({ imageUrl: originalPartBackupRef.current[activePart.id] });
                  setStatusMsg('Parça orijinal çıkarılmış durumuna geri döndürüldü.');
                }
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#536C79] hover:text-[#102C3A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sıfırla
            </button>
          </div>

          {/* Tool Selector */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'pivot' as ToolMode, label: 'Pivot Noktası', icon: Crosshair },
              { id: 'joint' as ToolMode, label: 'Eklem Noktası', icon: Crosshair },
              { id: 'erase_alpha' as ToolMode, label: 'Alpha Silgi Fırçası', icon: Eraser },
              { id: 'restore_alpha' as ToolMode, label: 'Orijinali Geri Yükle', icon: Brush },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setToolMode(t.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    toolMode === t.id
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Part Canvas with Overlay Pins */}
          <div className="relative rounded-lg border border-[#102C3A]/15 studio-checker p-3 flex items-center justify-center min-h-[290px]">
            <div className="relative inline-block">
              <canvas
                ref={partCanvasRef}
                onPointerDown={handlePartPointerDown}
                onPointerMove={handlePartPointerMove}
                onPointerUp={handlePartPointerUp}
                onPointerLeave={handlePartPointerUp}
                className="max-h-[260px] w-auto h-auto border border-[#102C3A]/15 cursor-crosshair touch-none"
              />
              {activePart ? (
                <>
                  <div
                    style={{
                      left: `${activePart.pivotX * 100}%`,
                      top: `${activePart.pivotY * 100}%`,
                    }}
                    title="Pivot Noktası"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white bg-[#167D83] shadow"
                  />
                  <div
                    style={{
                      left: `${activePart.jointX * 100}%`,
                      top: `${activePart.jointY * 100}%`,
                    }}
                    title="Eklem Noktası"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rotate-45 border border-white bg-[#D97706] shadow"
                  />
                </>
              ) : null}
            </div>
          </div>

          {/* Brush & Background Mask Controls */}
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium text-[#102C3A]">Fırça Boyutu</span>
                  <span className="font-mono">{brushSizePx} px</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={40}
                  value={brushSizePx}
                  onChange={(e) => setBrushSizePx(Number(e.target.value))}
                  className="w-full accent-[#167D83]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium text-[#102C3A]">Arka Plan Toleransı</span>
                  <span className="font-mono">{maskTolerance}</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={65}
                  value={maskTolerance}
                  onChange={(e) => setMaskTolerance(Number(e.target.value))}
                  className="w-full accent-[#167D83]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#102C3A]/10">
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMaskMode('white')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    maskMode === 'white'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#536C79] border-[#102C3A]/15'
                  }`}
                >
                  Beyaz Arka Plan
                </button>
                <button
                  type="button"
                  onClick={() => setMaskMode('checkerboard')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    maskMode === 'checkerboard'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#536C79] border-[#102C3A]/15'
                  }`}
                >
                  Dama Tahtası Maske
                </button>
              </div>
              <button
                type="button"
                onClick={handleAutoBackgroundMask}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Alpha Maske Uygula</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Part Positioning + Live Assembly Preview */}
        <div className="xl:col-span-4 bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-4">
          <h3 className="text-sm font-bold text-[#102C3A]">
            Parça Konumlandırma & Birleşik Önizleme
          </h3>

          <div className="rounded-lg border border-[#102C3A]/10 studio-checker p-2 flex items-center justify-center">
            <canvas
              ref={assemblyCanvasRef}
              className="w-full max-w-[340px] h-auto"
            />
          </div>

          {activePart ? (
            <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>X Konum</span>
                    <span className="font-mono">{activePart.offsetX}px</span>
                  </div>
                  <input
                    type="range"
                    min={-140}
                    max={140}
                    value={activePart.offsetX}
                    onChange={(e) => updateActivePart({ offsetX: Number(e.target.value) })}
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Y Konum</span>
                    <span className="font-mono">{activePart.offsetY}px</span>
                  </div>
                  <input
                    type="range"
                    min={-160}
                    max={160}
                    value={activePart.offsetY}
                    onChange={(e) => updateActivePart({ offsetY: Number(e.target.value) })}
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Ölçek</span>
                    <span className="font-mono">{activePart.scale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={1.5}
                    step={0.02}
                    value={activePart.scale}
                    onChange={(e) => updateActivePart({ scale: Number(e.target.value) })}
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Döndürme</span>
                    <span className="font-mono">{activePart.rotationDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    value={activePart.rotationDeg}
                    onChange={(e) => updateActivePart({ rotationDeg: Number(e.target.value) })}
                    className="w-full accent-[#167D83]"
                  />
                </label>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Interactive Cropper Section */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#102C3A] flex items-center gap-1.5">
              <Crop className="w-4 h-4 text-[#167D83]" />
              Referans Görselden Parça Kırpma (Manuel Düzeltme & Yeni Parça)
            </h3>
            <p className="text-xs text-[#536C79]">
              Kaynak görsel üzerinde sürükleyerek kırpma çerçevesi çizin; seçili parçayı güncelleyin veya yeni şeffaf katman oluşturun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'side', label: 'Yan Görünüm' },
                { id: 'front', label: 'Ön Görünüm' },
                { id: 'three_quarter', label: '3/4 Görünüm' },
                { id: 'back', label: 'Arka Görünüm' },
                { id: 'reference', label: 'Tam Referans Sayfası' },
              ] as const
            ).map((srcOpt) => (
              <button
                key={srcOpt.id}
                type="button"
                onClick={() => setCropSource(srcOpt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  cropSource === srcOpt.id
                    ? 'bg-[#167D83] text-white border-[#167D83]'
                    : 'bg-[#F8FAFB] text-[#536C79] border-[#102C3A]/15'
                }`}
              >
                {srcOpt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 studio-checker rounded-lg border border-[#102C3A]/10 p-3 flex items-center justify-center">
            <canvas
              ref={cropCanvasRef}
              onPointerDown={(e) => {
                const canvas = cropCanvasRef.current;
                if (!canvas) return;
                const pt = getCanvasCoords(canvas, e.clientX, e.clientY);
                setCropDragging({ startX: pt.x, startY: pt.y });
                setCropRect({ x: Math.round(pt.x), y: Math.round(pt.y), w: 12, h: 12 });
              }}
              onPointerMove={(e) => {
                if (!cropDragging || !cropCanvasRef.current) return;
                const pt = getCanvasCoords(cropCanvasRef.current, e.clientX, e.clientY);
                const x = Math.round(Math.min(cropDragging.startX, pt.x));
                const y = Math.round(Math.min(cropDragging.startY, pt.y));
                const w = Math.max(12, Math.round(Math.abs(pt.x - cropDragging.startX)));
                const h = Math.max(12, Math.round(Math.abs(pt.y - cropDragging.startY)));
                setCropRect({ x, y, w, h });
              }}
              onPointerUp={() => setCropDragging(null)}
              onPointerLeave={() => setCropDragging(null)}
              className="max-w-full h-auto cursor-crosshair touch-none rounded"
            />
          </div>

          <div className="lg:col-span-5 bg-[#F8FAFB] border border-[#102C3A]/10 rounded-xl p-4 space-y-4">
            <div className="text-xs font-semibold text-[#102C3A]">
              Kırpma Koordinatları (Önizleme Tuvali)
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {(['x', 'y', 'w', 'h'] as const).map((axis) => (
                <label key={axis} className="space-y-1">
                  <span className="text-[#536C79] uppercase font-mono">{axis}</span>
                  <input
                    type="number"
                    value={cropRect[axis]}
                    onChange={(e) =>
                      setCropRect((prev) => ({
                        ...prev,
                        [axis]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-lg border border-[#102C3A]/15 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleApplyCropToPart(false)}
                className="w-full py-2 px-3 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer"
              >
                Kırp ve Seçili Parçayı Güncelle ({activePart?.labelTr})
              </button>
              <button
                type="button"
                onClick={() => handleApplyCropToPart(true)}
                className="w-full py-2 px-3 rounded-lg border border-[#167D83] text-[#167D83] bg-white text-xs font-semibold hover:bg-[#167D83]/8 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Şeffaf Katman Olarak Ekle
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
