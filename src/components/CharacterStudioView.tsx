import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Grid2x2,
  Layers,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  CHARACTER_LIBRARY_META,
  PERSISTENT_CHARACTER_IDS,
  generateLibraryCharacterSvg,
} from '../characters/characterLibrary.ts';
import {
  CAT_VIEW_LABELS,
  EXPRESSION_LIBRARY,
  VETSHORT_PALETTE,
  generateLabCatSvg,
} from '../characters/labCat01.ts';
import type {
  CatViewAngle,
  CharacterAssetRecord,
  CharacterId,
  FacialExpressionId,
} from '../shared/studioTypes.ts';
import { PixiCatStage } from './PixiCatStage.tsx';
import { SvgAssetView } from './SvgAssetView.tsx';

interface CharacterStudioViewProps {
  assetRecord: CharacterAssetRecord;
  savedInDb: boolean;
  onSaveToDb: () => Promise<void>;
  onDownloadSvg: (view: CatViewAngle, expression: FacialExpressionId) => void;
  onDownloadAllTurnaround: () => void;
  onDownloadJsonBundle: () => void;
  onNavigateTab: (tabId: string) => void;
}

const VIEW_ORDER: CatViewAngle[] = ['front', 'three_quarter', 'side', 'back'];

export function CharacterStudioView({
  assetRecord,
  savedInDb,
  onSaveToDb,
  onDownloadSvg,
  onDownloadAllTurnaround,
  onDownloadJsonBundle,
  onNavigateTab,
}: CharacterStudioViewProps) {
  const [selectedCharId, setSelectedCharId] = useState<CharacterId>('LAB_CAT_01');
  const [activeView, setActiveView] = useState<CatViewAngle>('front');
  const [activeExpr, setActiveExpr] = useState<FacialExpressionId>('neutral');
  const [showCelShading, setShowCelShading] = useState(true);
  const [showOutlines, setShowOutlines] = useState(true);
  const [showRigGuides, setShowRigGuides] = useState(false);
  const [renderEngine, setRenderEngine] = useState<'svg' | 'pixi'>('svg');
  const [pixiBreath, setPixiBreath] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const selectedMeta = CHARACTER_LIBRARY_META[selectedCharId];

  const activeSvg = useMemo(
    () =>
      selectedCharId === 'LAB_CAT_01'
        ? generateLabCatSvg({
            view: activeView,
            expression: activeExpr,
            showCelShading,
            showOutlines,
            showRigGuides,
          })
        : generateLibraryCharacterSvg(selectedCharId, {
            expression: activeExpr,
          }),
    [selectedCharId, activeView, activeExpr, showCelShading, showOutlines, showRigGuides]
  );

  const activeExprMeta = useMemo(
    () => EXPRESSION_LIBRARY.find((e) => e.id === activeExpr) ?? EXPRESSION_LIBRARY[0],
    [activeExpr]
  );

  const turnaroundSvgs = useMemo(
    () =>
      VIEW_ORDER.map((view) => ({
        view,
        meta: CAT_VIEW_LABELS[view],
        svg: generateLabCatSvg({
          view,
          expression: activeExpr,
          showCelShading,
          showOutlines,
          showRigGuides,
        }),
      })),
    [activeExpr, showCelShading, showOutlines, showRigGuides]
  );

  const expressionSheet = useMemo(
    () =>
      EXPRESSION_LIBRARY.map((expr) => ({
        expr,
        svg: generateLabCatSvg({
          view: activeView === 'back' ? 'front' : activeView,
          expression: expr.id,
          showCelShading,
          showOutlines,
          showRigGuides: false,
        }),
      })),
    [activeView, showCelShading, showOutlines]
  );

  const handleSave = async () => {
    setSaving(true);
    setSaveFeedback(null);
    try {
      await onSaveToDb();
      setSaveFeedback('IndexedDB varlık deposuna kaydedildi.');
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Kayıt başarısız.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Persistent 6-Character Library Switcher */}
      <section className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#102C3A]">
              Premium 2D Karakter Kütüphanesi (6 Kalıcı Karakter Kimliği · Sıfır Stickman)
            </h2>
            <p className="text-xs text-[#536C79]">
              Kedi ve köpekler ayrı rig mimarisine sahiptir; Scene Director ve Master Timeline bu kalıcı ID’lere doğrudan bağlanır.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('storyboard')}
            className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
          >
            Sahnelerde Kullan (Scene Director)
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PERSISTENT_CHARACTER_IDS.map((cid) => {
            const meta = CHARACTER_LIBRARY_META[cid];
            const isActive = cid === selectedCharId;
            return (
              <button
                key={cid}
                type="button"
                onClick={() => setSelectedCharId(cid)}
                className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
                  isActive
                    ? 'border-[#167D83] bg-[#167D83]/10'
                    : 'border-[#102C3A]/10 bg-[#F8FAFB] hover:border-[#102C3A]/25'
                }`}
              >
                <div className="h-[72px] w-full rounded bg-white border border-[#102C3A]/8 flex items-center justify-center p-1 overflow-hidden">
                  <SvgAssetView
                    svgContent={generateLibraryCharacterSvg(cid, { expression: 'happy' })}
                    alt={meta.nameTr}
                    className="h-full w-auto"
                  />
                </div>
                <div className="text-[11px] font-mono font-bold text-[#167D83] truncate">
                  {meta.id}
                </div>
                <div className="text-[11px] font-semibold text-[#102C3A] truncate">
                  {meta.nameTr}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Header summary strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Kalıcı Kimlik: {selectedMeta.id} · Rig: {selectedMeta.rigType} · Onay Durumu:{' '}
            {selectedCharId === 'LAB_CAT_01'
              ? assetRecord.approved
                ? 'Onaylandı'
                : 'Kullanıcı Onayı Bekliyor'
              : 'Kütüphane Bağlantısı Hazır'}
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#102C3A]">
            {selectedMeta.nameTr} ({selectedMeta.id})
          </h1>
          <p className="text-sm text-[#536C79] max-w-2xl">
            {selectedMeta.roleTr}. {selectedMeta.anatomyNotesTr}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedInDb ? <Check className="w-3.5 h-3.5 text-[#167D83]" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Kaydediliyor...' : savedInDb ? 'IndexedDB Güncelle' : 'IndexedDB’ye Kaydet'}
          </button>
          <button
            type="button"
            onClick={onDownloadAllTurnaround}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            4 Açı SVG İndir
          </button>
          <button
            type="button"
            onClick={onDownloadJsonBundle}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSON Varlık Paketi
          </button>
        </div>
      </div>

      {saveFeedback ? (
        <div className="text-xs font-medium text-[#167D83] border border-[#167D83]/25 bg-[#167D83]/5 px-4 py-2.5 rounded-lg">
          {saveFeedback}
        </div>
      ) : null}

      {/* Main Interactive Character Inspector */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Center Viewport */}
        <div className="xl:col-span-7 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F7] rounded-lg">
              {VIEW_ORDER.map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setActiveView(view)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === view
                      ? 'bg-white text-[#102C3A] shadow-xs'
                      : 'text-[#536C79] hover:text-[#102C3A]'
                  }`}
                >
                  {CAT_VIEW_LABELS[view].labelTr}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F1F5F7] rounded-lg">
              <button
                type="button"
                onClick={() => setRenderEngine('svg')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  renderEngine === 'svg'
                    ? 'bg-white text-[#102C3A] shadow-xs'
                    : 'text-[#536C79] hover:text-[#102C3A]'
                }`}
              >
                Vektör SVG
              </button>
              <button
                type="button"
                onClick={() => setRenderEngine('pixi')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  renderEngine === 'pixi'
                    ? 'bg-white text-[#102C3A] shadow-xs'
                    : 'text-[#536C79] hover:text-[#102C3A]'
                }`}
              >
                PixiJS WebGL2
              </button>
            </div>
          </div>

          {/* Stage */}
          {renderEngine === 'svg' ? (
            <div className="relative h-[440px] w-full rounded-lg border border-[#102C3A]/10 studio-checker flex items-center justify-center p-4 overflow-hidden">
              <SvgAssetView
                svgContent={activeSvg}
                alt={`${selectedMeta.id} ${selectedCharId === 'LAB_CAT_01' ? CAT_VIEW_LABELS[activeView].labelTr : 'Ön Görünüm'} - ${activeExprMeta.labelTr}`}
                className="h-full max-h-[410px] w-auto"
              />
            </div>
          ) : (
            <div className="py-1">
              <PixiCatStage svgContent={activeSvg} animateBreath={pixiBreath} />
            </div>
          )}

          {/* Layer & Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#102C3A]/10">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#102C3A]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCelShading}
                  onChange={(e) => setShowCelShading(e.target.checked)}
                  className="accent-[#167D83]"
                />
                Cel-Shading
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOutlines}
                  onChange={(e) => setShowOutlines(e.target.checked)}
                  className="accent-[#167D83]"
                />
                Lacivert Kontur
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showRigGuides}
                  onChange={(e) => setShowRigGuides(e.target.checked)}
                  className="accent-[#167D83]"
                />
                Eklem Referans Noktaları
              </label>
              {renderEngine === 'pixi' ? (
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pixiBreath}
                    onChange={(e) => setPixiBreath(e.target.checked)}
                    className="accent-[#167D83]"
                  />
                  WebGL2 Solunum Testi
                </label>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => onDownloadSvg(activeView, activeExpr)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#167D83]/30 text-[#167D83] hover:bg-[#167D83]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Bu Görünümü SVG İndir
            </button>
          </div>
        </div>

        {/* Right Specification & Expression Selector */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#102C3A]">
                Yüz İfadesi Denetleyicisi (12 İfade)
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#536C79]">
                Aktif: {activeExprMeta.labelTr}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {EXPRESSION_LIBRARY.map((expr) => (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => setActiveExpr(expr.id)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate cursor-pointer ${
                    activeExpr === expr.id
                      ? 'border-[#167D83] bg-[#167D83]/10 text-[#102C3A]'
                      : 'border-[#102C3A]/10 bg-white text-[#536C79] hover:text-[#102C3A] hover:border-[#102C3A]/25'
                  }`}
                >
                  {expr.labelTr}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-[#102C3A]/10 space-y-2 text-xs">
              <p className="text-[#102C3A] font-medium">
                Klinik ve Anatomik Not: {activeExprMeta.clinicalNoteTr}
              </p>
              <div className="grid grid-cols-3 gap-2 text-[#536C79] font-mono tabular-nums pt-1">
                <div>Kulak Eğimi: {activeExprMeta.earTiltDeg}°</div>
                <div>Pupil Çapı: ×{activeExprMeta.pupilScale.toFixed(2)}</div>
                <div>Kaş Açısı: {activeExprMeta.browAngleDeg}°</div>
              </div>
            </div>
          </div>

          {/* Anatomical Proportions */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#102C3A]">
              Anatomik Oran Standardı (Model Sayfası)
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#102C3A]/8">
                <dt className="text-[#536C79]">Kafa / Gövde Oranı</dt>
                <dd className="font-mono tabular-nums text-[#102C3A] text-right">
                  {assetRecord.proportions.headToBodyRatio}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#102C3A]/8">
                <dt className="text-[#536C79]">Kulak Yüksekliği</dt>
                <dd className="font-mono tabular-nums text-[#102C3A] text-right">
                  {assetRecord.proportions.earHeightRatio}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#102C3A]/8">
                <dt className="text-[#536C79]">Kuyruk Uzunluğu</dt>
                <dd className="font-mono tabular-nums text-[#102C3A] text-right">
                  {assetRecord.proportions.tailLengthRatio}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-[#536C79]">Sabit Tuval ViewBox</dt>
                <dd className="font-mono tabular-nums text-[#102C3A] text-right">
                  {assetRecord.proportions.canvasViewBox}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 4-View Turnaround Sheet */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#102C3A] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#167D83]" />
              4 Açı Turnaround Model Sayfası ({activeExprMeta.labelTr})
            </h2>
            <p className="text-xs text-[#536C79]">
              Tüm görünümler aynı kafatası yüksekliği, omuz çizgisi ve zemin tabanı (y=476) üzerinde hizalanmıştır.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('kalite-kontrol')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#167D83]" />
            Görsel Kalite Kontrol ve Onay Ekranına Git
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {turnaroundSvgs.map(({ view, meta, svg }) => (
            <div
              key={view}
              className="bg-white border border-[#102C3A]/10 rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#102C3A]">{meta.labelTr}</span>
                <span className="font-mono tabular-nums text-[#536C79]">
                  {(assetRecord.svgByteSizes[view] / 1024).toFixed(1)} KB
                </span>
              </div>
              <div className="h-[260px] rounded-lg border border-[#102C3A]/8 studio-checker flex items-center justify-center p-2">
                <SvgAssetView
                  svgContent={svg}
                  alt={`LAB_CAT_01 ${meta.labelTr}`}
                  className="h-full max-h-[244px] w-auto"
                />
              </div>
              <p className="text-xs text-[#536C79] leading-relaxed min-h-[36px]">
                {meta.descTr}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-[#102C3A]/8">
                <button
                  type="button"
                  onClick={() => setActiveView(view)}
                  className="text-xs font-medium text-[#167D83] hover:underline cursor-pointer"
                >
                  Sahnede İncele
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadSvg(view, activeExpr)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#102C3A] hover:text-[#167D83] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  SVG İndir
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 12 Expressions Contact Sheet */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#102C3A] flex items-center gap-2">
            <Grid2x2 className="w-4 h-4 text-[#167D83]" />
            Yüz İfadeleri Kütüphanesi (12 İfade — Minimum 8 Hedefinin Üzerinde)
          </h2>
          <p className="text-xs text-[#536C79]">
            İfadeler arası geçişte kafa oranları ve karakter kimliği sabit tutulur; yalnızca göz kapakları,
            pupil, kaş, kulak eğimi, ağız ve bıyıklar kontrol edilir.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
          {expressionSheet.map(({ expr, svg }) => {
            const isSelected = expr.id === activeExpr;
            return (
              <div
                key={expr.id}
                className={`bg-white rounded-xl border p-3 flex flex-col gap-2 transition-colors ${
                  isSelected ? 'border-[#167D83] ring-1 ring-[#167D83]/25' : 'border-[#102C3A]/10'
                }`}
              >
                <div className="h-[168px] rounded-lg border border-[#102C3A]/8 studio-checker flex items-center justify-center p-1 overflow-hidden">
                  <SvgAssetView
                    svgContent={svg}
                    alt={`LAB_CAT_01 ${expr.labelTr}`}
                    className="h-full w-auto"
                  />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveExpr(expr.id)}
                    className="text-xs font-semibold text-[#102C3A] hover:text-[#167D83] text-left truncate cursor-pointer"
                  >
                    {expr.labelTr}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadSvg(activeView === 'back' ? 'front' : activeView, expr.id)}
                    title={`${expr.labelTr} SVG İndir`}
                    className="p-1 text-[#536C79] hover:text-[#167D83] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-[#536C79] leading-snug line-clamp-2">
                  {expr.clinicalNoteTr}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Fixed Color Palette */}
      <section className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#102C3A] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#167D83]" />
            Sabit Görsel Kimlik Renk Paleti (8 Onaylı Token)
          </h2>
          <span className="text-xs text-[#536C79]">
            Tüm sahnelerde %100 palet tutarlılığı
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {VETSHORT_PALETTE.map((token) => (
            <div
              key={token.id}
              className="flex items-start gap-3 p-3 rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB]"
            >
              <div
                className="w-9 h-9 rounded-md border border-[#102C3A]/20 shrink-0"
                style={{ backgroundColor: token.hex }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#102C3A] truncate">
                  {token.nameTr}
                </div>
                <div className="text-xs font-mono tabular-nums text-[#167D83]">
                  {token.hex}
                </div>
                <p className="text-[11px] text-[#536C79] mt-0.5 leading-snug">
                  {token.usageTr}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
