import { useState } from 'react';
import { Ban, CheckCircle2, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import type { SystemStatusResponse } from '../shared/studioTypes.ts';

interface ModelQuotaViewProps {
  systemStatus: SystemStatusResponse | null;
  loading: boolean;
  onRefreshStatus: () => Promise<void>;
}

export function ModelQuotaView({
  systemStatus,
  loading,
  onRefreshStatus,
}: ModelQuotaViewProps) {
  const [probingModel, setProbingModel] = useState<string | null>(null);
  const [probeMessage, setProbeMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const runProbe = async (modelId: string) => {
    setProbingModel(modelId);
    setProbeMessage(null);
    try {
      const res = await fetch('/api/router/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelId }),
      });
      const data = await res.json();
      setProbeMessage({
        ok: Boolean(data.ok),
        text: data.ok
          ? `${data.routedModel} yanıt verdi (${data.latencyMs} ms): ${data.responseText || 'OK'} — Maliyet: $0.00`
          : `${data.error || 'Model erişim hatası'}`,
      });
      await onRefreshStatus();
    } catch (err) {
      setProbeMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Sunucu bağlantısı kurulamadı.',
      });
    } finally {
      setProbingModel(null);
    }
  };

  const totalCostUsd = (systemStatus?.usageLog ?? []).reduce(
    (sum, item) => sum + item.costUsd,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Zero Cost Model Router · Otomatik Ücretlendirme Kapalı · Sunucu Korumalı Erişim
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Ücretsiz Kullanım, Model ve Maliyet Raporu
          </h1>
          <p className="text-sm text-[#536C79]">
            Yalnızca ücretsiz kotaya sahip Gemini modelleri yetkilidir. Kota dolduğunda ücretli modele geçilmez; yalnızca ücretsiz yedek modele yönlendirilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => runProbe('gemini-4-hydrogen')}
            disabled={probingModel !== null}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {probingModel === 'gemini-4-hydrogen' ? 'Test Ediliyor...' : 'Ücretsiz Modeli Test Et'}
          </button>
          <button
            type="button"
            onClick={() => runProbe('gemini-4-carbon')}
            disabled={probingModel !== null}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#D95B55]/35 text-[#D95B55] hover:bg-[#D95B55]/8 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Ücretli Model Engeli Testi
          </button>
          <button
            type="button"
            onClick={onRefreshStatus}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
        </div>
      </div>

      {probeMessage ? (
        <div
          className={`px-4 py-3 rounded-lg border text-xs font-medium ${
            probeMessage.ok
              ? 'border-[#16A34A]/30 bg-[#16A34A]/8 text-[#102C3A]'
              : 'border-[#D95B55]/35 bg-[#D95B55]/8 text-[#102C3A]'
          }`}
        >
          {probeMessage.text}
        </div>
      ) : null}

      {/* Cost summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Toplam API Maliyeti</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#16A34A]">
            ${totalCostUsd.toFixed(2)}
          </div>
          <div className="text-[11px] text-[#536C79]">Ücretli geçiş kalıcı olarak kapalı</div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Sunucu API Anahtarı</div>
          <div className="text-lg font-bold text-[#102C3A]">
            {systemStatus?.apiKeyConfigured ? 'Tanımlı (Sunucu İçi)' : 'Tanımlı Değil'}
          </div>
          <div className="text-[11px] text-[#536C79]">İstemci paketinde anahtar saklanmaz</div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Varsayılan Ücretsiz Model</div>
          <div className="text-sm font-bold font-mono text-[#167D83]">
            {systemStatus?.activeDefaultModel ?? 'gemini-4-hydrogen'}
          </div>
          <div className="text-[11px] text-[#536C79]">
            Yedek: {systemStatus?.fallbackFreeModel ?? 'gemini-3.5-flash-lite'}
          </div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Görsel Üretim Politikası</div>
          <div className="text-sm font-bold text-[#102C3A]">Yerel 2D SVG + PixiJS</div>
          <div className="text-[11px] text-[#536C79]">Harici ücretli GPU / görsel API yok</div>
        </div>
      </div>

      {/* Allowed & Blocked Models */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#102C3A]">
              Yetkili Ücretsiz Modeller
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#16A34A]">
              {systemStatus?.allowedModels.length ?? 0} model
            </span>
          </div>
          <div className="divide-y divide-[#102C3A]/8">
            {(systemStatus?.allowedModels ?? []).map((m) => (
              <div key={m.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#102C3A]">{m.label}</div>
                  <div className="text-[11px] font-mono text-[#167D83] mt-0.5">{m.id}</div>
                  <p className="text-xs text-[#536C79] mt-1">{m.roleTr}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ÜCRETSİZ
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#102C3A]">
              Engellenen Ücretli Modeller
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#DC2626]">
              {systemStatus?.blockedPaidModels.length ?? 0} engelli
            </span>
          </div>
          <div className="divide-y divide-[#102C3A]/8 max-h-[340px] overflow-y-auto">
            {(systemStatus?.blockedPaidModels ?? []).map((m) => (
              <div key={m.id} className="p-3.5 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#102C3A]">{m.label}</div>
                  <div className="text-[11px] font-mono text-[#536C79]">{m.id}</div>
                  <p className="text-[11px] text-[#536C79] mt-0.5">{m.roleTr}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] shrink-0">
                  <Ban className="w-3.5 h-3.5" />
                  ENGELLİ
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Usage Log */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#102C3A]">
            Gerçek API Kullanım ve Yönlendirme Kayıtları
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#536C79]">
            {(systemStatus?.usageLog ?? []).length} kayıt
          </span>
        </div>
        {(systemStatus?.usageLog ?? []).length === 0 ? (
          <div className="p-6 text-center text-xs text-[#536C79]">
            Henüz bu oturumda API çağrısı yapılmadı. Yukarıdaki “Ücretsiz Modeli Test Et” veya “Ücretli Model Engeli Testi” butonlarını kullanarak gerçek yönlendirme kaydı oluşturabilirsiniz.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#102C3A]/10 bg-[#F8FAFB] text-[#536C79]">
                  <th className="py-2.5 px-4">Zaman</th>
                  <th className="py-2.5 px-4">İşlem</th>
                  <th className="py-2.5 px-4">İstenen</th>
                  <th className="py-2.5 px-4">Yönlendirilen</th>
                  <th className="py-2.5 px-4">Sonuç</th>
                  <th className="py-2.5 px-4">Süre</th>
                  <th className="py-2.5 px-4">Maliyet</th>
                  <th className="py-2.5 px-4">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#102C3A]/8">
                {systemStatus!.usageLog.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#536C79] whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString('tr-TR')}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#102C3A] whitespace-nowrap">
                      {entry.action}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#536C79]">{entry.requestedModel}</td>
                    <td className="py-2.5 px-4 font-mono text-[#167D83]">{entry.routedModel}</td>
                    <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                      {entry.outcome === 'success'
                        ? 'BAŞARILI'
                        : entry.outcome === 'fallback'
                        ? 'ÜCRETSİZ YEDEK'
                        : entry.outcome === 'blocked'
                        ? 'ENGELLENDİ'
                        : 'HATA'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#536C79]">
                      {entry.latencyMs} ms
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#16A34A]">
                      ${entry.costUsd.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-[#536C79]">{entry.detailTr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
