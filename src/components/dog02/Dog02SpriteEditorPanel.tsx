import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Brush,
  CheckCircle2,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Scissors,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  DOG02_VIEW_SLOTS,
  computeSha256Hex,
  inspectAndValidateDog02SpriteUpload,
  loadDog02Image,
  packDog02SpritesIntoAtlas,
  registerDog02AssetBlob,
} from '../../characters/dog02/dog02PackageStore.ts';
import type {
  Dog02PackageState,
  Dog02SpritePartId,
  Dog02SpritePartRecord,
  Dog02ViewSlotId,
} from '../../shared/studioTypes.ts';

interface Dog02SpriteEditorPanelProps {
  state: Dog02PackageState;
  onUpdateState: (next: Dog02PackageState) => void;
}

type EditorTool = 'pivot' | 'joint' | 'erase_alpha' | 'restore_alpha';

export function Dog02SpriteEditorPanel({
  state,
  onUpdateState,
}: Dog02SpriteEditorPanelProps) {
  const orderedParts = useMemo(
    () => Object.values(state.spriteParts).sort((a, b) => a.zIndex - b.zIndex),
    [state.spriteParts]
  );

  const [selectedPartId, setSelectedPartId] = useState<Dog02SpritePartId>('head');
  const [tool, setTool] = useState<EditorTool>('pivot');
  const [brushSize, setBrushSize] = useState<number>(16);
  const [maskTolerance, setMaskTolerance] = useState<number>(28);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [atlasBusy, setAtlasBusy] = useState(false);

  // High-res cropper (strictly allows only uploaded >=1600px views, never low-res reference panels)
  const [cropViewId, setCropViewId] = useState<Dog02ViewSlotId>('side');
  const [cropRect, setCropRect] = useState({ x: 40, y: 40, w: 200, h: 200 });
  const [cropDragStart, setCropDragStart] = useState<{ x: number; y: number } | null>(null);

  const partCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assemblyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backupPartImageRef = useRef<Record<string, string>>({});
  const isPaintingRef = useRef(false);
  const partUploadRef = useRef<HTMLInputElement | null>(null);

  const activePart = state.spriteParts[selectedPartId];
  const readyCount = orderedParts.filter((p) => Boolean(p.imageUrl)).length;
  const approvedCount = orderedParts.filter((p) => p.approvalStatus === 'APPROVED').length;
  const missingOrOccludedParts = orderedParts.filter((p) => !p.imageUrl);

  const updatePart = useCallback(
    (partId: Dog02SpritePartId, patch: Partial<Dog02SpritePartRecord>) => {
      onUpdateState({
        ...state,
        spriteParts: {
          ...state.spriteParts,
          [partId]: {
            ...state.spriteParts[partId],
            ...patch,
          },
        },
        updatedAt: new Date().toISOString(),
      });
    },
    [state, onUpdateState]
  );

  const handleMoveZ = (partId: Dog02SpritePartId, dir: -1 | 1) => {
    const idx = orderedParts.findIndex((p) => p.id === partId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= orderedParts.length) return;
    const nextParts = { ...state.spriteParts };
    const a = orderedParts[idx];
    const b = orderedParts[swapIdx];
    nextParts[a.id] = { ...a, zIndex: b.zIndex };
    nextParts[b.id] = { ...b, zIndex: a.zIndex };
    onUpdateState({
      ...state,
      spriteParts: nextParts,
      updatedAt: new Date().toISOString(),
    });
  };

  // Draw active part onto Canvas2D
  useEffect(() => {
    const canvas = partCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!activePart.imageUrl) {
      canvas.width = 340;
      canvas.height = 300;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let cancelled = false;
    loadDog02Image(activePart.imageUrl)
      .then((img) => {
        if (cancelled) return;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        canvas.width = w;
        canvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        if (!backupPartImageRef.current[activePart.id]) {
          backupPartImageRef.current[activePart.id] = activePart.imageUrl!;
        }

        // Draw leg joint segment guides if this is a leg part
        if (activePart.isLegPart && activePart.legSegments) {
          const y1 = activePart.legSegments.upperSplitNormY * h;
          const y2 = activePart.legSegments.lowerSplitNormY * h;
          ctx.save();
          ctx.strokeStyle = '#0EA5E9';
          ctx.lineWidth = Math.max(2, Math.round(w / 120));
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(0, y1);
          ctx.lineTo(w, y1);
          ctx.moveTo(0, y2);
          ctx.lineTo(w, y2);
          ctx.stroke();
          ctx.restore();
        }
      })
      .catch(() => {
        // ignore image error
      });

    return () => {
      cancelled = true;
    };
  }, [activePart.id, activePart.imageUrl, activePart.isLegPart, activePart.legSegments]);

  // Draw live assembled preview from uploaded real sprites
  useEffect(() => {
    const canvas = assemblyCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 360;
    const h = 360;
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    const visibleParts = orderedParts.filter((p) => p.visible && p.imageUrl);
    if (visibleParts.length === 0) return;

    let cancelled = false;
    Promise.all(
      visibleParts.map(async (part) => ({
        part,
        img: await loadDog02Image(part.imageUrl!),
      }))
    )
      .then((loaded) => {
        if (cancelled) return;
        ctx.clearRect(0, 0, w, h);
        const cx = w / 2;
        const cy = h / 2 + 10;
        for (const { part, img } of loaded) {
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          // Normalize large sprites into stage space while respecting part.scale
          const fitFactor = Math.min(1, 140 / Math.max(iw, ih)) * part.scale;
          const drawW = iw * fitFactor;
          const drawH = ih * fitFactor;
          ctx.save();
          ctx.translate(cx + part.offsetX, cy + part.offsetY);
          ctx.rotate((part.rotationDeg * Math.PI) / 180);
          ctx.drawImage(
            img,
            -part.pivotX * drawW,
            -part.pivotY * drawH,
            drawW,
            drawH
          );
          ctx.restore();
        }
      })
      .catch(() => {
        // ignore
      });

    return () => {
      cancelled = true;
    };
  }, [orderedParts]);

  // Render high-res crop canvas if user uploaded a valid high-res view
  const cropSourceAsset = state.views[cropViewId];
  const cropSourceReady =
    Boolean(cropSourceAsset.imageUrl) && cropSourceAsset.qualityStatus === 'PASS';

  useEffect(() => {
    const canvas = cropCanvasRef.current;
    if (!canvas || !cropSourceReady || !cropSourceAsset.imageUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    loadDog02Image(cropSourceAsset.imageUrl).then((img) => {
      if (cancelled) return;
      const dispW = 420;
      const dispH = Math.round((img.naturalHeight / img.naturalWidth) * dispW);
      canvas.width = dispW;
      canvas.height = dispH;
      ctx.clearRect(0, 0, dispW, dispH);
      ctx.drawImage(img, 0, 0, dispW, dispH);
      ctx.save();
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 2;
      ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      ctx.fillStyle = 'rgba(14, 165, 233, 0.12)';
      ctx.fillRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      ctx.restore();
    });
    return () => {
      cancelled = true;
    };
  }, [cropSourceReady, cropSourceAsset.imageUrl, cropRect]);

  const handleUploadPartFile = async (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const updated = await inspectAndValidateDog02SpriteUpload(file, activePart);
      backupPartImageRef.current[updated.id] = updated.imageUrl!;
      updatePart(updated.id, updated);
      setStatusMsg(`${updated.labelTr} için ${file.name} (${updated.width}×${updated.height} px) yüklendi.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sprite dosyası yüklenemedi.');
    }
  };

  const persistCanvasPart = async (
    canvas: HTMLCanvasElement,
    partId: Dog02SpritePartId
  ): Promise<{
    blobKey: string;
    objectUrl: string;
    byteSize: number;
    sha256: string;
  }> => {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('PNG Blob oluşturulamadı.'));
      }, 'image/png');
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const sha256 = await computeSha256Hex(bytes);
    const blobKey = `LAB_DOG_02::sprite::${partId}`;
    const objectUrl = registerDog02AssetBlob(blobKey, blob);
    return {
      blobKey,
      objectUrl,
      byteSize: blob.size,
      sha256,
    };
  };

  const applyFloodAlphaMask = async () => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart.imageUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Sample corner pixel as background color to flood-fill remove
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];
    const tol = maskTolerance;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] < 10) {
        visited[idx] = 1;
        queue[tail++] = idx;
        return;
      }
      const dist =
        Math.abs(data[p] - bgR) +
        Math.abs(data[p + 1] - bgG) +
        Math.abs(data[p + 2] - bgB);
      if (dist <= tol * 3) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      const p = idx * 4;
      data[p + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) pushIfBg(x - 1, y);
      if (x + 1 < w) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y + 1 < h) pushIfBg(x, y + 1);
    }

    ctx.putImageData(imgData, 0, 0);
    const saved = await persistCanvasPart(canvas, activePart.id);
    updatePart(activePart.id, {
      blobKey: saved.blobKey,
      imageUrl: saved.objectUrl,
      byteSize: saved.byteSize,
      mimeType: 'image/png',
      fileHash: saved.sha256,
      hasRealAlpha: true,
      occlusionStatus: 'user_provided',
      occlusionNoteTr: 'Alfa maskeleme uygulandı; şeffaf PNG Blob olarak kaydedildi.',
      conflictStatus: 'ALIGNED',
    });
    setStatusMsg(`${activePart.labelTr} için kenar alfa maskesi uygulandı.`);
  };

  const handleCanvasPointer = (
    e: React.PointerEvent<HTMLCanvasElement>,
    isMove: boolean
  ) => {
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart.imageUrl) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (tool === 'pivot' && !isMove) {
      updatePart(activePart.id, {
        pivotX: Number(nx.toFixed(3)),
        pivotY: Number(ny.toFixed(3)),
      });
      setStatusMsg(`Pivot noktası (${nx.toFixed(2)}, ${ny.toFixed(2)}) güncellendi.`);
      return;
    }

    if (tool === 'joint' && !isMove) {
      updatePart(activePart.id, {
        jointX: Number(nx.toFixed(3)),
        jointY: Number(ny.toFixed(3)),
      });
      setStatusMsg(`Eklem çapası (${nx.toFixed(2)}, ${ny.toFixed(2)}) güncellendi.`);
      return;
    }

    if ((tool === 'erase_alpha' || tool === 'restore_alpha') && (!isMove || isPaintingRef.current)) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cx = nx * canvas.width;
      const cy = ny * canvas.height;
      if (tool === 'erase_alpha') {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(cx, cy, brushSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const backupUrl = backupPartImageRef.current[activePart.id];
        if (backupUrl) {
          void loadDog02Image(backupUrl).then((origImg) => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, brushSize / 2, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(origImg, 0, 0, canvas.width, canvas.height);
            ctx.restore();
          });
        }
      }
    }
  };

  const commitBrushToPart = async () => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    const canvas = partCanvasRef.current;
    if (!canvas || !activePart.imageUrl) return;
    const saved = await persistCanvasPart(canvas, activePart.id);
    updatePart(activePart.id, {
      blobKey: saved.blobKey,
      imageUrl: saved.objectUrl,
      byteSize: saved.byteSize,
      mimeType: 'image/png',
      fileHash: saved.sha256,
      hasRealAlpha: true,
    });
  };

  const handleExtractCropFromHighResView = async () => {
    if (!cropSourceReady || !cropSourceAsset.imageUrl) return;
    const img = await loadDog02Image(cropSourceAsset.imageUrl);
    const dispW = 420;
    const scaleToReal = img.naturalWidth / dispW;
    const sx = Math.max(0, Math.round(cropRect.x * scaleToReal));
    const sy = Math.max(0, Math.round(cropRect.y * scaleToReal));
    const sw = Math.max(16, Math.round(cropRect.w * scaleToReal));
    const sh = Math.max(16, Math.round(cropRect.h * scaleToReal));

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const saved = await persistCanvasPart(out, activePart.id);
    backupPartImageRef.current[activePart.id] = saved.objectUrl;
    const now = new Date().toISOString();
    updatePart(activePart.id, {
      blobKey: saved.blobKey,
      imageUrl: saved.objectUrl,
      byteSize: saved.byteSize,
      mimeType: 'image/png',
      fileHash: saved.sha256,
      sourceFileName: `${cropViewId}_crop_${activePart.id}.png`,
      width: sw,
      height: sh,
      hasRealAlpha: cropSourceAsset.alpha?.hasRealTransparency ?? false,
      occlusionStatus: 'user_provided',
      occlusionNoteTr: `Onaylı ${cropViewId} yüksek çözünürlüklü görünümden kırpıldı (${sw}×${sh} px).`,
      approvalStatus: 'PENDING',
      conflictStatus: cropSourceAsset.alpha?.hasRealTransparency ? 'ALIGNED' : 'CONFLICTED',
      importedAt: now,
    });
    setStatusMsg(`${activePart.labelTr} için ${sw}×${sh} px yüksek çözünürlüklü kırpım uygulandı.`);
  };

  const handleBuildAtlas = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setAtlasBusy(true);
    try {
      const { atlasBlobKey, atlasUrl, atlasJson } = await packDog02SpritesIntoAtlas(orderedParts);
      onUpdateState({
        ...state,
        atlasBlobKey,
        atlasUrl,
        atlasJson,
        updatedAt: new Date().toISOString(),
      });
      setStatusMsg(
        `Gerçek Sprite Atlas üretildi (${atlasJson.atlasWidth}×${atlasJson.atlasHeight} px, ${Object.keys(atlasJson.frames).length} parça).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sprite Atlas üretilemedi.');
    } finally {
      setAtlasBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Summary */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#102C3A]">
            LAB_DOG_02 Sprite Editor — 21 Anatomik Parça & Bacak Eklem Segmentasyonu
          </h2>
          <p className="text-xs text-[#536C79]">
            Birleşik <span className="font-mono">sprite_reference_panel.png</span> görseli atlas olarak kabul edilmez. Yalnızca bağımsız yüksek çözünürlüklü parçalar yüklenebilir veya onaylı ≥1600 px görünümlerden kırpılabilir; eksik parçalar uydurulmaz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
          <span className="font-mono tabular-nums font-semibold text-[#102C3A]">
            Yüklü: {readyCount} / 21 · Onaylı: {approvedCount} / 21
          </span>
          <button
            type="button"
            disabled={atlasBusy || readyCount === 0}
            onClick={() => void handleBuildAtlas()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167D83] text-white font-semibold hover:bg-[#12666B] disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{atlasBusy ? 'Paketleme...' : 'Gerçek Sprite Atlas Üret'}</span>
          </button>
        </div>
      </div>

      {statusMsg ? (
        <div className="rounded-lg border border-[#167D83]/30 bg-[#167D83]/8 px-3.5 py-2 text-xs text-[#102C3A]">
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div className="rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/10 px-3.5 py-2 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      ) : null}

      {/* Main 3-Column Editor Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: 21 Layer List & Z-Order */}
        <div className="xl:col-span-4 bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
            <span className="text-xs font-bold text-[#102C3A] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#167D83]" />
              21 Anatomik Katman (Z-Sırası)
            </span>
            <span className="text-[11px] font-mono text-[#536C79]">Z: 1 → 21</span>
          </div>
          <div className="divide-y divide-[#102C3A]/8 max-h-[620px] overflow-y-auto">
            {orderedParts.map((part, idx) => {
              const selected = part.id === activePart.id;
              return (
                <div
                  key={part.id}
                  className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                    selected ? 'bg-[#167D83]/10' : 'hover:bg-[#F8FAFB]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPartId(part.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-[#102C3A] truncate">
                      <span className="font-mono text-[10px] text-[#536C79] tabular-nums">
                        {String(part.zIndex).padStart(2, '0')}
                      </span>
                      <span className="truncate">{part.labelTr}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#536C79] truncate">
                      {part.imageUrl
                        ? `${part.width}×${part.height} · ${part.approvalStatus}`
                        : part.occlusionStatus === 'occluded_in_reference'
                        ? 'ÖRTÜLÜ / EKSİK'
                        : 'EKSİK DOSYA'}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updatePart(part.id, { visible: !part.visible })}
                      title="Görünürlük"
                      className="p-1 rounded border border-[#102C3A]/12 bg-white text-[#536C79] hover:text-[#102C3A] cursor-pointer"
                    >
                      {part.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveZ(part.id, -1)}
                      title="Yukarı Taşı"
                      className="p-1 rounded border border-[#102C3A]/12 bg-white text-[#536C79] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedParts.length - 1}
                      onClick={() => handleMoveZ(part.id, 1)}
                      title="Aşağı Taşı"
                      className="p-1 rounded border border-[#102C3A]/12 bg-white text-[#536C79] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER: Active Part Canvas, Pivot/Joint/Alpha Tools, Leg Segmentation */}
        <div className="xl:col-span-5 bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#102C3A]">{activePart.labelTr}</h3>
              <p className="text-[11px] text-[#536C79]">
                Kemik: <span className="font-mono">{activePart.boneId}</span> · {activePart.occlusionNoteTr}
              </p>
            </div>
            <div>
              <input
                ref={partUploadRef}
                type="file"
                accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadPartFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => partUploadRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Parça Yükle</span>
              </button>
            </div>
          </div>

          {/* Tool Bar */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'pivot' as EditorTool, label: 'Pivot Noktası', icon: Crosshair },
              { id: 'joint' as EditorTool, label: 'Eklem Çapası', icon: Crosshair },
              { id: 'erase_alpha' as EditorTool, label: 'Alfa Silgi', icon: Eraser },
              { id: 'restore_alpha' as EditorTool, label: 'Alfa Geri Al', icon: Brush },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    tool === item.id
                      ? 'bg-[#167D83] text-white border-[#167D83]'
                      : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Canvas Area */}
          <div className="relative rounded-xl border border-[#102C3A]/12 studio-checker p-3 flex items-center justify-center min-h-[280px]">
            {activePart.imageUrl ? (
              <div className="relative inline-block">
                <canvas
                  ref={partCanvasRef}
                  onPointerDown={(e) => {
                    if (tool === 'erase_alpha' || tool === 'restore_alpha') {
                      isPaintingRef.current = true;
                    }
                    handleCanvasPointer(e, false);
                  }}
                  onPointerMove={(e) => handleCanvasPointer(e, true)}
                  onPointerUp={() => void commitBrushToPart()}
                  onPointerLeave={() => void commitBrushToPart()}
                  className="max-h-[260px] w-auto cursor-crosshair"
                />
                {/* Pivot & Joint Markers */}
                <div
                  className="pointer-events-none absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white bg-[#167D83]"
                  style={{
                    left: `${activePart.pivotX * 100}%`,
                    top: `${activePart.pivotY * 100}%`,
                  }}
                  title="Pivot"
                />
                <div
                  className="pointer-events-none absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white bg-[#D97706]"
                  style={{
                    left: `${activePart.jointX * 100}%`,
                    top: `${activePart.jointY * 100}%`,
                  }}
                  title="Eklem Çapası"
                />
              </div>
            ) : (
              <div className="text-center space-y-2 max-w-xs">
                <AlertTriangle className="w-6 h-6 text-[#D97706] mx-auto" />
                <div className="text-xs font-bold text-[#102C3A]">
                  Bağımsız Sprite Parçası Eksik (BLOCKED)
                </div>
                <p className="text-[11px] text-[#536C79]">
                  {activePart.occlusionNoteTr} Sağ üstten yüksek çözünürlüklü PNG/WebP/SVG yükleyin veya alttaki kırpma aracını kullanın.
                </p>
              </div>
            )}
          </div>

          {/* Alpha Mask & Brush Controls */}
          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#102C3A]/10">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Arka Plan Maske Toleransı</span>
                <span className="font-mono">{maskTolerance}</span>
              </div>
              <input
                type="range"
                min={5}
                max={80}
                value={maskTolerance}
                onChange={(e) => setMaskTolerance(Number(e.target.value))}
                className="w-full accent-[#167D83]"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="button"
                disabled={!activePart.imageUrl}
                onClick={() => void applyFloodAlphaMask()}
                className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#167D83]" />
                <span>Kenar Arka Planını Maskele</span>
              </button>
            </div>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Fırça Boyutu</span>
                <span className="font-mono">{brushSize} px</span>
              </div>
              <input
                type="range"
                min={4}
                max={48}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[#167D83]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Örtüşme Yumuşatma (Overlap)</span>
                <span className="font-mono">{activePart.overlapFeatherPx} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={16}
                value={activePart.overlapFeatherPx}
                onChange={(e) =>
                  updatePart(activePart.id, { overlapFeatherPx: Number(e.target.value) })
                }
                className="w-full accent-[#167D83]"
              />
            </label>
          </div>

          {/* Positioning & Approval */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-2 border-t border-[#102C3A]/10">
            <label className="space-y-1">
              <span className="block text-[#536C79]">Konum X ({activePart.offsetX})</span>
              <input
                type="range"
                min={-140}
                max={140}
                value={activePart.offsetX}
                onChange={(e) =>
                  updatePart(activePart.id, { offsetX: Number(e.target.value) })
                }
                className="w-full accent-[#167D83]"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[#536C79]">Konum Y ({activePart.offsetY})</span>
              <input
                type="range"
                min={-140}
                max={140}
                value={activePart.offsetY}
                onChange={(e) =>
                  updatePart(activePart.id, { offsetY: Number(e.target.value) })
                }
                className="w-full accent-[#167D83]"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[#536C79]">Ölçek ({activePart.scale.toFixed(2)})</span>
              <input
                type="range"
                min={0.4}
                max={1.6}
                step={0.05}
                value={activePart.scale}
                onChange={(e) =>
                  updatePart(activePart.id, { scale: Number(e.target.value) })
                }
                className="w-full accent-[#167D83]"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[#536C79]">Açı ({activePart.rotationDeg}°)</span>
              <input
                type="range"
                min={-45}
                max={45}
                value={activePart.rotationDeg}
                onChange={(e) =>
                  updatePart(activePart.id, { rotationDeg: Number(e.target.value) })
                }
                className="w-full accent-[#167D83]"
              />
            </label>
          </div>

          {/* Leg Anatomical Segmentation Panel (only for 4 leg parts) */}
          {activePart.isLegPart && activePart.legSegments ? (
            <div className="rounded-lg border border-[#0EA5E9]/30 bg-[#0EA5E9]/5 p-3 space-y-2 text-xs">
              <div className="font-bold text-[#102C3A]">
                Bacak Anatomik Eklem Segmentasyonu ({activePart.legSegments.upperLabelTr} / {activePart.legSegments.lowerLabelTr} / {activePart.legSegments.pawLabelTr})
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Dirsek / Diz Ayrım Y</span>
                    <span className="font-mono">{Math.round(activePart.legSegments.upperSplitNormY * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={0.65}
                    step={0.02}
                    value={activePart.legSegments.upperSplitNormY}
                    onChange={(e) =>
                      updatePart(activePart.id, {
                        legSegments: {
                          ...activePart.legSegments!,
                          upperSplitNormY: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#0EA5E9]"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Bilek / Pati Ayrım Y</span>
                    <span className="font-mono">{Math.round(activePart.legSegments.lowerSplitNormY * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.65}
                    max={0.92}
                    step={0.02}
                    value={activePart.legSegments.lowerSplitNormY}
                    onChange={(e) =>
                      updatePart(activePart.id, {
                        legSegments: {
                          ...activePart.legSegments!,
                          lowerSplitNormY: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#0EA5E9]"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-[#102C3A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activePart.legSegments.hasJointSegmentation}
                  disabled={!activePart.imageUrl}
                  onChange={(e) =>
                    updatePart(activePart.id, {
                      legSegments: {
                        ...activePart.legSegments!,
                        hasJointSegmentation: e.target.checked,
                        upperReady: e.target.checked,
                        lowerReady: e.target.checked,
                        pawReady: e.target.checked,
                      },
                    })
                  }
                  className="accent-[#167D83]"
                />
                <span>Üst Bacak, Alt Bacak ve Pati Eklem Segmentlerini Onayla</span>
              </label>
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 border-t border-[#102C3A]/10">
            <span className="text-xs font-mono text-[#536C79]">
              Onay: <strong className="text-[#102C3A]">{activePart.approvalStatus}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!activePart.imageUrl || !activePart.hasRealAlpha}
                onClick={() => updatePart(activePart.id, { approvalStatus: 'APPROVED' })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Parçayı Onayla</span>
              </button>
              <button
                type="button"
                onClick={() => updatePart(activePart.id, { approvalStatus: 'REJECTED' })}
                className="px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#536C79] cursor-pointer"
              >
                Reddet
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: Live Assembled Stage + High-Res Cropper + Missing/Occluded Audit */}
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-[#102C3A]">
              Canlı Montaj & Örtüşme Önizlemesi
            </h3>
            <div className="rounded-lg border border-[#102C3A]/12 studio-checker flex items-center justify-center min-h-[210px] p-2">
              {readyCount > 0 ? (
                <canvas ref={assemblyCanvasRef} className="w-full max-w-[240px] h-auto" />
              ) : (
                <div className="text-[11px] text-center text-[#536C79] p-3">
                  Henüz yüklenmiş bağımsız sprite parçası yok. Düşük çözünürlüklü referans paneli montaj varlığı olarak gösterilmez.
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#102C3A] flex items-center gap-1">
                <Scissors className="w-3.5 h-3.5 text-[#167D83]" />
                Yüksek Çözünürlüklü Kırpıcı
              </h3>
              <select
                value={cropViewId}
                onChange={(e) => setCropViewId(e.target.value as Dog02ViewSlotId)}
                className="text-[11px] border border-[#102C3A]/15 rounded px-1.5 py-1 bg-[#F8FAFB]"
              >
                {DOG02_VIEW_SLOTS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id}
                  </option>
                ))}
              </select>
            </div>

            {cropSourceReady ? (
              <div className="space-y-2">
                <canvas
                  ref={cropCanvasRef}
                  onMouseDown={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const x = Math.round(((e.clientX - r.left) / r.width) * e.currentTarget.width);
                    const y = Math.round(((e.clientY - r.top) / r.height) * e.currentTarget.height);
                    setCropDragStart({ x, y });
                  }}
                  onMouseUp={(e) => {
                    if (!cropDragStart) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    const x2 = Math.round(((e.clientX - r.left) / r.width) * e.currentTarget.width);
                    const y2 = Math.round(((e.clientY - r.top) / r.height) * e.currentTarget.height);
                    setCropRect({
                      x: Math.min(cropDragStart.x, x2),
                      y: Math.min(cropDragStart.y, y2),
                      w: Math.max(16, Math.abs(x2 - cropDragStart.x)),
                      h: Math.max(16, Math.abs(y2 - cropDragStart.y)),
                    });
                    setCropDragStart(null);
                  }}
                  className="w-full h-auto rounded border border-[#102C3A]/12 cursor-crosshair"
                />
                <button
                  type="button"
                  onClick={() => void handleExtractCropFromHighResView()}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
                >
                  Seçili Alanı → {activePart.labelTr} Olarak Kırp
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-[#D97706]/30 bg-[#D97706]/8 p-3 text-[11px] text-[#102C3A]">
                <strong className="text-[#B45309]">Kırpma Kilitli:</strong> Seçili <span className="font-mono">{cropViewId}</span> görünümü henüz ≥1600 px şeffaf varlık olarak yüklenmedi ve onaylanmadı.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Occluded & Missing Body Parts Audit */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#102C3A]">
          Örtülü ve Eksik Vücut Parçaları Denetimi ({missingOrOccludedParts.length} Eksik / Örtülü Parça)
        </h3>
        <p className="text-xs text-[#536C79]">
          Sistem kullanıcı tarafından sağlanmamış çizimleri uydurmaz. Aşağıdaki parçalar mevcut referans panelinde eksik, birleşik veya örtülüdür:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {missingOrOccludedParts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPartId(p.id)}
              className="text-left rounded-lg border border-[#102C3A]/12 bg-[#F8FAFB] hover:border-[#167D83] p-2.5 space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between font-semibold text-[#102C3A]">
                <span>{p.labelTr}</span>
                <span className="font-mono text-[10px] text-[#D97706]">
                  {p.occlusionStatus === 'occluded_in_reference' ? 'ÖRTÜLÜ' : 'EKSİK'}
                </span>
              </div>
              <p className="text-[11px] text-[#536C79]">{p.occlusionNoteTr}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
