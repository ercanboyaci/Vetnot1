import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Brush,
  CheckCircle2,
  Columns,
  Crop,
  Download,
  Droplet,
  Eraser,
  Eye,
  History,
  Layers,
  Lock,
  Maximize2,
  Pipette,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  DOG02_DEFAULT_PALETTE,
  DOG02_SPRITE_PART_META,
  getDog02CachedBlob,
  loadDog02Image,
} from '../../characters/dog02/dog02PackageStore.ts';
import { triggerBlobSave } from '../../characters/v13/characterPackageStore.ts';
import {
  applyManagedAssetToDog02Slot,
  browserRgbaCodec,
  commitEditedRgbaToManagedAsset,
  createInitialRecoveryWorkspaceState,
  createManagedAssetFromSourceBlob,
  eraseBrushStrokesRgba,
  eraseRectRgba,
  exportNormalizedRecoveryPackageZip,
  extractRegionIntoManagedAsset,
  floodFillRemoveRgba,
  getRecoveryTargetOptions,
  inspectSourceAssetsDeep,
  morphAlphaRgba,
  normalizeRegionColorRgba,
  redoRecoveryAsset,
  resampleRgbaBilinear,
  restoreFromOriginalRgba,
  restoreOriginalRecoveryAsset,
  samplePixelRgba,
  stepRecoveryAssetHistory,
  toleranceRemoveRgba,
  undoRecoveryAsset,
} from '../../recovery/characterRecoveryEngine.ts';
import type {
  AssetClassification,
  CharacterRecoveryWorkspaceState,
  Dog02PackageState,
  ManagedRecoveryAsset,
  RecoveryCropCoords,
  RecoveryTargetKind,
  SourceAssetDeepInspection,
} from '../../shared/studioTypes.ts';

interface Dog02RecoveryWorkspacePanelProps {
  state: Dog02PackageState;
  onUpdateState: (next: Dog02PackageState) => void;
  onSaveToDb: (next: Dog02PackageState) => Promise<void>;
}

type RecoverySectionId =
  | 'inspector'
  | 'panel-extract'
  | 'mask-artifact'
  | 'color-history'
  | 'identity-compare'
  | 'sprite-export';

type MaskToolId =
  | 'flood_click'
  | 'tolerance_click'
  | 'brush_erase'
  | 'brush_restore'
  | 'artifact_rect';

function classificationColorClass(c: AssetClassification): string {
  switch (c) {
    case 'PRODUCTION_ASSET':
      return 'text-[#16A34A]';
    case 'CLEANED_REFERENCE':
      return 'text-[#167D83]';
    case 'UPSCALED_REFERENCE':
      return 'text-[#DC2626]';
    case 'EXTRACTED_REFERENCE':
      return 'text-[#D97706]';
    default:
      return 'text-[#536C79]';
  }
}

export function Dog02RecoveryWorkspacePanel({
  state,
  onUpdateState,
  onSaveToDb,
}: Dog02RecoveryWorkspacePanelProps) {
  const workspace: CharacterRecoveryWorkspaceState = useMemo(
    () =>
      state.recoveryWorkspace ??
      createInitialRecoveryWorkspaceState(state.characterId, state.referenceFiles),
    [state.recoveryWorkspace, state.characterId, state.referenceFiles]
  );

  const targetOptions = useMemo(() => getRecoveryTargetOptions(), []);

  const [section, setSection] = useState<RecoverySectionId>('inspector');
  const [deepInspections, setDeepInspections] = useState<SourceAssetDeepInspection[]>([]);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Panel Extraction Editor state
  const [extractMode, setExtractMode] = useState<'rect' | 'polygon'>('rect');
  const [extractZoom, setExtractZoom] = useState<number>(2);
  const [cropRect, setCropRect] = useState({ x: 8, y: 8, w: 120, h: 140 });
  const [polygonPts, setPolygonPts] = useState<Array<{ x: number; y: number }>>([]);
  const [targetOptionIdx, setTargetOptionIdx] = useState<number>(0);
  const [dragStartPt, setDragStartPt] = useState<{ x: number; y: number } | null>(null);

  // Masking & Artifact Editor state
  const [maskTool, setMaskTool] = useState<MaskToolId>('flood_click');
  const [tolerance, setTolerance] = useState<number>(28);
  const [edgeConnectedOnly, setEdgeConnectedOnly] = useState<boolean>(true);
  const [brushRadius, setBrushRadius] = useState<number>(10);
  const [editZoom, setEditZoom] = useState<number>(2);
  const [artifactRect, setArtifactRect] = useState({ x: 0, y: 0, w: 32, h: 32 });
  const [artifactDragStart, setArtifactDragStart] = useState<{ x: number; y: number } | null>(null);
  const strokeBufferRef = useRef<Array<{ x: number; y: number; radius: number }>>([]);
  const isBrushingRef = useRef(false);

  // Color Normalization & Resolution state
  const [eyedropperSample, setEyedropperSample] = useState<{
    x: number;
    y: number;
    hex: string;
    r: number;
    g: number;
    b: number;
    a: number;
    nearestName: string;
  } | null>(null);
  const [colorRegion, setColorRegion] = useState({ x: 10, y: 10, w: 60, h: 60 });
  const [colorMode, setColorMode] = useState<'target_palette_blend' | 'hue_sat_light'>(
    'target_palette_blend'
  );
  const [targetHex, setTargetHex] = useState<string>('#2B1A12');
  const [blendStrength, setBlendStrength] = useState<number>(0.7);
  const [hueShiftDeg, setHueShiftDeg] = useState<number>(0);
  const [satFactor, setSatFactor] = useState<number>(1);
  const [lightFactor, setLightFactor] = useState<number>(1);
  const [colorConfirmed, setColorConfirmed] = useState<boolean>(false);

  // Identity Comparison state
  const [compareMode, setCompareMode] = useState<'side_by_side' | 'overlay'>('side_by_side');
  const [compareLeftKey, setCompareLeftKey] = useState<string>('reference/master_crop.png');
  const [compareRightKey, setCompareRightKey] = useState<string>(
    'reference/sprite_reference_panel.png'
  );
  const [overlayOpacity, setOverlayOpacity] = useState<number>(50);
  const [newNoteKey, setNewNoteKey] = useState<string>('master');

  const extractCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const editCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const managedList = useMemo(
    () => Object.values(workspace.managedAssets),
    [workspace.managedAssets]
  );

  const activeAsset: ManagedRecoveryAsset | null = useMemo(() => {
    if (workspace.activeManagedAssetKey && workspace.managedAssets[workspace.activeManagedAssetKey]) {
      return workspace.managedAssets[workspace.activeManagedAssetKey];
    }
    return managedList[0] ?? null;
  }, [workspace.activeManagedAssetKey, workspace.managedAssets, managedList]);

  const [origPreviewUrl, setOrigPreviewUrl] = useState<string>('');
  useEffect(() => {
    const origKey = activeAsset?.history[0]?.blobKey;
    const blob = origKey ? getDog02CachedBlob(origKey) : undefined;
    if (!blob) {
      setOrigPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(blob);
    setOrigPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeAsset?.history]);

  const selectedRefFile = useMemo(
    () =>
      state.referenceFiles.find((r) => r.path === workspace.selectedSourcePath) ??
      state.referenceFiles[0],
    [state.referenceFiles, workspace.selectedSourcePath]
  );

  const commitWorkspace = useCallback(
    (
      nextWs: CharacterRecoveryWorkspaceState,
      extraDogPatch?: Partial<Dog02PackageState>
    ) => {
      onUpdateState({
        ...state,
        ...extraDogPatch,
        recoveryWorkspace: {
          ...nextWs,
          updatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      });
    },
    [state, onUpdateState]
  );

  // Run Source Asset Deep Inspection whenever reference files or conflicts change
  useEffect(() => {
    let active = true;
    void inspectSourceAssetsDeep(state).then((res) => {
      if (active) setDeepInspections(res);
    });
    return () => {
      active = false;
    };
  }, [state.referenceFiles, state.conflicts]);

  // Draw Panel Extraction Canvas
  useEffect(() => {
    if (section !== 'panel-extract' || !selectedRefFile?.displayUrl) return;
    const canvas = extractCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    void loadDog02Image(selectedRefFile.displayUrl)
      .then((img) => {
        if (cancelled) return;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Draw queued selections
        ctx.save();
        for (const q of workspace.queuedSelections) {
          ctx.strokeStyle = 'rgba(22, 125, 131, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(q.crop.x, q.crop.y, q.crop.w, q.crop.h);
        }
        ctx.restore();

        // Draw current active selection
        ctx.save();
        if (extractMode === 'rect') {
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 2;
          ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
          ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
          ctx.fillRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
        } else if (polygonPts.length > 0) {
          ctx.strokeStyle = '#167D83';
          ctx.lineWidth = 2;
          ctx.beginPath();
          polygonPts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          if (polygonPts.length >= 3) ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = 'rgba(22, 125, 131, 0.18)';
          ctx.fill();
          for (const pt of polygonPts) {
            ctx.fillStyle = '#DC2626';
            ctx.fillRect(pt.x - 2, pt.y - 2, 5, 5);
          }
        }
        ctx.restore();
      })
      .catch(() => {
        // ignore missing URL
      });

    return () => {
      cancelled = true;
    };
  }, [section, selectedRefFile?.displayUrl, cropRect, polygonPts, extractMode, workspace.queuedSelections]);

  // Draw Active Managed Asset onto Mask/Artifact or Color Canvas
  useEffect(() => {
    const targetCanvas =
      section === 'mask-artifact'
        ? editCanvasRef.current
        : section === 'color-history'
        ? colorCanvasRef.current
        : null;
    if (!targetCanvas || !activeAsset?.currentUrl) return;
    let cancelled = false;

    void loadDog02Image(activeAsset.currentUrl)
      .then((img) => {
        if (cancelled) return;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        targetCanvas.width = w;
        targetCanvas.height = h;
        const ctx = targetCanvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        if (section === 'mask-artifact' && maskTool === 'artifact_rect') {
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.strokeRect(artifactRect.x, artifactRect.y, artifactRect.w, artifactRect.h);
          ctx.fillStyle = 'rgba(220, 38, 38, 0.18)';
          ctx.fillRect(artifactRect.x, artifactRect.y, artifactRect.w, artifactRect.h);
        }

        if (section === 'color-history') {
          ctx.strokeStyle = '#167D83';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.strokeRect(colorRegion.x, colorRegion.y, colorRegion.w, colorRegion.h);
        }
      })
      .catch(() => {
        // ignore URL decode issue
      });

    return () => {
      cancelled = true;
    };
  }, [section, activeAsset?.currentUrl, maskTool, artifactRect, colorRegion]);

  // === HANDLERS ===

  const handleCloneSourceIntoWorkspace = async (sourcePath: string) => {
    setErrorMsg(null);
    const refFile = state.referenceFiles.find((r) => r.path === sourcePath);
    const blob = refFile ? getDog02CachedBlob(refFile.blobKey) : undefined;
    if (!refFile || !blob) {
      setErrorMsg('Kaynak dosya Blob verisi IndexedDB içinde bulunamadı. Önce ZIP İçe Aktar çalıştırın.');
      return;
    }
    setBusyMsg(`${refFile.path} düzenlenebilir çalışma kopyası oluşturuluyor (orijinal korunuyor)...`);
    try {
      const targetKind: RecoveryTargetKind = refFile.path.includes('master_crop')
        ? 'master'
        : 'reference_source';
      const slotKey = refFile.path.replace('reference/', '').replace('.png', '');
      const managed = await createManagedAssetFromSourceBlob({
        characterId: state.characterId,
        sourceAssetPath: refFile.path,
        sourceBlobKey: refFile.blobKey,
        sourceBlob: blob,
        targetKind,
        targetSlotKey: slotKey,
        labelTr: `${refFile.path} (Çalışma Kopyası)`,
      });
      commitWorkspace({
        ...workspace,
        selectedSourcePath: refFile.path,
        activeManagedAssetKey: managed.assetKey,
        managedAssets: {
          ...workspace.managedAssets,
          [managed.assetKey]: managed,
        },
      });
      setSection('mask-artifact');
      setBusyMsg(`${managed.labelTr} klonlandı; orijinal kaynak değiştirilmeden düzenlenebilir.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Klon oluşturulamadı.');
      setBusyMsg(null);
    }
  };

  const buildCurrentCropCoords = (): RecoveryCropCoords => {
    if (extractMode === 'polygon' && polygonPts.length >= 3) {
      const xs = polygonPts.map((p) => p.x);
      const ys = polygonPts.map((p) => p.y);
      const minX = Math.floor(Math.min(...xs));
      const minY = Math.floor(Math.min(...ys));
      const maxX = Math.ceil(Math.max(...xs));
      const maxY = Math.ceil(Math.max(...ys));
      return {
        x: minX,
        y: minY,
        w: Math.max(4, maxX - minX),
        h: Math.max(4, maxY - minY),
        mode: 'polygon',
        polygon: polygonPts,
      };
    }
    return { ...cropRect, mode: 'rect' };
  };

  const handleExtractSingle = async () => {
    setErrorMsg(null);
    const blob = selectedRefFile ? getDog02CachedBlob(selectedRefFile.blobKey) : undefined;
    if (!selectedRefFile || !blob) {
      setErrorMsg('Seçili kaynak görsel Blob olarak yüklü değil.');
      return;
    }
    const target = targetOptions[targetOptionIdx] ?? targetOptions[0];
    const crop = buildCurrentCropCoords();
    setBusyMsg(`${target.labelTr} çıkarılıyor...`);
    try {
      const extracted = await extractRegionIntoManagedAsset({
        characterId: state.characterId,
        sourceAssetPath: selectedRefFile.path,
        sourceBlobKey: selectedRefFile.blobKey,
        sourceBlob: blob,
        targetKind: target.targetKind,
        targetSlotKey: target.slotKey,
        labelTr: target.labelTr,
        crop,
      });
      commitWorkspace({
        ...workspace,
        activeManagedAssetKey: extracted.assetKey,
        managedAssets: {
          ...workspace.managedAssets,
          [extracted.assetKey]: extracted,
        },
      });
      setBusyMsg(
        `${target.labelTr} bağımsız PNG olarak çıkarıldı (${extracted.currentWidth}×${extracted.currentHeight} px · ${extracted.classification}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bölge çıkarılamadı.');
      setBusyMsg(null);
    }
  };

  const handleQueueSelection = () => {
    const target = targetOptions[targetOptionIdx] ?? targetOptions[0];
    const crop = buildCurrentCropCoords();
    const q = {
      id: `q_${Date.now()}_${target.slotKey}`,
      labelTr: target.labelTr,
      targetKind: target.targetKind,
      targetSlotKey: target.slotKey,
      crop,
    };
    commitWorkspace({
      ...workspace,
      queuedSelections: [...workspace.queuedSelections, q],
    });
    setBusyMsg(`${target.labelTr} çoklu seçim kuyruğuna eklendi.`);
  };

  const handleExtractQueuedBatch = async () => {
    setErrorMsg(null);
    const blob = selectedRefFile ? getDog02CachedBlob(selectedRefFile.blobKey) : undefined;
    if (!selectedRefFile || !blob || workspace.queuedSelections.length === 0) return;

    setBusyMsg(`${workspace.queuedSelections.length} queued bölge bağımsız PNG olarak çıkarılıyor...`);
    try {
      const nextManaged = { ...workspace.managedAssets };
      let lastKey = workspace.activeManagedAssetKey;
      for (const item of workspace.queuedSelections) {
        const extracted = await extractRegionIntoManagedAsset({
          characterId: state.characterId,
          sourceAssetPath: selectedRefFile.path,
          sourceBlobKey: selectedRefFile.blobKey,
          sourceBlob: blob,
          targetKind: item.targetKind,
          targetSlotKey: item.targetSlotKey,
          labelTr: item.labelTr,
          crop: item.crop,
        });
        nextManaged[extracted.assetKey] = extracted;
        lastKey = extracted.assetKey;
      }
      commitWorkspace({
        ...workspace,
        activeManagedAssetKey: lastKey,
        managedAssets: nextManaged,
        queuedSelections: [],
      });
      setBusyMsg(
        `Toplu ayrıştırma tamamlandı: ${workspace.queuedSelections.length} bağımsız varlık oluşturuldu.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Toplu ayrıştırma başarısız.');
      setBusyMsg(null);
    }
  };

  const updateActiveAsset = (nextAsset: ManagedRecoveryAsset, extraMsg?: string) => {
    commitWorkspace({
      ...workspace,
      activeManagedAssetKey: nextAsset.assetKey,
      managedAssets: {
        ...workspace.managedAssets,
        [nextAsset.assetKey]: nextAsset,
      },
    });
    if (extraMsg) setBusyMsg(extraMsg);
  };

  const handleRunCornerFloodCleanup = async () => {
    if (!activeAsset) return;
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) {
      setErrorMsg('Aktif varlık Blob verisi bulunamadı.');
      return;
    }
    setErrorMsg(null);
    setBusyMsg('4 köşeden bağlantılı arka plan temizleniyor (iç beyaz tüyler korunuyor)...');
    try {
      const rgba = await browserRgbaCodec.decodeBlob(blob);
      const seeds = [
        { x: 0, y: 0 },
        { x: rgba.width - 1, y: 0 },
        { x: 0, y: rgba.height - 1 },
        { x: rgba.width - 1, y: rgba.height - 1 },
      ];
      const { buffer, removedPixels } = floodFillRemoveRgba(rgba, seeds, tolerance, true);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: buffer,
        actionType: 'flood_remove',
        labelTr: `4 Köşe Bağlı Arka Plan Silme (Tolerans ${tolerance})`,
        detailsTr: `${removedPixels} bağlantılı arka plan pikseli temizlendi; kontur içi kürk korundu.`,
      });
      updateActiveAsset(
        nextAsset,
        `Arka plan temizlendi: ${removedPixels} piksel silindi · Şeffaf alan %${nextAsset.currentAlpha.transparentPct}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Arka plan temizleme hatası.');
      setBusyMsg(null);
    }
  };

  const handleRunMorphology = async (mode: 'expand' | 'contract' | 'feather') => {
    if (!activeAsset) return;
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    setErrorMsg(null);
    try {
      const rgba = await browserRgbaCodec.decodeBlob(blob);
      const morphed = morphAlphaRgba(rgba, mode, 1);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: morphed,
        actionType:
          mode === 'expand'
            ? 'mask_expand'
            : mode === 'contract'
            ? 'mask_contract'
            : 'edge_feather',
        labelTr:
          mode === 'expand'
            ? 'Maske Genişlet (+1 px)'
            : mode === 'contract'
            ? 'Maske Daralt (-1 px)'
            : 'Kenar Yumuşatma (Feather)',
        detailsTr: `Alfa morfoloji işlemi (${mode}) uygulandı.`,
      });
      updateActiveAsset(nextAsset, `Alfa morfoloji (${mode}) uygulandı.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Maske işlemi başarısız.');
    }
  };

  const handleEraseArtifactRect = async () => {
    if (!activeAsset) return;
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    setErrorMsg(null);
    try {
      const rgba = await browserRgbaCodec.decodeBlob(blob);
      const { buffer, erasedPixels } = eraseRectRgba(rgba, artifactRect);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: buffer,
        actionType: 'artifact_erase',
        labelTr: 'Artifakt Bölgesi Temizleme',
        detailsTr: `(${artifactRect.x},${artifactRect.y},${artifactRect.w}×${artifactRect.h}) bölgesinde ${erasedPixels} artifakt pikseli silindi.`,
        markArtifactCleanup: true,
      });
      updateActiveAsset(nextAsset, `Artifakt bölgesi temizlendi (${erasedPixels} piksel).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Artifakt silme hatası.');
    }
  };

  const handleApplyColorNormalization = async () => {
    if (!activeAsset) return;
    if (!colorConfirmed) {
      setErrorMsg('Lütfen renk normalizasyonu için kullanıcı onay kutusunu işaretleyin.');
      return;
    }
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    setErrorMsg(null);
    try {
      const rgba = await browserRgbaCodec.decodeBlob(blob);
      const { buffer, adjustedPixels } = normalizeRegionColorRgba(
        rgba,
        { ...colorRegion, mode: 'rect' },
        {
          mode: colorMode,
          targetHex,
          blendStrength,
          hueShiftDeg,
          satFactor,
          lightFactor,
          preserveInkOutlines: true,
        },
        colorConfirmed
      );
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: buffer,
        actionType: 'color_normalize',
        labelTr:
          colorMode === 'target_palette_blend'
            ? `Bölgesel Renk Normalizasyonu (${targetHex})`
            : `Bölgesel HSL Ayarı (${hueShiftDeg}°)`,
        detailsTr: `Kullanıcı onayı ile (${colorRegion.x},${colorRegion.y},${colorRegion.w}×${colorRegion.h}) içinde ${adjustedPixels} piksel güncellendi.`,
        markColorNormalized: true,
      });
      setColorConfirmed(false);
      updateActiveAsset(
        nextAsset,
        `Seçili bölgede ${adjustedPixels} piksel renk normalizasyonu uygulandı.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Renk normalizasyonu başarısız.');
    }
  };

  const handleBrowserResample = async (scale: number) => {
    if (!activeAsset) return;
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    setErrorMsg(null);
    try {
      const rgba = await browserRgbaCodec.decodeBlob(blob);
      const resampled = resampleRgbaBilinear(rgba, scale);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: resampled,
        actionType: 'resample',
        labelTr: `Tarayıcı Ölçekleme (${scale}× → UPSCALED_REFERENCE)`,
        detailsTr: `Orijinal ${activeAsset.sourceWidth}×${activeAsset.sourceHeight} px korunarak ${resampled.width}×${resampled.height} px ölçeklendi (qc_resolution testini GEÇMEZ).`,
      });
      updateActiveAsset(
        nextAsset,
        `Ölçeklendi (${resampled.width}×${resampled.height} px). Sınıflandırma: ${nextAsset.classification} (Üretim varlığı olarak kullanılmaz).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Yeniden ölçekleme başarısız.');
    }
  };

  const handleEditCanvasPointerDown = async (
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    if (!activeAsset || !editCanvasRef.current) return;
    const rect = editCanvasRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * editCanvasRef.current.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * editCanvasRef.current.height);

    if (maskTool === 'artifact_rect') {
      setArtifactDragStart({ x, y });
      setArtifactRect({ x, y, w: 4, h: 4 });
      return;
    }

    if (maskTool === 'brush_erase' || maskTool === 'brush_restore') {
      isBrushingRef.current = true;
      strokeBufferRef.current = [{ x, y, radius: brushRadius }];
      return;
    }

    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    const rgba = await browserRgbaCodec.decodeBlob(blob);

    if (maskTool === 'flood_click') {
      const { buffer, removedPixels } = floodFillRemoveRgba(rgba, [{ x, y }], tolerance, true);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: buffer,
        actionType: 'flood_remove',
        labelTr: `Noktasal Flood Fill (${x}, ${y})`,
        detailsTr: `${removedPixels} bağlantılı piksel temizlendi.`,
      });
      updateActiveAsset(nextAsset, `Flood Fill: ${removedPixels} piksel temizlendi.`);
    } else if (maskTool === 'tolerance_click') {
      const sample = samplePixelRgba(rgba, x, y);
      const { buffer, removedPixels } = toleranceRemoveRgba(
        rgba,
        { r: sample.r, g: sample.g, b: sample.b },
        tolerance,
        edgeConnectedOnly
      );
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: buffer,
        actionType: 'tolerance_remove',
        labelTr: `Renk Toleransı Silme (${sample.hex}, T=${tolerance})`,
        detailsTr: `${removedPixels} piksel temizlendi (Kenar bağlı=${edgeConnectedOnly}).`,
      });
      updateActiveAsset(nextAsset, `Renk Toleransı: ${removedPixels} piksel temizlendi.`);
    }
  };

  const handleEditCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!editCanvasRef.current) return;
    const rect = editCanvasRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * editCanvasRef.current.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * editCanvasRef.current.height);

    if (maskTool === 'artifact_rect' && artifactDragStart) {
      setArtifactRect({
        x: Math.min(artifactDragStart.x, x),
        y: Math.min(artifactDragStart.y, y),
        w: Math.max(2, Math.abs(x - artifactDragStart.x)),
        h: Math.max(2, Math.abs(y - artifactDragStart.y)),
      });
      return;
    }

    if (isBrushingRef.current) {
      strokeBufferRef.current.push({ x, y, radius: brushRadius });
    }
  };

  const handleEditCanvasPointerUp = async () => {
    if (maskTool === 'artifact_rect' && artifactDragStart) {
      setArtifactDragStart(null);
      return;
    }
    if (!isBrushingRef.current || !activeAsset) return;
    isBrushingRef.current = false;
    const strokes = strokeBufferRef.current;
    strokeBufferRef.current = [];
    if (strokes.length === 0) return;

    const currentBlob = getDog02CachedBlob(activeAsset.currentBlobKey);
    const origBlob = getDog02CachedBlob(activeAsset.sourceBlobKey);
    if (!currentBlob) return;
    const currentRgba = await browserRgbaCodec.decodeBlob(currentBlob);

    if (maskTool === 'brush_erase') {
      const nextRgba = eraseBrushStrokesRgba(currentRgba, strokes);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: nextRgba,
        actionType: 'brush_erase',
        labelTr: `Manuel Silgi (${strokes.length} vuruş)`,
        detailsTr: `Yarıçap ${brushRadius} px ile manuel alfa silme uygulandı.`,
      });
      updateActiveAsset(nextAsset, 'Manuel silgi vuruşu kaydedildi.');
    } else if (maskTool === 'brush_restore' && origBlob) {
      const origRgba = await browserRgbaCodec.decodeBlob(origBlob);
      const nextRgba = restoreFromOriginalRgba(currentRgba, origRgba, strokes);
      const nextAsset = await commitEditedRgbaToManagedAsset({
        asset: activeAsset,
        editedRgba: nextRgba,
        actionType: 'brush_restore',
        labelTr: `Orijinalden Geri Yükle (${strokes.length} vuruş)`,
        detailsTr: 'Değişmez orijinal Blob üzerinden pikseller geri yüklendi.',
      });
      updateActiveAsset(nextAsset, 'Orijinal pikseller geri yüklendi.');
    }
  };

  const handleColorCanvasClick = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeAsset || !colorCanvasRef.current) return;
    const rect = colorCanvasRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * colorCanvasRef.current.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * colorCanvasRef.current.height);
    const blob = getDog02CachedBlob(activeAsset.currentBlobKey);
    if (!blob) return;
    const rgba = await browserRgbaCodec.decodeBlob(blob);
    const sample = samplePixelRgba(rgba, x, y, state.palette);
    setEyedropperSample({
      x: sample.x,
      y: sample.y,
      hex: sample.hex,
      r: sample.r,
      g: sample.g,
      b: sample.b,
      a: sample.a,
      nearestName: sample.nearestPaletteToken?.nameTr ?? 'Özel Ton',
    });
  };

  const handleDownloadManagedAsset = (asset: ManagedRecoveryAsset) => {
    const blob = getDog02CachedBlob(asset.currentBlobKey);
    if (!blob) {
      setErrorMsg('İndirilecek varlık Blob verisi bulunamadı.');
      return;
    }
    triggerBlobSave(blob, `${asset.characterId}_${asset.targetKind}_${asset.targetSlotKey}.png`);
  };

  const handlePushToDogSlot = (asset: ManagedRecoveryAsset) => {
    const nextDogState = applyManagedAssetToDog02Slot(state, asset);
    onUpdateState(nextDogState);
    setBusyMsg(
      `${asset.labelTr} → LAB_DOG_02 (${asset.targetKind}:${asset.targetSlotKey}) yuvasına aktarıldı. Dürüst QC kilitleri korundu.`
    );
  };

  const handleExportNormalizedZip = async () => {
    setErrorMsg(null);
    setBusyMsg('LAB_DOG_02_Normalized_Package.zip hazırlanıyor...');
    try {
      const zipBlob = await exportNormalizedRecoveryPackageZip(state, workspace);
      triggerBlobSave(zipBlob, `${state.characterId}_Normalized_Package.zip`);
      setBusyMsg(`${state.characterId}_Normalized_Package.zip başarıyla dışa aktarıldı.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Normalize ZIP dışa aktarılamadı.');
      setBusyMsg(null);
    }
  };

  // Comparison view image URL resolver
  const resolveCompareOption = (key: string): { label: string; url: string } => {
    const refMatch = state.referenceFiles.find((r) => r.path === key);
    if (refMatch) return { label: refMatch.path, url: refMatch.displayUrl };
    const managedMatch = workspace.managedAssets[key];
    if (managedMatch) return { label: managedMatch.labelTr, url: managedMatch.currentUrl };
    return { label: key, url: '' };
  };

  const compareLeft = resolveCompareOption(compareLeftKey);
  const compareRight = resolveCompareOption(compareRightKey);

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#536C79]">
              <span className="font-semibold text-[#167D83]">VetShort Lab V1.0.2.2</span>
              <span aria-hidden="true">·</span>
              <span>Character Asset Recovery &amp; Normalization Engine</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold text-[#102C3A]">{workspace.characterId}</span>
            </div>
            <h2 className="text-xl font-bold text-[#102C3A]">
              Kaynak Varlık Kurtarma, Panel Ayrıştırma &amp; Kimlik Doğrulama Motoru
            </h2>
            <p className="text-xs text-[#536C79] max-w-3xl">
              Orijinal IndexedDB kaynakları değişmez (immutable) korunur. Tüm kırpma, şeffaflaştırma, artifakt temizliği ve onaylı renk düzenlemeleri geri alınabilir yeni sürümler oluşturur; tarayıcı büyütmeleri asla <span className="font-mono">PRODUCTION_ASSET</span> olarak işaretlenmez.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void onSaveToDb(state)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer whitespace-nowrap"
            >
              <span>Geçmişi IndexedDB’ye Kaydet</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportNormalizedZip()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Normalize ZIP Dışa Aktar</span>
            </button>
          </div>
        </div>

        {/* Sub-module Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#102C3A]/10">
          {[
            { id: 'inspector' as RecoverySectionId, label: '1. Kaynak Denetçisi', icon: Eye },
            { id: 'panel-extract' as RecoverySectionId, label: '2. Panel Ayrıştırma', icon: Crop },
            { id: 'mask-artifact' as RecoverySectionId, label: '3. Arka Plan & Artifakt Silme', icon: Eraser },
            { id: 'color-history' as RecoverySectionId, label: '4. Renk, Ölçek & Undo/Redo', icon: History },
            { id: 'identity-compare' as RecoverySectionId, label: '5. Kimlik Karşılaştırma', icon: Columns },
            { id: 'sprite-export' as RecoverySectionId, label: '6. Sprite Ayrıştırma & Paket', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#102C3A] text-white border-[#102C3A]'
                    : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15 hover:border-[#167D83]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {busyMsg ? (
          <div className="rounded-lg border border-[#167D83]/30 bg-[#167D83]/8 px-3.5 py-2 text-xs text-[#102C3A]">
            {busyMsg}
          </div>
        ) : null}
        {errorMsg ? (
          <div className="rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/10 px-3.5 py-2 text-xs text-[#991B1B]">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* SECTION 1: SOURCE ASSET INSPECTOR */}
      {section === 'inspector' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {deepInspections.map((insp) => {
              const refFile = state.referenceFiles.find((r) => r.path === insp.path);
              return (
                <div
                  key={insp.path}
                  className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-sm font-bold text-[#102C3A]">{insp.path}</div>
                      <div className="text-[11px] text-[#536C79]">{insp.compositePanelNoteTr}</div>
                    </div>
                    <span
                      className={`font-mono text-xs font-bold shrink-0 ${
                        insp.usabilityStatus === 'HIGH_RES_USABLE'
                          ? 'text-[#16A34A]'
                          : insp.usabilityStatus === 'MISSING_BLOB'
                          ? 'text-[#DC2626]'
                          : 'text-[#D97706]'
                      }`}
                    >
                      {insp.usabilityStatus}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    <div className="sm:col-span-4 h-[130px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
                      {refFile?.displayUrl ? (
                        <img
                          src={refFile.displayUrl}
                          alt={insp.path}
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="font-mono text-[10px] text-[#DC2626]">BLOB YOK</span>
                      )}
                    </div>

                    <div className="sm:col-span-8 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono bg-[#F8FAFB] rounded-lg p-2.5 border border-[#102C3A]/10">
                      <span className="text-[#536C79]">Çözünürlük:</span>
                      <span className="text-[#102C3A] tabular-nums">
                        {insp.originalWidth}×{insp.originalHeight} px
                      </span>
                      <span className="text-[#536C79]">Dosya Boyutu:</span>
                      <span className="text-[#102C3A] tabular-nums">
                        {insp.byteSize.toLocaleString('tr-TR')} B
                      </span>
                      <span className="text-[#536C79]">SHA-256:</span>
                      <span className="text-[#102C3A] truncate">{insp.sha256.slice(0, 14)}…</span>
                      <span className="text-[#536C79]">Alfa Aralığı:</span>
                      <span className="text-[#DC2626] tabular-nums">
                        [{insp.alpha.minAlpha}..{insp.alpha.maxAlpha}] · %{insp.alpha.transparentPct}
                      </span>
                      <span className="text-[#536C79]">Sınır Kutusu:</span>
                      <span className="text-[#102C3A] tabular-nums">
                        {insp.alpha.characterBounds
                          ? `${insp.alpha.characterBounds.x},${insp.alpha.characterBounds.y} (${insp.alpha.characterBounds.w}×${insp.alpha.characterBounds.h})`
                          : '—'}
                      </span>
                      <span className="text-[#536C79]">Birleşik Panel:</span>
                      <span className="text-[#102C3A] font-bold">
                        {insp.isCompositePanel ? 'EVET (Ayrıştırma Gerekli)' : 'Hayır'}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5 text-[11px] space-y-1">
                    <div>
                      <strong className="text-[#102C3A]">Arka Plan Analizi:</strong>{' '}
                      <span className="text-[#536C79]">{insp.backgroundSummaryTr}</span>
                    </div>
                    {insp.artifactsDetectedTr.length > 0 ? (
                      <div>
                        <strong className="text-[#D97706]">Artifaktlar:</strong>{' '}
                        <span className="text-[#536C79]">
                          {insp.artifactsDetectedTr.join(' · ')}
                        </span>
                      </div>
                    ) : null}
                    {insp.identityInconsistenciesTr.length > 0 ? (
                      <div>
                        <strong className="text-[#DC2626]">Kimlik Tutarsızlığı:</strong>{' '}
                        <span className="text-[#536C79]">
                          {insp.identityInconsistenciesTr.join(' · ')}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#536C79] flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#167D83]" />
                      Orijinal Blob değişmez korunur
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          commitWorkspace({ ...workspace, selectedSourcePath: insp.path });
                          setSection('panel-extract');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:border-[#167D83] cursor-pointer"
                      >
                        <Crop className="w-3.5 h-3.5 text-[#167D83]" />
                        <span>Panelden Kırp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCloneSourceIntoWorkspace(insp.path)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#102C3A] text-white text-xs font-semibold hover:bg-[#1a3e50] cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Temizleme Klonu Aç</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: PANEL EXTRACTION EDITOR */}
      {section === 'panel-extract' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={workspace.selectedSourcePath}
                  onChange={(e) => {
                    setPolygonPts([]);
                    commitWorkspace({ ...workspace, selectedSourcePath: e.target.value });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-mono font-semibold text-[#102C3A]"
                >
                  {state.referenceFiles.map((r) => (
                    <option key={r.path} value={r.path}>
                      {r.path} ({r.actualWidth}×{r.actualHeight})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setExtractMode('rect')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    extractMode === 'rect'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  Dikdörtgen Seçim
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExtractMode('polygon');
                    setPolygonPts([]);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    extractMode === 'polygon'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  Serbest Poligon ({polygonPts.length} nokta)
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono">
                <span>Zoom:</span>
                {[1, 2, 3, 4].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setExtractZoom(z)}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      extractZoom === z
                        ? 'bg-[#167D83] text-white border-[#167D83]'
                        : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                    }`}
                  >
                    {z}×
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-auto max-h-[520px] rounded-xl border border-[#102C3A]/15 studio-checker p-4 flex items-start justify-start">
              {selectedRefFile?.displayUrl ? (
                <canvas
                  ref={extractCanvasRef}
                  onPointerDown={(e) => {
                    const canvas = extractCanvasRef.current;
                    if (!canvas) return;
                    const rect = canvas.getBoundingClientRect();
                    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
                    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
                    if (extractMode === 'polygon') {
                      setPolygonPts((prev) => [...prev, { x, y }]);
                    } else {
                      setDragStartPt({ x, y });
                      setCropRect({ x, y, w: 8, h: 8 });
                    }
                  }}
                  onPointerMove={(e) => {
                    if (extractMode !== 'rect' || !dragStartPt || !extractCanvasRef.current) return;
                    const canvas = extractCanvasRef.current;
                    const rect = canvas.getBoundingClientRect();
                    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
                    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
                    setCropRect({
                      x: Math.min(dragStartPt.x, x),
                      y: Math.min(dragStartPt.y, y),
                      w: Math.max(4, Math.abs(x - dragStartPt.x)),
                      h: Math.max(4, Math.abs(y - dragStartPt.y)),
                    });
                  }}
                  onPointerUp={() => setDragStartPt(null)}
                  style={{
                    width: (selectedRefFile.actualWidth || 400) * extractZoom,
                    height: (selectedRefFile.actualHeight || 200) * extractZoom,
                    imageRendering: extractZoom >= 2 ? 'pixelated' : 'auto',
                  }}
                  className="cursor-crosshair border border-[#102C3A]/20 shrink-0"
                />
              ) : (
                <div className="text-xs text-[#DC2626] p-6">
                  Kaynak görsel Blob yüklü değil. ZIP İçe Aktar ile yükleyin.
                </div>
              )}
            </div>

            {extractMode === 'polygon' && polygonPts.length > 0 ? (
              <div className="flex items-center justify-between text-xs text-[#536C79]">
                <span>Tuvale tıklayarak poligon köşe noktaları ekleyin (en az 3 nokta).</span>
                <button
                  type="button"
                  onClick={() => setPolygonPts([])}
                  className="text-[#DC2626] font-semibold hover:underline cursor-pointer"
                >
                  Poligonu Sıfırla
                </button>
              </div>
            ) : null}
          </div>

          {/* Right controls: Coordinates + Target Slot + Multi-Queue */}
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3 text-xs">
              <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-[#167D83]" />
                <span>Hedef Varlık &amp; Kırpım Koordinatları</span>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#536C79]">Hedef Slot / Rol</span>
                <select
                  value={targetOptionIdx}
                  onChange={(e) => setTargetOptionIdx(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold text-[#102C3A]"
                >
                  {targetOptions.map((opt, idx) => (
                    <option key={`${opt.targetKind}_${opt.slotKey}`} value={idx}>
                      {opt.labelTr}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2 font-mono">
                {(
                  [
                    { k: 'x', label: 'X (px)' },
                    { k: 'y', label: 'Y (px)' },
                    { k: 'w', label: 'Genişlik W' },
                    { k: 'h', label: 'Yükseklik H' },
                  ] as const
                ).map((fld) => (
                  <label key={fld.k} className="block space-y-0.5">
                    <span className="text-[10px] text-[#536C79]">{fld.label}</span>
                    <input
                      type="number"
                      min={0}
                      value={cropRect[fld.k]}
                      onChange={(e) =>
                        setCropRect((prev) => ({
                          ...prev,
                          [fld.k]: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded border border-[#102C3A]/15 text-xs tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleExtractSingle()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#167D83] text-white font-semibold hover:bg-[#12666B] cursor-pointer"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Bağımsız PNG Olarak Çıkar</span>
                </button>
                <button
                  type="button"
                  onClick={handleQueueSelection}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] font-semibold hover:border-[#167D83] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Çoklu Seçim Listesine Ekle</span>
                </button>
              </div>
            </div>

            {/* Multi-selection queue */}
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#102C3A]">
                  Çoklu Bölge Kuyruğu ({workspace.queuedSelections.length})
                </span>
                {workspace.queuedSelections.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleExtractQueuedBatch()}
                    className="px-2.5 py-1 rounded bg-[#102C3A] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Tümünü Çıkar
                  </button>
                ) : null}
              </div>

              {workspace.queuedSelections.length === 0 ? (
                <p className="text-[11px] text-[#536C79]">
                  Henüz bekleyen seçim yok. Birden fazla görünüm, ifade veya sprite parçası işaretleyip tek seferde çıkarabilirsiniz.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                  {workspace.queuedSelections.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#102C3A] truncate">{q.labelTr}</div>
                        <div className="font-mono text-[10px] text-[#536C79]">
                          {q.crop.mode} · {q.crop.x},{q.crop.y} ({q.crop.w}×{q.crop.h})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitWorkspace({
                            ...workspace,
                            queuedSelections: workspace.queuedSelections.filter((x) => x.id !== q.id),
                          })
                        }
                        className="text-[#DC2626] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Extracted assets list */}
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="font-bold text-[#102C3A]">
                Çıkarılmış Varlıklar ({managedList.length})
              </div>
              {managedList.length === 0 ? (
                <p className="text-[11px] text-[#536C79]">
                  Eksik görünümler/ifadeler mevcut gösterilmez; yalnızca çıkarılan varlıklar burada listelenir.
                </p>
              ) : (
                <div className="space-y-2 max-h-[240px] overflow-y-auto">
                  {managedList.map((a) => (
                    <div
                      key={a.assetKey}
                      onClick={() =>
                        commitWorkspace({ ...workspace, activeManagedAssetKey: a.assetKey })
                      }
                      className={`rounded-lg border p-2 flex items-center justify-between gap-2 cursor-pointer ${
                        activeAsset?.assetKey === a.assetKey
                          ? 'border-[#167D83] bg-[#167D83]/6'
                          : 'border-[#102C3A]/10 bg-[#F8FAFB]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#102C3A] truncate">{a.labelTr}</div>
                        <div className="font-mono text-[10px] text-[#536C79]">
                          {a.currentWidth}×{a.currentHeight} · {a.classification}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleDownloadManagedAsset(a);
                          }}
                          className="p-1.5 rounded border border-[#102C3A]/15 bg-white text-[#102C3A] cursor-pointer"
                          title="PNG İndir"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            commitWorkspace({ ...workspace, activeManagedAssetKey: a.assetKey });
                            setSection('mask-artifact');
                          }}
                          className="px-2 py-1 rounded bg-[#102C3A] text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Düzenle
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: BACKGROUND REMOVAL & ARTIFACT REMOVAL ENGINE */}
      {section === 'mask-artifact' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeAsset?.assetKey ?? ''}
                  onChange={(e) =>
                    commitWorkspace({ ...workspace, activeManagedAssetKey: e.target.value })
                  }
                  className="px-3 py-1.5 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold text-[#102C3A]"
                >
                  {managedList.length === 0 ? (
                    <option value="">Önce kaynak klonlayın veya panelden çıkarın</option>
                  ) : (
                    managedList.map((a) => (
                      <option key={a.assetKey} value={a.assetKey}>
                        {a.labelTr} ({a.currentWidth}×{a.currentHeight} · {a.classification})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {activeAsset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeAsset.historyCursor <= 0}
                    onClick={() => updateActiveAsset(undoRecoveryAsset(activeAsset))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Geri Al</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeAsset.historyCursor >= activeAsset.history.length - 1}
                    onClick={() => updateActiveAsset(redoRecoveryAsset(activeAsset))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                    <span>İleri Al</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeAsset.historyCursor === 0}
                    onClick={() => updateActiveAsset(restoreOriginalRecoveryAsset(activeAsset))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D97706]/35 text-xs font-semibold text-[#D97706] disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Orijinale Dön</span>
                  </button>
                </div>
              ) : null}
            </div>

            {!activeAsset ? (
              <div className="rounded-xl border border-dashed border-[#102C3A]/20 p-8 text-center space-y-3">
                <div className="text-sm font-bold text-[#102C3A]">
                  Henüz Düzenlenecek Çalışma Varlığı Seçilmedi
                </div>
                <p className="text-xs text-[#536C79]">
                  Kaynak Denetçisi üzerinden bir görselin temizleme klonunu açın veya Panel Ayrıştırma Editörü ile bir bölge çıkarın.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCloneSourceIntoWorkspace('reference/master_crop.png')}
                  className="px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
                >
                  master_crop.png Çalışma Klonu Oluştur
                </button>
              </div>
            ) : (
              <>
                {/* Tool Selector Bar */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {[
                    { id: 'flood_click' as MaskToolId, label: 'Tıkla Flood Fill', icon: Wand2 },
                    { id: 'tolerance_click' as MaskToolId, label: 'Renk Toleransı Sil', icon: Droplet },
                    { id: 'brush_erase' as MaskToolId, label: 'Manuel Silgi', icon: Eraser },
                    { id: 'brush_restore' as MaskToolId, label: 'Orijinalden Geri Yükle', icon: Brush },
                    { id: 'artifact_rect' as MaskToolId, label: 'Artifakt Bölgesi Seç', icon: Scissors },
                  ].map((tl) => {
                    const Icon = tl.icon;
                    return (
                      <button
                        key={tl.id}
                        type="button"
                        onClick={() => setMaskTool(tl.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                          maskTool === tl.id
                            ? 'bg-[#102C3A] text-white border-[#102C3A]'
                            : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tl.label}</span>
                      </button>
                    );
                  })}

                  <div className="ml-auto flex items-center gap-1 font-mono text-[11px]">
                    {[1, 2, 3, 4].map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setEditZoom(z)}
                        className={`px-2 py-1 rounded border cursor-pointer ${
                          editZoom === z
                            ? 'bg-[#167D83] text-white border-[#167D83]'
                            : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                        }`}
                      >
                        {z}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-auto max-h-[480px] rounded-xl border border-[#102C3A]/15 studio-checker p-4">
                  <canvas
                    ref={editCanvasRef}
                    onPointerDown={(e) => void handleEditCanvasPointerDown(e)}
                    onPointerMove={handleEditCanvasPointerMove}
                    onPointerUp={() => void handleEditCanvasPointerUp()}
                    style={{
                      width: activeAsset.currentWidth * editZoom,
                      height: activeAsset.currentHeight * editZoom,
                      imageRendering: editZoom >= 2 ? 'pixelated' : 'auto',
                    }}
                    className="cursor-crosshair border border-[#102C3A]/20"
                  />
                </div>

                {/* Before / After Real Alpha Comparison */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 space-y-1">
                    <div className="font-bold text-[#536C79]">Öncesi (Kaynak Alfa)</div>
                    <div className="font-mono tabular-nums text-[#102C3A]">
                      Alfa [{activeAsset.sourceAlpha.minAlpha}..{activeAsset.sourceAlpha.maxAlpha}] · %
                      {activeAsset.sourceAlpha.transparentPct} şeffaf
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFB] border border-[#167D83]/30 p-3 space-y-1">
                    <div className="font-bold text-[#167D83]">
                      Sonrası (Güncel Alfa · {activeAsset.classification})
                    </div>
                    <div className="font-mono tabular-nums text-[#102C3A]">
                      Alfa [{activeAsset.currentAlpha.minAlpha}..{activeAsset.currentAlpha.maxAlpha}] · %
                      {activeAsset.currentAlpha.transparentPct} şeffaf
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Controls: Mask Parameters, Morphology & Artifact Checklist */}
          <div className="xl:col-span-4 space-y-4 text-xs">
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
              <div className="font-bold text-[#102C3A]">Arka Plan Maskeleme &amp; Kenar Kontrolü</div>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#536C79]">Renk Toleransı</span>
                  <span className="font-mono font-bold text-[#102C3A]">{tolerance}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-[#167D83]"
                />
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={edgeConnectedOnly}
                  onChange={(e) => setEdgeConnectedOnly(e.target.checked)}
                  className="accent-[#167D83]"
                />
                <span>Yalnızca kenardan bağlı alanları sil (iç beyaz tüyleri koru)</span>
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#536C79]">Fırça Boyutu (px)</span>
                  <span className="font-mono font-bold text-[#102C3A]">{brushRadius} px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={36}
                  value={brushRadius}
                  onChange={(e) => setBrushRadius(Number(e.target.value))}
                  className="w-full accent-[#167D83]"
                />
              </label>

              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  disabled={!activeAsset}
                  onClick={() => void handleRunCornerFloodCleanup()}
                  className="w-full px-3 py-2 rounded-lg bg-[#167D83] text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  4 Köşeden Bağlı Arka Planı Temizle
                </button>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={!activeAsset}
                    onClick={() => void handleRunMorphology('expand')}
                    className="px-2 py-1.5 rounded border border-[#102C3A]/15 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    +1 Genişlet
                  </button>
                  <button
                    type="button"
                    disabled={!activeAsset}
                    onClick={() => void handleRunMorphology('contract')}
                    className="px-2 py-1.5 rounded border border-[#102C3A]/15 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    -1 Daralt
                  </button>
                  <button
                    type="button"
                    disabled={!activeAsset}
                    onClick={() => void handleRunMorphology('feather')}
                    className="px-2 py-1.5 rounded border border-[#102C3A]/15 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Yumuşat
                  </button>
                </div>
              </div>

              {maskTool === 'artifact_rect' && activeAsset ? (
                <div className="rounded-lg bg-[#D97706]/8 border border-[#D97706]/30 p-3 space-y-2">
                  <div className="font-mono text-[11px] font-bold text-[#102C3A]">
                    Seçili Artifakt Kutusu: {artifactRect.x},{artifactRect.y} ({artifactRect.w}×
                    {artifactRect.h})
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleEraseArtifactRect()}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-semibold cursor-pointer"
                  >
                    Seçili Artifakt Bölgesini Sil (Geri Alınabilir)
                  </button>
                </div>
              ) : null}

              {activeAsset ? (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#102C3A]/10">
                  <button
                    type="button"
                    onClick={() => handleDownloadManagedAsset(activeAsset)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Şeffaf PNG İndir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePushToDogSlot(activeAsset)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#102C3A] text-white font-semibold cursor-pointer"
                  >
                    Hedef Slota Aktar
                  </button>
                </div>
              ) : null}
            </div>

            {/* Pre-flagged Artifact Checklist */}
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2.5">
              <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                <span>LAB_DOG_02 Artifakt Temizlik Listesi</span>
              </div>
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {workspace.artifactChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#102C3A]">{item.titleTr}</div>
                        <div className="font-mono text-[10px] text-[#167D83]">{item.sourcePath}</div>
                      </div>
                      <label className="inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={item.resolved}
                          onChange={(e) =>
                            commitWorkspace({
                              ...workspace,
                              artifactChecklist: workspace.artifactChecklist.map((x) =>
                                x.id === item.id ? { ...x, resolved: e.target.checked } : x
                              ),
                            })
                          }
                          className="accent-[#16A34A]"
                        />
                        <span>Temizlendi</span>
                      </label>
                    </div>
                    <p className="text-[11px] text-[#536C79]">{item.descriptionTr}</p>
                    {item.suggestedRegionNorm && activeAsset ? (
                      <button
                        type="button"
                        onClick={() => {
                          const r = item.suggestedRegionNorm!;
                          setMaskTool('artifact_rect');
                          setArtifactRect({
                            x: Math.round(r.x * activeAsset.currentWidth),
                            y: Math.round(r.y * activeAsset.currentHeight),
                            w: Math.max(4, Math.round(r.w * activeAsset.currentWidth)),
                            h: Math.max(4, Math.round(r.h * activeAsset.currentHeight)),
                          });
                        }}
                        className="text-[11px] font-semibold text-[#167D83] hover:underline cursor-pointer"
                      >
                        Önerilen Artifakt Bölgesini Seç
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: COLOR NORMALIZATION, RESOLUTION MANAGEMENT & UNDO/REDO HISTORY */}
      {section === 'color-history' && (
        <div className="space-y-6">
          {!activeAsset ? (
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-6 text-xs text-[#536C79]">
              Renk normalizasyonu, çözünürlük kontrolü ve sürüm geçmişini kullanmak için önce bir kaynak klonlayın veya panelden bölge çıkarın.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left: Eyedropper + Original vs Edited Split Preview */}
              <div className="xl:col-span-7 space-y-4">
                <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold text-[#102C3A] flex items-center gap-1.5">
                      <Pipette className="w-4 h-4 text-[#167D83]" />
                      <span>Damlalık (Eyedropper) &amp; Bölge Seçimi</span>
                    </div>
                    <span className={`font-mono text-xs font-bold ${classificationColorClass(activeAsset.classification)}`}>
                      {activeAsset.classification}
                    </span>
                  </div>

                  <div className="overflow-auto max-h-[340px] rounded-lg studio-checker border border-[#102C3A]/12 p-3">
                    <canvas
                      ref={colorCanvasRef}
                      onPointerDown={(e) => void handleColorCanvasClick(e)}
                      style={{
                        width: activeAsset.currentWidth * 2,
                        height: activeAsset.currentHeight * 2,
                        imageRendering: 'pixelated',
                      }}
                      className="cursor-crosshair border border-[#102C3A]/20"
                    />
                  </div>

                  {eyedropperSample ? (
                    <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 flex flex-wrap items-center gap-3 text-xs font-mono">
                      <span
                        className="w-6 h-6 rounded border border-[#102C3A]/20 shrink-0"
                        style={{ backgroundColor: eyedropperSample.hex }}
                      />
                      <span>
                        ({eyedropperSample.x}, {eyedropperSample.y}) · {eyedropperSample.hex} · RGBA(
                        {eyedropperSample.r}, {eyedropperSample.g}, {eyedropperSample.b},{' '}
                        {eyedropperSample.a})
                      </span>
                      <span className="text-[#167D83] font-sans font-semibold">
                        En Yakın Kimlik Tonu: {eyedropperSample.nearestName}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#536C79]">
                      Piksel Hex değerini ve en yakın <span className="font-mono">LAB_DOG_02</span> kimlik rengini görmek için görsel üzerine tıklayın.
                    </div>
                  )}
                </div>

                {/* Split Preview: Immutable Original vs Current Edited */}
                <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#102C3A]">
                      Tahribatsız Önizleme (Orijinal vs Düzenlenmiş)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={activeAsset.historyCursor <= 0}
                        onClick={() => updateActiveAsset(undoRecoveryAsset(activeAsset))}
                        className="px-2.5 py-1 rounded border border-[#102C3A]/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Undo
                      </button>
                      <button
                        type="button"
                        disabled={activeAsset.historyCursor >= activeAsset.history.length - 1}
                        onClick={() => updateActiveAsset(redoRecoveryAsset(activeAsset))}
                        className="px-2.5 py-1 rounded border border-[#102C3A]/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Redo
                      </button>
                      <button
                        type="button"
                        onClick={() => updateActiveAsset(restoreOriginalRecoveryAsset(activeAsset))}
                        className="px-2.5 py-1 rounded border border-[#D97706]/40 text-xs font-semibold text-[#D97706] cursor-pointer"
                      >
                        Orijinali Geri Yükle
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-mono text-[11px] text-[#536C79]">
                        Orijinal (v1 · {activeAsset.sourceWidth}×{activeAsset.sourceHeight})
                      </div>
                      <div className="h-[170px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
                        {origPreviewUrl ? (
                          <img
                            src={origPreviewUrl}
                            alt="Orijinal"
                            referrerPolicy="no-referrer"
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : null}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-mono text-[11px] text-[#167D83] font-bold">
                        Güncel (v{activeAsset.history[activeAsset.historyCursor]?.version} ·{' '}
                        {activeAsset.currentWidth}×{activeAsset.currentHeight})
                      </div>
                      <div className="h-[170px] rounded-lg studio-checker border border-[#167D83]/30 flex items-center justify-center p-2">
                        <img
                          src={activeAsset.currentUrl}
                          alt="Düzenlenmiş"
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: User-Gated Color Adjustment + Resolution Management + Version History */}
              <div className="xl:col-span-5 space-y-4 text-xs">
                <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
                  <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-[#167D83]" />
                    <span>Seçili Bölge Renk Normalizasyonu (Onaylı)</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 font-mono">
                    {(['x', 'y', 'w', 'h'] as const).map((k) => (
                      <label key={k} className="block space-y-0.5">
                        <span className="text-[10px] text-[#536C79] uppercase">{k}</span>
                        <input
                          type="number"
                          min={0}
                          value={colorRegion[k]}
                          onChange={(e) =>
                            setColorRegion((prev) => ({
                              ...prev,
                              [k]: Math.max(0, Number(e.target.value)),
                            }))
                          }
                          className="w-full px-2 py-1 rounded border border-[#102C3A]/15 text-xs tabular-nums"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setColorMode('target_palette_blend')}
                      className={`flex-1 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        colorMode === 'target_palette_blend'
                          ? 'bg-[#102C3A] text-white border-[#102C3A]'
                          : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                      }`}
                    >
                      Kimlik Paleti Tonu
                    </button>
                    <button
                      type="button"
                      onClick={() => setColorMode('hue_sat_light')}
                      className={`flex-1 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        colorMode === 'hue_sat_light'
                          ? 'bg-[#102C3A] text-white border-[#102C3A]'
                          : 'bg-[#F8FAFB] text-[#102C3A] border-[#102C3A]/15'
                      }`}
                    >
                      Hue / Sat / Light
                    </button>
                  </div>

                  {colorMode === 'target_palette_blend' ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { hex: '#2B1A12', name: 'Koyu Kahve Göz' },
                          ...DOG02_DEFAULT_PALETTE.map((p) => ({ hex: p.hex, name: p.nameTr })),
                        ].map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => setTargetHex(sw.hex)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                              targetHex === sw.hex
                                ? 'border-[#167D83] bg-[#167D83]/10 font-bold'
                                : 'border-[#102C3A]/15 bg-white'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-sm border border-black/20"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span>{sw.name.split(' ')[0]}</span>
                          </button>
                        ))}
                      </div>
                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span className="text-[#536C79]">Karışım Gücü</span>
                          <span className="font-mono font-bold">
                            {Math.round(blendStrength * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={blendStrength}
                          onChange={(e) => setBlendStrength(Number(e.target.value))}
                          className="w-full accent-[#167D83]"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="block space-y-0.5">
                        <div className="flex justify-between">
                          <span>Ton (Hue)</span>
                          <span className="font-mono">{hueShiftDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={hueShiftDeg}
                          onChange={(e) => setHueShiftDeg(Number(e.target.value))}
                          className="w-full accent-[#167D83]"
                        />
                      </label>
                      <label className="block space-y-0.5">
                        <div className="flex justify-between">
                          <span>Doygunluk</span>
                          <span className="font-mono">{satFactor}×</span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={1.6}
                          step={0.05}
                          value={satFactor}
                          onChange={(e) => setSatFactor(Number(e.target.value))}
                          className="w-full accent-[#167D83]"
                        />
                      </label>
                      <label className="block space-y-0.5">
                        <div className="flex justify-between">
                          <span>Parlaklık</span>
                          <span className="font-mono">{lightFactor}×</span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={1.5}
                          step={0.05}
                          value={lightFactor}
                          onChange={(e) => setLightFactor(Number(e.target.value))}
                          className="w-full accent-[#167D83]"
                        />
                      </label>
                    </div>
                  )}

                  <label className="flex items-start gap-2 rounded-lg bg-[#D97706]/8 border border-[#D97706]/30 p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={colorConfirmed}
                      onChange={(e) => setColorConfirmed(e.target.checked)}
                      className="accent-[#167D83] mt-0.5"
                    />
                    <span className="text-[11px] text-[#102C3A]">
                      Değişikliğin yalnızca seçili kutu içinde (koyu kontur korunarak) uygulanmasını açıkça onaylıyorum.
                    </span>
                  </label>

                  <button
                    type="button"
                    disabled={!colorConfirmed}
                    onClick={() => void handleApplyColorNormalization()}
                    className="w-full px-3 py-2 rounded-lg bg-[#167D83] text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Onaylı Renk Normalizasyonunu Uygula
                  </button>
                </div>

                {/* Resolution Management (Honest Upscale Warning) */}
                <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-3">
                  <div className="font-bold text-[#102C3A] flex items-center gap-1.5">
                    <Maximize2 className="w-4 h-4 text-[#D97706]" />
                    <span>Çözünürlük Yönetimi (Dürüst Sınıflandırma)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] bg-[#F8FAFB] border border-[#102C3A]/10 rounded-lg p-2.5">
                    <span className="text-[#536C79]">Orijinal Kaynak:</span>
                    <span className="font-bold text-[#102C3A]">
                      {activeAsset.sourceWidth}×{activeAsset.sourceHeight} px
                    </span>
                    <span className="text-[#536C79]">Güncel Boyut:</span>
                    <span className="font-bold text-[#102C3A]">
                      {activeAsset.currentWidth}×{activeAsset.currentHeight} px
                    </span>
                    <span className="text-[#536C79]">Varlık Sınıfı:</span>
                    <span className={`font-bold ${classificationColorClass(activeAsset.classification)}`}>
                      {activeAsset.classification}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#536C79]">
                    İsteğe bağlı tarayıcı büyütme çıktıları her zaman <span className="font-mono font-bold text-[#DC2626]">UPSCALED_REFERENCE</span> olarak etiketlenir; asla <span className="font-mono">PRODUCTION_ASSET</span> olmaz ve <span className="font-mono">qc_resolution</span> testini geçirmez.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[1.5, 2, 4].map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => void handleBrowserResample(scale)}
                        className="px-2 py-1.5 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono font-semibold text-[#102C3A] hover:border-[#D97706] cursor-pointer"
                      >
                        {scale}× Örnekle
                      </button>
                    ))}
                  </div>
                </div>

                {/* Version History */}
                <div className="bg-white border border-[#102C3A]/12 rounded-xl p-4 space-y-2.5">
                  <div className="font-bold text-[#102C3A]">
                    Sürüm Geçmişi ({activeAsset.history.length} kayıt)
                  </div>
                  <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                    {activeAsset.history.map((h, idx) => {
                      const isCurrent = idx === activeAsset.historyCursor;
                      return (
                        <button
                          key={`${h.version}_${h.sha256}`}
                          type="button"
                          onClick={() =>
                            updateActiveAsset(stepRecoveryAssetHistory(activeAsset, idx))
                          }
                          className={`w-full text-left rounded-lg border p-2 transition-colors cursor-pointer ${
                            isCurrent
                              ? 'border-[#167D83] bg-[#167D83]/8'
                              : 'border-[#102C3A]/10 bg-[#F8FAFB]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="font-bold text-[#102C3A]">
                              v{h.version} · {h.labelTr}
                            </span>
                            <span className={classificationColorClass(h.classification)}>
                              {h.classification}
                            </span>
                          </div>
                          <div className="font-mono text-[10px] text-[#536C79]">
                            {h.width}×{h.height} · %{h.alpha.transparentPct} şeffaf ·{' '}
                            {h.sha256.slice(0, 10)}…
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 5: IDENTITY COMPARISON VIEW */}
      {section === 'identity-compare' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#102C3A]">
                  Kimlik Karşılaştırma Görünümü (Side-by-Side &amp; Opacity Overlay)
                </h3>
                <p className="text-xs text-[#536C79]">
                  Ana referans, turnaround, yüz ifadeleri, sprite paneli ve çıkarılmış görünümler arasındaki oran/renk tutarlılığını canlı karşılaştırın.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setCompareMode('side_by_side')}
                  className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                    compareMode === 'side_by_side'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  Yan Yana (Side-by-Side)
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('overlay')}
                  className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                    compareMode === 'overlay'
                      ? 'bg-[#102C3A] text-white border-[#102C3A]'
                      : 'bg-white text-[#102C3A] border-[#102C3A]/15'
                  }`}
                >
                  Üst Üste (Overlay)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#536C79]">Kaynak A</span>
                <select
                  value={compareLeftKey}
                  onChange={(e) => setCompareLeftKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono text-xs"
                >
                  {state.referenceFiles.map((r) => (
                    <option key={r.path} value={r.path}>
                      {r.path}
                    </option>
                  ))}
                  {managedList.map((m) => (
                    <option key={m.assetKey} value={m.assetKey}>
                      {m.labelTr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#536C79]">Kaynak B</span>
                <select
                  value={compareRightKey}
                  onChange={(e) => setCompareRightKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono text-xs"
                >
                  {state.referenceFiles.map((r) => (
                    <option key={r.path} value={r.path}>
                      {r.path}
                    </option>
                  ))}
                  {managedList.map((m) => (
                    <option key={m.assetKey} value={m.assetKey}>
                      {m.labelTr}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {compareMode === 'side_by_side' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[compareLeft, compareRight].map((side, idx) => (
                  <div
                    key={`${side.label}_${idx}`}
                    className="rounded-xl border border-[#102C3A]/12 bg-[#F8FAFB] p-3 space-y-2"
                  >
                    <div className="font-mono text-xs font-bold text-[#102C3A] truncate">
                      {side.label}
                    </div>
                    <div className="h-[260px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-3">
                      {side.url ? (
                        <img
                          src={side.url}
                          alt={side.label}
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-[#536C79]">Görsel yüklenmedi</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#536C79]">
                      Üst Üste Şeffaflık (Opacity B)
                    </span>
                    <span className="font-mono font-bold text-[#102C3A]">{overlayOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                    className="w-full accent-[#167D83]"
                  />
                </label>
                <div className="relative h-[320px] rounded-xl studio-checker border border-[#102C3A]/12 flex items-center justify-center p-4 overflow-hidden">
                  {compareLeft.url ? (
                    <img
                      src={compareLeft.url}
                      alt={compareLeft.label}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : null}
                  {compareRight.url ? (
                    <img
                      src={compareRight.url}
                      alt={compareRight.label}
                      referrerPolicy="no-referrer"
                      style={{ opacity: overlayOpacity / 100 }}
                      className="absolute inset-0 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] object-contain pointer-events-none"
                    />
                  ) : null}
                </div>
              </div>
            )}
          </div>

          {/* Anatomical Markers + User Comparison Notes + Live 5 Conflicts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3 text-xs">
              <div className="font-bold text-[#102C3A]">
                Anatomik Çapalar &amp; Karşılaştırma Notları
              </div>
              <div className="space-y-2">
                {workspace.comparisonMarkers.map((mk) => (
                  <div
                    key={mk.id}
                    className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5 space-y-0.5"
                  >
                    <div className="font-bold text-[#102C3A]">
                      {mk.labelTr}{' '}
                      <span className="font-mono text-[10px] text-[#167D83]">
                        ({mk.sourceKey} @ {Math.round(mk.xNorm * 100)}%,{' '}
                        {Math.round(mk.yNorm * 100)}%)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#536C79]">{mk.noteTr}</p>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[#102C3A]/10 space-y-2">
                <select
                  value={newNoteKey}
                  onChange={(e) => setNewNoteKey(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-[#102C3A]/15 bg-[#F8FAFB] font-mono text-xs"
                >
                  <option value="master">Ana Referans (master)</option>
                  <option value="turnaround">Turnaround (4 Açı)</option>
                  <option value="expressions">Yüz İfadeleri (12)</option>
                  <option value="sprite_reference">Sprite Referans Paneli</option>
                </select>
                <textarea
                  rows={2}
                  value={workspace.comparisonNotes[newNoteKey] ?? ''}
                  onChange={(e) =>
                    commitWorkspace({
                      ...workspace,
                      comparisonNotes: {
                        ...workspace.comparisonNotes,
                        [newNoteKey]: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#102C3A]/15 text-xs"
                />
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#102C3A] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
                  <span>Aktif Kimlik Çelişkileri (5 Kayıt — Otomatik Kaldırılmaz)</span>
                </span>
                <span className="font-mono font-bold text-[#DC2626]">
                  {state.conflicts.filter((c) => c.userApprovalStatus === 'CONFLICTED').length}/
                  {state.conflicts.length} CONFLICTED
                </span>
              </div>
              <div className="space-y-2">
                {state.conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-2.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#102C3A]">{c.conflictingAttributeTr}</span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          c.userApprovalStatus === 'CONFLICTED'
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                        }`}
                      >
                        {c.userApprovalStatus}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#536C79]">
                      {c.affectedAsset} ↔ {c.primaryReference}
                    </div>
                    <p className="text-[11px] text-[#536C79]">{c.recommendedStandardTr}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: SPRITE EXTRACTION WORKSPACE & NORMALIZED EXPORT */}
      {section === 'sprite-export' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#102C3A]">
                Sprite Ayrıştırma Çalışma Alanı (21 Anatomik Parça &amp; Normalize Paket)
              </h3>
              <p className="text-xs text-[#536C79]">
                <span className="font-mono">sprite_reference_panel.png</span> birleşik referansı hiçbir zaman otomatik animasyon atlası olarak kabul edilmez. Örtülü/eksik parçalar <span className="font-mono font-bold text-[#DC2626]">MISSING</span> olarak tutulur.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleExportNormalizedZip()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer shrink-0"
            >
              <Archive className="w-4 h-4" />
              <span>Normalize Paketi Dışa Aktar (.zip)</span>
            </button>
          </div>

          <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFB] border-b border-[#102C3A]/10 text-[11px] text-[#536C79]">
                  <th className="py-2.5 px-3">Sprite ID</th>
                  <th className="py-2.5 px-3">Kaynak Varlık ID</th>
                  <th className="py-2.5 px-3">Kırpım Koordinatı</th>
                  <th className="py-2.5 px-3">Alfa Maskesi</th>
                  <th className="py-2.5 px-3">Pivot / Eklem</th>
                  <th className="py-2.5 px-3">Katman (Z)</th>
                  <th className="py-2.5 px-3">Çözünürlük</th>
                  <th className="py-2.5 px-3">Durum / Onay</th>
                  <th className="py-2.5 px-3">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#102C3A]/8 font-mono text-[11px]">
                {DOG02_SPRITE_PART_META.map((meta) => {
                  const sp = state.spriteParts[meta.id];
                  const recoveryMatch = workspace.managedAssets[
                    `${state.characterId}::sprite_part::${meta.id}`
                  ];
                  const isMissing = !sp.imageUrl && !recoveryMatch;
                  return (
                    <tr key={meta.id} className="hover:bg-[#F8FAFB]">
                      <td className="py-2 px-3 font-bold text-[#102C3A]">{meta.id}</td>
                      <td className="py-2 px-3 text-[#536C79]">
                        {recoveryMatch?.sourceAssetPath ?? sp.sourceFileName ?? 'MISSING'}
                      </td>
                      <td className="py-2 px-3 text-[#536C79] tabular-nums">
                        {recoveryMatch?.cropCoords
                          ? `${Math.round(recoveryMatch.cropCoords.x)},${Math.round(recoveryMatch.cropCoords.y)} (${Math.round(recoveryMatch.cropCoords.w)}×${Math.round(recoveryMatch.cropCoords.h)})`
                          : '—'}
                      </td>
                      <td className="py-2 px-3">
                        {sp.hasRealAlpha || recoveryMatch?.currentAlpha.hasRealTransparency ? (
                          <span className="text-[#16A34A] font-bold">
                            ŞEFFAF (%
                            {recoveryMatch?.currentAlpha.transparentPct ?? '—'})
                          </span>
                        ) : (
                          <span className="text-[#DC2626] font-bold">MISSING</span>
                        )}
                      </td>
                      <td className="py-2 px-3 tabular-nums text-[#536C79]">
                        P({sp.pivotX.toFixed(2)},{sp.pivotY.toFixed(2)}) · J({sp.jointX.toFixed(2)},
                        {sp.jointY.toFixed(2)})
                      </td>
                      <td className="py-2 px-3 tabular-nums">{sp.zIndex}</td>
                      <td className="py-2 px-3 tabular-nums">
                        {sp.width > 0
                          ? `${sp.width}×${sp.height}`
                          : recoveryMatch
                          ? `${recoveryMatch.currentWidth}×${recoveryMatch.currentHeight}`
                          : '0×0'}
                      </td>
                      <td className="py-2 px-3">
                        {isMissing ? (
                          <span className="text-[#DC2626] font-bold">MISSING</span>
                        ) : (
                          <span
                            className={
                              sp.approvalStatus === 'APPROVED'
                                ? 'text-[#16A34A] font-bold'
                                : 'text-[#D97706] font-bold'
                            }
                          >
                            {sp.approvalStatus}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-sans">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const idx = targetOptions.findIndex(
                                (o) => o.targetKind === 'sprite_part' && o.slotKey === meta.id
                              );
                              if (idx >= 0) setTargetOptionIdx(idx);
                              commitWorkspace({
                                ...workspace,
                                selectedSourcePath: 'reference/sprite_reference_panel.png',
                              });
                              setSection('panel-extract');
                            }}
                            className="px-2 py-1 rounded border border-[#102C3A]/15 bg-white text-[10px] font-semibold cursor-pointer"
                          >
                            Panelden Kırp
                          </button>
                          {recoveryMatch && !sp.imageUrl ? (
                            <button
                              type="button"
                              onClick={() => handlePushToDogSlot(recoveryMatch)}
                              className="px-2 py-1 rounded bg-[#167D83] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Sprite Yuvasına Bağla
                            </button>
                          ) : null}
                          {sp.imageUrl && sp.hasRealAlpha ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateState({
                                  ...state,
                                  spriteParts: {
                                    ...state.spriteParts,
                                    [meta.id]: { ...sp, approvalStatus: 'APPROVED' },
                                  },
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#16A34A] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Onayla</span>
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
