import type {
  AiDirectorPlan,
  MasterTimelineJson,
  SceneDirective,
} from '../shared/studioTypes.ts';
import { computeSceneHash, rebuildMasterTimeline } from './timelineEngine.ts';

export function createDefault28sCatTimeline(): MasterTimelineJson {
  const rawScenes: Omit<SceneDirective, 'startSec' | 'endSec' | 'sceneHash'>[] = [
    {
      sceneId: 'scene_01',
      sceneNumber: 1,
      titleTr: 'Kanca: Kapı Aralığından Uzanan Pati',
      narrativeBeat: 'hook',
      durationSec: 3.5,
      approved: true,
      characterId: 'LAB_CAT_01',
      secondaryCharacterId: null,
      characterPosition: { xNorm: 0.56, yNorm: 0.72, scale: 1.08, flipX: false },
      secondaryPosition: null,
      motion: 'sniff',
      expression: 'curious',
      environment: 'koridor_kapi',
      props: ['aralık banyo kapısı', 'kapı paspası'],
      camera: {
        shotType: 'close_up',
        movement: 'push_in',
        startZoom: 1.05,
        endZoom: 1.24,
        panX: 0,
        panY: 16,
      },
      voiceover: {
        textTr:
          'Kediniz tuvalete girdiğinizde bile kapıyı tırmalayıp içeri giriyorsa, bunun aslında çok ilginç bir sebebi var.',
        startOffsetSec: 0.1,
        durationSec: 3.3,
      },
      subtitles: [
        {
          id: 'sub_01_a',
          textTr: 'Kediniz tuvalete girdiğinizde bile',
          highlightWords: ['tuvalete'],
          startOffsetSec: 0.1,
          endOffsetSec: 1.7,
        },
        {
          id: 'sub_01_b',
          textTr: 'kapıyı tırmalıyorsa sebebi ilginç!',
          highlightWords: ['ilginç!'],
          startOffsetSec: 1.7,
          endOffsetSec: 3.4,
        },
      ],
      sfx: [
        {
          id: 'sfx_01_scratch',
          cueTr: 'Yumuşak kapı tırmalama + kapı aralanma sesi',
          category: 'foley',
          offsetSec: 0.25,
          gainDb: -10,
        },
      ],
      coverTextTr: 'TUVALETTE BİLE YALNIZ BIRAKMIYOR',
      visualNoteTr:
        'Kapı aralığından meraklı gözlerle bakan LAB_CAT_01. İzleyicinin kaydırmasını durdurmak için hızlı yakınlaşma.',
      transitionOut: 'whip_pan',
    },
    {
      sceneId: 'scene_02',
      sceneNumber: 2,
      titleTr: 'Yanlış Bilinen: İnat veya Mama Sanrısı',
      narrativeBeat: 'myth_setup',
      durationSec: 5.5,
      approved: true,
      characterId: 'LAB_OWNER_FEMALE_01',
      secondaryCharacterId: 'LAB_CAT_01',
      characterPosition: { xNorm: 0.34, yNorm: 0.68, scale: 1.0, flipX: false },
      secondaryPosition: { xNorm: 0.72, yNorm: 0.74, scale: 0.72, flipX: true },
      motion: 'sit',
      expression: 'worried',
      secondaryExpression: 'curious',
      environment: 'banyo',
      props: ['kapalı kapı', 'banyo paspası'],
      camera: {
        shotType: 'medium',
        movement: 'pan_right',
        startZoom: 1.0,
        endZoom: 1.06,
        panX: -14,
        panY: 0,
      },
      voiceover: {
        textTr:
          'Çoğu kişi kedisinin sadece inatçı olduğunu ya da sürekli mama istediğini sanır.',
        startOffsetSec: 0.2,
        durationSec: 4.9,
      },
      subtitles: [
        {
          id: 'sub_02_a',
          textTr: 'Çoğu kişi bunu inat ya da',
          highlightWords: ['inat'],
          startOffsetSec: 0.2,
          endOffsetSec: 2.5,
        },
        {
          id: 'sub_02_b',
          textTr: 'mama isteği sanır.',
          highlightWords: ['mama'],
          startOffsetSec: 2.5,
          endOffsetSec: 5.1,
        },
      ],
      sfx: [
        {
          id: 'sfx_02_meow',
          cueTr: 'Kısa, meraklı kedi miyavlaması',
          category: 'foley',
          offsetSec: 1.4,
          gainDb: -12,
        },
      ],
      visualNoteTr:
        'Elif (LAB_OWNER_FEMALE_01) şaşkın/düşünceli biçimde kapı önünde oturan LAB_CAT_01’e bakar.',
      transitionOut: 'crossfade_180ms',
    },
    {
      sceneId: 'scene_03',
      sceneNumber: 3,
      titleTr: 'Asıl Sebep: Bölge Kontrolü ve Koruma İçgüdüsü',
      narrativeBeat: 'biological_truth',
      durationSec: 6.0,
      approved: true,
      characterId: 'LAB_CAT_01',
      secondaryCharacterId: 'LAB_OWNER_FEMALE_01',
      characterPosition: { xNorm: 0.52, yNorm: 0.73, scale: 1.04, flipX: false },
      secondaryPosition: { xNorm: 0.25, yNorm: 0.68, scale: 0.9, flipX: false },
      motion: 'walk',
      expression: 'relaxed',
      secondaryExpression: 'happy',
      environment: 'banyo',
      props: ['banyo paspası', 'ayna silüeti'],
      camera: {
        shotType: 'low_angle',
        movement: 'follow_character',
        startZoom: 1.06,
        endZoom: 1.15,
        panX: 12,
        panY: 8,
      },
      voiceover: {
        textTr:
          'Oysa kediniz kapalı bir kapının arkasında sizi göremediğinde bölgesini kontrol edemez ve sizi savunmasızken korumak ister.',
        startOffsetSec: 0.2,
        durationSec: 5.6,
      },
      subtitles: [
        {
          id: 'sub_03_a',
          textTr: 'Kapalı kapı arkasında',
          highlightWords: ['Kapalı kapı'],
          startOffsetSec: 0.2,
          endOffsetSec: 2.2,
        },
        {
          id: 'sub_03_b',
          textTr: 'bölgesini kontrol edemez ve',
          highlightWords: ['kontrol'],
          startOffsetSec: 2.2,
          endOffsetSec: 4.1,
        },
        {
          id: 'sub_03_c',
          textTr: 'sizi korumak ister.',
          highlightWords: ['korumak'],
          startOffsetSec: 4.1,
          endOffsetSec: 5.8,
        },
      ],
      sfx: [
        {
          id: 'sfx_03_paws',
          cueTr: 'Fayans üzerinde yumuşak pati adımları',
          category: 'foley',
          offsetSec: 0.8,
          gainDb: -16,
        },
      ],
      visualNoteTr:
        'Alçak açıdan LAB_CAT_01 odanın çevresini 4-vuruşlu yürüyüşle devriye gezerken gösterilir.',
      transitionOut: 'crossfade_180ms',
    },
    {
      sceneId: 'scene_04',
      sceneNumber: 4,
      titleTr: 'Sosyal Bağ: Güven ve Yakınlık Davranışı',
      narrativeBeat: 'instinct_detail',
      durationSec: 5.0,
      approved: true,
      characterId: 'LAB_CAT_01',
      secondaryCharacterId: 'LAB_OWNER_FEMALE_01',
      characterPosition: { xNorm: 0.62, yNorm: 0.74, scale: 1.08, flipX: true },
      secondaryPosition: { xNorm: 0.34, yNorm: 0.68, scale: 0.95, flipX: false },
      motion: 'knead',
      expression: 'happy',
      secondaryExpression: 'happy',
      environment: 'banyo',
      props: ['banyo paspası'],
      camera: {
        shotType: 'medium',
        movement: 'push_in',
        startZoom: 1.04,
        endZoom: 1.14,
        panX: 8,
        panY: 4,
      },
      voiceover: {
        textTr:
          'Yani kapının önünde beklemesi kontrol merakından değil, size duyduğu güçlü güven ve sosyal bağdandır.',
        startOffsetSec: 0.2,
        durationSec: 4.6,
      },
      subtitles: [
        {
          id: 'sub_04_a',
          textTr: 'Bu davranış size duyduğu',
          highlightWords: ['size duyduğu'],
          startOffsetSec: 0.2,
          endOffsetSec: 2.3,
        },
        {
          id: 'sub_04_b',
          textTr: 'güçlü güven ve bağdandır.',
          highlightWords: ['güven'],
          startOffsetSec: 2.3,
          endOffsetSec: 4.8,
        },
      ],
      sfx: [
        {
          id: 'sfx_04_purr',
          cueTr: 'Sıcak mırlama (purr) ambıyansı',
          category: 'ambience',
          offsetSec: 0.5,
          gainDb: -18,
        },
      ],
      visualNoteTr:
        'LAB_CAT_01 sahibinin yanında paspas üzerinde mutlu yoğurma (knead) hareketi yapar.',
      transitionOut: 'cut',
    },
    {
      sceneId: 'scene_05',
      sceneNumber: 5,
      titleTr: 'Uzman Notu: Ne Zaman Veterinere Danışılmalı?',
      narrativeBeat: 'vet_note',
      durationSec: 5.0,
      approved: false,
      characterId: 'LAB_VET_FEMALE_01',
      secondaryCharacterId: 'LAB_CAT_01',
      characterPosition: { xNorm: 0.36, yNorm: 0.66, scale: 1.02, flipX: false },
      secondaryPosition: { xNorm: 0.72, yNorm: 0.72, scale: 0.76, flipX: true },
      motion: 'pain_idle',
      expression: 'neutral',
      secondaryExpression: 'worried',
      environment: 'veteriner_klinigi',
      props: ['steteskop', 'klinik panosu'],
      camera: {
        shotType: 'medium',
        movement: 'static',
        startZoom: 1.0,
        endZoom: 1.03,
        panX: 0,
        panY: 0,
      },
      voiceover: {
        textTr:
          'Bu durum genelde tamamen normaldir; ancak aşırı miyavlama, stres veya iştahsızlık eşlik ederse veteriner hekime danışın.',
        startOffsetSec: 0.15,
        durationSec: 4.7,
      },
      subtitles: [
        {
          id: 'sub_05_a',
          textTr: 'Genelde normaldir; ancak aşırı',
          highlightWords: ['normaldir'],
          startOffsetSec: 0.15,
          endOffsetSec: 2.4,
        },
        {
          id: 'sub_05_b',
          textTr: 'stres veya iştahsızlıkta veterinere danışın.',
          highlightWords: ['veterinere'],
          startOffsetSec: 2.4,
          endOffsetSec: 4.85,
        },
      ],
      sfx: [
        {
          id: 'sfx_05_chime',
          cueTr: 'Yumuşak klinik bilgi vurgu sesi',
          category: 'ui_accent',
          offsetSec: 0.2,
          gainDb: -14,
        },
      ],
      visualNoteTr:
        'Dr. Zeynep (LAB_VET_FEMALE_01) net ve güven verici ifadeyle ayrılık kaygısı belirtilerini özetler.',
      transitionOut: 'crossfade_180ms',
    },
    {
      sceneId: 'scene_06',
      sceneNumber: 6,
      titleTr: 'Kapanış ve Yorum Çağrısı',
      narrativeBeat: 'cta_outro',
      durationSec: 3.0,
      approved: false,
      characterId: 'LAB_CAT_01',
      secondaryCharacterId: null,
      characterPosition: { xNorm: 0.5, yNorm: 0.72, scale: 1.12, flipX: false },
      secondaryPosition: null,
      motion: 'sit',
      expression: 'excited',
      environment: 'koridor_kapi',
      props: ['aralık banyo kapısı'],
      camera: {
        shotType: 'close_up',
        movement: 'pull_out',
        startZoom: 1.18,
        endZoom: 1.0,
        panX: 0,
        panY: 0,
      },
      voiceover: {
        textTr:
          'Sizin kediniz de kapıyı patiyle açmaya çalışıyor mu? Yorumlarda yazın.',
        startOffsetSec: 0.1,
        durationSec: 2.8,
      },
      subtitles: [
        {
          id: 'sub_06_a',
          textTr: 'Sizin kediniz de yapıyor mu?',
          highlightWords: ['Sizin kediniz'],
          startOffsetSec: 0.1,
          endOffsetSec: 1.6,
        },
        {
          id: 'sub_06_b',
          textTr: 'Yorumlarda yazın!',
          highlightWords: ['Yorumlarda'],
          startOffsetSec: 1.6,
          endOffsetSec: 2.9,
        },
      ],
      sfx: [
        {
          id: 'sfx_06_pop',
          cueTr: 'Hafif yorum daveti vurgu sesi',
          category: 'ui_accent',
          offsetSec: 1.6,
          gainDb: -12,
        },
      ],
      visualNoteTr:
        'LAB_CAT_01 heyecanlı ve sevimli bakışla doğrudan kameraya bakar; yorum sorusu ekranda belirir.',
      transitionOut: 'cut',
    },
  ];

  const scenes: SceneDirective[] = rawScenes.map((s) => ({
    ...s,
    startSec: 0,
    endSec: 0,
    sceneHash: computeSceneHash(s as SceneDirective),
  }));

  const directorPlan: AiDirectorPlan = {
    projectId: 'vetshort_cat_bathroom_28s',
    titleTr: 'Kediler Neden Tuvalette Bile Peşimizi Bırakmaz?',
    topicTr: 'Kedilerin kapalı kapıları sevmemesi ve tuvalette sahibini takip etmesi',
    targetSpecies: 'cat',
    aspectRatio: '9:16',
    resolution: '1080x1920',
    fps: 30,
    totalDurationSec: 28.0,
    hookFormulaTr:
      'Kediniz tuvalete girdiğinizde bile kapıyı tırmalayıp içeri giriyorsa, bunun aslında çok ilginç bir sebebi var.',
    commonMythTr:
      'Çoğu kişi kedisinin sadece inatçı olduğunu ya da sürekli mama istediğini sanır.',
    biologicalTruthTr:
      'Kediler bölgesel canlılardır; kapalı kapının arkasında sizi göremediklerinde alanı kontrol edemez ve sizi savunmasızken korumak isterler.',
    clinicalWarningTr:
      'Genelde normaldir; ancak aşırı miyavlama, stres veya iştahsızlık eşlik ederse ayrılık kaygısı açısından veteriner hekime danışılmalıdır.',
    commentCtaTr:
      'Sizin kediniz de kapıyı patiyle açmaya çalışıyor mu? Yorumlarda yazın.',
    titleCandidatesTr: [
      'Kediniz Tuvalete Bile Sizinle Giriyorsa Sebebi Bu!',
      'Kediler Kapalı Kapılardan Neden Nefret Eder? (Veteriner Açıklaması)',
      'Sadece İnat Değil: Kedinizin Sizi Takip Etmesinin Gerçek Nedeni',
    ],
    voiceoverPlan: {
      styleTr: 'Sade, samimi, akıcı ve güven verici 7. sınıf anlaşılırlığında anlatım',
      pacingWpm: 142,
      toneTr: 'Sıcak bilgilendirici',
      totalWordCount: 84,
    },
    generatedByModel: 'Ön Yüklü Referans + Gemini 4 Hydrogen Şeması',
    createdAt: '2026-12-15T21:00:00.000Z',
  };

  return rebuildMasterTimeline(directorPlan, scenes);
}
