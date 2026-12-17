import { CheckCircle2, FileText, ShieldCheck, XCircle } from 'lucide-react';
import { PERSISTENT_CHARACTER_IDS, CHARACTER_LIBRARY_META } from '../characters/characterLibrary.ts';
import type { MasterTimelineJson } from '../shared/studioTypes.ts';

interface AdaptationReportViewProps {
  timeline: MasterTimelineJson;
  onNavigateTab: (
    tabId: 'senaryo' | 'storyboard' | 'zaman-cizelgesi' | 'karakter-studyosu' | 'kalite-kontrol'
  ) => void;
}

export function AdaptationReportView({
  timeline,
  onNavigateTab,
}: AdaptationReportViewProps) {
  const adaptedPatterns = [
    {
      source: 'skills/directing-stickman-videos/scripts/canonical-json.mjs',
      target: 'src/director/canonicalJson.ts',
      purposeTr:
        'Deterministik anahtar sıralı kanonik JSON serileştirme ve FNV-1a sahne hash imzası.',
    },
    {
      source: 'skills/directing-stickman-videos/scripts/b8_scene.py (Compositor Plan)',
      target: 'src/director/timelineEngine.ts & SceneDirectorView.tsx',
      purposeTr:
        'Her sahne için ayrı konum, kamera zoom/pan, süre, altyazı, VO ve SFX direktifi; kilitleme ile bağımsız sahne düzenleme izolasyonu.',
    },
    {
      source: 'references/b6-b8-cross-platform-production.md & b1-b2-b3-native-portrait.md',
      target: 'src/components/MasterTimelineView.tsx',
      purposeTr:
        '9:16 dikey portre (1080×1920, 30 FPS) güvenli alan, kinetik altyazı ve kare bazlı deterministik önizleme sözleşmesi.',
    },
    {
      source: 'references/a-audio-timeline-and-review.md & autopilot-production-qa.md',
      target: 'src/lib/qualityControl.ts & QualityControlView.tsx',
      purposeTr:
        'Otomatik teknik doğrulama ile kullanıcı görsel/ses onay kapılarının ayrıştırılması (PASS vs NOT VERIFIED).',
    },
  ];

  const excludedItems = [
    'Stickman çöp adam karakter çizimleri ve siyah-beyaz/plum görsel kimlik tamamen dışlandı.',
    'Model Engine A (harici video üretim modelleri: Seedance/Veo/Kling vb.) kullanılmadı.',
    'Ücretli Gemini modelleri (Carbon, Neon, Argon, Image, Omni, Lyria) sunucu yönlendiricisinde engelli tutuldu.',
    'Tam MP4 render motoru (Stage 2) kullanıcı onayı öncesi devreye alınmadı.',
    'Önceki Vet Not / vetnot25 projelerinden hiçbir dosya veya kod kopyalanmadı.',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Teknik Değerlendirme Raporu · doorlessai/stickman-video-director (MIT Lisansı)
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Code Engine Mimari Adaptasyon Raporu (Aşama 1)
          </h1>
          <p className="text-sm text-[#536C79] max-w-3xl">
            Açık kaynak Stickman Video Director deposunun yalnızca Code Engine (B) iş akışı incelenmiş ve VetShort Lab’in organik 2D hayvan anatomisi motoruna TypeScript ile sıfırdan uyarlanmıştır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('zaman-cizelgesi')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            28 sn Önizlemeyi Aç
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('kalite-kontrol')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            Kalite Kontrol & Onay
          </button>
        </div>
      </div>

      {/* 4 Stage 1 Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('senaryo')}
          className="text-left bg-white border border-[#102C3A]/10 hover:border-[#167D83] rounded-xl p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-mono font-semibold text-[#167D83]">01 · AI DIRECTOR</div>
          <div className="text-sm font-bold text-[#102C3A]">Konu, Hook ve 4 Bölümlü Plan</div>
          <p className="text-xs text-[#536C79]">
            Ücretsiz Gemini 4 Hydrogen ile 6 sahne & 3 Shorts başlık önerisi üretir.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('storyboard')}
          className="text-left bg-white border border-[#102C3A]/10 hover:border-[#167D83] rounded-xl p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-mono font-semibold text-[#167D83]">02 · SCENE DIRECTOR</div>
          <div className="text-sm font-bold text-[#102C3A]">Bağımsız Sahne JSON & Kilit</div>
          <p className="text-xs text-[#536C79]">
            Onaylı sahneler kilitlenir; başka sahnelerdeki düzenlemelerden etkilenmez.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('zaman-cizelgesi')}
          className="text-left bg-white border border-[#102C3A]/10 hover:border-[#167D83] rounded-xl p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-mono font-semibold text-[#167D83]">03 · MASTER TIMELINE</div>
          <div className="text-sm font-bold text-[#102C3A]">
            {timeline.timelineSummary.totalDurationSec.toFixed(1)} sn / {timeline.timelineSummary.totalFrames30Fps} Kare Önizleme
          </div>
          <p className="text-xs text-[#536C79]">
            9:16 30 FPS deterministik değerlendirme, kamera zoom/pan ve altyazı senkronu.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('karakter-studyosu')}
          className="text-left bg-white border border-[#102C3A]/10 hover:border-[#167D83] rounded-xl p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-mono font-semibold text-[#167D83]">04 · KARAKTER BAĞLANTISI</div>
          <div className="text-sm font-bold text-[#102C3A]">
            {PERSISTENT_CHARACTER_IDS.length} Kalıcı Organik 2D Kimlik
          </div>
          <p className="text-xs text-[#536C79]">
            LAB_CAT_01, LAB_DOG_01, yavrular, sahip ve veteriner hekim sahnelere bağlı.
          </p>
        </button>
      </div>

      {/* Adapted vs Excluded */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#167D83]" />
            <h2 className="text-sm font-bold text-[#102C3A]">
              Code Engine (B) Mimari Eşleştirme Tablosu
            </h2>
          </div>
          <div className="divide-y divide-[#102C3A]/8">
            {adaptedPatterns.map((row) => (
              <div key={row.source} className="p-4 space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[#536C79]">{row.source}</span>
                  <span className="font-mono font-semibold text-[#167D83]">→ {row.target}</span>
                </div>
                <p className="text-[#102C3A] leading-relaxed">{row.purposeTr}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D95B55]" />
              Kesin Sınırlar ve Dışlanan Bileşenler
            </h2>
            <ul className="space-y-2 text-xs text-[#536C79]">
              {excludedItems.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <XCircle className="w-3.5 h-3.5 text-[#D95B55] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              MIT Lisans Yükümlülüğü
            </h2>
            <p className="text-xs text-[#536C79] leading-relaxed">
              <code className="font-mono text-[#102C3A]">THIRD_PARTY_NOTICES.md</code> dosyasında
              <strong className="text-[#102C3A]"> Copyright (c) 2026 Stickman Video Director contributors</strong> telif bildirimi ve tam MIT lisans metni korunmuştur.
            </p>
          </div>
        </div>
      </div>

      {/* Connected Persistent Character Library Table */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#102C3A]">
            Bağlı Kalıcı Premium 2D Karakter Kütüphanesi (Sıfır Stickman)
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('karakter-studyosu')}
            className="text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
          >
            Karakter Stüdyosunda İncele
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#102C3A]/10 bg-[#F8FAFB] text-[#536C79]">
                <th className="py-2.5 px-4">Kalıcı ID</th>
                <th className="py-2.5 px-4">Karakter</th>
                <th className="py-2.5 px-4">Rig Mimarisi</th>
                <th className="py-2.5 px-4">Kafa/Gövde</th>
                <th className="py-2.5 px-4">Anatomi & Rol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#102C3A]/8">
              {PERSISTENT_CHARACTER_IDS.map((cid) => {
                const meta = CHARACTER_LIBRARY_META[cid];
                return (
                  <tr key={cid} className="hover:bg-[#F8FAFB]/60">
                    <td className="py-2.5 px-4 font-mono font-bold text-[#167D83]">{meta.id}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#102C3A]">{meta.nameTr}</td>
                    <td className="py-2.5 px-4 font-mono text-[#536C79]">{meta.rigType}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#102C3A]">
                      {meta.headToBodyRatio}
                    </td>
                    <td className="py-2.5 px-4 text-[#536C79]">{meta.anatomyNotesTr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
