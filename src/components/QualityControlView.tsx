import { CheckCircle2, AlertTriangle, HelpCircle, ShieldCheck } from 'lucide-react';
import type { QCCheckItem, QCCheckStatus } from '../shared/studioTypes.ts';

interface QualityControlViewProps {
  checks: QCCheckItem[];
  phase3Approved: boolean;
  reviewerNote: string;
  onSetVisualStatus: (checkId: string, status: QCCheckStatus) => void;
  onSetReviewerNote: (note: string) => void;
  onApprovePhase3: () => Promise<void>;
  onRevokePhase3: () => Promise<void>;
}

function StatusCell({ status }: { status: QCCheckStatus }) {
  if (status === 'PASS') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
        <CheckCircle2 className="w-3.5 h-3.5" />
        PASS
      </span>
    );
  }
  if (status === 'FAIL') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
        <AlertTriangle className="w-3.5 h-3.5" />
        FAIL
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
      <HelpCircle className="w-3.5 h-3.5" />
      NOT VERIFIED
    </span>
  );
}

export function QualityControlView({
  checks,
  phase3Approved,
  reviewerNote,
  onSetVisualStatus,
  onSetReviewerNote,
  onApprovePhase3,
  onRevokePhase3,
}: QualityControlViewProps) {
  const passCount = checks.filter((c) => c.status === 'PASS').length;
  const failCount = checks.filter((c) => c.status === 'FAIL').length;
  const unverifiedCount = checks.filter((c) => c.status === 'NOT VERIFIED').length;

  const stage1VisualReady = checks
    .filter((c) => c.id.startsWith('visual_stage1_'))
    .every((c) => c.status === 'PASS');

  const allTechPassed = checks
    .filter((c) => !c.requiresVisualSignoff)
    .every((c) => c.status === 'PASS');

  const canApprovePhase3 = allTechPassed && stage1VisualReady;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Kalite Kontrol Motoru · Aşama 1 Code Engine Adaptasyonu (AI Director · Scene Director · Master Timeline · 6 Karakter)
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Görsel ve Teknik Kalite Kontrol Raporu
          </h1>
          <p className="text-sm text-[#536C79]">
            Bağımsız sahne kilidi, kanonik JSON tutarlılığı, 30 FPS determinizm ve 6 karakter palet uyumu otomatik ölçülür; görsel akış maddeleri kullanıcı onayına kadar NOT VERIFIED kalır.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono tabular-nums bg-white border border-[#102C3A]/10 rounded-lg px-4 py-2.5 shrink-0">
          <span className="text-[#16A34A] font-semibold">PASS: {passCount}</span>
          <span className="text-[#D97706] font-semibold">NOT VERIFIED: {unverifiedCount}</span>
          <span className="text-[#DC2626] font-semibold">FAIL: {failCount}</span>
        </div>
      </div>

      {/* QC Table */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#102C3A]/10 bg-[#F8FAFB] text-xs font-semibold text-[#536C79]">
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Kontrol Maddesi</th>
                <th className="py-3 px-4">Durum</th>
                <th className="py-3 px-4">Kanıt / Ölçüm</th>
                <th className="py-3 px-4 text-right">Görsel Karar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#102C3A]/8 text-xs">
              {checks.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFB]/70">
                  <td className="py-3 px-4 font-medium text-[#536C79] whitespace-nowrap">
                    {item.categoryTr}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#102C3A]">
                    {item.titleTr}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <StatusCell status={item.status} />
                  </td>
                  <td className="py-3 px-4 text-[#536C79] max-w-md">
                    {item.evidenceTr}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {item.requiresVisualSignoff ? (
                      <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F7] rounded-md">
                        {(['PASS', 'NOT VERIFIED', 'FAIL'] as QCCheckStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onSetVisualStatus(item.id, st)}
                            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                              item.status === st
                                ? 'bg-white text-[#102C3A] shadow-xs'
                                : 'text-[#536C79] hover:text-[#102C3A]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#536C79]">Otomatik Ölçüm</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stage 1 Approval Gate */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#102C3A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#167D83]" />
              Aşama 1 Onay Kapısı (Sonraki Geliştirme Aşaması Kilidi)
            </h2>
            <p className="text-xs text-[#536C79]">
              Kullanıcı onayı olmadan bilimsel 2D çizim motoru, ses sentezi ve tam MP4 render (H.264/AAC) aşamasına geçilmez.
            </p>
          </div>
          <div className="text-xs font-semibold">
            Durum:{' '}
            <span className={phase3Approved ? 'text-[#16A34A]' : 'text-[#D97706]'}>
              {phase3Approved ? 'AŞAMA 1 ONAYLANDI' : 'KULLANICI ONAYI BEKLENİYOR'}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#102C3A]" htmlFor="qc-reviewer-note">
            Aşama 1 İnceleme Notu (IndexedDB Onay Kaydına Yazılır)
          </label>
          <input
            id="qc-reviewer-note"
            type="text"
            value={reviewerNote}
            onChange={(e) => onSetReviewerNote(e.target.value)}
            placeholder="Örn: 28 sn 6 sahne kedi önizlemesi, sahne izolasyonu ve 6 karakter onaylandı."
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] focus:outline-none focus:border-[#167D83]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[#536C79]">
            {canApprovePhase3
              ? 'Tüm teknik ve Aşama 1 görsel kontroller PASS durumunda. Aşama 1 onayı kaydedilebilir.'
              : 'Onaylayabilmek için yukarıdaki Aşama 1 görsel kontrol maddelerini PASS olarak işaretleyin.'}
          </p>
          <div className="flex items-center gap-2">
            {phase3Approved ? (
              <button
                type="button"
                onClick={onRevokePhase3}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D95B55]/30 text-[#D95B55] hover:bg-[#D95B55]/8 transition-colors whitespace-nowrap cursor-pointer"
              >
                Aşama 1 Onayını Geri Al
              </button>
            ) : null}
            <button
              type="button"
              disabled={!canApprovePhase3}
              onClick={onApprovePhase3}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                canApprovePhase3
                  ? 'bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer'
                  : 'bg-[#536C79]/20 text-[#536C79] cursor-not-allowed'
              }`}
            >
              Aşama 1 Sistemini Onayla ve Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
