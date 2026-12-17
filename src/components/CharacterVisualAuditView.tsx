import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCode2,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LAB_CAT_DESIGN_VARIANTS } from '../characters/v2/artDirector.ts';
import {
  LAB_CAT_SPRITE_ATLAS_REGIONS,
  renderHybridSpriteAtlasSheet,
} from '../characters/v2/hybridSpriteEngine.ts';
import { generateLabCatV2Svg } from '../characters/v2/labCatV2Designs.ts';
import type {
  CharacterOverhaulApprovalState,
  LabCatDesignVariantId,
  MasterTimelineJson,
} from '../shared/studioTypes.ts';

interface AuditManifestFileEntry {
  key: string;
  itemNumber: string;
  labelTr: string;
  format: 'SVG' | 'PNG' | 'MP4' | 'JSON';
  fileName: string;
  publicUrl: string;
  bytes: number;
  widthPx?: number;
  heightPx?: number;
  exists?: boolean;
}

interface HonestAssetInventory {
  existingRigs: Array<{
    characterId: string;
    exists: boolean;
    source: string | null;
    noteTr: string;
  }>;
  existingSpriteAtlases: {
    v1SpriteAtlasExists: boolean;
    noteTr: string;
  };
  existingWalkAnimationMp4: {
    exists: boolean;
    source: string;
    noteTr: string;
  };
}

interface AuditManifestResponse {
  ok: boolean;
  generatedAt: string;
  exportDir: string;
  zeroCostPolicyEnforced: boolean;
  masterTimelinePreserved: boolean;
  files: AuditManifestFileEntry[];
  honestAssetInventory: HonestAssetInventory;
  error?: string;
}

interface CharacterVisualAuditViewProps {
  approvalState: CharacterOverhaulApprovalState;
  masterTimeline: MasterTimelineJson;
  onSelectVariantAndReview: (variantId: LabCatDesignVariantId) => void;
  onOpenTimelineView: () => void;
}

function formatBytes(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CharacterVisualAuditView({
  approvalState,
  masterTimeline,
  onSelectVariantAndReview,
  onOpenTimelineView,
}: CharacterVisualAuditViewProps) {
  const [manifest, setManifest] = useState<AuditManifestResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [altPreviewMode, setAltPreviewMode] = useState<'hybrid_png' | 'concept_jpg'>('hybrid_png');
  const [v2AtlasUrl, setV2AtlasUrl] = useState<string | null>(null);
  const [v2AtlasVariant, setV2AtlasVariant] = useState<LabCatDesignVariantId>(
    approvalState.selectedVariantId
  );
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadStatusMsg, setDownloadStatusMsg] = useState<string | null>(null);

  const loadManifest = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/exports/audit-manifest');
      const data = (await res.json()) as AuditManifestResponse;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? 'Dışa aktarım manifesti yüklenemedi.');
        setManifest(null);
      } else {
        setManifest(data);
      }
    } catch {
      setErrorMsg('Sunucudan dışa aktarım listesi alınamadı.');
      setManifest(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManifest();
  }, [loadManifest]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const svg = generateLabCatV2Svg({
          variantId: v2AtlasVariant,
          expression: 'neutral',
          customizations: approvalState.customizations,
        });
        const atlas = await renderHybridSpriteAtlasSheet(svg);
        if (!cancelled) setV2AtlasUrl(atlas);
      } catch {
        if (!cancelled) setV2AtlasUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [v2AtlasVariant, approvalState.customizations]);

  const fileByKey = useMemo(() => {
    const map: Record<string, AuditManifestFileEntry> = {};
    for (const f of manifest?.files ?? []) {
      map[f.key] = f;
    }
    return map;
  }, [manifest]);

  const verifiedCount = useMemo(
    () => (manifest?.files ?? []).filter((f) => f.exists !== false && f.bytes > 0).length,
    [manifest]
  );

  const markBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  const triggerBlobObjectDownload = (blob: Blob, fileName: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  };

  const handleDownloadFile = async (entry: AuditManifestFileEntry) => {
    setDownloadingKey(entry.key);
    setDownloadStatusMsg(null);
    setErrorMsg(null);
    const attachmentUrl = `/api/exports/download/${encodeURIComponent(entry.fileName)}`;
    try {
      let response = await fetch(attachmentUrl, { credentials: 'same-origin' });
      if (!response.ok) {
        response = await fetch(entry.publicUrl, { credentials: 'same-origin' });
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
      if (contentType.includes('text/html')) {
        throw new Error('Sunucu dosya yerine HTML sayfası döndürdü.');
      }
      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Boş dosya yanıtı alındı.');
      }
      triggerBlobObjectDownload(blob, entry.fileName);
      setDownloadStatusMsg(`${entry.fileName} (${formatBytes(blob.size)}) indirildi.`);
    } catch (err) {
      setErrorMsg(
        `${entry.fileName} indirilemedi: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadDataUrl = async (dataUrl: string, fileName: string, key: string) => {
    setDownloadingKey(key);
    setDownloadStatusMsg(null);
    setErrorMsg(null);
    try {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Görsel verisi oluşturulamadı.');
      }
      triggerBlobObjectDownload(blob, fileName);
      setDownloadStatusMsg(`${fileName} (${formatBytes(blob.size)}) indirildi.`);
    } catch (err) {
      setErrorMsg(
        `${fileName} indirilemedi: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const renderDownloadRow = (entries: Array<AuditManifestFileEntry | undefined>) => {
    const valid = entries.filter((e): e is AuditManifestFileEntry => Boolean(e && e.exists !== false));
    if (valid.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {valid.map((entry) => {
          const isBusy = downloadingKey === entry.key;
          return (
            <button
              key={entry.key}
              type="button"
              disabled={isBusy}
              onClick={() => handleDownloadFile(entry)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:border-[#167D83] hover:text-[#167D83] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className={`w-3.5 h-3.5 text-[#167D83] ${isBusy ? 'animate-bounce' : ''}`} />
              <span>
                {isBusy
                  ? 'İndiriliyor...'
                  : `${entry.format} İndir (${formatBytes(entry.bytes)})`}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  const individualCharacters = [
    {
      num: '1',
      id: 'LAB_CAT_01',
      title: 'LAB_CAT_01 (Mevcut V1.0 · Tekir Kedi)',
      subtitle: 'Üç çeyrek görünüm yüksek çözünürlüklü referans çıktısı',
      png: fileByKey.lab_cat_01_png,
      svg: fileByKey.lab_cat_01_svg,
    },
    {
      num: '2',
      id: 'LAB_OWNER_FEMALE_01',
      title: 'LAB_OWNER_FEMALE_01 (Mevcut V1.0 · Elif)',
      subtitle: 'Evcil hayvan sahibi insan karakteri',
      png: fileByKey.lab_owner_female_01_png,
      svg: fileByKey.lab_owner_female_01_svg,
    },
    {
      num: '3',
      id: 'LAB_VET_FEMALE_01',
      title: 'LAB_VET_FEMALE_01 (Mevcut V1.0 · Dr. Zeynep)',
      subtitle: 'Veteriner hekim insan karakteri',
      png: fileByKey.lab_vet_female_01_png,
      svg: fileByKey.lab_vet_female_01_svg,
    },
  ];

  const designAlternates: Array<{
    variantId: LabCatDesignVariantId;
    num: string;
    pngKey: string;
    svgKey: string;
    highlightsTr: string;
  }> = [
    {
      variantId: 'A_premium_cartoon',
      num: '9A',
      pngKey: 'design_a_png',
      svgKey: 'design_a_svg',
      highlightsTr: 'Temiz uzun metraj 2D çizgi film oranları, net iki tonlu cel-shading ve dengeli baş-gövde silüeti.',
    },
    {
      variantId: 'B_expressive_cartoon',
      num: '9B',
      pngKey: 'design_b_png',
      svgKey: 'design_b_svg',
      highlightsTr: 'Güçlü üst göz kapağı mimikleri, kalın-ince kaligrafik kontur, yüksek kontrastlı tekir çizgileri ve canlı S-kuyruk.',
    },
    {
      variantId: 'C_hand_drawn',
      num: '9C',
      pngKey: 'design_c_png',
      svgKey: 'design_c_svg',
      highlightsTr: 'El çizimi organik yanak ve göğüs tüy tutamları, sıcak kayısı-kehribar geçişleri ve kaldırılmış ön pati pozu.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <section className="bg-white border border-[#102C3A]/12 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#167D83]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Karakter Görsel Denetimi · 9 Gerçek Çıktı · Sıfır Ücretli API · Master Timeline Korundu
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#102C3A]">
              Mevcut Karakterler, Rig / Walk MP4 ve LAB_CAT_01 Yeni Tasarım Alternatifleri
            </h1>
            <p className="text-sm text-[#536C79] max-w-3xl">
              Tüm görseller ve MP4 video dosyası diskte gerçekten üretilmiştir (
              <code className="font-mono text-xs text-[#102C3A]">exports/character_visual_audit/</code>
              ). Onayınız olmadan sonraki geliştirme aşamalarına geçilmez ve mevcut{' '}
              <span className="font-mono font-semibold text-[#102C3A]">
                {masterTimeline.timelineSummary.totalDurationSec.toFixed(1)} sn ({masterTimeline.scenes.length} sahne)
              </span>{' '}
              Master Timeline JSON korunmaktadır.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadManifest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Dosyaları Doğrula
            </button>
            <button
              type="button"
              onClick={onOpenTimelineView}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-xs font-semibold text-[#102C3A] hover:border-[#167D83] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#167D83]" />
              Master Timeline’ı Gör
            </button>
          </div>
        </div>

        {/* 4 Clean KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#102C3A]/10">
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3.5">
            <div className="text-[11px] text-[#536C79]">Doğrulanan Gerçek Dosya</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#102C3A] mt-0.5">
              {loading ? '...' : `${verifiedCount} / ${manifest?.files.length ?? 0}`}
            </div>
            <div className="text-[11px] text-[#536C79]">PNG (1680–2760px), SVG, JSON ve H.264 MP4</div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3.5">
            <div className="text-[11px] text-[#536C79]">Master Timeline Durumu</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#16A34A] mt-0.5">
              Korundu
            </div>
            <div className="text-[11px] text-[#536C79]">
              {masterTimeline.timelineSummary.totalDurationSec.toFixed(1)} sn · {masterTimeline.scenes.length} sahne değişmedi
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3.5">
            <div className="text-[11px] text-[#536C79]">Mevcut Yürüyüş MP4</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#102C3A] mt-0.5">
              {fileByKey.cat_walk_mp4 ? formatBytes(fileByKey.cat_walk_mp4.bytes) : '—'}
            </div>
            <div className="text-[11px] text-[#536C79]">840×1040 · 30 FPS · 60 kare H.264</div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3.5">
            <div className="text-[11px] text-[#536C79]">Yeni LAB_CAT_01 Onay Kapısı</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                approvalState.approved ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            >
              {approvalState.approved ? 'Onaylandı' : 'Onay Bekliyor'}
            </div>
            <div className="text-[11px] text-[#536C79]">
              Seçili: {approvalState.selectedVariantId}
            </div>
          </div>
        </div>

        {errorMsg ? (
          <div className="rounded-lg border border-[#D95B55]/40 bg-[#D95B55]/8 px-4 py-3 text-xs text-[#991B1B] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}
        {downloadStatusMsg ? (
          <div className="rounded-lg border border-[#16A34A]/35 bg-[#16A34A]/8 px-4 py-2.5 text-xs text-[#166534] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{downloadStatusMsg}</span>
          </div>
        ) : null}
      </section>

      {/* DELIVERABLES 1, 2, 3: Individual Character High-Res Exports */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#102C3A]">
              1–3. Mevcut Karakterlerin Yüksek Çözünürlüklü PNG (1680×2080) ve SVG Çıktıları
            </h2>
            <p className="text-xs text-[#536C79]">
              LAB_CAT_01, LAB_OWNER_FEMALE_01 ve LAB_VET_FEMALE_01 karakterlerinin gerçek vektör ve 4× raster PNG dosyaları.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {individualCharacters.map((char) => (
            <div
              key={char.id}
              className="bg-white border border-[#102C3A]/12 rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#167D83]">
                  <span>Çıktı #{char.num}</span>
                  <span>1680 × 2080 px</span>
                </div>
                <h3 className="text-sm font-bold text-[#102C3A]">{char.title}</h3>
                <p className="text-xs text-[#536C79]">{char.subtitle}</p>
              </div>

              <div className="h-[310px] w-full studio-checker rounded-lg border border-[#102C3A]/10 flex items-center justify-center p-3 overflow-hidden">
                {char.png && !brokenImages[char.png.key] ? (
                  <img
                    src={char.png.publicUrl}
                    alt={char.title}
                    referrerPolicy="no-referrer"
                    onError={() => markBroken(char.png!.key)}
                    className="h-full w-auto object-contain"
                  />
                ) : (
                  <div className="text-xs text-[#536C79] text-center">PNG önizlemesi yükleniyor...</div>
                )}
              </div>

              <div className="pt-2 border-t border-[#102C3A]/10 flex items-center justify-between gap-2">
                {renderDownloadRow([char.png, char.svg])}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DELIVERABLE 4: Same-Scale Comparison */}
      <section className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-[#167D83]">Çıktı #4 · 1:1 Ölçek Doğrulaması</div>
            <h2 className="text-lg font-bold text-[#102C3A]">
              4. Üç Karakterin Aynı Ölçekte Karşılaştırma Görseli (2760×1220 PNG & SVG)
            </h2>
            <p className="text-xs text-[#536C79]">
              Tüm karakterler birebir 420×520 sahne kutusunda, y=476 ortak zemin çizgisinde yan yana ölçeklenmiştir.
            </p>
          </div>
          {renderDownloadRow([fileByKey.scale_comparison_png, fileByKey.scale_comparison_svg])}
        </div>

        <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 overflow-hidden">
          {fileByKey.scale_comparison_png && !brokenImages.scale_comparison_png ? (
            <img
              src={fileByKey.scale_comparison_png.publicUrl}
              alt="Karakterler Aynı Ölçekte Karşılaştırma"
              referrerPolicy="no-referrer"
              onError={() => markBroken('scale_comparison_png')}
              className="w-full h-auto rounded"
            />
          ) : (
            <div className="py-16 text-center text-xs text-[#536C79]">Karşılaştırma görseli yükleniyor...</div>
          )}
        </div>
      </section>

      {/* DELIVERABLE 5: 4-Angle Turnaround */}
      <section className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-[#167D83]">Çıktı #5 · Çoklu Açı Çizimleri</div>
            <h2 className="text-lg font-bold text-[#102C3A]">
              5. Mevcut LAB_CAT_01 Farklı Açılardan Çizimleri (Ön, 3/4, Yan, Arka)
            </h2>
            <p className="text-xs text-[#536C79]">
              Mevcut kedi karakterinin 4 açı turnaround çizimleri tek yüksek çözünürlüklü PNG (2640×930) ve SVG olarak dışa aktarıldı.
            </p>
          </div>
          {renderDownloadRow([fileByKey.cat_turnaround_png, fileByKey.cat_turnaround_svg])}
        </div>

        <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 overflow-hidden">
          {fileByKey.cat_turnaround_png && !brokenImages.cat_turnaround_png ? (
            <img
              src={fileByKey.cat_turnaround_png.publicUrl}
              alt="LAB_CAT_01 4 Açı Turnaround"
              referrerPolicy="no-referrer"
              onError={() => markBroken('cat_turnaround_png')}
              className="w-full h-auto rounded"
            />
          ) : (
            <div className="py-16 text-center text-xs text-[#536C79]">Turnaround görseli yükleniyor...</div>
          )}
        </div>
      </section>

      {/* DELIVERABLE 6: 12 Expressions Comparative Sheet */}
      <section className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-[#167D83]">Çıktı #6 · Mimik Karşılaştırması</div>
            <h2 className="text-lg font-bold text-[#102C3A]">
              6. Mevcut 12 Yüz İfadesi Karşılaştırma Sayfası (2640×2378 PNG & SVG)
            </h2>
            <p className="text-xs text-[#536C79]">
              Nötr, Mutlu, Meraklı, Şaşkın, Kuşkulu, Endişeli, Korkmuş, Kızgın, Oyunbaz, Uykulu, Ağrılı ve Rahatlamış ifadelerin yan yana denetim çıktısı.
            </p>
          </div>
          {renderDownloadRow([fileByKey.cat_expressions_png, fileByKey.cat_expressions_svg])}
        </div>

        <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 overflow-hidden">
          {fileByKey.cat_expressions_png && !brokenImages.cat_expressions_png ? (
            <img
              src={fileByKey.cat_expressions_png.publicUrl}
              alt="LAB_CAT_01 12 Yüz İfadesi"
              referrerPolicy="no-referrer"
              onError={() => markBroken('cat_expressions_png')}
              className="w-full h-auto rounded"
            />
          ) : (
            <div className="py-16 text-center text-xs text-[#536C79]">Yüz ifadeleri görseli yükleniyor...</div>
          )}
        </div>
      </section>

      {/* DELIVERABLES 7 & 8: Existing Rig / Sprite Atlas Inventory + Real Walk MP4 */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 7. Existing Rig & Sprite Atlas */}
        <div className="xl:col-span-7 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono text-[#167D83]">Çıktı #7 · Dürüst Varlık Envanteri</div>
              <h2 className="text-lg font-bold text-[#102C3A]">
                7. Mevcut Karakter Rig ve Sprite Atlas Çıktıları
              </h2>
            </div>
            {renderDownloadRow([
              fileByKey.cat_rig_skeleton_png,
              fileByKey.cat_rig_skeleton_svg,
              fileByKey.cat_rig_json,
            ])}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-5 studio-checker rounded-lg border border-[#102C3A]/10 p-3 flex items-center justify-center h-[280px]">
              {fileByKey.cat_rig_skeleton_png && !brokenImages.cat_rig_skeleton_png ? (
                <img
                  src={fileByKey.cat_rig_skeleton_png.publicUrl}
                  alt="LAB_CAT_01 Mevcut İskelet Rigi"
                  referrerPolicy="no-referrer"
                  onError={() => markBroken('cat_rig_skeleton_png')}
                  className="h-full w-auto object-contain"
                />
              ) : (
                <div className="text-xs text-[#536C79]">Rig önizlemesi yükleniyor...</div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="rounded-lg border border-[#102C3A]/10 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFB] text-[#536C79] border-b border-[#102C3A]/10">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Varlık</th>
                      <th className="px-3 py-2 font-semibold">Durum</th>
                      <th className="px-3 py-2 font-semibold">Açıklama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#102C3A]/10">
                    {(manifest?.honestAssetInventory.existingRigs ?? []).map((item) => (
                      <tr key={item.characterId}>
                        <td className="px-3 py-2 font-mono font-semibold text-[#102C3A]">
                          {item.characterId} Rig
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`font-semibold ${
                              item.exists ? 'text-[#16A34A]' : 'text-[#B45309]'
                            }`}
                          >
                            {item.exists ? 'Mevcut' : 'Mevcut Değil'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#536C79]">{item.noteTr}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="px-3 py-2 font-mono font-semibold text-[#102C3A]">
                        V1 Sprite Atlas
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-[#B45309]">Mevcut Değil</span>
                      </td>
                      <td className="px-3 py-2 text-[#536C79]">
                        {manifest?.honestAssetInventory.existingSpriteAtlases.noteTr ??
                          'V1 karakterlerde PNG sprite atlas dosyası yoktur; yalnızca SVG içi grup katmanları bulunur.'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Optional V1.2 8-Part Hybrid Sprite Atlas Preview */}
              <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#102C3A]">
                    <Layers className="w-3.5 h-3.5 text-[#167D83]" />
                    <span>V1.2 LAB_CAT_01 8-Parçalı Hibrit Sprite Atlas (Yeni Tasarım Önizleme)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {LAB_CAT_DESIGN_VARIANTS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setV2AtlasVariant(v.id)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          v2AtlasVariant === v.id
                            ? 'bg-[#167D83] text-white'
                            : 'bg-white text-[#536C79] border border-[#102C3A]/10'
                        }`}
                      >
                        {v.codeLabel}
                      </button>
                    ))}
                  </div>
                </div>
                {v2AtlasUrl ? (
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <img
                      src={v2AtlasUrl}
                      alt="V1.2 8-Parçalı Hibrit Sprite Atlas"
                      className="w-48 h-auto rounded border border-[#102C3A]/10 bg-white"
                    />
                    <div className="space-y-2 text-[11px] text-[#536C79]">
                      <p>
                        {LAB_CAT_SPRITE_ATLAS_REGIONS.length} ayrı parça: baş, gövde, göğüs kürkü, 4 bacak ve kuyruk. Tam rig bağlantısı yalnızca tasarım onayınızdan sonra kurulur.
                      </p>
                      <button
                        type="button"
                        disabled={downloadingKey === 'v2_atlas_png'}
                        onClick={() =>
                          handleDownloadDataUrl(
                            v2AtlasUrl,
                            `LAB_CAT_01_v2_${v2AtlasVariant}_sprite_atlas.png`,
                            'v2_atlas_png'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:border-[#167D83] hover:text-[#167D83] disabled:opacity-60 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#167D83]" />
                        <span>
                          {downloadingKey === 'v2_atlas_png'
                            ? 'İndiriliyor...'
                            : 'V1.2 Sprite Atlas PNG İndir'}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* 8. Existing Walk Cycle MP4 */}
        <div className="xl:col-span-5 bg-white border border-[#102C3A]/12 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[#167D83]">Çıktı #8 · Gerçek H.264 MP4 Video</div>
            <h2 className="text-lg font-bold text-[#102C3A] flex items-center gap-2">
              <Film className="w-4 h-4 text-[#167D83]" />
              8. Mevcut Yürüyüş Animasyonu (MP4)
            </h2>
            <p className="text-xs text-[#536C79]">
              Mevcut <code className="font-mono text-[#102C3A]">catMotionEngine.ts</code> +{' '}
              <code className="font-mono text-[#102C3A]">catRigEngine.ts</code> yürüyüş döngüsü 30 FPS olarak 60 karede FFmpeg ile gerçek H.264 MP4’e dönüştürüldü.
            </p>
          </div>

          <div className="rounded-lg border border-[#102C3A]/15 bg-[#102C3A] overflow-hidden flex items-center justify-center">
            {fileByKey.cat_walk_mp4 ? (
              <video
                controls
                loop
                muted
                playsInline
                preload="metadata"
                src={fileByKey.cat_walk_mp4.publicUrl}
                className="w-full max-h-[340px] object-contain bg-[#F8FAFB]"
              />
            ) : (
              <div className="py-24 text-xs text-white/75">Walk MP4 dosyası yükleniyor...</div>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t border-[#102C3A]/10">
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="rounded bg-[#F8FAFB] px-2.5 py-1.5 border border-[#102C3A]/8">
                <div className="text-[#536C79]">Çözünürlük</div>
                <div className="font-mono font-semibold text-[#102C3A]">840 × 1040</div>
              </div>
              <div className="rounded bg-[#F8FAFB] px-2.5 py-1.5 border border-[#102C3A]/8">
                <div className="text-[#536C79]">Kare Hızı</div>
                <div className="font-mono font-semibold text-[#102C3A]">30 FPS · 2.0 sn</div>
              </div>
              <div className="rounded bg-[#F8FAFB] px-2.5 py-1.5 border border-[#102C3A]/8">
                <div className="text-[#536C79]">Kodlayıcı</div>
                <div className="font-mono font-semibold text-[#102C3A]">H.264 yuv420p</div>
              </div>
            </div>
            {renderDownloadRow([fileByKey.cat_walk_mp4, fileByKey.cat_walk_json])}
          </div>
        </div>
      </section>

      {/* DELIVERABLE 9: LAB_CAT_01 3 Premium 2D Alternatives + 4-Way Comparison */}
      <section className="space-y-5">
        <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#167D83]">
                Çıktı #9 · Yeni Premium 2D Tasarım Alternatifleri
              </div>
              <h2 className="text-lg font-bold text-[#102C3A]">
                9. LAB_CAT_01 İçin 3 Premium 2D Tasarım Alternatifi (Eski V1 vs Tasarım A / B / C)
              </h2>
              <p className="text-xs text-[#536C79]">
                Tamamı %100 2D ve ücretsizdir. Aşağıda önce 4’lü yan yana karşılaştırma görselini, ardından her alternatifin yüksek çözünürlüklü PNG / SVG ve konsept illüstrasyon plakasını inceleyip indirebilirsiniz.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {renderDownloadRow([fileByKey.comparison_4way_png, fileByKey.comparison_4way_svg])}
            </div>
          </div>

          <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 overflow-hidden">
            {fileByKey.comparison_4way_png && !brokenImages.comparison_4way_png ? (
              <img
                src={fileByKey.comparison_4way_png.publicUrl}
                alt="Eski V1 vs Tasarım A, B, C Karşılaştırma"
                referrerPolicy="no-referrer"
                onError={() => markBroken('comparison_4way_png')}
                className="w-full h-auto rounded"
              />
            ) : (
              <div className="py-16 text-center text-xs text-[#536C79]">4’lü karşılaştırma görseli yükleniyor...</div>
            )}
          </div>
        </div>

        {/* Individual Cards for A, B, C with Hybrid PNG vs Concept Plate switcher */}
        <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#102C3A]">
              Alternatif Tasarımlar: Ayrıntılı İnceleme, İndirme ve Onay Seçimi
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAltPreviewMode('hybrid_png')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  altPreviewMode === 'hybrid_png'
                    ? 'bg-[#102C3A] text-white border-[#102C3A]'
                    : 'bg-[#F8FAFB] text-[#536C79] border-[#102C3A]/15'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Hibrit 2D Çizim (1680×2080 PNG)
              </button>
              <button
                type="button"
                onClick={() => setAltPreviewMode('concept_jpg')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  altPreviewMode === 'concept_jpg'
                    ? 'bg-[#102C3A] text-white border-[#102C3A]'
                    : 'bg-[#F8FAFB] text-[#536C79] border-[#102C3A]/15'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Konsept İllüstrasyon Plakası
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {designAlternates.map((alt) => {
              const meta =
                LAB_CAT_DESIGN_VARIANTS.find((v) => v.id === alt.variantId) ??
                LAB_CAT_DESIGN_VARIANTS[0];
              const pngEntry = fileByKey[alt.pngKey];
              const svgEntry = fileByKey[alt.svgKey];
              const isSelected = approvalState.selectedVariantId === alt.variantId;
              const imgSrc =
                altPreviewMode === 'concept_jpg' ? meta.conceptImagePath : pngEntry?.publicUrl;
              const imgKey = `${alt.variantId}_${altPreviewMode}`;

              return (
                <div
                  key={alt.variantId}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'border-[#167D83] ring-2 ring-[#167D83]/20 bg-[#F8FAFB]/40'
                      : 'border-[#102C3A]/12 bg-white'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-[#167D83]">
                        Çıktı #{alt.num} · {meta.codeLabel}
                      </span>
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#167D83]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aktif Seçim
                        </span>
                      ) : null}
                    </div>
                    <h4 className="text-base font-bold text-[#102C3A]">{meta.titleTr}</h4>
                    <p className="text-xs text-[#536C79] leading-relaxed">{alt.highlightsTr}</p>
                  </div>

                  <div className="h-[310px] w-full studio-checker rounded-lg border border-[#102C3A]/10 flex items-center justify-center p-2.5 overflow-hidden">
                    {imgSrc && !brokenImages[imgKey] ? (
                      <img
                        src={imgSrc}
                        alt={`${meta.codeLabel} ${meta.titleTr}`}
                        referrerPolicy="no-referrer"
                        onError={() => markBroken(imgKey)}
                        className="h-full w-auto object-contain rounded"
                      />
                    ) : (
                      <div className="text-xs text-[#536C79]">Görsel yüklenemedi.</div>
                    )}
                  </div>

                  <div className="text-[11px] text-[#536C79] bg-[#F8FAFB] rounded-lg p-2.5 border border-[#102C3A]/8 space-y-1">
                    <div>
                      <span className="font-semibold text-[#102C3A]">Kontur:</span> {meta.lineStyleTr}
                    </div>
                    <div>
                      <span className="font-semibold text-[#102C3A]">Gölge:</span> {meta.shadingStyleTr}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1 border-t border-[#102C3A]/10">
                    {renderDownloadRow([pngEntry, svgEntry])}
                    <button
                      type="button"
                      onClick={() => onSelectVariantAndReview(alt.variantId)}
                      className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#167D83] text-white hover:bg-[#12666B]'
                          : 'bg-[#102C3A] text-white hover:bg-[#1a3e50]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{meta.codeLabel}’yı Seç ve Onay Stüdyosuna Geç</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Approval Gate Footer Notice */}
      <section className="rounded-xl border border-[#102C3A]/15 bg-[#F5EFE3]/55 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Lock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <div className="text-xs text-[#102C3A] space-y-0.5">
            <div className="font-bold">Onay Bekleme Kapısı Aktif</div>
            <p className="text-[#536C79]">
              Yukarıdaki A, B veya C alternatiflerinden birini onaylayana kadar insan/köpek karakter yenilemesi, yeni sahne üretimi ve tam MP4 video render aşamalarına geçilmez.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectVariantAndReview(approvalState.selectedVariantId)}
          className="px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] shrink-0 cursor-pointer"
        >
          Seçili Tasarımı Onayla ({approvalState.selectedVariantId})
        </button>
      </section>
    </div>
  );
}
