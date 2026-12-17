import { useState } from 'react';
import { Lock, Plus } from 'lucide-react';

interface RoadmapPlaceholderViewProps {
  titleTr: string;
  phaseLabelTr: string;
  descriptionTr: string;
  requirementsTr: string[];
  isPerformanceAnalytics?: boolean;
  onGoToPhase1: () => void;
}

interface ManualAnalyticsRow {
  id: string;
  title: string;
  views: number;
  retentionPct: number;
  likes: number;
  date: string;
}

export function RoadmapPlaceholderView({
  titleTr,
  phaseLabelTr,
  descriptionTr,
  requirementsTr,
  isPerformanceAnalytics = false,
  onGoToPhase1,
}: RoadmapPlaceholderViewProps) {
  const [rows, setRows] = useState<ManualAnalyticsRow[]>([]);
  const [title, setTitle] = useState('');
  const [views, setViews] = useState('');
  const [retention, setRetention] = useState('');
  const [likes, setLikes] = useState('');

  if (isPerformanceAnalytics) {
    const handleAdd = (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim()) return;
      setRows((prev) => [
        {
          id: `perf_${Date.now()}`,
          title: title.trim(),
          views: Number(views) || 0,
          retentionPct: Number(retention) || 0,
          likes: Number(likes) || 0,
          date: new Date().toLocaleDateString('tr-TR'),
        },
        ...prev,
      ]);
      setTitle('');
      setViews('');
      setRetention('');
      setLikes('');
    };

    return (
      <div className="space-y-6">
        <div className="pb-5 border-b border-[#102C3A]/10 space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Gerçek YouTube API Bağlantısı Yok · Manuel Veri Girişi Modu
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">Performans Analizi</h1>
          <p className="text-sm text-[#536C79]">
            Sahte izlenme veya tahmin verisi üretilmez. Yayınladığınız Shorts videolarının gerçek YouTube Studio metriklerini aşağıdan manuel olarak kaydedebilirsiniz.
          </p>
        </div>

        <form
          onSubmit={handleAdd}
          className="bg-white border border-[#102C3A]/10 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-medium text-[#102C3A]">Video Başlığı</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Kediler neden tuvalette peşimizden gelir?"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#102C3A]">İzlenme</label>
            <input
              type="number"
              min={0}
              value={views}
              onChange={(e) => setViews(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#102C3A]">Elde Tutma (%)</label>
            <input
              type="number"
              min={0}
              max={200}
              value={retention}
              onChange={(e) => setRetention(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono tabular-nums"
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-[#102C3A]">Beğeni</label>
              <input
                type="number"
                min={0}
                value={likes}
                onChange={(e) => setLikes(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] font-mono tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ekle
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#536C79]">
              Henüz manuel performans kaydı eklenmedi.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#102C3A]/10 bg-[#F8FAFB] text-[#536C79]">
                  <th className="py-2.5 px-4">Tarih</th>
                  <th className="py-2.5 px-4">Shorts Başlığı</th>
                  <th className="py-2.5 px-4 text-right">İzlenme</th>
                  <th className="py-2.5 px-4 text-right">Elde Tutma</th>
                  <th className="py-2.5 px-4 text-right">Beğeni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#102C3A]/8">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#536C79]">{r.date}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#102C3A]">{r.title}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.views}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">%{r.retentionPct}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.likes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#102C3A]/10 space-y-1.5">
        <p className="text-xs font-medium text-[#D97706]">
          {phaseLabelTr} · Kullanıcı Onayı Sonrası Açılacak Aşama
        </p>
        <h1 className="text-2xl font-bold text-[#102C3A] flex items-center gap-2.5">
          <Lock className="w-5 h-5 text-[#536C79]" />
          {titleTr}
        </h1>
        <p className="text-sm text-[#536C79] max-w-2xl">{descriptionTr}</p>
      </div>

      <div className="bg-white border border-[#102C3A]/10 rounded-xl p-6 space-y-4 max-w-3xl">
        <h2 className="text-sm font-semibold text-[#102C3A]">
          Bu Modülün Çalışması İçin Planlanan Kapsam (Simülasyon Yapılmaz)
        </h2>
        <ul className="space-y-2 text-xs text-[#536C79] list-disc pl-5">
          {requirementsTr.map((req) => (
            <li key={req}>{req}</li>
          ))}
        </ul>
        <div className="pt-2">
          <button
            type="button"
            onClick={onGoToPhase1}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            Faz 1 Karakter Çizimlerini İncele ve Onayla
          </button>
        </div>
      </div>
    </div>
  );
}
