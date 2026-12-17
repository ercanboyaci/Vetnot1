import { useRef, useState } from 'react';
import { Download, FileCode2, Upload } from 'lucide-react';
import {
  CAT_VIEW_LABELS,
  EXPRESSION_LIBRARY,
  generateLabCatSvg,
} from '../characters/labCat01.ts';
import type {
  CatViewAngle,
  CharacterAssetRecord,
  FacialExpressionId,
} from '../shared/studioTypes.ts';
import { SvgAssetView } from './SvgAssetView.tsx';

interface AssetLibraryViewProps {
  assetRecord: CharacterAssetRecord;
  savedInDb: boolean;
  onDownloadSvg: (view: CatViewAngle, expression: FacialExpressionId) => void;
  onDownloadAllTurnaround: () => void;
  onDownloadJsonBundle: () => void;
  onImportJsonBundle: (jsonText: string) => Promise<void>;
}

const VIEWS: CatViewAngle[] = ['front', 'three_quarter', 'side', 'back'];

export function AssetLibraryView({
  assetRecord,
  savedInDb,
  onDownloadSvg,
  onDownloadAllTurnaround,
  onDownloadJsonBundle,
  onImportJsonBundle,
}: AssetLibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [selectedExpr, setSelectedExpr] = useState<FacialExpressionId>('neutral');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImportJsonBundle(text);
      setImportStatus(`"${file.name}" içe aktarıldı ve doğrulandı.`);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Dosya içe aktarılamadı.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Kalıcı Varlık Deposu · IndexedDB Durumu: {savedInDb ? 'Kayıtlı' : 'Oturum Belleğinde'}
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            İndirilebilir SVG ve Karakter Varlık Kütüphanesi
          </h1>
          <p className="text-sm text-[#536C79]">
            LAB_CAT_01 karakterinin 4 ana görünümünü ve 12 yüz ifadesi varyantını bağımsız SVG dosyaları veya JSON varlık paketi olarak indirin ve içe aktarın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            JSON Varlık İçe Aktar
          </button>
          <button
            type="button"
            onClick={onDownloadJsonBundle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Tam JSON Dışa Aktar
          </button>
          <button
            type="button"
            onClick={onDownloadAllTurnaround}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Tüm 4 Açı SVG İndir
          </button>
        </div>
      </div>

      {importStatus ? (
        <div className="px-4 py-2.5 rounded-lg border border-[#167D83]/25 bg-[#167D83]/8 text-xs font-medium text-[#102C3A]">
          {importStatus}
        </div>
      ) : null}

      {/* Expression selector for bulk SVG export */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-[#102C3A]">
          Dışa Aktarım Yüz İfadesi Seçimi:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EXPRESSION_LIBRARY.map((expr) => (
            <button
              key={expr.id}
              type="button"
              onClick={() => setSelectedExpr(expr.id)}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                selectedExpr === expr.id
                  ? 'border-[#167D83] bg-[#167D83]/10 text-[#102C3A] font-semibold'
                  : 'border-[#102C3A]/10 text-[#536C79] hover:text-[#102C3A]'
              }`}
            >
              {expr.labelTr}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Files Table */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {VIEWS.map((view) => {
          const svg = generateLabCatSvg({ view, expression: selectedExpr });
          const byteLen = new TextEncoder().encode(svg).length;
          const filename = `LAB_CAT_01_${view}_${selectedExpr}.svg`;
          return (
            <div
              key={view}
              className="bg-white border border-[#102C3A]/10 rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="h-[210px] rounded-lg border border-[#102C3A]/8 studio-checker flex items-center justify-center p-2">
                <SvgAssetView svgContent={svg} alt={filename} className="h-full w-auto" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#102C3A]">
                  {CAT_VIEW_LABELS[view].labelTr}
                </div>
                <div className="text-[11px] font-mono text-[#536C79] truncate">
                  {filename} · {(byteLen / 1024).toFixed(1)} KB
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDownloadSvg(view, selectedExpr)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#102C3A] text-white hover:bg-[#167D83] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                SVG Dosyasını İndir
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
