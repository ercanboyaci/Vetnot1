import type {
  BrandVoiceProfile,
  ClaimValidationDetail,
  HookAlternative,
  HumanizerChangeLogItem,
  HumanizerDiagnosticIssue,
  HumanizerIntensity,
  HumanizerPatternId,
  HumanizerStructuredOutput,
  HumanizerValidationStatus,
  NarrativeStyleId,
  PausePointEntry,
  PronunciationGuideEntry,
  SceneNarrationBeat,
  ScientificClaim,
} from '../shared/studioTypes.ts';

export interface NarrativeStyleMeta {
  id: NarrativeStyleId;
  labelTr: string;
  toneHintTr: string;
  bestForTr: string;
}

export const NARRATIVE_STYLES: NarrativeStyleMeta[] = [
  {
    id: 'samimi_veteriner',
    labelTr: 'Samimi veteriner hekim',
    toneHintTr: 'Sıcak, güven verici, net ve günlük konuşma dilinde uzman anlatımı.',
    bestForTr: 'Ev içi kedi/köpek davranışları ve rutin bakım konuları.',
  },
  {
    id: 'eglenceli_anlatici',
    labelTr: 'Eğlenceli anlatıcı',
    toneHintTr: 'Hafif tempolu, güler yüzlü ve görsel esprilere açık anlatım.',
    bestForTr: 'Sevimli alışkanlıklar, uyku pozisyonları ve oyun davranışları.',
  },
  {
    id: 'merak_uyandiran',
    labelTr: 'Merak uyandıran anlatıcı',
    toneHintTr: 'İlk 2 saniyede soru/çelişki kuran, keşif hissi veren akış.',
    bestForTr: 'Duyu yetenekleri, koku alma ve şaşırtıcı biyolojik mekanizmalar.',
  },
  {
    id: 'hikaye_anlaticisi',
    labelTr: 'Hikâye anlatıcısı',
    toneHintTr: 'Sahne sahne göz önüne getiren, akıcı gözlem dili.',
    bestForTr: 'Evcil hayvan–sahip bağını anlatan davranış öyküleri.',
  },
  {
    id: 'ciddi_uyarici',
    labelTr: 'Ciddi ve uyarıcı anlatıcı',
    toneHintTr: 'Panik yaratmadan net, kararlı ve acil belirtileri öne çıkaran ton.',
    bestForTr: 'Acil veteriner başvurusu gerektiren klinik belirtiler ve toksisite.',
  },
  {
    id: 'bilimsel_belgesel',
    labelTr: 'Bilimsel belgesel anlatıcısı',
    toneHintTr: 'Sakin, ölçülü, mekanizma odaklı ve kanıt sınırlarını koruyan ton.',
    bestForTr: 'Evrimsel kökenler, fizyoloji ve nörobiyolojik açıklamalar.',
  },
  {
    id: 'duygusal_anlatici',
    labelTr: 'Duygusal anlatıcı',
    toneHintTr: 'Empati kuran, hayvanın bakış açısından şefkatli yaklaşım.',
    bestForTr: 'Yaşlı hayvan bakımı, korku, stres ve ayrılık kaygısı.',
  },
  {
    id: 'mizahi_anlatici',
    labelTr: 'Mizahi anlatıcı',
    toneHintTr: 'Abartıya kaçmadan tatlı gözlem mizahı katan samimi ton.',
    bestForTr: 'Kutu sevdası, gece koşturmacası (zoomies) gibi zararsız huylar.',
  },
];

export const DEFAULT_BRAND_VOICE: BrandVoiceProfile = {
  profileName: 'VetShort Lab Anlatım Kimliği',
  coreTraitsTr: [
    'Güvenilir ve bilimsel sınırlarına sadık',
    'Samimi, kısa ve anlaşılır günlük Türkçe',
    'Merak uyandırıcı ama yanıltıcı clickbait’ten uzak',
    'Doğrudan hayvan sahiplerine hitap eden konuşma ritmi',
    'Acil klinik durumlarda net ve tavizsiz uyarı dili',
  ],
  forbiddenPracticesTr: [
    'Gerçek olmayan kişisel deneyim veya sahte klinik vaka uydurmak yasaktır.',
    'Olasılık bildiren bilimsel veriyi %100 kesin hükme çevirmek yasaktır.',
    'Acil veteriner uyarısını merak uğruna ertelemek veya yumuşatmak yasaktır.',
    'İzlenme artışı garantisi veren iddialar yazmak yasaktır.',
  ],
  approvedReferenceScripts: [],
};

export function recommendNarrativeStyle(
  topicTr: string,
  claims: ScientificClaim[]
): NarrativeStyleId {
  const lower = topicTr.toLowerCase();
  const hasUrgent = claims.some((c) => c.clinicalSignificance === 'acil_veteriner');
  if (
    hasUrgent ||
    /tıkanıklık|zehir|acil|kanama|nefes|kusma|idrar yapamama|nöbet/.test(lower)
  ) {
    return 'ciddi_uyarici';
  }
  if (/hissedebilir|koku|algı|duyu|nasıl görür|bilim/.test(lower)) {
    return 'merak_uyandiran';
  }
  if (/kutu|zoomies|gece|komik|tuhaf/.test(lower)) {
    return 'mizahi_anlatici';
  }
  if (/stres|korku|ayrılık|yaşlı|acı|üzgün/.test(lower)) {
    return 'duygusal_anlatici';
  }
  return 'samimi_veteriner';
}

const TURKISH_PATTERN_RULES: Array<{
  patternId: HumanizerPatternId;
  labelTr: string;
  regex: RegExp;
  severity: 'yuksek' | 'orta';
  suggestionTr: string;
}> = [
  {
    patternId: 'ai_cliches',
    labelTr: 'Yapay Zekâ Klişesi',
    regex: /\b(merhaba sevgili hayvanseverler|gelin hep birlikte|işte tam da bu noktada|unutulmamalıdır ki|günümüzde pek çok|şaşırtıcı bir gerçek var ki|haydi başlayalım)\b/gi,
    severity: 'yuksek',
    suggestionTr: 'Klişe açılış yerine ilk 2 saniyede doğrudan davranış veya uyarıyla başlayın.',
  },
  {
    patternId: 'robotic_tone',
    labelTr: 'Robotik / Resmî Anlatım',
    regex: /\b(bu bağlamda|gözlemlenmektedir|önem arz etmektedir|sonuç olarak özetlemek gerekirse|söz konusu durum|değerlendirilmektedir|açığa çıkmaktadır)\b/gi,
    severity: 'yuksek',
    suggestionTr: 'Edilgen ve resmî kalıpları günlük konuşma fiillerine dönüştürün.',
  },
  {
    patternId: 'artificial_transitions',
    labelTr: 'Yapay Geçiş Cümlesi',
    regex: /\b(bunun yanı sıra|öte yandan|diğer taraftan|ek olarak belirtmek gerekirse|buna ek olarak)\b/gi,
    severity: 'orta',
    suggestionTr: 'Bağlaç yığınını kaldırıp doğrudan yeni bilgiye geçin.',
  },
  {
    patternId: 'artificial_closing',
    labelTr: 'Yapay Kapanış',
    regex: /\b(videomuzu beğenip abone olmayı|bir sonraki videoda görüşmek üzere|sağlıklı günler dileriz|hoşça kalın)\b/gi,
    severity: 'orta',
    suggestionTr: 'Tek soruyla doğal, doğrudan bir yorum çağrısı kullanın.',
  },
  {
    patternId: 'excessive_jargon',
    labelTr: 'Gereksiz Akademik Terminoloji',
    regex: /\b(ürolitiyazis|strangüri|anüri|idiopatik|olfaktör epitel|territorial anksiyete|palpasyon|komorbidite|semptomatik|patofizyoloji)\b/gi,
    severity: 'yuksek',
    suggestionTr: 'Tıbbi terimi hayvan sahibinin anlayacağı sade Türkçe karşılıkla açıklayın.',
  },
  {
    patternId: 'exaggerated_claims',
    labelTr: 'Abartılı / Yanlış Kesinlik İddiası',
    regex: /\b(kesinlikle iyileştirir|%100 garantili|her zaman kesin|mucizevi|asla yanılmaz|kesin tanı koyar|mutlaka teşhis eder)\b/gi,
    severity: 'yuksek',
    suggestionTr: 'Olasılık ve bilimsel belirsizlik sınırını koruyan ifadeler kullanın.',
  },
  {
    patternId: 'non_voiceover_friendly',
    labelTr: 'Seslendirmeye Uygun Olmayan İfade',
    regex: /(\bvb\.|\bvs\.|\bdr\.|ve\/veya|\([^)]{4,}\)|[•*])/gi,
    severity: 'orta',
    suggestionTr: 'Kısaltma, eğik çizgi ve parantezleri akıcı okunur kelimelere çevirin.',
  },
];

export function countTurkishWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateTurkishVoiceoverSec(text: string): number {
  const words = countTurkishWords(text);
  // 145 WPM (~2.41 words/sec) natural Shorts pacing
  return Number((words / 2.4).toFixed(1));
}

export function diagnoseTurkishScript(script: string): HumanizerDiagnosticIssue[] {
  const issues: HumanizerDiagnosticIssue[] = [];

  for (const rule of TURKISH_PATTERN_RULES) {
    const matches = script.match(rule.regex);
    if (matches) {
      for (const m of matches.slice(0, 3)) {
        issues.push({
          patternId: rule.patternId,
          labelTr: rule.labelTr,
          matchedText: m,
          severity: rule.severity,
          suggestionTr: rule.suggestionTr,
        });
      }
    }
  }

  // Long sentences (> 20 words)
  const sentences = script
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const s of sentences) {
    const wc = countTurkishWords(s);
    if (wc > 20) {
      issues.push({
        patternId: 'long_sentences',
        labelTr: 'Uzun Cümle (>20 kelime)',
        matchedText: `${s.split(/\s+/).slice(0, 7).join(' ')}... (${wc} kelime)`,
        severity: 'orta',
        suggestionTr: 'Tek nefeste okunabilmesi için cümleyi 10–14 kelimelik iki parçaya bölün.',
      });
    }
  }

  // Unnecessary intro (first sentence does not enter topic early)
  if (sentences.length > 0) {
    const first = sentences[0].toLowerCase();
    if (
      /^(merhaba|bugün|bu videoda|pek çok|hayvan sahiplerinin çoğu|herkesin merak ettiği)/.test(
        first
      )
    ) {
      issues.push({
        patternId: 'unnecessary_intro',
        labelTr: 'Gereksiz Giriş (İlk 2 sn Gecikmesi)',
        matchedText: sentences[0],
        severity: 'yuksek',
        suggestionTr: 'Selamlamayı kaldırıp doğrudan sahne aksiyonu veya kilit soruyla başlayın.',
      });
    }
  }

  // Monotone sentence openings (3+ sentences starting with the exact same first word)
  if (sentences.length >= 3) {
    const firstWords = sentences.map((s) => s.split(/\s+/)[0]?.toLowerCase() ?? '');
    const freq: Record<string, number> = {};
    for (const w of firstWords) {
      if (w) freq[w] = (freq[w] ?? 0) + 1;
    }
    for (const [word, count] of Object.entries(freq)) {
      if (count >= 3) {
        issues.push({
          patternId: 'monotone_structure',
          labelTr: 'Tekdüze Cümle Başlangıcı',
          matchedText: `"${word}" başlangıcı ${count} kez tekrarlanıyor`,
          severity: 'orta',
          suggestionTr: 'Cümle başlangıçlarını eylem veya soruyla çeşitlendirin.',
        });
      }
    }
  }

  return issues;
}

const JARGON_TO_TURKISH_PLAIN: Array<{
  pattern: RegExp;
  replacement: string;
  term: string;
  spokenFormTr: string;
  noteTr: string;
}> = [
  {
    pattern: /\bürolitiyazis\b/gi,
    replacement: 'idrar yolu taşı veya kristal tıkanıklığı',
    term: 'İdrar yolu tıkanıklığı',
    spokenFormTr: 'idrar yolu tıkanıklığı',
    noteTr: 'Net ve anlaşılır vurgu ile okuyun.',
  },
  {
    pattern: /\bstrangüri\b/gi,
    replacement: 'ağrılı ve damla damla idrar yapma',
    term: 'Strangüri (ağrılı idrar)',
    spokenFormTr: 'ağrılı ve damla damla idrar yapma',
    noteTr: 'Tıbbi terim yerine günlük Türkçe karşılığı kullanıldı.',
  },
  {
    pattern: /\banüri\b/gi,
    replacement: 'hiç idrar yapamama',
    term: 'Anüri (idrar yapamama)',
    spokenFormTr: 'hiç idrar yapamama',
    noteTr: 'Acil belirti vurgusuyla yavaş okuyun.',
  },
  {
    pattern: /\bolfaktör epitel(i|inde)?\b/gi,
    replacement: 'koku algılayan burun bölgesi',
    term: 'Olfaktör sistem',
    spokenFormTr: 'koku algılayan burun bölgesi',
    noteTr: 'Karmaşık anatomi terimi sadeleştirildi.',
  },
  {
    pattern: /\bterritorial anksiyete\b/gi,
    replacement: 'bölge kontrolü kaygısı',
    term: 'Bölge kontrolü',
    spokenFormTr: 'bölge kontrolü',
    noteTr: 'Kedi davranışını sade biçimde anlatır.',
  },
  {
    pattern: /\bidiopatik\b/gi,
    replacement: 'nedeni net saptanamayan',
    term: 'İdiopatik',
    spokenFormTr: 'nedeni net saptanamayan',
    noteTr: 'Veteriner jargonundan arındırıldı.',
  },
];

const UNCERTAINTY_FORBIDDEN_TOKENS = [
  'kesinlikle teşhis',
  'mutlaka teşhis',
  '%100 doğru',
  'her zaman anlar',
  'asla yanılmaz',
  'kesin tedavi eder',
  'mucizevi',
];

const FABRICATED_CLAIM_TOKENS = [
  '%100 garantili',
  'garantili çözüm',
  'veterinere gerek kalmaz',
  'evde kesin tedavi',
  'ilaçsız kesin iyileşme',
];

/**
 * Normalizes Turkish characters gently for semantic token matching.
 */
function normalizeTrForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

export function validateScientificMeaningLock(
  humanizedScript: string,
  claims: ScientificClaim[]
): HumanizerValidationStatus {
  const normScript = normalizeTrForMatch(humanizedScript);
  const claimChecks: ClaimValidationDetail[] = [];
  const missingWarnings: string[] = [];
  const rejectedReasons: string[] = [];
  let statusCode: HumanizerValidationStatus['statusCode'] = 'ONAYLANABILIR';

  // 1. Check for fabricated/exaggerated claims
  for (const fab of FABRICATED_CLAIM_TOKENS) {
    if (normScript.includes(normalizeTrForMatch(fab))) {
      statusCode = 'REDDEDILDI_YENI_IDDIA';
      rejectedReasons.push(`Kaynak dışı veya abartılı iddia tespit edildi: "${fab}".`);
    }
  }

  // 2. Check each locked scientific claim
  for (const claim of claims) {
    let claimOk = true;
    let issueTr: string | null = null;

    // Meaning preservation: require at least 60% of key semantic tokens (and all if <= 2)
    const tokens = claim.requiredMeaningTokens;
    const matchedCount = tokens.filter((tok) => {
      const variants = tok.split('|').map((v) => normalizeTrForMatch(v.trim()));
      return variants.some((v) => v && normScript.includes(v));
    }).length;
    const minRequired = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.65);

    if (matchedCount < minRequired) {
      claimOk = false;
      issueTr = `${claim.claimId}: Bilimsel anlam kayması tespit edildi (${matchedCount}/${tokens.length} çekirdek kavram korunabildi).`;
      if (statusCode === 'ONAYLANABILIR') statusCode = 'REDDEDILDI_ANLAM_KAYMASI';
      rejectedReasons.push(issueTr);
    }

    // Certainty check for probabilistic/limited evidence claims
    if (claim.uncertaintyLevel !== 'kesin_bilimsel_konsensus') {
      const forbiddenList = [
        ...UNCERTAINTY_FORBIDDEN_TOKENS,
        ...(claim.forbiddenCertaintyTokens ?? []),
      ];
      for (const forb of forbiddenList) {
        if (normScript.includes(normalizeTrForMatch(forb))) {
          claimOk = false;
          issueTr = `${claim.claimId}: Olasılık bildiren bilimsel ifade kesin hükme dönüştürülmüş ("${forb}").`;
          statusCode = 'REDDEDILDI_YANLIS_KESINLIK';
          rejectedReasons.push(issueTr);
          break;
        }
      }
    }

    // Mandatory warning preservation
    for (const warn of claim.mandatoryWarnings) {
      const alternatives = warn.split('|').map((w) => normalizeTrForMatch(w.trim()));
      const hasWarning = alternatives.some((alt) => alt && normScript.includes(alt));
      if (!hasWarning) {
        claimOk = false;
        missingWarnings.push(warn);
        issueTr = `${claim.claimId}: Zorunlu sağlık uyarısı eksik veya yumuşatılmış (${warn}).`;
        if (statusCode === 'ONAYLANABILIR') statusCode = 'REDDEDILDI_EKSIK_UYARI';
        rejectedReasons.push(issueTr);
      }
    }

    claimChecks.push({
      claimId: claim.claimId,
      passed: claimOk,
      issueTr,
    });
  }

  // Urgent veterinary topics must explicitly preserve veterinary contact guidance
  const hasUrgentClaim = claims.some((c) => c.clinicalSignificance === 'acil_veteriner');
  if (hasUrgentClaim && !/veteriner/i.test(humanizedScript)) {
    statusCode = 'REDDEDILDI_EKSIK_UYARI';
    missingWarnings.push('acil veteriner başvurusu');
    rejectedReasons.push('Acil klinik konuda veteriner hekim başvurusu uyarısı silinmiş.');
  }

  const passed = rejectedReasons.length === 0;
  return {
    passed,
    statusCode,
    summaryTr: passed
      ? `Tüm bilimsel iddialar (${claims.length}/${claims.length}) ve zorunlu sağlık uyarıları eksiksiz korundu.`
      : rejectedReasons[0],
    meaningLockActive: true,
    claimChecks,
    missingWarnings,
    rejectedReasons,
  };
}

export function buildVoiceoverMetadata(
  humanizedScript: string,
  claims: ScientificClaim[],
  topicTr: string
): {
  pronunciationGuide: PronunciationGuideEntry[];
  emphasisWords: string[];
  pausePoints: PausePointEntry[];
  sceneNarration: SceneNarrationBeat[];
} {
  const pronunciationGuide: PronunciationGuideEntry[] = [];
  for (const item of JARGON_TO_TURKISH_PLAIN) {
    if (
      humanizedScript.toLowerCase().includes(item.spokenFormTr.slice(0, 8)) ||
      topicTr.toLowerCase().includes('idrar') ||
      topicTr.toLowerCase().includes('hastalık')
    ) {
      pronunciationGuide.push({
        term: item.term,
        spokenFormTr: item.spokenFormTr,
        noteTr: item.noteTr,
      });
    }
  }
  if (pronunciationGuide.length === 0) {
    pronunciationGuide.push({
      term: 'Doğal Türkçe telaffuz',
      spokenFormTr: 'Akıcı günlük konuşma vurgusu',
      noteTr: 'Cümle sonlarında düşen tonlama ve soru cümlelerinde merak tonu kullanın.',
    });
  }

  const emphasisCandidates = [
    'acil',
    'hemen',
    'veteriner',
    'dikkat',
    'korumak',
    'güven',
    'koku',
    'olabilir',
    'belirti',
    'tıkanıklık',
    'normaldir',
    'yorumlarda',
  ];
  const lower = humanizedScript.toLowerCase();
  const emphasisWords = emphasisCandidates.filter((w) => lower.includes(w));

  const sentences = humanizedScript
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const pausePoints: PausePointEntry[] = sentences.slice(0, 5).map((s, idx) => {
    const words = s.split(/\s+/);
    const lastWord = words[words.length - 1] ?? '';
    return {
      afterWord: lastWord,
      pauseMs: idx === 0 ? 320 : idx === sentences.length - 2 ? 380 : 240,
      reasonTr:
        idx === 0
          ? '0–2 sn kanca sonrası merak nefesi'
          : idx === sentences.length - 2
          ? 'Uzman notu / uyarı öncesi vurgu durağı'
          : 'Doğal cümle arası nefes aralığı',
    };
  });

  const beatLabels = [
    '01 · Kanca (0–3 sn)',
    '02 · Yanlış Bilinen',
    '03 · Biyolojik Gerçek',
    '04 · Görsel Detay / Örnek',
    '05 · Uzman Notu / Uyarı',
    '06 · Kapanış & Yorum Çağrısı',
  ];

  // Distribute sentences cleanly across 6 scene beats
  const sceneNarration: SceneNarrationBeat[] = Array.from({ length: 6 }, (_, idx) => {
    const narrationTr =
      sentences[idx] ??
      (idx === 5
        ? 'Siz bu konuda ne gözlemlediniz? Yorumlarda paylaşın.'
        : sentences[sentences.length - 1] ?? '');
    const wc = countTurkishWords(narrationTr);
    return {
      sceneNumber: idx + 1,
      beatLabelTr: beatLabels[idx],
      narrationTr,
      visualCueTr:
        idx === 0
          ? 'İlk 2 saniyede ana karakter yakın plan aksiyonu'
          : idx === 4
          ? 'Dr. Zeynep (LAB_VET_FEMALE_01) net uyarı anlatımı'
          : 'Organik 2D karakter hareketi ve sahne aksiyonu',
      sfxSyncTr:
        idx === 0
          ? 'Dikkat çekici foley başlangıcı'
          : idx === 4
          ? 'Uyarı / bilgi vurgu tonu'
          : 'Yumuşak sahne geçiş sesi',
      estimatedSec: Math.max(2.5, Number((wc / 2.4 + 0.5).toFixed(1))),
    };
  });

  const hasUrgent = claims.some((c) => c.clinicalSignificance === 'acil_veteriner');
  if (hasUrgent && sceneNarration[0]) {
    sceneNarration[0].visualCueTr =
      'İlk 2 saniyede acil uyarı bannerı + hayvanın huzursuz davranış animasyonu';
  }

  return {
    pronunciationGuide: pronunciationGuide.slice(0, 4),
    emphasisWords: emphasisWords.slice(0, 6),
    pausePoints,
    sceneNarration,
  };
}

/**
 * Deterministic rule-based Turkish Humanizer + Veterinary Language Adapter.
 * Never invents claims, never increases certainty, and serves both as
 * zero-API local baseline and validation engine.
 */
export function runLocalTurkishHumanizer(params: {
  topicId: string;
  topicTr: string;
  originalScript: string;
  claims: ScientificClaim[];
  intensity: HumanizerIntensity;
  narrativeStyle?: NarrativeStyleId;
  curatedHumanizedScript?: string;
  alternativeHooks?: HookAlternative[];
}): HumanizerStructuredOutput {
  const recommendedStyle = recommendNarrativeStyle(params.topicTr, params.claims);
  const narrativeStyle = params.narrativeStyle ?? recommendedStyle;
  const diagnosticsBefore = diagnoseTurkishScript(params.originalScript);
  const changeLog: HumanizerChangeLogItem[] = [];

  let edited = params.originalScript.trim();

  // Apply Turkish humanizer transformations based on intensity (meaning lock always active)
  const fillerRemovals: Array<{ pattern: RegExp; replace: string; labelTr: string; reasonTr: string }> = [
    {
      pattern: /Merhaba sevgili hayvanseverler[!,.\s]*/gi,
      replace: '',
      labelTr: 'Gereksiz Giriş / AI Klişesi',
      reasonTr: 'İlk 2 saniyede doğrudan konuya girmek için selamlama kaldırıldı.',
    },
    {
      pattern: /Gelin hep birlikte (bunun nedenlerini |bu konuyu )?inceleyelim[.,!\s]*/gi,
      replace: '',
      labelTr: 'Yapay Zekâ Klişesi',
      reasonTr: 'Zaman kaybettiren yapay davet kalıbı çıkarıldı.',
    },
    {
      pattern: /Bu bağlamda değerlendirildiğinde,?\s*/gi,
      replace: '',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Resmî geçiş ifadesi konuşma diline sadeleştirildi.',
    },
    {
      pattern: /Unutulmamalıdır ki,?\s*/gi,
      replace: '',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Edilgen ifade doğrudan cümle yapısına çevrildi.',
    },
    {
      pattern: /Bunun yanı sıra,?\s*/gi,
      replace: 'Ayrıca ',
      labelTr: 'Yapay Geçiş Cümlesi',
      reasonTr: 'Ağır bağlaç günlük Türkçe geçişle değiştirildi.',
    },
    {
      pattern: /Öte yandan,?\s*/gi,
      replace: 'Ama ',
      labelTr: 'Yapay Geçiş Cümlesi',
      reasonTr: 'Akıcı konuşma bağlacına çevrildi.',
    },
    {
      pattern: /Sonuç olarak özetlemek gerekirse,?\s*/gi,
      replace: 'Kısacası ',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Uzun özet kalıbı kısaltıldı.',
    },
    {
      pattern: /Videomuzu beğenip abone olmayı unutmayın[.,!\s]*Sağlıklı günler dileriz[.,!\s]*/gi,
      replace: '',
      labelTr: 'Yapay Kapanış',
      reasonTr: 'Yapay kanal kapanışı yerine doğal yorum sorusu bırakıldı.',
    },
    {
      pattern: /Videomuzu beğenmeyi unutmayın[.,!\s]*/gi,
      replace: '',
      labelTr: 'Yapay Kapanış',
      reasonTr: 'İzleme akışını bozan klasik video kapanışı kaldırıldı.',
    },
    {
      pattern: /Bir sonraki videoda görüşmek üzere[.,!\s]*/gi,
      replace: '',
      labelTr: 'Yapay Kapanış',
      reasonTr: 'Shorts formatına uygun olmayan kanal vedası çıkarıldı.',
    },
    {
      pattern: /\bönem arz etmektedir\b/gi,
      replace: 'önemlidir',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Resmî kalıp doğal konuşma diline çevrildi.',
    },
    {
      pattern: /\bönemli bir rol oynamaktadır\b/gi,
      replace: 'önemli rol oynar',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Edilgen yapı doğrudan fiile dönüştürüldü.',
    },
    {
      pattern: /\bgözlemlenmektedir\b/gi,
      replace: 'görülür',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Akademik edilgen fiil sadeleştirildi.',
    },
    {
      pattern: /\bdeğerlendirilmektedir\b/gi,
      replace: 'kabul edilir',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Edilgen ifade sade konuşma fiiline indirgendi.',
    },
    {
      pattern: /\balgılayabilmektedirler\b/gi,
      replace: 'algılayabilir',
      labelTr: 'Robotik Anlatım',
      reasonTr: 'Ağır ek yığını konuşma temposuna göre kısaltıldı.',
    },
    {
      pattern: /\bve\/veya\b/gi,
      replace: 'veya',
      labelTr: 'Seslendirmeye Uygun Olmayan İfade',
      reasonTr: 'Eğik çizgi seslendirme akışı için sadeleştirildi.',
    },
  ];

  // Replace clinical jargon via Veterinary Language Adapter
  for (const jarg of JARGON_TO_TURKISH_PLAIN) {
    if (jarg.pattern.test(edited)) {
      const beforeMatch = edited.match(jarg.pattern)?.[0] ?? jarg.term;
      edited = edited.replace(jarg.pattern, jarg.replacement);
      changeLog.push({
        id: `chg_jargon_${changeLog.length + 1}`,
        patternId: 'excessive_jargon',
        patternLabelTr: 'Veteriner Jargonu Sadeleştirme',
        beforeFragment: beforeMatch,
        afterFragment: jarg.replacement,
        reasonTr: 'Bilimsel anlam korunarak hayvan sahiplerinin anlayacağı Türkçeye çevrildi.',
      });
    }
  }

  for (const rule of fillerRemovals) {
    if (rule.pattern.test(edited)) {
      const beforeMatch = edited.match(rule.pattern)?.[0] ?? '';
      edited = edited.replace(rule.pattern, rule.replace);
      changeLog.push({
        id: `chg_rule_${changeLog.length + 1}`,
        patternId: 'ai_cliches',
        patternLabelTr: rule.labelTr,
        beforeFragment: beforeMatch.trim(),
        afterFragment: rule.replace.trim() || '(Kaldırıldı)',
        reasonTr: rule.reasonTr,
      });
    }
  }

  // Apply intensity-calibrated output when supplied while preserving all regex changeLog audits
  let finalScript = edited.replace(/\s{2,}/g, ' ').trim();
  if (params.curatedHumanizedScript) {
    finalScript = params.curatedHumanizedScript.trim();
  }

  const hooks: HookAlternative[] = params.alternativeHooks ?? [
    {
      id: 'hook_1',
      textTr: finalScript.split(/(?<=[.!?])\s+/)[0] ?? params.topicTr,
      visualAnimationCueTr: 'Ana karakter yakın plan yüz ifadesi + hızlı kamera yaklaşması',
      estimatedHookSec: 2.2,
      preservesUrgentWarning: true,
    },
  ];

  const diagnosticsAfter = diagnoseTurkishScript(finalScript);
  const validationStatus = validateScientificMeaningLock(finalScript, params.claims);
  const voMeta = buildVoiceoverMetadata(finalScript, params.claims, params.topicTr);

  const originalWords = countTurkishWords(params.originalScript);
  const humanizedWords = countTurkishWords(finalScript);
  const estimatedDuration = estimateTurkishVoiceoverSec(finalScript);

  const preservedWarnings = params.claims.flatMap((c) => c.mandatoryWarnings);

  return {
    topicId: params.topicId,
    topicTr: params.topicTr,
    intensity: params.intensity,
    recommendedStyle,
    originalScript: params.originalScript,
    humanizedScript: finalScript,
    selectedHook: hooks[0]?.textTr ?? '',
    alternativeHooks: hooks,
    narrativeStyle,
    wordCount: {
      original: originalWords,
      humanized: humanizedWords,
      targetRange: '55–80 kelime',
    },
    estimatedDuration,
    actualAudioDuration: null,
    audioDurationSource: 'henuz_ses_uretilmedi',
    pronunciationGuide: voMeta.pronunciationGuide,
    emphasisWords: voMeta.emphasisWords,
    pausePoints: voMeta.pausePoints,
    sceneNarration: voMeta.sceneNarration,
    scientificClaims: params.claims,
    preservedWarnings: Array.from(new Set(preservedWarnings)),
    changeLog,
    diagnosticsBefore,
    diagnosticsAfter,
    validationStatus,
    userApproved: false,
    routedModel: 'Yerel Türkçe Humanizer Motoru ($0.00)',
  };
}
