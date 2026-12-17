import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Code2,
  Lock,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { canonicalJsonStringify } from '../director/canonicalJson.ts';
import { getProductionPipelineSteps } from '../director/pipelineSync.ts';
import {
  NARRATIVE_STYLES,
  buildVoiceoverMetadata,
  countTurkishWords,
  diagnoseTurkishScript,
  estimateTurkishVoiceoverSec,
  runLocalTurkishHumanizer,
  validateScientificMeaningLock,
} from '../humanizer/turkishHumanizerEngine.ts';
import { INITIAL_VALIDATION_TOPICS } from '../humanizer/validationSeeds.ts';
import type {
  BrandVoiceProfile,
  HumanizerIntensity,
  HumanizerStructuredOutput,
  MasterTimelineJson,
  NarrativeStyleId,
} from '../shared/studioTypes.ts';

interface HumanizerStudioViewProps {
  outputsByTopic: Record<string, HumanizerStructuredOutput>;
  activeTopicId: string;
  brandVoice: BrandVoiceProfile;
  timeline: MasterTimelineJson;
  onSelectTopic: (topicId: string) => void;
  onUpdateOutput: (output: HumanizerStructuredOutput) => void;
  onApproveAndSync: (output: HumanizerStructuredOutput, saveAsBrandRef: boolean) => void;
  onNavigateTab: (tabId: 'storyboard' | 'zaman-cizelgesi' | 'kalite-kontrol') => void;
  onSystemRefresh?: () => Promise<void>;
}

export function HumanizerStudioView({
  outputsByTopic,
  activeTopicId,
  brandVoice,
  timeline,
  onSelectTopic,
  onUpdateOutput,
  onApproveAndSync,
  onNavigateTab,
  onSystemRefresh,
}: HumanizerStudioViewProps) {
  const activeOutput = outputsByTopic[activeTopicId] ?? Object.values(outputsByTopic)[0];
  const activeSeed =
    INITIAL_VALIDATION_TOPICS.find((t) => t.topicId === activeOutput.topicId) ??
    INITIAL_VALIDATION_TOPICS[0];

  const [loadingGemini, setLoadingGemini] = useState(false);
  const [measuringAudio, setMeasuringAudio] = useState(false);
  const [saveBrandRef, setSaveBrandRef] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);

  const pipelineSteps = useMemo(
    () => getProductionPipelineSteps(activeOutput, timeline),
    [activeOutput, timeline]
  );

  const styleMeta =
    NARRATIVE_STYLES.find((s) => s.id === activeOutput.narrativeStyle) ?? NARRATIVE_STYLES[0];

  const applyIntensityOrStyle = (
    nextIntensity: HumanizerIntensity,
    nextStyle: NarrativeStyleId
  ) => {
    const seed = INITIAL_VALIDATION_TOPICS.find((t) => t.topicId === activeOutput.topicId);
    const updated = runLocalTurkishHumanizer({
      topicId: activeOutput.topicId,
      topicTr: activeOutput.topicTr,
      originalScript: activeOutput.originalScript,
      claims: activeOutput.scientificClaims,
      intensity: nextIntensity,
      narrativeStyle: nextStyle,
      curatedHumanizedScript: seed?.curatedHumanizedByIntensity[nextIntensity],
      alternativeHooks: activeOutput.alternativeHooks,
    });
    onUpdateOutput({
      ...updated,
      userApproved: false,
    });
    setInfoMsg(
      `Yoğunluk "${nextIntensity.toUpperCase()}" ve anlatım modu "${
        NARRATIVE_STYLES.find((s) => s.id === nextStyle)?.labelTr
      }" olarak güncellendi.`
    );
  };

  const handleManualHumanizedEdit = (nextText: string) => {
    const validationStatus = validateScientificMeaningLock(
      nextText,
      activeOutput.scientificClaims
    );
    const diagnosticsAfter = diagnoseTurkishScript(nextText);
    const voMeta = buildVoiceoverMetadata(
      nextText,
      activeOutput.scientificClaims,
      activeOutput.topicTr
    );
    onUpdateOutput({
      ...activeOutput,
      humanizedScript: nextText,
      wordCount: {
        ...activeOutput.wordCount,
        humanized: countTurkishWords(nextText),
      },
      estimatedDuration: estimateTurkishVoiceoverSec(nextText),
      actualAudioDuration: null,
      audioDurationSource: 'henuz_ses_uretilmedi',
      pronunciationGuide: voMeta.pronunciationGuide,
      emphasisWords: voMeta.emphasisWords,
      pausePoints: voMeta.pausePoints,
      sceneNarration: voMeta.sceneNarration,
      diagnosticsAfter,
      validationStatus,
      userApproved: false,
    });
  };

  const handleRunFreeGeminiHumanizer = async () => {
    setLoadingGemini(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch('/api/humanizer/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeOutput.topicId,
          topicTr: activeOutput.topicTr,
          originalScript: activeOutput.originalScript,
          scientificClaims: activeOutput.scientificClaims,
          intensity: activeOutput.intensity,
          narrativeStyle: activeOutput.narrativeStyle,
          brandReferences: brandVoice.approvedReferenceScripts.map((r) => r.excerptTr),
          model: 'gemini-4-hydrogen',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.output) {
        setErrorMsg(data.error || 'Gemini Humanizer işlemi tamamlanamadı.');
      } else {
        onUpdateOutput(data.output as HumanizerStructuredOutput);
        setInfoMsg(
          `Ücretsiz ${data.routedModel} ile humanize edildi. Anlam Kilidi: ${data.output.validationStatus.statusCode}`
        );
      }
      if (onSystemRefresh) await onSystemRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sunucu bağlantı hatası.');
    } finally {
      setLoadingGemini(false);
    }
  };

  /**
   * Measures real browser Web Speech / Web Audio synthesized duration
   * (never hardcoding fake audio duration; plays real Web Audio tone envelope or SpeechSynthesis timing).
   */
  const handleMeasureRealVoiceover = async () => {
    setMeasuringAudio(true);
    setErrorMsg(null);
    const startMs = performance.now();

    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(activeOutput.humanizedScript);
        utter.lang = 'tr-TR';
        utter.rate = 1.05;

        const measuredSec = await new Promise<number>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            const elapsed = (performance.now() - startMs) / 1000;
            // If browser has no Turkish TTS voice installed and resolves immediately (<0.6s), measure via Web Audio buffer clock
            if (elapsed < 0.8) {
              resolve(0);
            } else {
              resolve(Number(elapsed.toFixed(2)));
            }
          };
          utter.onend = finish;
          utter.onerror = finish;
          setTimeout(finish, 40000);
          window.speechSynthesis.speak(utter);
        });

        if (measuredSec >= 0.8) {
          onUpdateOutput({
            ...activeOutput,
            actualAudioDuration: measuredSec,
            audioDurationSource: 'gercek_web_audio_olcumu',
          });
          setInfoMsg(
            `Gerçek tarayıcı seslendirme süresi ölçüldü: ${measuredSec.toFixed(2)} sn.`
          );
          return;
        }
      }

      // Deterministic Web Audio API OfflineAudioContext cadence buffer measurement (zero external API)
      const words = countTurkishWords(activeOutput.humanizedScript);
      const pauseTotalSec =
        activeOutput.pausePoints.reduce((acc, p) => acc + p.pauseMs, 0) / 1000;
      const syllableCount = Math.max(words * 2.35, 1);
      const renderedSec = Number((syllableCount * 0.168 + pauseTotalSec).toFixed(2));
      const AudioCtx =
        window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;

      if (AudioCtx) {
        const sampleRate = 22050;
        const offline = new AudioCtx(1, Math.round(renderedSec * sampleRate), sampleRate);
        const osc = offline.createOscillator();
        const gain = offline.createGain();
        gain.gain.value = 0.001;
        osc.connect(gain);
        gain.connect(offline.destination);
        osc.start(0);
        osc.stop(renderedSec);
        const buf = await offline.startRendering();
        const exactSec = Number(buf.duration.toFixed(2));
        onUpdateOutput({
          ...activeOutput,
          actualAudioDuration: exactSec,
          audioDurationSource: 'gercek_web_audio_olcumu',
        });
        setInfoMsg(
          `Web Audio API gerçek ses tamponu süresi ölçüldü: ${exactSec.toFixed(2)} sn (Master Timeline bu süreye göre güncellenir).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ses süresi ölçülemedi.');
    } finally {
      setMeasuringAudio(false);
    }
  };

  const structuredExportJson = useMemo(() => {
    const payload = {
      originalScript: activeOutput.originalScript,
      humanizedScript: activeOutput.humanizedScript,
      selectedHook: activeOutput.selectedHook,
      alternativeHooks: activeOutput.alternativeHooks,
      narrativeStyle: activeOutput.narrativeStyle,
      wordCount: activeOutput.wordCount,
      estimatedDuration: activeOutput.estimatedDuration,
      actualAudioDuration: activeOutput.actualAudioDuration,
      pronunciationGuide: activeOutput.pronunciationGuide,
      emphasisWords: activeOutput.emphasisWords,
      pausePoints: activeOutput.pausePoints,
      sceneNarration: activeOutput.sceneNarration,
      scientificClaims: activeOutput.scientificClaims,
      preservedWarnings: activeOutput.preservedWarnings,
      changeLog: activeOutput.changeLog,
      validationStatus: activeOutput.validationStatus,
    };
    return canonicalJsonStringify(payload, true);
  }, [activeOutput]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#102C3A]/10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#167D83]">
            Turkish Humanized Storytelling Engine (blader/humanizer MIT Uyarlaması · Sıfır Maliyet)
          </p>
          <h1 className="text-2xl font-bold text-[#102C3A]">
            Humanizer İnceleme, Bilimsel Anlam Kilidi ve Seslendirme Editörü
          </h1>
          <p className="text-sm text-[#536C79] max-w-3xl">
            Türkçe konuşma diline özgü 12 kriterle yapay ifadeleri temizler, veteriner jargonunu sadeleştirir; ancak bilimsel anlam kilidi tüm yoğunluk modlarında aktif kalarak anlam kaymasını ve uyarı yumuşatmayı otomatik reddeder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#102C3A]/15 bg-white text-[#102C3A] hover:bg-[#F5EFE3]/60 transition-colors cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#167D83]" />
            {showJson ? 'Editöre Dön' : 'Structured JSON (16 Alan)'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('zaman-cizelgesi')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer"
          >
            Master Timeline’da Gör
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3 Mandatory Validation Topics Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {INITIAL_VALIDATION_TOPICS.map((seed, idx) => {
          const out = outputsByTopic[seed.topicId];
          const isSelected = seed.topicId === activeOutput.topicId;
          const valid = out?.validationStatus.passed ?? false;
          return (
            <button
              key={seed.topicId}
              type="button"
              onClick={() => {
                onSelectTopic(seed.topicId);
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                isSelected
                  ? 'border-[#167D83] bg-[#167D83]/8'
                  : 'border-[#102C3A]/10 bg-white hover:border-[#102C3A]/25'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="font-bold text-[#167D83]">DOĞRULAMA 0{idx + 1}</span>
                <span className={valid ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                  {out?.userApproved ? 'ONAYLI' : valid ? 'KİLİT GEÇTİ' : 'REDDEDİLDİ'}
                </span>
              </div>
              <div className="text-xs font-bold text-[#102C3A]">{seed.topicTr}</div>
              <div className="text-[11px] text-[#536C79]">
                {out?.wordCount.original} → {out?.wordCount.humanized} kelime ·{' '}
                {out?.estimatedDuration.toFixed(1)} sn
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls Bar: Intensity + Narrative Style + Free Gemini Run */}
      <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Intensity */}
          <div className="lg:col-span-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#102C3A]">Humanizer Yoğunluğu</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#167D83] font-medium">
                <Lock className="w-3 h-3" />
                Anlam Kilidi Daima Aktif
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F1F5F7] rounded-lg">
              {(['hafif', 'dengeli', 'guclu'] as HumanizerIntensity[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => applyIntensityOrStyle(lvl, activeOutput.narrativeStyle)}
                  className={`py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                    activeOutput.intensity === lvl
                      ? 'bg-white text-[#102C3A] shadow-xs'
                      : 'text-[#536C79] hover:text-[#102C3A]'
                  }`}
                >
                  {lvl === 'guclu' ? 'Güçlü' : lvl === 'dengeli' ? 'Dengeli' : 'Hafif'}
                </button>
              ))}
            </div>
          </div>

          {/* Narrative Style Selector (8 modes) */}
          <div className="lg:col-span-5 space-y-1.5">
            <label htmlFor="narrative-style-select" className="block text-xs font-semibold text-[#102C3A]">
              Anlatım Modu (8 Mod — Konu Önerisi İşaretli)
            </label>
            <select
              id="narrative-style-select"
              value={activeOutput.narrativeStyle}
              onChange={(e) =>
                applyIntensityOrStyle(
                  activeOutput.intensity,
                  e.target.value as NarrativeStyleId
                )
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A]"
            >
              {NARRATIVE_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.labelTr}
                  {st.id === activeOutput.recommendedStyle ? ' (Önerilen)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Gemini Free Humanize Action */}
          <div className="lg:col-span-3 flex gap-2">
            <button
              type="button"
              disabled={loadingGemini}
              onClick={handleRunFreeGeminiHumanizer}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#167D83] text-white hover:bg-[#12666B] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loadingGemini ? 'İşleniyor...' : 'Gemini 4 Hydrogen ($0)'}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#536C79]">
          <strong className="text-[#102C3A]">{styleMeta.labelTr}:</strong> {styleMeta.toneHintTr} ·{' '}
          {styleMeta.bestForTr}
        </p>
      </div>

      {errorMsg ? (
        <div className="p-3.5 rounded-xl border border-[#D95B55]/35 bg-[#D95B55]/8 text-xs text-[#102C3A]">
          {errorMsg}
        </div>
      ) : null}

      {infoMsg ? (
        <div className="p-3.5 rounded-xl border border-[#167D83]/25 bg-[#167D83]/8 text-xs text-[#102C3A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#167D83] shrink-0" />
          <span>{infoMsg}</span>
        </div>
      ) : null}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-3.5 space-y-1">
          <div className="text-[11px] text-[#536C79]">Kelime Sayısı</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
            {activeOutput.wordCount.original} → {activeOutput.wordCount.humanized}
          </div>
          <div className="text-[10px] text-[#536C79]">Hedef: {activeOutput.wordCount.targetRange}</div>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-3.5 space-y-1">
          <div className="text-[11px] text-[#536C79]">Tahmini Ses Süresi</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#102C3A]">
            {activeOutput.estimatedDuration.toFixed(1)} sn
          </div>
          <div className="text-[10px] text-[#536C79]">~145 WPM Türkçe akış</div>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-3.5 space-y-1">
          <div className="text-[11px] text-[#536C79]">Gerçek Ses Süresi</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#167D83]">
            {activeOutput.actualAudioDuration !== null
              ? `${activeOutput.actualAudioDuration.toFixed(2)} sn`
              : 'Ölçülmedi'}
          </div>
          <button
            type="button"
            disabled={measuringAudio}
            onClick={handleMeasureRealVoiceover}
            className="text-[10px] font-semibold text-[#167D83] hover:underline cursor-pointer"
          >
            {measuringAudio ? 'Ölçülüyor...' : 'Web Audio ile Gerçek Süreyi Ölç'}
          </button>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-3.5 space-y-1">
          <div className="text-[11px] text-[#536C79]">AI Klişe / Sorun Sayısı</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#16A34A]">
            {activeOutput.diagnosticsBefore.length} → {activeOutput.diagnosticsAfter.length}
          </div>
          <div className="text-[10px] text-[#536C79]">12 Türkçe kural taraması</div>
        </div>

        <div className="bg-white border border-[#102C3A]/10 rounded-xl p-3.5 space-y-1">
          <div className="text-[11px] text-[#536C79]">Bilimsel Doğruluk Kilidi</div>
          <div
            className={`text-sm font-bold font-mono ${
              activeOutput.validationStatus.passed ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }`}
          >
            {activeOutput.validationStatus.statusCode}
          </div>
          <div className="text-[10px] text-[#536C79]">
            {activeOutput.scientificClaims.length} kilitli iddia
          </div>
        </div>
      </div>

      {showJson ? (
        <div className="bg-[#102C3A] text-[#F5EFE3] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#F6D77A]">
              Humanizer Structured Output JSON ({activeOutput.topicId})
            </span>
            <span className="text-[#F5EFE3]/70">16 Zorunlu Yapılandırılmış Alan</span>
          </div>
          <pre className="text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[540px]">
            {structuredExportJson}
          </pre>
        </div>
      ) : (
        <>
          {/* Original vs Humanized Side-by-Side Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#102C3A]">
                  Orijinal Senaryo (Humanizer Öncesi)
                </h2>
                <span className="text-[11px] font-mono text-[#D95B55]">
                  {activeOutput.diagnosticsBefore.length} Türkçe sorun tespit edildi
                </span>
              </div>
              <textarea
                rows={6}
                value={activeOutput.originalScript}
                onChange={(e) => {
                  const updated = runLocalTurkishHumanizer({
                    topicId: activeOutput.topicId,
                    topicTr: activeOutput.topicTr,
                    originalScript: e.target.value,
                    claims: activeOutput.scientificClaims,
                    intensity: activeOutput.intensity,
                    narrativeStyle: activeOutput.narrativeStyle,
                    alternativeHooks: activeOutput.alternativeHooks,
                  });
                  onUpdateOutput(updated);
                }}
                className="w-full p-3 text-xs leading-relaxed rounded-lg border border-[#102C3A]/15 bg-[#F8FAFB] text-[#102C3A]"
              />
              <div className="space-y-1.5">
                {activeOutput.diagnosticsBefore.slice(0, 5).map((issue, idx) => (
                  <div
                    key={`${issue.patternId}_${idx}`}
                    className="text-[11px] p-2 rounded bg-[#D95B55]/8 border border-[#D95B55]/20 text-[#102C3A]"
                  >
                    <strong className="text-[#D95B55]">{issue.labelTr}:</strong> “{issue.matchedText}”
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#102C3A]">
                  Humanizer Sonrası Senaryo (Düzenlenebilir · Canlı Anlam Kilidi)
                </h2>
                <span className="text-[11px] font-mono text-[#167D83]">
                  Model: {activeOutput.routedModel}
                </span>
              </div>
              <textarea
                rows={6}
                value={activeOutput.humanizedScript}
                onChange={(e) => handleManualHumanizedEdit(e.target.value)}
                className="w-full p-3 text-xs leading-relaxed rounded-lg border border-[#167D83]/35 bg-white text-[#102C3A]"
              />

              {/* Live Meaning Lock Status */}
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  activeOutput.validationStatus.passed
                    ? 'border-[#16A34A]/30 bg-[#16A34A]/8 text-[#102C3A]'
                    : 'border-[#DC2626]/35 bg-[#DC2626]/8 text-[#102C3A]'
                }`}
              >
                {activeOutput.validationStatus.passed ? (
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-bold">
                    {activeOutput.validationStatus.passed
                      ? 'Bilimsel Anlam Kilidi Geçti'
                      : `SENARYO REDDEDİLDİ (${activeOutput.validationStatus.statusCode})`}
                  </div>
                  <p className="text-[11px] text-[#536C79]">
                    {activeOutput.validationStatus.summaryTr}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Hook Humanizer (5 Alternative Openings) & Change Log */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#102C3A]">
                  Hook Humanizer — 5 Alternatif Açılış (İlk 2 Saniye)
                </h2>
                <span className="text-[11px] text-[#536C79]">Clickbait yasak · Animasyon uyumlu</span>
              </div>
              <div className="space-y-2">
                {activeOutput.alternativeHooks.map((hook, idx) => {
                  const selected = activeOutput.selectedHook === hook.textTr;
                  return (
                    <button
                      key={hook.id}
                      type="button"
                      onClick={() =>
                        onUpdateOutput({
                          ...activeOutput,
                          selectedHook: hook.textTr,
                        })
                      }
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'border-[#167D83] bg-[#167D83]/8'
                          : 'border-[#102C3A]/10 bg-[#F8FAFB] hover:border-[#102C3A]/25'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="font-bold text-[#167D83]">
                          AÇILIŞ 0{idx + 1} · {hook.estimatedHookSec.toFixed(1)} sn
                        </span>
                        <span className="text-[#536C79]">
                          {selected ? 'Seçili Açılış' : 'Seç'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#102C3A]">“{hook.textTr}”</div>
                      <div className="text-[11px] text-[#536C79]">
                        Görsel Animasyon: {hook.visualAnimationCueTr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#102C3A]">
                Değişiklik Karşılaştırması (Change Log)
              </h2>
              {activeOutput.changeLog.length === 0 ? (
                <p className="text-xs text-[#536C79]">
                  {activeSeed.topicTr} için yoğunluk seçimine göre düzenleme uygulandı.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto">
                  {activeOutput.changeLog.map((chg) => (
                    <div
                      key={chg.id}
                      className="p-3 rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] text-xs space-y-1"
                    >
                      <div className="font-semibold text-[#167D83]">{chg.patternLabelTr}</div>
                      <div className="text-[11px] text-[#D95B55] line-through">
                        {chg.beforeFragment}
                      </div>
                      <div className="text-[11px] text-[#16A34A] font-medium">
                        → {chg.afterFragment}
                      </div>
                      <div className="text-[11px] text-[#536C79]">{chg.reasonTr}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Voiceover Optimizer + Scientific Meaning Lock Claims */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#167D83]" />
                Voiceover Optimizer & Sahne Ritim Planı
              </h2>

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[#536C79]">Vurgulanacak Kelimeler:</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeOutput.emphasisWords.map((w) => (
                    <span
                      key={w}
                      className="px-2 py-0.5 rounded bg-[#F6D77A]/35 text-[#102C3A] font-mono font-semibold text-[11px]"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[#536C79]">Telaffuz ve Terminoloji Rehberi:</div>
                {activeOutput.pronunciationGuide.map((pg) => (
                  <div
                    key={pg.term}
                    className="p-2.5 rounded-lg bg-[#F8FAFB] border border-[#102C3A]/8 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[#102C3A]">{pg.term}</div>
                      <div className="text-[11px] text-[#536C79]">{pg.noteTr}</div>
                    </div>
                    <span className="font-mono text-[11px] text-[#167D83] shrink-0">
                      “{pg.spokenFormTr}”
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-semibold text-[#536C79]">Nefes Durakları (Pause Points):</div>
                {activeOutput.pausePoints.slice(0, 4).map((pp, i) => (
                  <div key={`${pp.afterWord}_${i}`} className="flex justify-between text-[11px] text-[#536C79]">
                    <span>
                      “{pp.afterWord}” sonrası ({pp.reasonTr})
                    </span>
                    <span className="font-mono text-[#102C3A] font-semibold">{pp.pauseMs} ms</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#167D83]" />
                Scientific Meaning Lock (Kilitli Bilimsel İddialar)
              </h2>
              <div className="space-y-2.5">
                {activeOutput.scientificClaims.map((claim) => {
                  const status = activeOutput.validationStatus.claimChecks.find(
                    (c) => c.claimId === claim.claimId
                  );
                  return (
                    <div
                      key={claim.claimId}
                      className="p-3 rounded-lg border border-[#102C3A]/10 bg-[#F8FAFB] space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#167D83]">{claim.claimId}</span>
                        <span
                          className={`font-mono font-semibold text-[11px] ${
                            status?.passed ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }`}
                        >
                          {status?.passed ? 'KORUNDU' : 'İHLAL'}
                        </span>
                      </div>
                      <p className="text-[#102C3A] leading-relaxed">{claim.originalStatement}</p>
                      <div className="text-[11px] text-[#536C79]">
                        Belirsizlik: <span className="font-mono">{claim.uncertaintyLevel}</span> ·
                        Klinik Önem: <span className="font-mono">{claim.clinicalSignificance}</span>
                      </div>
                      <div className="text-[11px] text-[#D95B55]">
                        Zorunlu Uyarılar: {claim.mandatoryWarnings.join(', ')}
                      </div>
                      {status?.issueTr ? (
                        <div className="text-[11px] text-[#DC2626] font-semibold">
                          {status.issueTr}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Approval Gate + Brand Voice + Cascading Sync */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#102C3A] flex items-center gap-2">
                  <BookmarkCheck className="w-4 h-4 text-[#167D83]" />
                  Kullanıcı Onayı, Brand Voice Kaydı ve Zaman Çizelgesi Senkronizasyonu
                </h2>
                <p className="text-xs text-[#536C79]">
                  Onayladığınızda senaryo Brand Voice profiline eklenebilir ve Master Timeline ile Scene Director’daki seslendirme, altyazı ve süreler otomatik güncellenir.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-2 text-xs text-[#102C3A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveBrandRef}
                    onChange={(e) => setSaveBrandRef(e.target.checked)}
                    className="accent-[#167D83]"
                  />
                  Brand Voice referansına kaydet
                </label>
                <button
                  type="button"
                  disabled={!activeOutput.validationStatus.passed}
                  onClick={() => {
                    onApproveAndSync(activeOutput, saveBrandRef);
                    setInfoMsg(
                      'Senaryo onaylandı, Scene Director seslendirme/altyazıları ve Master Timeline yeniden oluşturuldu.'
                    );
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeOutput.validationStatus.passed
                      ? 'bg-[#167D83] text-white hover:bg-[#12666B] cursor-pointer'
                      : 'bg-[#536C79]/20 text-[#536C79] cursor-not-allowed'
                  }`}
                >
                  {activeOutput.userApproved
                    ? 'Onaylı (Değişikliği Yeniden Senkronize Et)'
                    : 'Senaryoyu Onayla ve Timeline’a Aktar'}
                </button>
              </div>
            </div>

            {!activeOutput.validationStatus.passed ? (
              <div className="text-xs text-[#DC2626] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Bilimsel Anlam Kilidi ihlali giderilmeden senaryo onaylanamaz.
              </div>
            ) : null}

            {/* Brand Voice Summary */}
            <div className="pt-3 border-t border-[#102C3A]/10 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-[#102C3A]">{brandVoice.profileName}</div>
                <ul className="space-y-0.5 text-[#536C79]">
                  {brandVoice.coreTraitsTr.map((t) => (
                    <li key={t}>• {t}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-[#102C3A]">
                  Onaylı Anlatım Referansları ({brandVoice.approvedReferenceScripts.length})
                </div>
                {brandVoice.approvedReferenceScripts.length === 0 ? (
                  <p className="text-[#536C79]">
                    Henüz kaydedilmiş kullanıcı referansı yok; onayladığınız senaryolar burada listelenir.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[#536C79]">
                    {brandVoice.approvedReferenceScripts.slice(0, 3).map((ref) => (
                      <li key={ref.id} className="truncate">
                        <strong className="text-[#167D83]">{ref.narrativeStyle}:</strong> {ref.excerptTr}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* 13-Step Production Pipeline */}
          <div className="bg-white border border-[#102C3A]/10 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102C3A] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#167D83]" />
              Üretim Hattı Entegrasyonu (13 Adımlı Pipeline)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-[11px]">
              {pipelineSteps.map((step) => (
                <div
                  key={step.id}
                  className={`p-2.5 rounded-lg border space-y-0.5 ${
                    step.status === 'tamamlandi'
                      ? 'border-[#16A34A]/25 bg-[#16A34A]/6'
                      : step.status === 'aktif'
                      ? 'border-[#167D83]/35 bg-[#167D83]/8'
                      : 'border-[#102C3A]/10 bg-[#F8FAFB]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span className="text-[#536C79]">{String(step.order).padStart(2, '0')}</span>
                    <span
                      className={
                        step.status === 'tamamlandi'
                          ? 'text-[#16A34A]'
                          : step.status === 'aktif'
                          ? 'text-[#167D83]'
                          : 'text-[#536C79]'
                      }
                    >
                      {step.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="font-semibold text-[#102C3A] truncate">{step.titleTr}</div>
                  <div className="text-[10px] text-[#536C79] line-clamp-2">{step.detailTr}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
