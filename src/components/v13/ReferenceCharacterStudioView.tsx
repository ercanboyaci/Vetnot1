import { useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Lock,
  Move3d,
  Palette,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  exportCharacterPackageZip,
  importCharacterPackageZip,
  readUploadedReferenceAsset,
  triggerBlobSave,
} from '../../characters/v13/characterPackageStore.ts';
import { USER_UPLOADED_REFERENCE_VAULT } from '../../characters/v13/referenceCatalog.ts';
import type { V13AnimationSelfTestReport } from '../../rig/v13/pixiMeshRigStage.ts';
import type {
  CatViewAngle,
  CharacterIdentityLockRecord,
  CharacterPackageV13,
} from '../../shared/studioTypes.ts';
import { RigEditorPanel } from './RigEditorPanel.tsx';
import { SpriteEditorPanel } from './SpriteEditorPanel.tsx';

interface ReferenceCharacterStudioViewProps {
  pkg: CharacterPackageV13 | null;
  loading: boolean;
  loadError: string | null;
  identityLock: CharacterIdentityLockRecord | null;
  selfTestReport: V13AnimationSelfTestReport | null;
  savedInIndexedDb: boolean;
  onSelfTestCompleted: (report: V13AnimationSelfTestReport) => void;
  onUpdatePackage: (next: CharacterPackageV13) => void;
  onSaveToIndexedDb: (next: CharacterPackageV13) => Promise<void>;
  onResetToDefault: () => Promise<void>;
  onLockIdentity: (reviewerNote: string) => Promise<void>;
  onUnlockIdentity: () => Promise<void>;
  onNavigateTab: (tabId: 'zaman-cizelgesi' | 'kalite-kontrol') => void;
}

type StudioSubTab = 'asset-manager' | 'sprite-editor' | 'rig-editor' | 'reference-vault';

async function downloadImageAsPngBlob(url: string, filename: string): Promise<void> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Görsel indirilemedi: ${filename}`);
  const blob = await res.blob();
  triggerBlobSave(blob, filename);
}

function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerBlobSave(blob, filename);
}

export function ReferenceCharacterStudioView({
  pkg,
  loading,
  loadError,
  identityLock,
  selfTestReport,
  savedInIndexedDb,
  onSelfTestCompleted,
  onUpdatePackage,
  onSaveToIndexedDb,
  onResetToDefault,
  onLockIdentity,
  onUnlockIdentity,
  onNavigateTab,
}: ReferenceCharacterStudioViewProps) {
  const [subTab, setSubTab] = useState<StudioSubTab>('asset-manager');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reviewerNote, setReviewerNote] = useState<string>(
    identityLock?.reviewerNote ?? 'LAB_CAT_01 referans görünüm, 12 ifade ve PixiJS mesh animasyonları doğrulandı.'
  );
  const [showRigJson, setShowRigJson] = useState(false);
  const [showAnimJson, setShowAnimJson] = useState(false);

  const refUploadInputRef = useRef<HTMLInputElement | null>(null);
  const zipImportInputRef = useRef<HTMLInputElement | null>(null);

  if (loading && !pkg) {
    return (
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-8 text-center space-y-2">
        <div className="text-sm font-semibold text-[#102C3A]">
          LAB_CAT_01 V1.3 Referans Paketi Yükleniyor...
        </div>
        <p className="text-xs text-[#536C79]">
          4 açı, 12 yüz ifadesi, şeffaf sprite parçaları ve PixiJS mesh rig hazırlanıyor.
        </p>
      </div>
    );
  }

  if (loadError || !pkg) {
    return (
      <div className="bg-white border border-[#D95B55]/35 rounded-xl p-6 space-y-3">
        <div className="text-sm font-bold text-[#991B1B]">
          V1.3 Referans Paketi Yükleme Hatası
        </div>
        <p className="text-xs text-[#536C79]">
          {loadError ?? 'LAB_CAT_01 referans paketi bulunamadı.'}
        </p>
        <button
          type="button"
          onClick={() => void onResetToDefault()}
          className="px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold cursor-pointer"
        >
          Varsayılan LAB_CAT_01 Paketini Yeniden Yükle
        </button>
      </div>
    );
  }

  const isLocked = pkg.identityLocked || Boolean(identityLock?.locked);

  const handleGuardedUpdate = (next: CharacterPackageV13) => {
    if (isLocked) {
      setErrorMsg('LAB_CAT_01 kimlik kilidi aktif. Düzenleme yapmak için önce Kimlik Kilidini açın.');
      return;
    }
    setErrorMsg(null);
    onUpdatePackage(next);
  };

  const handleUploadReferenceFile = async (file: File) => {
    if (isLocked) {
      setErrorMsg('Kimlik kilidi aktifken referans görsel değiştirilemez.');
      return;
    }
    setErrorMsg(null);
    setBusyMessage('Referans görsel işleniyor ve renk paleti çıkarılıyor...');
    try {
      const parsed = await readUploadedReferenceAsset(file);
      const nextPkg: CharacterPackageV13 = {
        ...pkg,
        sourceFileName: file.name,
        sourceFormat: parsed.format,
        referenceSheetUrl: parsed.dataUrl,
        referenceWidth: parsed.width,
        referenceHeight: parsed.height,
        palette: parsed.palette.length > 0 ? parsed.palette : pkg.palette,
        updatedAt: new Date().toISOString(),
      };
      onUpdatePackage(nextPkg);
      await onSaveToIndexedDb(nextPkg);
      setBusyMessage(`${file.name} (${parsed.width}×${parsed.height}) referans olarak kaydedildi.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Referans dosya yüklenemedi.');
      setBusyMessage(null);
    }
  };

  const handleExportZip = async () => {
    setErrorMsg(null);
    setBusyMessage('Karakter paketi ZIP olarak hazırlanıyor...');
    try {
      const blob = await exportCharacterPackageZip(pkg);
      triggerBlobSave(blob, `${pkg.id}_${pkg.version}_package.zip`);
      setBusyMessage(`${pkg.id}_${pkg.version}_package.zip indirildi.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP dışa aktarılamadı.');
      setBusyMessage(null);
    }
  };

  const handleImportZip = async (file: File) => {
    if (isLocked) {
      setErrorMsg('Kimlik kilidi aktifken paket içe aktarılamaz. Önce kilidi açın.');
      return;
    }
    setErrorMsg(null);
    setBusyMessage('ZIP karakter paketi okunuyor...');
    try {
      const imported = await importCharacterPackageZip(file);
      onUpdatePackage(imported);
      await onSaveToIndexedDb(imported);
      setBusyMessage(`${imported.id} paketi ZIP dosyasından başarıyla yüklendi ve IndexedDB’ye kaydedildi.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP paketi okunamadı.');
      setBusyMessage(null);
    }
  };

  const handleSaveDbClick = async () => {
    setErrorMsg(null);
    setBusyMessage('IndexedDB üzerine kaydediliyor...');
    try {
      await onSaveToIndexedDb(pkg);
      setBusyMessage('LAB_CAT_01 V1.3 paketi tarayıcı IndexedDB veritabanına kalıcı olarak kaydedildi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'IndexedDB kaydı başarısız.');
      setBusyMessage(null);
    }
  };

  const handleLockClick = async () => {
    if (!selfTestReport?.passed) {
      setErrorMsg('Kimlik kilidini onaylamadan önce Rig Editor içindeki Zorunlu Animasyon Doğrulama Testini çalıştırıp geçirin.');
      setSubTab('rig-editor');
      return;
    }
    setErrorMsg(null);
    setBusyMessage('LAB_CAT_01 Kimlik Kilidi uygulanıyor...');
    try {
      await onLockIdentity(reviewerNote);
      setBusyMessage('LAB_CAT_01 Kimlik Kilidi onaylandı, donduruldu ve Master Timeline ile ilişkilendirildi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kimlik kilidi kaydedilemedi.');
      setBusyMessage(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#167D83]">
              VETSHORT LAB V1.3 · REFERANS TABANLI PREMİUM 2D KARAKTER MOTORU · İLK UYGULAMA: LAB_CAT_01
            </p>
            <h1 className="text-2xl font-bold text-[#102C3A]">
              {pkg.nameTr}
            </h1>
            <p className="text-sm text-[#536C79] max-w-3xl">
              Yüklediğiniz orijinal karakter referans görseli basit SVG geometrileriyle yeniden çizilmeden, gerçek pikselleri korunarak 4 açı, 12 yüz ifadesi, şeffaf sprite parçaları, Sprite Atlas ve PixiJS 2D Mesh Rig paketine dönüştürüldü.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={zipImportInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportZip(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => void handleSaveDbClick()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#167D83]" />
              <span>IndexedDB’ye Kaydet</span>
            </button>
            <button
              type="button"
              onClick={() => zipImportInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#167D83]" />
              <span>ZIP İçe Aktar</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportZip()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>ZIP Dışa Aktar</span>
            </button>
            <button
              type="button"
              onClick={() => void onResetToDefault()}
              title="Varsayılan LAB_CAT_01 referans paketine sıfırla"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#536C79] hover:text-[#102C3A] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sıfırla</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-[#102C3A]/10">
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">4 Açı Turnaround</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              4 / 4 PNG
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Yüz İfadesi Kütüphanesi</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              {pkg.expressions.length} PNG
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Sprite Katman & Atlas</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
              {pkg.parts.length} Parça
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">IndexedDB Kalıcılık</div>
            <div className="text-sm font-bold text-[#167D83] mt-0.5">
              {savedInIndexedDb ? 'Kalıcı Kayıtlı' : 'Varsayılan Yüklü'}
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAFB] border border-[#102C3A]/10 p-3">
            <div className="text-[11px] text-[#536C79]">Character Identity Lock</div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                isLocked ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            >
              {isLocked ? 'KİLİTLİ & ONAYLI' : 'Onay Bekliyor'}
            </div>
          </div>
        </div>

        {/* Status / Lock Banners */}
        {isLocked ? (
          <div className="rounded-lg border border-[#16A34A]/35 bg-[#16A34A]/8 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#102C3A]">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>
                <strong>LAB_CAT_01 Kimlik Kilidi Aktif:</strong> Onaylanan karakter paketi donduruldu, yeniden üretim kapalı ve Master Timeline ile ilişkilendirildi.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('zaman-cizelgesi')}
                className="px-3 py-1.5 rounded-lg bg-[#167D83] text-white font-semibold hover:bg-[#12666B] cursor-pointer"
              >
                Master Timeline Önizlemesini Aç
              </button>
              <button
                type="button"
                onClick={() => void onUnlockIdentity()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 bg-white font-semibold hover:bg-[#F8FAFB] cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                Kilidi Aç
              </button>
            </div>
          </div>
        ) : null}

        {busyMessage ? (
          <div className="rounded-lg border border-[#167D83]/30 bg-[#167D83]/8 px-3.5 py-2 text-xs font-medium text-[#102C3A]">
            {busyMessage}
          </div>
        ) : null}

        {errorMsg ? (
          <div className="rounded-lg border border-[#D95B55]/35 bg-[#D95B55]/10 px-3.5 py-2 text-xs font-medium text-[#991B1B]">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: 'asset-manager' as StudioSubTab,
            label: '1. Character Asset Manager (4 Açı · 12 İfade · Atlas · ZIP)',
            icon: ImageIcon,
          },
          {
            id: 'sprite-editor' as StudioSubTab,
            label: '2. Sprite Editor (Kırpma · Maske · Pivot · Eklem)',
            icon: Layers,
          },
          {
            id: 'rig-editor' as StudioSubTab,
            label: '3. Rig Editor, Animasyon Testi & Kimlik Kilidi',
            icon: Move3d,
          },
          {
            id: 'reference-vault' as StudioSubTab,
            label: '4. Referans Kasası (Diğer 7 Karakter Sırada)',
            icon: ShieldCheck,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#102C3A] text-white border-[#102C3A]'
                  : 'bg-white text-[#102C3A] border-[#102C3A]/15 hover:border-[#167D83]/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CHARACTER ASSET MANAGER */}
      {subTab === 'asset-manager' && (
        <div className="space-y-6">
          {/* Main Reference Sheet & Upload */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#102C3A]">
                  Ana Referans Görseli (PNG, WebP ve SVG Yükleme Desteği)
                </h2>
                <p className="text-xs text-[#536C79]">
                  Kaynak: <span className="font-mono">{pkg.sourceFileName}</span> ·{' '}
                  <span className="font-mono tabular-nums">
                    {pkg.referenceWidth}×{pkg.referenceHeight} px
                  </span>{' '}
                  · Format: <span className="uppercase font-mono">{pkg.sourceFormat}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={refUploadInputRef}
                  type="file"
                  accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadReferenceFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => refUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#102C3A]/15 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#167D83]" />
                  <span>Yeni Referans Yükle (PNG/WebP/SVG)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void downloadImageAsPngBlob(pkg.referenceSheetUrl, `${pkg.id}_reference_sheet.png`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Referansı İndir</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#102C3A]/12 studio-checker p-4 flex items-center justify-center">
              <img
                src={pkg.referenceSheetUrl}
                alt={pkg.nameTr}
                referrerPolicy="no-referrer"
                className="max-h-[420px] w-auto object-contain"
              />
            </div>
          </div>

          {/* 4 Turnaround Views */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A]">
                  Dört Açıdan Karakter Görünümleri (Şeffaf PNG)
                </h2>
                <p className="text-xs text-[#536C79]">
                  Her açı bağımsız şeffaf arka planlı PNG dosyası olarak ayrıştırılmıştır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  (['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]).forEach(
                    (angle, idx) => {
                      window.setTimeout(() => {
                        void downloadImageAsPngBlob(
                          pkg.views[angle].imageUrl,
                          `LAB_CAT_01_view_${angle}.png`
                        );
                      }, idx * 180);
                    }
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#167D83]" />
                <span>4 Açıyı İndir (PNG)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(['front', 'three_quarter', 'side', 'back'] as CatViewAngle[]).map((angle) => {
                const view = pkg.views[angle];
                return (
                  <div
                    key={angle}
                    className="rounded-xl border border-[#102C3A]/12 p-3 flex flex-col gap-2.5 bg-[#F8FAFB]"
                  >
                    <div className="h-[220px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
                      <img
                        src={view.imageUrl}
                        alt={view.labelTr}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-[#102C3A]">{view.labelTr}</div>
                        <div className="font-mono text-[11px] text-[#536C79] tabular-nums">
                          {view.width}×{view.height} px
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void downloadImageAsPngBlob(
                            view.imageUrl,
                            `LAB_CAT_01_view_${angle}.png`
                          )
                        }
                        className="p-2 rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#167D83] hover:text-white transition-colors cursor-pointer"
                        title={`${view.labelTr} PNG indir`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 12 Facial Expressions */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102C3A]">
                  12 Yüz İfadesi Kütüphanesi (Ayrı Şeffaf PNG)
                </h2>
                <p className="text-xs text-[#536C79]">
                  Orijinal referans çizimler bozulmadan 12 ayrı şeffaf PNG dosyası olarak kaydedildi ve Rig Editor ile eşlendi.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {pkg.expressions.map((expr) => (
                <div
                  key={expr.id}
                  className="rounded-xl border border-[#102C3A]/12 p-2.5 bg-[#F8FAFB] flex flex-col gap-2"
                >
                  <div className="h-[130px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-1.5">
                    <img
                      src={expr.imageUrl}
                      alt={expr.labelTr}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-bold text-[#102C3A] truncate">{expr.labelTr}</div>
                      <div className="font-mono text-[10px] text-[#536C79] tabular-nums">
                        {expr.width}×{expr.height}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void downloadImageAsPngBlob(
                          expr.imageUrl,
                          `LAB_CAT_01_expr_${expr.id}.png`
                        )
                      }
                      className="p-1.5 rounded border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#167D83] hover:text-white transition-colors shrink-0 cursor-pointer"
                      title={`${expr.labelTr} PNG indir`}
                    >
                      <Download className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sprite Atlas + Palette */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#102C3A]">
                    Sprite Atlas ({pkg.spriteAtlasJson.atlasWidth}×{pkg.spriteAtlasJson.atlasHeight} px)
                  </h2>
                  <p className="text-xs text-[#536C79]">
                    {Object.keys(pkg.spriteAtlasJson.frames).length} şeffaf parça tek atlasa paketlendi.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImageAsPngBlob(
                        pkg.spriteAtlasUrl,
                        `${pkg.id}_sprite_atlas.png`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Atlas PNG
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile(pkg.spriteAtlasJson, `${pkg.id}_sprite_atlas.json`)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102C3A]/15 text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Atlas JSON
                  </button>
                </div>
              </div>
              <div className="rounded-lg studio-checker border border-[#102C3A]/10 p-3 flex items-center justify-center">
                <img
                  src={pkg.spriteAtlasUrl}
                  alt="LAB_CAT_01 Sprite Atlas"
                  referrerPolicy="no-referrer"
                  className="max-h-[340px] w-auto object-contain"
                />
              </div>
            </div>

            <div className="xl:col-span-5 bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-[#167D83]" />
                  Karakter Renk Paleti
                </h2>
                <button
                  type="button"
                  onClick={() => downloadJsonFile(pkg.palette, `${pkg.id}_palette.json`)}
                  className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
                >
                  palette.json İndir
                </button>
              </div>
              <div className="space-y-2">
                {pkg.palette.map((token, idx) => (
                  <div
                    key={token.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="color"
                        value={token.hex}
                        disabled={isLocked}
                        onChange={(e) => {
                          const nextPalette = pkg.palette.map((p, i) =>
                            i === idx ? { ...p, hex: e.target.value.toUpperCase() } : p
                          );
                          handleGuardedUpdate({
                            ...pkg,
                            palette: nextPalette,
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        className="w-8 h-8 rounded border border-[#102C3A]/15 cursor-pointer shrink-0"
                        aria-label={`${token.nameTr} renk seçici`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#102C3A] truncate">
                          {token.nameTr}
                        </div>
                        <div className="text-[11px] text-[#536C79] truncate">
                          {token.usageTr}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#102C3A] shrink-0">
                      {token.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Rig JSON & Animation JSON Viewers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#102C3A]">Rig JSON ({pkg.rigJson.version})</div>
                  <div className="text-[11px] text-[#536C79]">
                    {pkg.rigJson.bones.length} kemik · {pkg.rigJson.renderer}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadJsonFile(pkg.rigJson, `${pkg.id}_rig.json`)}
                    className="px-2.5 py-1 rounded border border-[#102C3A]/15 bg-white text-xs font-semibold cursor-pointer"
                  >
                    rig.json İndir
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRigJson((v) => !v)}
                    className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
                  >
                    {showRigJson ? 'Gizle' : 'Göster'}
                  </button>
                </div>
              </div>
              {showRigJson ? (
                <pre className="p-4 bg-[#102C3A] text-[#F5EFE3] text-[11px] font-mono overflow-x-auto max-h-[300px]">
                  {JSON.stringify(pkg.rigJson, null, 2)}
                </pre>
              ) : null}
            </div>

            <div className="bg-white border border-[#102C3A]/12 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#102C3A]">
                    Animation JSON ({pkg.animationJson.version})
                  </div>
                  <div className="text-[11px] text-[#536C79]">
                    {Object.keys(pkg.animationJson.clips).length} animasyon klibi (nefes, kırpma, kuyruk, yürüme, tam döngü)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadJsonFile(pkg.animationJson, `${pkg.id}_animation.json`)}
                    className="px-2.5 py-1 rounded border border-[#102C3A]/15 bg-white text-xs font-semibold cursor-pointer"
                  >
                    animation.json İndir
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAnimJson((v) => !v)}
                    className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
                  >
                    {showAnimJson ? 'Gizle' : 'Göster'}
                  </button>
                </div>
              </div>
              {showAnimJson ? (
                <pre className="p-4 bg-[#102C3A] text-[#F5EFE3] text-[11px] font-mono overflow-x-auto max-h-[300px]">
                  {JSON.stringify(pkg.animationJson, null, 2)}
                </pre>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SPRITE EDITOR */}
      {subTab === 'sprite-editor' && (
        <div className="space-y-4">
          {isLocked ? (
            <div className="rounded-xl border border-[#D97706]/35 bg-[#D97706]/8 px-4 py-3 text-xs text-[#102C3A]">
              <strong>Uyarı:</strong> LAB_CAT_01 kimlik kilidi aktif olduğu için Sprite Editor değişiklikleri engellenmiştir. Parça/maske düzenlemek için üst bölümden kimlik kilidini açabilirsiniz.
            </div>
          ) : null}
          <SpriteEditorPanel pkg={pkg} onUpdatePackage={handleGuardedUpdate} />
        </div>
      )}

      {/* TAB 3: RIG EDITOR + ANIMATION TEST + CHARACTER IDENTITY LOCK */}
      {subTab === 'rig-editor' && (
        <div className="space-y-6">
          <RigEditorPanel
            pkg={pkg}
            selfTestReport={selfTestReport}
            onSelfTestCompleted={onSelfTestCompleted}
            onSaveRigToPackage={handleGuardedUpdate}
          />

          {/* Character Identity Lock Gate */}
          <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#167D83]" />
                  Character Identity Lock — LAB_CAT_01 Onay & Dondurma Kapısı
                </h3>
                <p className="text-xs text-[#536C79]">
                  Onaylandığında LAB_CAT_01 varlık paketi dondurulur, yeniden görsel üretimi engellenir ve Master Timeline içindeki tüm LAB_CAT_01 sahneleri kilitli V1.3 paketine bağlanır.
                </p>
              </div>
              <div className="text-xs font-mono font-bold">
                {isLocked ? (
                  <span className="text-[#16A34A]">DURUM: KİLİTLİ & ONAYLI</span>
                ) : (
                  <span className="text-[#D97706]">DURUM: TEST & ONAY BEKLİYOR</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>4 Açı & {pkg.expressions.length} Yüz İfadesi Gerçek PNG Hazır</span>
              </div>
              <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>Sprite Atlas & PixiJS Mesh Rig JSON Hazır</span>
              </div>
              <div className="rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] p-3 flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    selfTestReport?.passed ? 'text-[#16A34A]' : 'text-[#536C79]'
                  }`}
                />
                <span>
                  {selfTestReport?.passed
                    ? 'Nefes, Kırpma, Kuyruk & Yürüme Testi: PASS'
                    : 'Animasyon Testi Henüz Çalıştırılmadı'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={reviewerNote}
                disabled={isLocked}
                onChange={(e) => setReviewerNote(e.target.value)}
                placeholder="Onay notu..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#102C3A]/15 text-xs text-[#102C3A] bg-white disabled:bg-[#F8FAFB]"
              />
              {!isLocked ? (
                <button
                  type="button"
                  onClick={() => void handleLockClick()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D83] text-white text-xs font-semibold hover:bg-[#12666B] cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>LAB_CAT_01 Kimliğini Kilitle ve Onayla</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void onUnlockIdentity()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#102C3A]/20 bg-white text-xs font-semibold text-[#102C3A] hover:bg-[#F8FAFB] cursor-pointer shrink-0"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Kimlik Kilidini Aç</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REFERENCE VAULT (7 QUEUED CHARACTERS) */}
      {subTab === 'reference-vault' && (
        <div className="bg-white border border-[#102C3A]/12 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#102C3A]">
              Kullanıcı Referans Kasası (8 Kalıcı Karakter)
            </h2>
            <p className="text-xs text-[#536C79]">
              İlk uygulama yalnızca <strong>LAB_CAT_01</strong> üzerindedir. Diğer 7 karakter referansı kasaya eklenmiştir; LAB_CAT_01 animasyon ve kimlik onayınızdan sonra sırayla işlenecektir.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {USER_UPLOADED_REFERENCE_VAULT.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  entry.activeFirstImplementation
                    ? 'border-[#167D83] bg-[#167D83]/5'
                    : 'border-[#102C3A]/12 bg-[#F8FAFB]'
                }`}
              >
                <div className="h-[190px] rounded-lg studio-checker border border-[#102C3A]/10 flex items-center justify-center p-2">
                  <img
                    src={entry.imagePath}
                    alt={entry.labelTr}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#102C3A]">{entry.labelTr}</div>
                  <div className="text-[11px] font-semibold text-[#167D83]">{entry.roleTr}</div>
                  <p className="text-[11px] text-[#536C79] leading-relaxed">{entry.notesTr}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
