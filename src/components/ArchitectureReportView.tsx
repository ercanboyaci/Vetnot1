import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  BrowserCapabilityReport,
  SystemStatusResponse,
} from '../shared/studioTypes.ts';

interface ArchitectureReportViewProps {
  browser: BrowserCapabilityReport;
  systemStatus: SystemStatusResponse | null;
}

export function ArchitectureReportView({
  browser,
  systemStatus,
}: ArchitectureReportViewProps) {
  const capabilityRows: Array<{ label: string; supported: boolean; detail: string }> = [
    {
      label: 'WebGL2 (PixiJS 2D Hızlandırma)',
      supported: browser.webgl2,
      detail: browser.webgl2 ? 'Donanım hızlandırmalı 2D sahne hazır' : 'WebGL2 bağlamı alınamadı',
    },
    {
      label: 'HTML5 Canvas 2D API',
      supported: browser.canvas2d,
      detail: browser.canvas2d ? 'Kare bazlı 2D çizim destekleniyor' : 'Desteklenmiyor',
    },
    {
      label: 'IndexedDB Kalıcı Varlık Deposu',
      supported: browser.indexedDB,
      detail: browser.indexedDB ? 'Yerel karakter ve onay deposu etkin' : 'Desteklenmiyor',
    },
    {
      label: 'SVG DOM & Vektör Ayrıştırma',
      supported: browser.svgDom,
      detail: browser.svgDom ? 'Organik Bézier SVG üretimi hazır' : 'Desteklenmiyor',
    },
    {
      label: 'Web Audio API',
      supported: browser.webAudio,
      detail: browser.webAudio ? 'Faz 9 ses sentezi ve miksaj için hazır' : 'Desteklenmiyor',
    },
    {
      label: 'WebCodecs VideoEncoder',
      supported: browser.webCodecsVideoEncoder,
      detail: browser.webCodecsVideoEncoder
        ? 'Faz 11 tarayıcı içi MP4/H.264 kodlama için kullanılabilir'
        : 'Bu tarayıcıda kısıtlı — Faz 11’de FFmpeg.wasm yedeği gerekir',
    },
    {
      label: 'WebCodecs AudioEncoder',
      supported: browser.webCodecsAudioEncoder,
      detail: browser.webCodecsAudioEncoder ? 'AAC/Opus ses kodlama mevcut' : 'FFmpeg.wasm ses kodlaması gerekir',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#102C3A]/10 space-y-1.5">
        <p className="text-xs font-medium text-[#167D83]">
          Faz 0 Sistem Doğrulaması · Sıfırdan Bağımsız Mimari · Harici GPU Sunucusu Yok
        </p>
        <h1 className="text-2xl font-bold text-[#102C3A]">
          Teknik Mimari, Model ve Kütüphane Raporu
        </h1>
        <p className="text-sm text-[#536C79]">
          Uygulamanın tarayıcı içi 2D çizim/animasyon katmanı, sunucu korumalı ücretsiz Gemini yönlendirmesi ve yüklü paket lisans envanteri.
        </p>
      </div>

      {/* Architecture Layers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold text-[#167D83]">01. Sunucu Güvenlik Geçidi</div>
          <h2 className="text-sm font-bold text-[#102C3A]">Express + Zero Cost Router</h2>
          <p className="text-xs text-[#536C79] leading-relaxed">
            Gemini API anahtarı yalnızca Node.js ({systemStatus?.nodeVersion ?? 'v22'}) ortamında tutulur. Ücretli tüm modeller sunucu katmanında reddedilir; yalnızca ücretsiz kotadaki modeller yetkilidir.
          </p>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold text-[#167D83]">02. Tarayıcı 2D Görsel Motoru</div>
          <h2 className="text-sm font-bold text-[#102C3A]">Organik Bézier SVG + PixiJS v8</h2>
          <p className="text-xs text-[#536C79] leading-relaxed">
            3D, 2.5D, Three.js veya Blender içermez. Karakterler katmanlı Bézier SVG olarak üretilir, WebGL2 üzerinde PixiJS ile hızlandırılır ve IndexedDB içinde saklanır.
          </p>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold text-[#167D83]">03. Güvenlik ve Doğrulama</div>
          <h2 className="text-sm font-bold text-[#102C3A]">SVG XSS Koruması + İnsan Onayı</h2>
          <p className="text-xs text-[#536C79] leading-relaxed">
            Tüm SVG varlıkları betik ve dış URL açısından taranır, doğrudan HTML enjeksiyonu yerine güvenli veri URI bağlaması ile işlenir.
          </p>
        </div>
      </div>

      {/* Browser Compatibility */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#102C3A]">
            Canlı Tarayıcı Uyumluluk ve Donanım Raporu
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#536C79]">
            CPU Çekirdek: {browser.hardwareConcurrency} · Ekran: {browser.screenResolution}
            {browser.deviceMemoryGb ? ` · RAM: ~${browser.deviceMemoryGb} GB` : ''}
          </span>
        </div>
        <div className="divide-y divide-[#102C3A]/8">
          {capabilityRows.map((row) => (
            <div key={row.label} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#102C3A]">{row.label}</div>
                <div className="text-[#536C79]">{row.detail}</div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${
                  row.supported ? 'text-[#16A34A]' : 'text-[#D97706]'
                }`}
              >
                {row.supported ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    DESTEKLENİYOR
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    KISITLI
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Installed Packages & Licenses */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#102C3A]">
            Kullanılan Kütüphane, Sürüm ve Lisans Listesi
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#536C79]">
            {(systemStatus?.packages ?? []).length} paket
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#102C3A]/10 bg-[#F8FAFB] text-[#536C79]">
                <th className="py-2.5 px-4">Paket</th>
                <th className="py-2.5 px-4">Sürüm</th>
                <th className="py-2.5 px-4">Tür</th>
                <th className="py-2.5 px-4">Lisans</th>
                <th className="py-2.5 px-4">Mimari Rolü</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#102C3A]/8">
              {(systemStatus?.packages ?? []).map((pkg) => (
                <tr key={pkg.name}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#102C3A]">{pkg.name}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-[#167D83]">{pkg.version}</td>
                  <td className="py-2.5 px-4 text-[#536C79]">
                    {pkg.category === 'runtime' ? 'Çalışma Zamanı' : 'Geliştirme'}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[#102C3A]">{pkg.license}</td>
                  <td className="py-2.5 px-4 text-[#536C79]">{pkg.roleTr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
