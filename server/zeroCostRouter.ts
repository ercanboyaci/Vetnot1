import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ModelInfo, RouterLogEntry } from '../src/shared/studioTypes.ts';

export const ALLOWED_FREE_MODELS: ModelInfo[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Varsayılan Ücretsiz)',
    tier: 'free',
    roleTr: 'Senaryo, bilimsel doğrulama planı, JSON sahne planlama ve SVG denetimi',
    status: 'allowed',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite (Ücretsiz Yedek)',
    tier: 'free',
    roleTr: 'Kota baskısı veya 429 durumunda sıfır maliyetli hızlı yedek model',
    status: 'allowed',
  },
];

export const BLOCKED_PAID_MODELS: ModelInfo[] = [
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    tier: 'paid',
    roleTr: 'Ücretli model politikası nedeniyle engellendi',
    status: 'blocked',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    tier: 'paid',
    roleTr: 'Ücretli model politikası nedeniyle engellendi',
    status: 'blocked',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    tier: 'paid',
    roleTr: 'Ücretli model politikası nedeniyle engellendi',
    status: 'blocked',
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Gemini 3 Pro Image',
    tier: 'paid',
    roleTr: 'Ücretli görsel modeli — yerel 2D SVG/PixiJS motoru kullanılır',
    status: 'blocked',
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3',
    tier: 'paid',
    roleTr: 'Ücretli görsel modeli — yerel 2D SVG/PixiJS motoru kullanılır',
    status: 'blocked',
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Gemini 3.1 Flash Lite Image',
    tier: 'paid',
    roleTr: 'Ücretli görsel modeli — yerel 2D SVG/PixiJS motoru kullanılır',
    status: 'blocked',
  },
  {
    id: 'gemini-omni-1.2-flash',
    label: 'Gemini Omni 1.2 Flash',
    tier: 'paid',
    roleTr: 'Ücretli video modeli — tarayıcı içi 2D render motoru kullanılır',
    status: 'blocked',
  },
  {
    id: 'genie-4',
    label: 'Genie 4',
    tier: 'paid',
    roleTr: 'Ücretli 3D/dünya modeli — sistem kuralı gereği engellendi',
    status: 'blocked',
  },
  {
    id: 'lyria-3-clip-preview',
    label: 'Lyria 3 Clip',
    tier: 'paid',
    roleTr: 'Ücretli müzik modeli — Web Audio API sentezi kullanılır',
    status: 'blocked',
  },
  {
    id: 'lyria-3-pro-preview',
    label: 'Lyria 3 Pro',
    tier: 'paid',
    roleTr: 'Ücretli müzik modeli — Web Audio API sentezi kullanılır',
    status: 'blocked',
  },
];

const usageLog: RouterLogEntry[] = [];

function recordLog(entry: Omit<RouterLogEntry, 'id' | 'timestamp'>): RouterLogEntry {
  const full: RouterLogEntry = {
    ...entry,
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  usageLog.unshift(full);
  if (usageLog.length > 50) {
    usageLog.length = 50;
  }
  return full;
}

export function getUsageLog(): RouterLogEntry[] {
  return [...usageLog];
}

export function isModelAllowed(modelId: string): boolean {
  return ALLOWED_FREE_MODELS.some((m) => m.id === modelId);
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.toLowerCase().includes('quota')
  );
}

export async function runFreeTierProbe(requestedModel = 'gemini-4-hydrogen'): Promise<{
  ok: boolean;
  routedModel: string;
  latencyMs: number;
  responseText?: string;
  error?: string;
  logEntry: RouterLogEntry;
}> {
  const startedAt = Date.now();

  if (!isModelAllowed(requestedModel)) {
    const logEntry = recordLog({
      requestedModel,
      routedModel: 'BLOCKED',
      action: 'Ücretsiz Kota Kontrolü',
      outcome: 'blocked',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${requestedModel} ücretli model listesinde olduğu için Zero Cost Router tarafından engellendi.`,
    });
    return {
      ok: false,
      routedModel: 'BLOCKED',
      latencyMs: logEntry.latencyMs,
      error: logEntry.detailTr,
      logEntry,
    };
  }

  let ai: GoogleGenAI;
  try {
    ai = getClient();
  } catch {
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Ücretsiz Kota Kontrolü',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: 'GEMINI_API_KEY sunucu ortamında tanımlı değil. Ayarlar > Gizli Anahtarlar üzerinden kontrol edin.',
    });
    return {
      ok: false,
      routedModel: requestedModel,
      latencyMs: logEntry.latencyMs,
      error: logEntry.detailTr,
      logEntry,
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: requestedModel,
      contents: 'Yanıt olarak yalnızca "VETSHORT_FREE_OK" yaz.',
      config:
        requestedModel === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : undefined,
    });

    const latencyMs = Date.now() - startedAt;
    const text = (response.text ?? '').trim();
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Ücretsiz Kota Kontrolü',
      outcome: 'success',
      costUsd: 0,
      latencyMs,
      detailTr: `Ücretsiz model yanıt verdi (${text || 'boş metin'}). Ücretlendirme: $0.00.`,
    });

    return {
      ok: true,
      routedModel: requestedModel,
      latencyMs,
      responseText: text,
      logEntry,
    };
  } catch (err) {
    if (requestedModel === 'gemini-4-hydrogen' && isQuotaOrRateLimitError(err)) {
      const fallbackModel = 'gemini-3.5-flash-lite';
      try {
        const fallbackResp = await ai.models.generateContent({
          model: fallbackModel,
          contents: 'Yanıt olarak yalnızca "VETSHORT_FREE_FALLBACK_OK" yaz.',
        });
        const latencyMs = Date.now() - startedAt;
        const text = (fallbackResp.text ?? '').trim();
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Ücretsiz Kota Yedek Geçişi',
          outcome: 'fallback',
          costUsd: 0,
          latencyMs,
          detailTr: `Birincil kota doldu; ücretli modele geçilmedi, ücretsiz ${fallbackModel} kullanıldı.`,
        });
        return {
          ok: true,
          routedModel: fallbackModel,
          latencyMs,
          responseText: text,
          logEntry,
        };
      } catch (fallbackErr) {
        const latencyMs = Date.now() - startedAt;
        const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Ücretsiz Kota Kontrolü',
          outcome: 'error',
          costUsd: 0,
          latencyMs,
          detailTr: `Her iki ücretsiz modelde kota veya erişim hatası: ${msg}`,
        });
        return {
          ok: false,
          routedModel: fallbackModel,
          latencyMs,
          error: logEntry.detailTr,
          logEntry,
        };
      }
    }

    const latencyMs = Date.now() - startedAt;
    const msg = err instanceof Error ? err.message : String(err);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Ücretsiz Kota Kontrolü',
      outcome: 'error',
      costUsd: 0,
      latencyMs,
      detailTr: `API çağrısı başarısız: ${msg}`,
    });
    return {
      ok: false,
      routedModel: requestedModel,
      latencyMs,
      error: logEntry.detailTr,
      logEntry,
    };
  }
}

export async function analyzeTopicWithFreeRouter(
  topic: string,
  requestedModel = 'gemini-4-hydrogen'
): Promise<{
  ok: boolean;
  routedModel: string;
  data?: {
    topicSummaryTr: string;
    species: string;
    hookSuggestionTr: string;
    scientificFocusTr: string;
    recommendedExpression: string;
    safetyCheckTr: string;
  };
  error?: string;
  logEntry: RouterLogEntry;
}> {
  const startedAt = Date.now();

  if (!isModelAllowed(requestedModel)) {
    const logEntry = recordLog({
      requestedModel,
      routedModel: 'BLOCKED',
      action: 'Konu Ön Analizi',
      outcome: 'blocked',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${requestedModel} ücretli model olduğu için engellendi.`,
    });
    return { ok: false, routedModel: 'BLOCKED', error: logEntry.detailTr, logEntry };
  }

  let ai: GoogleGenAI;
  try {
    ai = getClient();
  } catch {
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Konu Ön Analizi',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: 'GEMINI_API_KEY sunucuda bulunamadı.',
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }

  const executeModel = async (modelId: string) => {
    const resp = await ai.models.generateContent({
      model: modelId,
      contents: `VetShort Lab (YouTube Shorts kedi/köpek davranış ve veteriner bilgilendirme kanalı) için şu konuyu analiz et: "${topic}". Sahte DOI veya kaynak uydurma. Sade, bilimsel açıdan sorumlu Türkçe kullan.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topicSummaryTr: { type: Type.STRING, description: 'Konunun kısa 1 cümlelik özeti' },
            species: { type: Type.STRING, description: 'Kedi, Köpek veya Her İkisi' },
            hookSuggestionTr: { type: Type.STRING, description: '0-3 sn merak uyandırıcı kanca cümlesi' },
            scientificFocusTr: { type: Type.STRING, description: 'Açıklanacak temel biyolojik/davranışsal mekanizma' },
            recommendedExpression: {
              type: Type.STRING,
              description: 'LAB_CAT_01 için önerilen ifade: neutral, happy, curious, surprised, sad, scared, angry, sleepy, relaxed, excited, worried, pain',
            },
            safetyCheckTr: { type: Type.STRING, description: 'Veteriner uyarısı gerekip gerekmediği hakkında kısa not' },
          },
        },
        ...(modelId === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });
    const parsed = JSON.parse((resp.text ?? '{}').trim());
    return parsed;
  };

  try {
    const data = await executeModel(requestedModel);
    const latencyMs = Date.now() - startedAt;
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Konu Ön Analizi',
      outcome: 'success',
      costUsd: 0,
      latencyMs,
      detailTr: `"${topic.slice(0, 40)}" konusu ücretsiz ${requestedModel} ile analiz edildi.`,
    });
    return { ok: true, routedModel: requestedModel, data, logEntry };
  } catch (err) {
    if (requestedModel === 'gemini-4-hydrogen' && isQuotaOrRateLimitError(err)) {
      const fallbackModel = 'gemini-3.5-flash-lite';
      try {
        const data = await executeModel(fallbackModel);
        const latencyMs = Date.now() - startedAt;
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Konu Ön Analizi (Yedek)',
          outcome: 'fallback',
          costUsd: 0,
          latencyMs,
          detailTr: `Kota nedeniyle ücretsiz ${fallbackModel} modeline geçildi.`,
        });
        return { ok: true, routedModel: fallbackModel, data, logEntry };
      } catch (fallbackErr) {
        const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Konu Ön Analizi',
          outcome: 'error',
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          detailTr: `Ücretsiz yedek model de başarısız: ${msg}`,
        });
        return { ok: false, routedModel: fallbackModel, error: logEntry.detailTr, logEntry };
      }
    }

    const msg = err instanceof Error ? err.message : String(err);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Konu Ön Analizi',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `Analiz hatası: ${msg}`,
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }
}

import { rebuildMasterTimeline } from '../src/director/timelineEngine.ts';
import type {
  AiDirectorPlan,
  CameraMovementType,
  CameraShotType,
  CharacterId,
  EnvironmentId,
  FacialExpressionId,
  MasterTimelineJson,
  NarrativeBeatType,
  SceneDirective,
} from '../src/shared/studioTypes.ts';

const VALID_CHAR_IDS = new Set<CharacterId>([
  'LAB_CAT_01',
  'LAB_DOG_01',
  'LAB_KITTEN_01',
  'LAB_PUPPY_01',
  'LAB_OWNER_FEMALE_01',
  'LAB_VET_FEMALE_01',
]);

const VALID_ENV_IDS = new Set<EnvironmentId>([
  'koridor_kapi',
  'banyo',
  'oturma_odasi',
  'mutfak',
  'veteriner_klinigi',
  'dis_mekan_bahce',
]);

const VALID_EXPRESSIONS = new Set<FacialExpressionId>([
  'neutral',
  'happy',
  'curious',
  'surprised',
  'sad',
  'scared',
  'angry',
  'sleepy',
  'relaxed',
  'excited',
  'worried',
  'pain',
]);

const VALID_SHOTS = new Set<CameraShotType>([
  'wide',
  'medium',
  'close_up',
  'low_angle',
  'over_shoulder',
]);

const VALID_CAM_MOVES = new Set<CameraMovementType>([
  'static',
  'push_in',
  'pull_out',
  'pan_left',
  'pan_right',
  'follow_character',
]);

const VALID_BEATS: NarrativeBeatType[] = [
  'hook',
  'myth_setup',
  'biological_truth',
  'instinct_detail',
  'vet_note',
  'cta_outro',
];

export async function generateStoryboardWithFreeRouter(
  topic: string,
  targetSpecies: 'cat' | 'dog' | 'mixed' = 'cat',
  requestedModel = 'gemini-4-hydrogen'
): Promise<{
  ok: boolean;
  routedModel: string;
  timeline?: MasterTimelineJson;
  error?: string;
  logEntry: RouterLogEntry;
}> {
  const startedAt = Date.now();

  if (!isModelAllowed(requestedModel)) {
    const logEntry = recordLog({
      requestedModel,
      routedModel: 'BLOCKED',
      action: 'AI Director Storyboard Üretimi',
      outcome: 'blocked',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${requestedModel} ücretli model politikası nedeniyle engellendi.`,
    });
    return { ok: false, routedModel: 'BLOCKED', error: logEntry.detailTr, logEntry };
  }

  let ai: GoogleGenAI;
  try {
    ai = getClient();
  } catch {
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'AI Director Storyboard Üretimi',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: 'GEMINI_API_KEY sunucu ortamında tanımlı değil.',
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }

  const prompt = `Sen VetShort Lab (Vet Not tarzı sade, samimi, güven verici, 7. sınıf seviyesinde anlaşılır) YouTube Shorts içerik stratejisti ve Code Engine sahne yönetmenisin.
Konu: "${topic}" (Hedef Tür: ${targetSpecies === 'dog' ? 'Köpek' : targetSpecies === 'mixed' ? 'Kedi ve Köpek' : 'Kedi'}).

Kurallar:
- Toplam süresi 28 saniyeye yakın (6 sahne, her biri 3.0–6.5 sn) 9:16 dikey Shorts planla.
- 4 bölümlü anlatım yapısını takip et:
  1) Kanca (0–3.5 sn): Merak uyandırıcı giriş + 3–5 kelimelik kapak yazısı
  2) Asıl Sebep (yanlış bilinen + net biyolojik gerçek)
  3) Uzman Notu (ne zaman normal, ne zaman veterinere gidilmeli)
  4) Kapanış ve Yorum Çağrısı
- Karakter kimlikleri YALNIZCA şu listeden olmalı: LAB_CAT_01, LAB_DOG_01, LAB_KITTEN_01, LAB_PUPPY_01, LAB_OWNER_FEMALE_01, LAB_VET_FEMALE_01.
- Ortamlar YALNIZCA şu listeden olmalı: koridor_kapi, banyo, oturma_odasi, mutfak, veteriner_klinigi, dis_mekan_bahce.
- İfadeler YALNIZCA: neutral, happy, curious, surprised, sad, scared, angry, sleepy, relaxed, excited, worried, pain.
- Kedi hareketleri: walk, trot, run, sit, lie, jump, sniff, stretch, knead, scared, pain_idle.
- Sahte DOI/makale uydurma.`;

  const runModel = async (modelId: string) => {
    const resp = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titleTr: { type: Type.STRING },
            hookFormulaTr: { type: Type.STRING },
            commonMythTr: { type: Type.STRING },
            biologicalTruthTr: { type: Type.STRING },
            clinicalWarningTr: { type: Type.STRING },
            commentCtaTr: { type: Type.STRING },
            titleCandidatesTr: { type: Type.ARRAY, items: { type: Type.STRING } },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  titleTr: { type: Type.STRING },
                  durationSec: { type: Type.NUMBER },
                  characterId: { type: Type.STRING },
                  secondaryCharacterId: { type: Type.STRING },
                  motion: { type: Type.STRING },
                  expression: { type: Type.STRING },
                  environment: { type: Type.STRING },
                  props: { type: Type.ARRAY, items: { type: Type.STRING } },
                  shotType: { type: Type.STRING },
                  cameraMovement: { type: Type.STRING },
                  voiceoverTextTr: { type: Type.STRING },
                  subtitle1Tr: { type: Type.STRING },
                  subtitle2Tr: { type: Type.STRING },
                  sfxCueTr: { type: Type.STRING },
                  coverTextTr: { type: Type.STRING },
                  visualNoteTr: { type: Type.STRING },
                },
              },
            },
          },
        },
        ...(modelId === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });

    const raw = JSON.parse((resp.text ?? '{}').trim()) as {
      titleTr?: string;
      hookFormulaTr?: string;
      commonMythTr?: string;
      biologicalTruthTr?: string;
      clinicalWarningTr?: string;
      commentCtaTr?: string;
      titleCandidatesTr?: string[];
      scenes?: Array<{
        titleTr?: string;
        durationSec?: number;
        characterId?: string;
        secondaryCharacterId?: string;
        motion?: string;
        expression?: string;
        environment?: string;
        props?: string[];
        shotType?: string;
        cameraMovement?: string;
        voiceoverTextTr?: string;
        subtitle1Tr?: string;
        subtitle2Tr?: string;
        sfxCueTr?: string;
        coverTextTr?: string;
        visualNoteTr?: string;
      }>;
    };

    const rawScenes = Array.isArray(raw.scenes) ? raw.scenes.slice(0, 6) : [];
    const defaultChar: CharacterId = targetSpecies === 'dog' ? 'LAB_DOG_01' : 'LAB_CAT_01';

    const normalizedScenes: SceneDirective[] = Array.from({ length: 6 }, (_, idx) => {
      const item = rawScenes[idx] ?? {};
      const dur =
        typeof item.durationSec === 'number' && Number.isFinite(item.durationSec)
          ? Math.max(2.5, Math.min(8, Number(item.durationSec.toFixed(1))))
          : [3.5, 5.0, 6.0, 5.0, 5.0, 3.5][idx];

      const primaryChar: CharacterId = VALID_CHAR_IDS.has(item.characterId as CharacterId)
        ? (item.characterId as CharacterId)
        : idx === 4
        ? 'LAB_VET_FEMALE_01'
        : defaultChar;

      const secondaryChar: CharacterId | null =
        item.secondaryCharacterId &&
        item.secondaryCharacterId !== primaryChar &&
        VALID_CHAR_IDS.has(item.secondaryCharacterId as CharacterId)
          ? (item.secondaryCharacterId as CharacterId)
          : null;

      const env: EnvironmentId = VALID_ENV_IDS.has(item.environment as EnvironmentId)
        ? (item.environment as EnvironmentId)
        : idx === 4
        ? 'veteriner_klinigi'
        : 'oturma_odasi';

      const expr: FacialExpressionId = VALID_EXPRESSIONS.has(item.expression as FacialExpressionId)
        ? (item.expression as FacialExpressionId)
        : idx === 0
        ? 'curious'
        : 'neutral';

      const shot: CameraShotType = VALID_SHOTS.has(item.shotType as CameraShotType)
        ? (item.shotType as CameraShotType)
        : 'medium';

      const camMove: CameraMovementType = VALID_CAM_MOVES.has(
        item.cameraMovement as CameraMovementType
      )
        ? (item.cameraMovement as CameraMovementType)
        : 'push_in';

      const voText = item.voiceoverTextTr?.trim() || `${topic} — Sahne ${idx + 1}`;
      const sub1 = item.subtitle1Tr?.trim() || voText.split(' ').slice(0, 5).join(' ');
      const sub2 = item.subtitle2Tr?.trim() || voText.split(' ').slice(5, 10).join(' ');
      const halfDur = Number((dur / 2).toFixed(2));

      return {
        sceneId: `scene_0${idx + 1}`,
        sceneNumber: idx + 1,
        titleTr: item.titleTr?.trim() || `Sahne ${idx + 1}`,
        narrativeBeat: VALID_BEATS[idx] ?? 'biological_truth',
        durationSec: dur,
        startSec: 0,
        endSec: 0,
        approved: false,
        sceneHash: '',
        characterId: primaryChar,
        secondaryCharacterId: secondaryChar,
        characterPosition: {
          xNorm: secondaryChar ? 0.36 : 0.52,
          yNorm: 0.72,
          scale: 1.04,
          flipX: false,
        },
        secondaryPosition: secondaryChar
          ? { xNorm: 0.7, yNorm: 0.74, scale: 0.84, flipX: true }
          : null,
        motion: item.motion?.trim() || (idx === 0 ? 'sniff' : idx === 2 ? 'walk' : 'sit'),
        expression: expr,
        secondaryExpression: secondaryChar ? 'curious' : undefined,
        environment: env,
        props: Array.isArray(item.props) && item.props.length > 0 ? item.props.slice(0, 3) : ['ev zemini'],
        camera: {
          shotType: shot,
          movement: camMove,
          startZoom: camMove === 'pull_out' ? 1.15 : 1.0,
          endZoom: camMove === 'push_in' ? 1.16 : 1.02,
          panX: camMove === 'pan_right' ? 12 : camMove === 'pan_left' ? -12 : 0,
          panY: 0,
        },
        voiceover: {
          textTr: voText,
          startOffsetSec: 0.1,
          durationSec: Math.max(1, Number((dur - 0.25).toFixed(2))),
        },
        subtitles: [
          {
            id: `sub_0${idx + 1}_a`,
            textTr: sub1,
            highlightWords: sub1.split(' ').slice(-1),
            startOffsetSec: 0.1,
            endOffsetSec: halfDur,
          },
          ...(sub2
            ? [
                {
                  id: `sub_0${idx + 1}_b`,
                  textTr: sub2,
                  highlightWords: sub2.split(' ').slice(-1),
                  startOffsetSec: halfDur,
                  endOffsetSec: Number((dur - 0.1).toFixed(2)),
                },
              ]
            : []),
        ],
        sfx: [
          {
            id: `sfx_0${idx + 1}`,
            cueTr: item.sfxCueTr?.trim() || 'Doğal ortam sesi',
            category: idx === 4 || idx === 5 ? 'ui_accent' : 'foley',
            offsetSec: 0.2,
            gainDb: -12,
          },
        ],
        coverTextTr: idx === 0 ? item.coverTextTr?.trim() || 'BUNUN İLGİNÇ BİR SEBEBİ VAR' : undefined,
        visualNoteTr: item.visualNoteTr?.trim() || `${primaryChar} sahne odak noktası`,
        transitionOut: idx === 0 ? 'whip_pan' : 'crossfade_180ms',
      };
    });

    const fullVoWords = normalizedScenes
      .map((s) => s.voiceover.textTr)
      .join(' ')
      .trim()
      .split(/\s+/).length;

    const directorPlan: AiDirectorPlan = {
      projectId: `vetshort_${Date.now()}`,
      titleTr: raw.titleTr?.trim() || topic,
      topicTr: topic,
      targetSpecies,
      aspectRatio: '9:16',
      resolution: '1080x1920',
      fps: 30,
      totalDurationSec: 28,
      hookFormulaTr: raw.hookFormulaTr?.trim() || normalizedScenes[0].voiceover.textTr,
      commonMythTr: raw.commonMythTr?.trim() || normalizedScenes[1].voiceover.textTr,
      biologicalTruthTr: raw.biologicalTruthTr?.trim() || normalizedScenes[2].voiceover.textTr,
      clinicalWarningTr: raw.clinicalWarningTr?.trim() || normalizedScenes[4].voiceover.textTr,
      commentCtaTr: raw.commentCtaTr?.trim() || normalizedScenes[5].voiceover.textTr,
      titleCandidatesTr:
        Array.isArray(raw.titleCandidatesTr) && raw.titleCandidatesTr.length >= 3
          ? raw.titleCandidatesTr.slice(0, 3)
          : [
              `${topic} — Gerçek Sebebi Şaşırtıyor!`,
              `Evcil Dostunuz Bunu Neden Yapıyor? (Veteriner Notu)`,
              `Sadece Alışkanlık Değil: ${topic}`,
            ],
      voiceoverPlan: {
        styleTr: 'Sade, samimi, akıcı ve güven verici 7. sınıf anlaşılırlığında anlatım',
        pacingWpm: 140,
        toneTr: 'Sıcak bilgilendirici',
        totalWordCount: fullVoWords,
      },
      generatedByModel: modelId,
      createdAt: new Date().toISOString(),
    };

    return rebuildMasterTimeline(directorPlan, normalizedScenes);
  };

  try {
    const timeline = await runModel(requestedModel);
    const latencyMs = Date.now() - startedAt;
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'AI Director Storyboard Üretimi',
      outcome: 'success',
      costUsd: 0,
      latencyMs,
      detailTr: `"${topic.slice(0, 36)}" için 6 sahnelik JSON Master Timeline ücretsiz ${requestedModel} ile üretildi.`,
    });
    return { ok: true, routedModel: requestedModel, timeline, logEntry };
  } catch (err) {
    if (requestedModel === 'gemini-4-hydrogen' && isQuotaOrRateLimitError(err)) {
      const fallbackModel = 'gemini-3.5-flash-lite';
      try {
        const timeline = await runModel(fallbackModel);
        const latencyMs = Date.now() - startedAt;
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'AI Director Storyboard (Yedek)',
          outcome: 'fallback',
          costUsd: 0,
          latencyMs,
          detailTr: `Kota nedeniyle ücretsiz ${fallbackModel} kullanıldı.`,
        });
        return { ok: true, routedModel: fallbackModel, timeline, logEntry };
      } catch (fallbackErr) {
        const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'AI Director Storyboard Üretimi',
          outcome: 'error',
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          detailTr: `Ücretsiz yedek model başarısız: ${msg}`,
        });
        return { ok: false, routedModel: fallbackModel, error: logEntry.detailTr, logEntry };
      }
    }

    const msg = err instanceof Error ? err.message : String(err);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'AI Director Storyboard Üretimi',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `Storyboard üretim hatası: ${msg}`,
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }
}

import {
  NARRATIVE_STYLES,
  buildVoiceoverMetadata,
  countTurkishWords,
  diagnoseTurkishScript,
  estimateTurkishVoiceoverSec,
  recommendNarrativeStyle,
  runLocalTurkishHumanizer,
  validateScientificMeaningLock,
} from '../src/humanizer/turkishHumanizerEngine.ts';
import type {
  HookAlternative,
  HumanizerChangeLogItem,
  HumanizerIntensity,
  HumanizerStructuredOutput,
  NarrativeStyleId,
  ScientificClaim,
} from '../src/shared/studioTypes.ts';

export async function humanizeScriptWithFreeRouter(params: {
  topicId: string;
  topicTr: string;
  originalScript: string;
  scientificClaims: ScientificClaim[];
  intensity: HumanizerIntensity;
  narrativeStyle?: NarrativeStyleId;
  brandReferences?: string[];
  requestedModel?: string;
}): Promise<{
  ok: boolean;
  routedModel: string;
  output?: HumanizerStructuredOutput;
  error?: string;
  logEntry: RouterLogEntry;
}> {
  const startedAt = Date.now();
  const requestedModel = params.requestedModel || 'gemini-4-hydrogen';

  if (!isModelAllowed(requestedModel)) {
    const logEntry = recordLog({
      requestedModel,
      routedModel: 'BLOCKED',
      action: 'Turkish Humanizer Motoru',
      outcome: 'blocked',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${requestedModel} ücretli model politikası nedeniyle engellendi.`,
    });
    return { ok: false, routedModel: 'BLOCKED', error: logEntry.detailTr, logEntry };
  }

  let ai: GoogleGenAI;
  try {
    ai = getClient();
  } catch {
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Turkish Humanizer Motoru',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: 'GEMINI_API_KEY sunucu ortamında tanımlı değil.',
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }

  const recommendedStyle = recommendNarrativeStyle(params.topicTr, params.scientificClaims);
  const chosenStyle = params.narrativeStyle ?? recommendedStyle;
  const styleMeta = NARRATIVE_STYLES.find((s) => s.id === chosenStyle) ?? NARRATIVE_STYLES[0];
  const diagnosticsBefore = diagnoseTurkishScript(params.originalScript);

  const claimsSummary = params.scientificClaims
    .map(
      (c) =>
        `- [${c.claimId}] İfade: "${c.originalStatement}" | Belirsizlik: ${c.uncertaintyLevel} | Klinik Önem: ${c.clinicalSignificance} | Zorunlu Uyarı Tokenleri: ${c.mandatoryWarnings.join(', ')}`
    )
    .join('\n');

  const intensityInstruction =
    params.intensity === 'hafif'
      ? 'Hafif düzenleme: Yalnızca yapay zekâ klişelerini, robotik bağlaçları ve gereksiz jargonu temizle; orijinal cümle kurgusuna sadık kal.'
      : params.intensity === 'guclu'
      ? 'Güçlü düzenleme: İlk 2 saniyede görsel aksiyonla aç, tekrarları kes, kısa ve ritmik konuşma cümleleri kur, doğal bir yorum sorusuyla bitir.'
      : 'Dengeli düzenleme: Doğal Türkçe konuşma ritmine çevir, 55–80 kelime bandını hedefle, görselleştirilebilir ve nefesli cümleler kur.';

  const brandRefText =
    params.brandReferences && params.brandReferences.length > 0
      ? `\nOnaylanmış Brand Voice referans örnekleri (sahte vaka veya kişisel deneyim uydurma):\n${params.brandReferences.slice(0, 2).join('\n')}`
      : '';

  const prompt = `Sen VetShort Lab için çalışan Türkçe Humanized Storytelling Engine ve Veteriner Dil Adaptasyon uzmanısın.
Bu sistem blader/humanizer'ın düzenleme ilkelerini Türkçe konuşma diline uyarlar. İngilizce kalıpları doğrudan çevirme.

Konu: "${params.topicTr}"
Anlatım Modu: ${styleMeta.labelTr} (${styleMeta.toneHintTr})
Yoğunluk: ${params.intensity.toUpperCase()} — ${intensityInstruction}
${brandRefText}

ORİJİNAL METİN:
"""
${params.originalScript}
"""

KİLİTLİ BİLİMSEL İDDİALAR (KESİN ANLAM KİLİDİ):
${claimsSummary}

KESİN KURALLAR:
1. Robotik anlatımı, yapay zekâ klişelerini ("Merhaba sevgili hayvanseverler", "gelin inceleyelim", "bu bağlamda" vb.), gereksiz giriş/kapanışları ve seslendirmeye uygun olmayan ifadeleri temizle.
2. Veteriner terminolojisini hayvan sahibinin anlayacağı sade Türkçeye çevir; AMA bilimsel anlamı %100 koru.
3. Kaynakta olmayan yeni iddia ekleme, hastalık riskini değiştirme, olasılık bildiren ifadeyi kesin hükme çevirme, acil veteriner uyarısını yumuşatma veya kaldırma.
4. Sahte kişisel deneyim veya klinik vaka uydurma. İzlenme artışı garanti etme.
5. 25–35 saniyelik YouTube Shorts için 55–80 kelime hedefle.
6. Her biri ilk 2 saniyede anlaşılır, merak uyandıran, görsel animasyonla desteklenebilen, clickbait içermeyen 5 alternatif açılış (hook) üret. Acil sağlık konusunda uyarıyı geciktirme.`;

  const runModel = async (modelId: string): Promise<HumanizerStructuredOutput> => {
    const resp = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['humanizedScript', 'selectedHook', 'alternativeHooks', 'changeLog'],
          properties: {
            humanizedScript: {
              type: Type.STRING,
              description: '55-80 kelimelik doğal, konuşma dilinde yeniden yazılmış tam Türkçe Shorts seslendirme senaryosu.',
            },
            selectedHook: {
              type: Type.STRING,
              description: 'Sadece ilk 0-2 saniyelik tek cümlelik merak uyandırıcı açılış kancası.',
            },
            alternativeHooks: {
              type: Type.ARRAY,
              description: 'Birbirinden farklı tam 5 adet 0-2 saniyelik kısa açılış cümlesi.',
              items: {
                type: Type.OBJECT,
                required: ['textTr', 'visualAnimationCueTr', 'estimatedHookSec'],
                properties: {
                  textTr: { type: Type.STRING, description: 'Tek cümlelik kısa 0-2 sn açılış kancası' },
                  visualAnimationCueTr: { type: Type.STRING, description: '2D karakter animasyon sahne önerisi' },
                  estimatedHookSec: { type: Type.NUMBER, description: '1.8 ile 2.6 arası süre (sn)' },
                },
              },
            },
            changeLog: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['patternLabelTr', 'beforeFragment', 'afterFragment', 'reasonTr'],
                properties: {
                  patternLabelTr: { type: Type.STRING },
                  beforeFragment: { type: Type.STRING },
                  afterFragment: { type: Type.STRING },
                  reasonTr: { type: Type.STRING },
                },
              },
            },
          },
        },
        ...(modelId === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });

    const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
      humanizedScript?: string;
      selectedHook?: string;
      alternativeHooks?: Array<{
        textTr?: string;
        visualAnimationCueTr?: string;
        estimatedHookSec?: number;
      }>;
      changeLog?: Array<{
        patternLabelTr?: string;
        beforeFragment?: string;
        afterFragment?: string;
        reasonTr?: string;
      }>;
    };

    const rawCandidate = (parsed.humanizedScript ?? '').trim();
    const needsLocalClean =
      !rawCandidate ||
      rawCandidate === params.originalScript.trim() ||
      diagnoseTurkishScript(rawCandidate).length > 1;
    const localResult = runLocalTurkishHumanizer({
      topicId: params.topicId,
      topicTr: params.topicTr,
      originalScript: rawCandidate || params.originalScript,
      claims: params.scientificClaims,
      intensity: params.intensity,
      narrativeStyle: chosenStyle,
    });
    const humanizedScript = needsLocalClean ? localResult.humanizedScript : rawCandidate;

    const parsedHooks = Array.isArray(parsed.alternativeHooks)
      ? parsed.alternativeHooks
          .filter((h) => h.textTr && h.textTr.trim().length > 8 && h.textTr.trim().split(/\s+/).length <= 24)
          .slice(0, 5)
      : [];

    const hooks: HookAlternative[] = parsedHooks.map((h, idx) => ({
      id: `hook_${idx + 1}`,
      textTr: h.textTr!.trim(),
      visualAnimationCueTr:
        h.visualAnimationCueTr?.trim() || 'Ana karakter yakın plan yüz ve beden animasyonu',
      estimatedHookSec:
        typeof h.estimatedHookSec === 'number' && Number.isFinite(h.estimatedHookSec)
          ? Number(Math.max(1.4, Math.min(3.0, h.estimatedHookSec)).toFixed(1))
          : 2.2,
      preservesUrgentWarning: true,
    }));

    const firstSentenceHook =
      humanizedScript.split(/(?<=[.!?])\s+/)[0]?.trim() || params.topicTr;
    const fallbackHookPool = [
      firstSentenceHook,
      `${params.topicTr} sorusunun arkasında düşündüğünüzden farklı bir neden var.`,
      `Evcil dostunuz bunu yaparken aslında size önemli bir işaret veriyor olabilir.`,
      `Çoğu kişi yanlış biliyor ama bu davranışın net bir biyolojik açıklaması var.`,
      `Veteriner hekimlerin bu davranışa neden özellikle dikkat ettiğini biliyor musunuz?`,
    ];
    for (const candidate of fallbackHookPool) {
      if (hooks.length >= 5) break;
      if (!hooks.some((h) => h.textTr === candidate)) {
        hooks.push({
          id: `hook_${hooks.length + 1}`,
          textTr: candidate,
          visualAnimationCueTr: 'Karakter yakın plan + 9:16 kinetik kapak yazısı',
          estimatedHookSec: 2.2,
          preservesUrgentWarning: true,
        });
      }
    }

    const rawChangeLog: HumanizerChangeLogItem[] = (Array.isArray(parsed.changeLog)
      ? parsed.changeLog.slice(0, 8)
      : []
    ).map((c, idx) => ({
      id: `chg_${idx + 1}`,
      patternId: 'robotic_tone',
      patternLabelTr: c.patternLabelTr?.trim() || 'Türkçe Konuşma Dili İyileştirmesi',
      beforeFragment: c.beforeFragment?.trim() || '-',
      afterFragment: c.afterFragment?.trim() || '-',
      reasonTr: c.reasonTr?.trim() || 'Akıcılık ve seslendirme ritmi için düzenlendi.',
    }));
    const changeLog = rawChangeLog.length > 0 ? rawChangeLog : localResult.changeLog;

    const diagnosticsAfter = diagnoseTurkishScript(humanizedScript);
    const validationStatus = validateScientificMeaningLock(
      humanizedScript,
      params.scientificClaims
    );
    const voMeta = buildVoiceoverMetadata(
      humanizedScript,
      params.scientificClaims,
      params.topicTr
    );

    return {
      topicId: params.topicId,
      topicTr: params.topicTr,
      intensity: params.intensity,
      recommendedStyle,
      originalScript: params.originalScript,
      humanizedScript,
      selectedHook: parsed.selectedHook?.trim() || hooks[0].textTr,
      alternativeHooks: hooks,
      narrativeStyle: chosenStyle,
      wordCount: {
        original: countTurkishWords(params.originalScript),
        humanized: countTurkishWords(humanizedScript),
        targetRange: '55–80 kelime',
      },
      estimatedDuration: estimateTurkishVoiceoverSec(humanizedScript),
      actualAudioDuration: null,
      audioDurationSource: 'henuz_ses_uretilmedi',
      pronunciationGuide: voMeta.pronunciationGuide,
      emphasisWords: voMeta.emphasisWords,
      pausePoints: voMeta.pausePoints,
      sceneNarration: voMeta.sceneNarration,
      scientificClaims: params.scientificClaims,
      preservedWarnings: Array.from(
        new Set(params.scientificClaims.flatMap((c) => c.mandatoryWarnings))
      ),
      changeLog,
      diagnosticsBefore,
      diagnosticsAfter,
      validationStatus,
      userApproved: false,
      routedModel: modelId,
    };
  };

  try {
    const output = await runModel(requestedModel);
    const latencyMs = Date.now() - startedAt;
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Turkish Humanizer Motoru',
      outcome: 'success',
      costUsd: 0,
      latencyMs,
      detailTr: `"${params.topicTr.slice(0, 34)}" ücretsiz ${requestedModel} ile dönüştürüldü (${output.validationStatus.statusCode}).`,
    });
    return { ok: true, routedModel: requestedModel, output, logEntry };
  } catch (err) {
    if (requestedModel === 'gemini-4-hydrogen' && isQuotaOrRateLimitError(err)) {
      const fallbackModel = 'gemini-3.5-flash-lite';
      try {
        const output = await runModel(fallbackModel);
        const latencyMs = Date.now() - startedAt;
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Turkish Humanizer (Yedek)',
          outcome: 'fallback',
          costUsd: 0,
          latencyMs,
          detailTr: `Kota nedeniyle ücretsiz ${fallbackModel} kullanıldı.`,
        });
        return { ok: true, routedModel: fallbackModel, output, logEntry };
      } catch (fallbackErr) {
        const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Turkish Humanizer Motoru',
          outcome: 'error',
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          detailTr: `Ücretsiz yedek model başarısız: ${msg}`,
        });
        return { ok: false, routedModel: fallbackModel, error: logEntry.detailTr, logEntry };
      }
    }

    const msg = err instanceof Error ? err.message : String(err);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Turkish Humanizer Motoru',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `Humanizer hatası: ${msg}`,
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }
}

export function validateSvgSecurity(svgSource: string): {
  safe: boolean;
  issues: string[];
  bytes: number;
  pathCount: number;
  hasViewBox: boolean;
} {
  const issues: string[] = [];
  const bytes = Buffer.byteLength(svgSource, 'utf8');

  if (!svgSource.includes('<svg') || !svgSource.includes('</svg>')) {
    issues.push('Geçerli kök <svg> etiketi bulunamadı.');
  }
  if (/<script[\s>]/i.test(svgSource)) {
    issues.push('Güvenlik ihlali: <script> etiketi yasaktır.');
  }
  if (/\son[a-z]+\s*=/i.test(svgSource)) {
    issues.push('Güvenlik ihlali: Satır içi olay dinleyicisi (on*) yasaktır.');
  }
  if (/javascript:/i.test(svgSource)) {
    issues.push('Güvenlik ihlali: javascript: URI tespit edildi.');
  }
  if (/<foreignObject[\s>]/i.test(svgSource)) {
    issues.push('Güvenlik ihlali: <foreignObject> etiketi izin verilmez.');
  }
  if (/https?:\/\/[^\s"'<>]+/i.test(svgSource.replace(/xmlns(?::[a-z]+)?="http:\/\/www\.w3\.org[^"]*"/gi, ''))) {
    issues.push('Dış ağ bağımlılığı: SVG içinde harici HTTP URL tespit edildi.');
  }

  const pathMatches = svgSource.match(/<(path|cubic|bezier|polygon|polyline)/gi);
  const pathCount = pathMatches ? pathMatches.length : 0;
  const hasViewBox = /viewBox="[^"]+"/i.test(svgSource);

  if (!hasViewBox) {
    issues.push('viewBox niteliği eksik.');
  }

  return {
    safe: issues.length === 0,
    issues,
    bytes,
    pathCount,
    hasViewBox,
  };
}

export function auditZeroCostImageProviders(
  backupVerified: boolean
): import('../src/shared/studioTypes.ts').ImageProvidersStatusResponse {
  const hasHfFreeToken = Boolean(process.env.HF_FREE_TOKEN);
  const providers: import('../src/shared/studioTypes.ts').ImageProviderReportItem[] = [
    {
      id: 'flux_1_schnell',
      name: 'FLUX.1 Schnell',
      providerType: 'open_weights_gpu',
      status: 'kapali_harici_gpu',
      costUsd: 0,
      verifiedReasonTr: hasHfFreeToken
        ? 'Harici sunucu/kota kısıtı nedeniyle varsayılan kapalı; yerel referans motoru tercih edilir.'
        : 'Harici GPU sunucusu veya doğrulanmış ücretsiz inference tokenı bulunmadığı için çağrılmadı.',
      requiresExternalGpu: true,
      requiresPaidKey: false,
    },
    {
      id: 'stable_diffusion_xl',
      name: 'Stable Diffusion XL (SDXL)',
      providerType: 'open_weights_gpu',
      status: 'kapali_harici_gpu',
      costUsd: 0,
      verifiedReasonTr: 'Yerel/harici GPU sunucusu zorunluluğu nedeniyle AI Studio sıfır maliyet modunda kapalı tutuldu.',
      requiresExternalGpu: true,
      requiresPaidKey: false,
    },
    {
      id: 'z_image_turbo',
      name: 'Z-Image Turbo',
      providerType: 'open_weights_gpu',
      status: 'kapali_harici_gpu',
      costUsd: 0,
      verifiedReasonTr: 'Doğrulanmış ücretsiz API uç noktası ve harici GPU sunucusu mevcut değil; çağrılmadı.',
      requiresExternalGpu: true,
      requiresPaidKey: false,
    },
    {
      id: 'gemini_image_paid_tier',
      name: 'Gemini Image Modelleri (gemini-3.1-flash-lite-image / gemini-nano-banana-3 / gemini-3-pro-image)',
      providerType: 'gemini_image',
      status: 'engelli_ucretli',
      costUsd: 0,
      verifiedReasonTr: 'Sistem politikası gereği tüm Gemini Image modelleri ücretli API anahtarı gerektirdiğinden Zero-Cost Router tarafından engellendi.',
      requiresExternalGpu: false,
      requiresPaidKey: true,
    },
    {
      id: 'gemini_4_hydrogen_art_director',
      name: 'Ücretsiz Gemini Sanat Yönetmeni (gemini-4-hydrogen / gemini-3.5-flash-lite)',
      providerType: 'gemini_text_free',
      status: 'aktif_ucretsiz',
      costUsd: 0,
      verifiedReasonTr: 'Ücretsiz metin kotasıyla karakter sanat yönetimi eleştirisi, renk paleti ve SVG Bézier yönlendirmesi için aktif.',
      requiresExternalGpu: false,
      requiresPaidKey: false,
    },
    {
      id: 'hybrid_reference_svg_sprite',
      name: 'Kullanıcı Referans Görseli + Organik Bézier & Canvas2D/PixiJS Hibrit Sprite Motoru',
      providerType: 'hybrid_local',
      status: 'aktif_ucretsiz',
      costUsd: 0,
      verifiedReasonTr: 'Tarayıcı içi %100 ücretsiz (PNG/WebP/SVG yükleme, palet ayrıştırma, el çizimi kaligrafik Bézier + PNG Sprite Atlas).',
      requiresExternalGpu: false,
      requiresPaidKey: false,
    },
  ];

  return {
    checkedAt: new Date().toISOString(),
    zeroCostPolicyEnforced: true,
    usableFreeImageGeneratorFound: false,
    activeStrategyTr:
      'Çalışma zamanında ücretsiz görsel üretim modeli doğrulanamadığı için ücretli API ve harici GPU çağrısı yapılmaz; Referans İllüstrasyon + Kullanıcı Görsel Yükleme + Organik Bézier & Hibrit Canvas2D/PixiJS Sprite sistemi aktiftir.',
    backupVerified,
    backupManifestPath: 'backups/characters_v1/BACKUP_MANIFEST.json',
    providers,
  };
}

export async function critiqueCharacterArtDirectionWithFreeRouter(params: {
  variantId: string;
  customPromptTr?: string;
  requestedModel?: string;
}): Promise<{
  ok: boolean;
  routedModel: string;
  critique?: {
    artDirectionAdviceTr: string;
    recommendedAdjustments: {
      eyeScaleDelta: number;
      furStripeIntensity: number;
      contourWeight: number;
      celShadingDepth: number;
      colorWarmth: 'klasik_altin_tekir' | 'sicak_kehribar' | 'yumusak_kayisi';
    };
  };
  error?: string;
  logEntry: RouterLogEntry;
}> {
  const startedAt = Date.now();
  const requestedModel = params.requestedModel || 'gemini-4-hydrogen';

  if (!isModelAllowed(requestedModel)) {
    const logEntry = recordLog({
      requestedModel,
      routedModel: 'BLOCKED',
      action: 'Karakter Sanat Yönetmeni',
      outcome: 'blocked',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${requestedModel} ücretli model politikası nedeniyle engellendi.`,
    });
    return { ok: false, routedModel: 'BLOCKED', error: logEntry.detailTr, logEntry };
  }

  let ai: GoogleGenAI;
  try {
    ai = getClient();
  } catch {
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Karakter Sanat Yönetmeni',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: 'GEMINI_API_KEY tanımlı değil.',
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }

  const runModel = async (modelId: string) => {
    const resp = await ai.models.generateContent({
      model: modelId,
      contents: `VetShort Lab Premium 2D Karakter Sanat Yönetmeni olarak LAB_CAT_01 (${params.variantId}) turuncu tekir kedi karakteri için estetik öneri üret. Not: "${params.customPromptTr || 'Daha çekici gözler, temiz tekir desenleri ve sıcak cel-shading'}". Stickman/clipart yasak. Kısa Türkçe öneri ve parametre döndür.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['artDirectionAdviceTr', 'recommendedAdjustments'],
          properties: {
            artDirectionAdviceTr: { type: Type.STRING },
            recommendedAdjustments: {
              type: Type.OBJECT,
              required: ['eyeScaleDelta', 'furStripeIntensity', 'contourWeight', 'celShadingDepth', 'colorWarmth'],
              properties: {
                eyeScaleDelta: { type: Type.NUMBER },
                furStripeIntensity: { type: Type.NUMBER },
                contourWeight: { type: Type.NUMBER },
                celShadingDepth: { type: Type.NUMBER },
                colorWarmth: { type: Type.STRING },
              },
            },
          },
        },
      },
    });
    const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
      artDirectionAdviceTr?: string;
      recommendedAdjustments?: {
        eyeScaleDelta?: number;
        furStripeIntensity?: number;
        contourWeight?: number;
        celShadingDepth?: number;
        colorWarmth?: string;
      };
    };
    const warmthRaw = parsed.recommendedAdjustments?.colorWarmth;
    const colorWarmth: 'klasik_altin_tekir' | 'sicak_kehribar' | 'yumusak_kayisi' =
      warmthRaw === 'sicak_kehribar' || warmthRaw === 'yumusak_kayisi'
        ? warmthRaw
        : 'klasik_altin_tekir';

    return {
      artDirectionAdviceTr:
        parsed.artDirectionAdviceTr?.trim() ||
        'Gözlerde üst kapak vurgusu güçlendirildi, sıcak kehribar cel-gölge ve kürk şerit kontrastı dengelendi.',
      recommendedAdjustments: {
        eyeScaleDelta: Number(Math.max(0.92, Math.min(1.22, parsed.recommendedAdjustments?.eyeScaleDelta ?? 1.08)).toFixed(2)),
        furStripeIntensity: Number(Math.max(0.55, Math.min(1.15, parsed.recommendedAdjustments?.furStripeIntensity ?? 0.95)).toFixed(2)),
        contourWeight: Number(Math.max(0.85, Math.min(1.25, parsed.recommendedAdjustments?.contourWeight ?? 1.05)).toFixed(2)),
        celShadingDepth: Number(Math.max(0.65, Math.min(1.3, parsed.recommendedAdjustments?.celShadingDepth ?? 1.05)).toFixed(2)),
        colorWarmth,
      },
    };
  };

  try {
    const critique = await runModel(requestedModel);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Karakter Sanat Yönetmeni',
      outcome: 'success',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `${params.variantId} için sanat yönetmeni önerisi üretildi.`,
    });
    return { ok: true, routedModel: requestedModel, critique, logEntry };
  } catch (err) {
    if (requestedModel === 'gemini-4-hydrogen' && isQuotaOrRateLimitError(err)) {
      const fallbackModel = 'gemini-3.5-flash-lite';
      try {
        const critique = await runModel(fallbackModel);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Karakter Sanat Yönetmeni (Yedek)',
          outcome: 'fallback',
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          detailTr: `Kota nedeniyle ücretsiz ${fallbackModel} kullanıldı.`,
        });
        return { ok: true, routedModel: fallbackModel, critique, logEntry };
      } catch (fErr) {
        const msg = fErr instanceof Error ? fErr.message : String(fErr);
        const logEntry = recordLog({
          requestedModel,
          routedModel: fallbackModel,
          action: 'Karakter Sanat Yönetmeni',
          outcome: 'error',
          costUsd: 0,
          latencyMs: Date.now() - startedAt,
          detailTr: `Ücretsiz yedek model başarısız: ${msg}`,
        });
        return { ok: false, routedModel: fallbackModel, error: logEntry.detailTr, logEntry };
      }
    }
    const msg = err instanceof Error ? err.message : String(err);
    const logEntry = recordLog({
      requestedModel,
      routedModel: requestedModel,
      action: 'Karakter Sanat Yönetmeni',
      outcome: 'error',
      costUsd: 0,
      latencyMs: Date.now() - startedAt,
      detailTr: `Sanat yönetmeni hatası: ${msg}`,
    });
    return { ok: false, routedModel: requestedModel, error: logEntry.detailTr, logEntry };
  }
}

