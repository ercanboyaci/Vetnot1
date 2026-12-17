import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CHARACTER_LIBRARY_META } from '../characters/characterLibrary.ts';
import type { MasterTimelineJson } from '../shared/studioTypes.ts';

interface AiDirectorViewProps {
  timeline: MasterTimelineJson;
  onReplaceTimeline: (next: MasterTimelineJson) => void;
  onResetDefault28s: () => void;
  onNavigateTab: (tabId: 'storyboard' | 'zaman-cizelgesi' | 'karakter-studyosu') => void;
  onSystemRefresh?: () => Promise<void>;
}

const PRESET_TOPICS: Array<{ label: string; species: 'cat' | 'dog' | 'mixed' }> = [
  { label: 'Kediler neden tuvalette bile peşimizi bırakmaz?', species: 'cat' },
  { label: 'Kediler neden kutuların içine girmeyi bu kadar sever?', species: 'cat' },
  { label: 'Köpekler neden başlarını yana eğer?', species: 'dog' },
  { label: 'Yavru kediler neden patileriyle yoğurma hareketi yapar?', species: 'cat' },
];

export function AiDirectorView({
  timeline,
  onReplaceTimeline,
  onResetDefault28s,
  onNavigateTab,
  onSystemRefresh,
}: AiDirectorViewProps) {
  const [topic, setTopic] = useState(timeline.directorPlan.topicTr);
  const [species, setSpecies] = useState<'cat' | 'dog' | 'mixed'>(
    timeline.directorPlan.targetSpecies
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const plan = timeline.directorPlan;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/director/generate-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          targetSpecies: species,
          model: 'gemini-4-hydrogen',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.timeline) {
        setError(data.error || 'AI Director storyboard üretimi başarısız oldu.');
      } else {
        onReplaceTimeline(data.timeline as MasterTimelineJson);
        setStatusMsg(
          `6 sahnelik (${data.timeline.timelineSummary.totalDurationSec.toFixed(1)} sn) yeni storyboard ücretsiz ${data.routedModel} modeliyle üretildi.`
        );
      }
      if (onSystemRefresh) await onSystemRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sunucu bağlantı hatası.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Aşama 1 · AI Director (Code Engine B Mimari Uyarlaması) · Sıfır Maliyetli Gemini 4 Hydrogen
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            AI Director & 4 Bölümlü Shorts Senaryo Stüdyosu
          </h1>
          <p className="text-sm text-[#536C79] max-w-3xl">
            Konuyu analiz eder; 0–3 sn kanca, yanlış bilinen + biyolojik gerçek, uzman veteriner notu ve yorum çağrısı yapısını 6 sahnelik yapılandırılmış JSON storyboard’a dönüştürür.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onResetDefault28s();
              setTopic('Kediler neden kapalı kapıları sevmez ve tuvalette peşimizi bırakmaz?');
              setSpecies('cat');
              setStatusMsg('Örnek 28 saniyelik 6 sahneli kedi storyboard’u yüklendi.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            28 sn Örnek Kedi Videosunu Yükle
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('storyboard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap cursor-pointer"
          >
            Scene Director’a Geç
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Topic Prompt Generator */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-8 space-y-1.5">
            <label htmlFor="ai-director-topic" className="block text-xs font-semibold text-[#102C3A]">
              Video Konusu veya Evcil Hayvan Davranışı
            </label>
            <input
              id="ai-director-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Örn: Kediler neden tuvalette bile peşimizi bırakmaz?"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] focus:outline-none focus:border-[#167D83]"
            />
          </div>
          <div className="lg:col-span-2 space-y-1.5">
            <label htmlFor="ai-director-species" className="block text-xs font-semibold text-[#102C3A]">
              Hedef Tür
            </label>
            <select
              id="ai-director-species"
              value={species}
              onChange={(e) => setSpecies(e.target.value as 'cat' | 'dog' | 'mixed')}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A] focus:outline-none focus:border-[#167D83]"
            >
              <option value="cat">Kedi</option>
              <option value="dog">Köpek</option>
              <option value="mixed">Kedi & Köpek</option>
            </select>
          </div>
          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loading ? 'Üretiliyor...' : '6 Sahne Üret ($0)'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#536C79]">
          <span>Hazır konular:</span>
          {PRESET_TOPICS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setTopic(preset.label);
                setSpecies(preset.species);
              }}
              className="text-[#167D83] hover:underline cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </form>

      {error ? (
        <div className="p-4 rounded-xl border border-[#D95B55]/35 bg-[#D95B55]/8 text-xs text-[#102C3A]">
          {error}
        </div>
      ) : null}

      {statusMsg ? (
        <div className="p-3.5 rounded-xl border border-[#167D83]/25 bg-[#167D83]/8 text-xs text-[#102C3A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#167D83] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      ) : null}

      {/* Active Plan Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Planlanan Süre</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#102C3A]">
            {timeline.timelineSummary.totalDurationSec.toFixed(1)} sn
          </div>
          <div className="text-[11px] text-[#536C79]">
            {timeline.timelineSummary.totalFrames30Fps} kare · 30 FPS · 1080×1920
          </div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Sahne Yapısı</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#167D83]">
            {timeline.scenes.length} Sahne
          </div>
          <div className="text-[11px] text-[#536C79]">
            {timeline.timelineSummary.approvedSceneCount} onaylı · bağımsız kilit destekli
          </div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Seslendirme Planı</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#102C3A]">
            {plan.voiceoverPlan.pacingWpm} WPM
          </div>
          <div className="text-[11px] text-[#536C79]">
            {plan.voiceoverPlan.totalWordCount} kelime · {plan.voiceoverPlan.toneTr}
          </div>
        </div>
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-4 space-y-1">
          <div className="text-xs text-[#536C79]">Bağlı 2D Karakterler</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#102C3A]">
            {timeline.timelineSummary.characterIdsUsed.length} Kimlik
          </div>
          <div className="text-[11px] text-[#536C79] truncate">
            {timeline.timelineSummary.characterIdsUsed.join(', ')}
          </div>
        </div>
      </div>

      {/* 4-Part Vet Short Narrative Structure */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-2">
          <div className="text-xs font-mono font-semibold text-[#167D83]">
            01 · KANCA (0–3.5 sn)
          </div>
          <h2 className="text-sm font-bold text-[#102C3A]">Kaydırmayı Durduran Giriş</h2>
          <p className="text-xs text-[#102C3A] leading-relaxed">{plan.hookFormulaTr}</p>
          {timeline.scenes[0]?.coverTextTr ? (
            <div className="pt-2 border-t border-[#102C3A]/8 text-[11px] text-[#536C79]">
              Kapak Yazısı Önerisi:{' '}
              <span className="font-bold text-[#102C3A]">{timeline.scenes[0].coverTextTr}</span>
            </div>
          ) : null}
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-2">
          <div className="text-xs font-mono font-semibold text-[#167D83]">
            02 · ASIL SEBEP (3.5–20.0 sn)
          </div>
          <h2 className="text-sm font-bold text-[#102C3A]">Yanlış Bilinen → Biyolojik Gerçek</h2>
          <p className="text-xs text-[#536C79] leading-relaxed">
            <strong className="text-[#102C3A]">Yanlış bilinen:</strong> {plan.commonMythTr}
          </p>
          <p className="text-xs text-[#102C3A] leading-relaxed">
            <strong>Bilimsel gerçek:</strong> {plan.biologicalTruthTr}
          </p>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-2">
          <div className="text-xs font-mono font-semibold text-[#D95B55]">
            03 · UZMAN NOTU (20.0–25.0 sn)
          </div>
          <h2 className="text-sm font-bold text-[#102C3A]">Ne Zaman Veterinere Danışılmalı?</h2>
          <p className="text-xs text-[#102C3A] leading-relaxed">{plan.clinicalWarningTr}</p>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-2">
          <div className="text-xs font-mono font-semibold text-[#167D83]">
            04 · KAPANIŞ VE YORUM ÇAĞRISI (25.0–28.0 sn)
          </div>
          <h2 className="text-sm font-bold text-[#102C3A]">Doğrudan Etkileşim Sorusu</h2>
          <p className="text-xs text-[#102C3A] leading-relaxed">{plan.commentCtaTr}</p>
        </div>
      </div>

      {/* Title Suggestions & Scene Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#167D83]" />
            3 Shorts Başlık Önerisi
          </h2>
          <ol className="space-y-2.5 text-xs">
            {plan.titleCandidatesTr.map((title, idx) => (
              <li
                key={title}
                className="p-3 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 text-[#102C3A] font-medium flex items-start gap-2.5"
              >
                <span className="font-mono text-[#167D83] font-bold">0{idx + 1}.</span>
                <span>{title}</span>
              </li>
            ))}
          </ol>
          <div className="pt-2 text-[11px] text-[#536C79]">
            Model Kaynağı: <span className="font-mono text-[#102C3A]">{plan.generatedByModel}</span>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#102C3A]/10 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#102C3A]/10 bg-[#F8FAFB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#102C3A]">
              6 Sahnelik Seslendirme & Görsel Anlatım Özeti
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('zaman-cizelgesi')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#167D83] hover:underline cursor-pointer"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Master Timeline & Önizlemeyi Aç
            </button>
          </div>
          <div className="divide-y divide-[#102C3A]/8">
            {timeline.scenes.map((scene) => (
              <div key={scene.sceneId} className="px-5 py-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#102C3A]">
                    <span className="font-mono text-[#167D83] mr-2">
                      {scene.startSec.toFixed(1)}–{scene.endSec.toFixed(1)} sn
                    </span>
                    {scene.titleTr}
                  </span>
                  <span className="font-mono text-[11px] text-[#536C79]">
                    {CHARACTER_LIBRARY_META[scene.characterId]?.id ?? scene.characterId} · {scene.camera.shotType}
                  </span>
                </div>
                <p className="text-[#536C79] leading-relaxed">
                  <strong className="text-[#102C3A]">VO:</strong> “{scene.voiceover.textTr}”
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
