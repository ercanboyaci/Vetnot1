import { useState } from 'react';
import { Send } from 'lucide-react';

interface TopicAnalysisResult {
  topicSummaryTr: string;
  species: string;
  hookSuggestionTr: string;
  scientificFocusTr: string;
  recommendedExpression: string;
  safetyCheckTr: string;
}

interface TopicDirectorViewProps {
  onAnalyzed?: () => Promise<void>;
}

const SAMPLE_TOPICS = [
  'Kediler neden tuvalette bile peşimizi bırakmaz?',
  'Kediler neden kutuların içine girmeyi bu kadar sever?',
  'Köpekler neden başlarını yana eğer?',
];

export function TopicDirectorView({ onAnalyzed }: TopicDirectorViewProps) {
  const [topic, setTopic] = useState(SAMPLE_TOPICS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routedModel, setRoutedModel] = useState<string | null>(null);
  const [result, setResult] = useState<TopicAnalysisResult | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/director/analyze-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, model: 'gemini-4-hydrogen' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Konu analizi tamamlanamadı.');
        setResult(null);
      } else {
        setRoutedModel(data.routedModel);
        setResult(data.data);
      }
      if (onAnalyzed) await onAnalyzed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sunucu bağlantı hatası.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#102C3A]/10 space-y-1.5">
        <p className="text-xs font-medium text-[#167D83]">
          Faz 0 AI Director Doğrulama Aracı · Ücretsiz Gemini 4 Hydrogen Yönlendirmeli
        </p>
        <h1 className="text-2xl font-bold text-[#102C3A]">
          Konu ve Başlık Ön Analiz Motoru
        </h1>
        <p className="text-sm text-[#536C79]">
          Ücretsiz Gemini altyapısını gerçek sunucu çağrısı ile doğrulamak için bir kedi veya köpek davranışı konusu analiz edin. Tam senaryo ve hikâye panosu üretimi Faz 7 aşamasında açılacaktır.
        </p>
      </div>

      <form
        onSubmit={handleAnalyze}
        className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4"
      >
        <div className="space-y-2">
          <label htmlFor="topic-input" className="block text-xs font-semibold text-[#102C3A]">
            Evcil Hayvan Davranışı veya Veterinerlik Konusu
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] focus:outline-none focus:border-[#167D83]"
              placeholder="Örn: Kediler neden tuvalette bile peşimizi bırakmaz?"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {loading ? 'Analiz Ediliyor...' : 'Ücretsiz Model ile Analiz Et'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#536C79]">
          <span>Örnek konular:</span>
          {SAMPLE_TOPICS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setTopic(sample)}
              className="text-[#167D83] hover:underline cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {error ? (
        <div className="p-4 rounded-xl border border-[#D95B55]/35 bg-[#D95B55]/8 text-xs text-[#102C3A]">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#102C3A]/10">
            <h2 className="text-base font-semibold text-[#102C3A]">
              Yapılandırılmış JSON Ön Analiz Çıktısı
            </h2>
            <span className="text-xs font-mono text-[#167D83]">
              Kullanılan Ücretsiz Model: {routedModel} · Maliyet: $0.00
            </span>
          </div>

          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 space-y-1">
              <dt className="font-semibold text-[#536C79]">Konu Özeti</dt>
              <dd className="text-[#102C3A] leading-relaxed">{result.topicSummaryTr}</dd>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 space-y-1">
              <dt className="font-semibold text-[#536C79]">Hedef Tür & Önerilen İfade</dt>
              <dd className="text-[#102C3A] leading-relaxed">
                {result.species} · Önerilen Yüz İfadesi: <span className="font-mono">{result.recommendedExpression}</span>
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 space-y-1">
              <dt className="font-semibold text-[#536C79]">0–3 sn Kanca Önerisi</dt>
              <dd className="text-[#102C3A] leading-relaxed">{result.hookSuggestionTr}</dd>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 space-y-1">
              <dt className="font-semibold text-[#536C79]">Bilimsel Odak ve Veteriner Notu</dt>
              <dd className="text-[#102C3A] leading-relaxed">
                {result.scientificFocusTr} — {result.safetyCheckTr}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
