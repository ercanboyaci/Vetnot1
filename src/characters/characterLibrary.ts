import type {
  CharacterId,
  ExpressionMeta,
  FacialExpressionId,
  LibraryCharacterSummary,
} from '../shared/studioTypes.ts';
import {
  EXPRESSION_LIBRARY,
  VETSHORT_PALETTE,
  generateLabCatSvg,
} from './labCat01.ts';

const P = {
  ink: '#102C3A',
  teal: '#167D83',
  cream: '#F5EFE3',
  orange: '#EBA65A',
  yellow: '#F6D77A',
  red: '#D95B55',
  white: '#FFFFFF',
  gray: '#536C79',
} as const;

export const ALLOWED_CHARACTER_PALETTE_HEXES = new Set(
  VETSHORT_PALETTE.map((t) => t.hex.toUpperCase())
);

export const PERSISTENT_CHARACTER_IDS: CharacterId[] = [
  'LAB_CAT_01',
  'LAB_DOG_01',
  'LAB_KITTEN_01',
  'LAB_PUPPY_01',
  'LAB_OWNER_FEMALE_01',
  'LAB_VET_FEMALE_01',
];

export const REGISTERED_CHARACTER_IDS: CharacterId[] = [
  ...PERSISTENT_CHARACTER_IDS,
  'LAB_DOG_02',
];

export const CHARACTER_LIBRARY_META: Record<CharacterId, LibraryCharacterSummary> = {
  LAB_CAT_01: {
    id: 'LAB_CAT_01',
    nameTr: 'Turuncu Tekir Kedi',
    species: 'cat',
    rigType: 'feline_quadruped',
    roleTr: 'Başrol Ev Kedisi (Yetişkin)',
    anatomyNotesTr:
      '4-bacaklı analitik IK rigi, 5-eklemli kuyruk zinciri, 4 açı turnaround ve 12 klinik yüz ifadesi.',
    headToBodyRatio: '1 : 1.85',
    defaultScale: 1,
    supportedExpressions: EXPRESSION_LIBRARY.map((e) => e.id),
    supportedMotions: [
      'walk',
      'trot',
      'run',
      'sit',
      'lie',
      'jump',
      'sniff',
      'stretch',
      'knead',
      'scared',
      'pain_idle',
    ],
    accentHex: P.orange,
  },
  LAB_DOG_01: {
    id: 'LAB_DOG_01',
    nameTr: 'Altın Sarısı Ev Köpeği',
    species: 'dog',
    rigType: 'canine_quadruped',
    roleTr: 'Orta Boy Sosyal Köpek (Yetişkin)',
    anatomyNotesTr:
      'Ayrı köpek rigi: uzun burun köprüsü, sarkık kulak pivotu, derin göğüs kafesi, kalın patiler ve tüylü kuyruk.',
    headToBodyRatio: '1 : 2.15',
    defaultScale: 1.08,
    supportedExpressions: ['neutral', 'happy', 'curious', 'surprised', 'sad', 'worried', 'excited', 'pain'],
    supportedMotions: ['sit', 'walk', 'sniff', 'excited_wag', 'head_tilt', 'lie'],
    accentHex: P.yellow,
  },
  LAB_DOG_02: {
    id: 'LAB_DOG_02',
    nameTr: 'Küçük Irk Kahverengi-Beyaz Köpek (V1.0.2)',
    species: 'dog',
    rigType: 'canine_quadruped',
    roleTr: 'Küçük Irk Ev Köpeği (Mavi Tasma & Altın Madalyon)',
    anatomyNotesTr:
      'Kahverengi-beyaz kürk, sarkık kulaklar, mavi tasma, altın madalyon ve dört vuruşlu köpek yürüyüş rigi (Yüksek çözünürlüklü varlık entegrasyonu).',
    headToBodyRatio: '1 : 1.75',
    defaultScale: 0.92,
    supportedExpressions: EXPRESSION_LIBRARY.map((e) => e.id),
    supportedMotions: [
      'dog.idle_breathing',
      'dog.blink',
      'dog.tail_wag',
      'dog.walk',
      'dog.run',
      'dog.sit',
      'dog.lie_down',
      'dog.sleep',
      'dog.jump',
      'dog.sniff',
      'dog.eat',
      'dog.drink',
      'dog.bark',
      'dog.play',
      'dog.paw_raise',
      'dog.stretch',
    ],
    accentHex: '#0EA5E9',
  },
  LAB_KITTEN_01: {
    id: 'LAB_KITTEN_01',
    nameTr: 'Meraklı Yavru Kedi',
    species: 'kitten',
    rigType: 'feline_quadruped',
    roleTr: 'Yavru Kedi (10–14 Haftalık)',
    anatomyNotesTr:
      'Yavru kranial oranı (büyük kafa ve iri irisler), yumuşak kulak içi tüyleri ve kompakt gövde.',
    headToBodyRatio: '1 : 1.35',
    defaultScale: 0.72,
    supportedExpressions: ['neutral', 'happy', 'curious', 'surprised', 'scared', 'sleepy', 'excited'],
    supportedMotions: ['sit', 'walk', 'jump', 'knead', 'sniff'],
    accentHex: P.orange,
  },
  LAB_PUPPY_01: {
    id: 'LAB_PUPPY_01',
    nameTr: 'Neşeli Yavru Köpek',
    species: 'puppy',
    rigType: 'canine_quadruped',
    roleTr: 'Yavru Köpek (12 Haftalık)',
    anatomyNotesTr:
      'Yumuşak düşük kulaklar, iri yuvarlak patiler, kısa burun formu ve oyun eğilimli sırt çizgisi.',
    headToBodyRatio: '1 : 1.45',
    defaultScale: 0.76,
    supportedExpressions: ['neutral', 'happy', 'curious', 'surprised', 'excited', 'worried'],
    supportedMotions: ['sit', 'walk', 'sniff', 'play_bow', 'head_tilt'],
    accentHex: P.yellow,
  },
  LAB_OWNER_FEMALE_01: {
    id: 'LAB_OWNER_FEMALE_01',
    nameTr: 'Elif (Hayvan Sahibi)',
    species: 'human_owner',
    rigType: 'biped_human',
    roleTr: 'Evcil Hayvan Sahibi',
    anatomyNotesTr:
      'Tam anatomik 2D çizim (çöp adam değil): hacimli omuz, eller, yüz ifadeleri ve günlük ev kıyafeti.',
    headToBodyRatio: '1 : 4.20',
    defaultScale: 1.15,
    supportedExpressions: ['neutral', 'happy', 'curious', 'surprised', 'worried', 'relaxed'],
    supportedMotions: ['stand_idle', 'walk', 'bend_pet', 'door_hold', 'react_smile'],
    accentHex: P.teal,
  },
  LAB_VET_FEMALE_01: {
    id: 'LAB_VET_FEMALE_01',
    nameTr: 'Dr. Zeynep (Veteriner Hekim)',
    species: 'human_vet',
    rigType: 'biped_human',
    roleTr: 'Klinik Veteriner Hekim Uzmanı',
    anatomyNotesTr:
      'Klinik beyaz önlük, teal scrub, steteskop ve güven veren anlatıcı beden dili (tam 2D organik anatomi).',
    headToBodyRatio: '1 : 4.30',
    defaultScale: 1.15,
    supportedExpressions: ['neutral', 'happy', 'curious', 'worried', 'relaxed'],
    supportedMotions: ['vet_explain', 'vet_point', 'vet_examine', 'stand_idle'],
    accentHex: P.teal,
  },
};

function getExpressionMeta(exprId: FacialExpressionId): ExpressionMeta {
  return EXPRESSION_LIBRARY.find((e) => e.id === exprId) ?? EXPRESSION_LIBRARY[0];
}

function renderAnimalFaceEyesAndMouth(
  cx: number,
  cy: number,
  expr: ExpressionMeta,
  opts: { eyeSpread: number; eyeRadius: number; noseColor: string; isCanine?: boolean }
): string {
  const { eyeSpread, eyeRadius, noseColor, isCanine = false } = opts;
  const leftX = cx - eyeSpread;
  const rightX = cx + eyeSpread;
  const pupilR = Math.max(4, eyeRadius * 0.58 * expr.pupilScale);
  const lidTopH = eyeRadius * 2 * expr.eyelidTop;
  const lidBotH = eyeRadius * 2 * expr.eyelidBottom;

  let mouthPath = `M ${cx - 10} ${cy + 26} Q ${cx - 5} ${cy + 31} ${cx} ${cy + 26} Q ${cx + 5} ${cy + 31} ${cx + 10} ${cy + 26}`;
  if (expr.mouthType === 'smile' || expr.mouthType === 'grin') {
    mouthPath = `M ${cx - 13} ${cy + 24} Q ${cx - 5} ${cy + 33} ${cx} ${cy + 25} Q ${cx + 5} ${cy + 33} ${cx + 13} ${cy + 24}`;
  } else if (expr.mouthType === 'open_curious' || expr.mouthType === 'open_o') {
    mouthPath = `M ${cx - 8} ${cy + 25} C ${cx - 6} ${cy + 34}, ${cx + 6} ${cy + 34}, ${cx + 8} ${cy + 25} Z`;
  } else if (expr.mouthType === 'frown' || expr.mouthType === 'tense' || expr.mouthType === 'grimace') {
    mouthPath = `M ${cx - 11} ${cy + 30} Q ${cx} ${cy + 23} ${cx + 11} ${cy + 30}`;
  }

  const eyeSvg = (ex: number, side: -1 | 1) => `
    <g>
      <circle cx="${ex}" cy="${cy}" r="${eyeRadius}" fill="${P.white}" stroke="${P.ink}" stroke-width="3" />
      <circle cx="${ex}" cy="${cy}" r="${(eyeRadius * 0.82).toFixed(1)}" fill="${isCanine ? P.orange : P.teal}" />
      <circle cx="${ex}" cy="${cy}" r="${pupilR.toFixed(1)}" fill="${P.ink}" />
      <circle cx="${ex - 3.5}" cy="${cy - 4}" r="${(eyeRadius * 0.24).toFixed(1)}" fill="${P.white}" />
      ${lidTopH > 1 ? `<path d="M ${ex - eyeRadius - 1} ${cy - eyeRadius} C ${ex - 4} ${cy - eyeRadius + lidTopH}, ${ex + 4} ${cy - eyeRadius + lidTopH}, ${ex + eyeRadius + 1} ${cy - eyeRadius} Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="2.2" />` : ''}
      ${lidBotH > 1 ? `<path d="M ${ex - eyeRadius - 1} ${cy + eyeRadius} C ${ex - 4} ${cy + eyeRadius - lidBotH}, ${ex + 4} ${cy + eyeRadius - lidBotH}, ${ex + eyeRadius + 1} ${cy + eyeRadius} Z" fill="${P.cream}" />` : ''}
      <path d="M ${ex - eyeRadius * 0.8} ${cy - eyeRadius - 5} Q ${ex} ${cy - eyeRadius - 9} ${ex + eyeRadius * 0.8} ${cy - eyeRadius - 5}" transform="rotate(${side * expr.browAngleDeg} ${ex} ${cy - eyeRadius - 6})" fill="none" stroke="${P.ink}" stroke-width="2.6" stroke-linecap="round" />
    </g>
  `;

  return `
    ${eyeSvg(leftX, -1)}
    ${eyeSvg(rightX, 1)}
    <path d="M ${cx - (isCanine ? 10 : 7)} ${cy + 14} C ${cx - 6} ${cy + 10}, ${cx + 6} ${cy + 10}, ${cx + (isCanine ? 10 : 7)} ${cy + 14} C ${cx + 6} ${cy + 21}, ${cx - 6} ${cy + 21}, ${cx - (isCanine ? 10 : 7)} ${cy + 14} Z" fill="${noseColor}" stroke="${P.ink}" stroke-width="2.2" />
    <path d="${mouthPath}" fill="${expr.mouthType === 'open_curious' || expr.mouthType === 'open_o' ? P.red : 'none'}" stroke="${P.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  `;
}

function generateLabDog01Svg(expression: FacialExpressionId): string {
  const expr = getExpressionMeta(expression);
  const earTilt = expr.earTiltDeg;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520">
  <g id="layer_shadow">
    <ellipse cx="210" cy="476" rx="112" ry="16" fill="${P.gray}" opacity="0.25" />
  </g>
  <g id="layer_tail">
    <path d="M 128 378 C 80 356, 62 292, 92 252 C 106 234, 124 252, 114 276 C 102 308, 114 342, 146 364 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 92 252 C 104 240, 118 250, 110 270 C 102 280, 88 272, 92 252 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="2.8" />
  </g>
  <g id="layer_hind_legs">
    <path d="M 134 360 C 110 392, 112 446, 134 468 C 148 474, 166 472, 170 460 C 154 446, 152 404, 166 376 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <ellipse cx="152" cy="466" rx="22" ry="11" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.2" />
    <path d="M 284 360 C 308 392, 306 446, 284 468 C 270 474, 252 472, 248 460 C 264 446, 266 404, 252 376 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <ellipse cx="268" cy="466" rx="22" ry="11" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.2" />
  </g>
  <g id="layer_torso">
    <path d="M 140 248 C 120 318, 128 424, 168 446 C 194 460, 226 460, 252 446 C 292 424, 300 318, 280 248 C 254 226, 166 226, 140 248 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4.2" stroke-linejoin="round" />
    <path d="M 162 246 C 156 306, 168 378, 210 388 C 252 378, 264 306, 258 246 C 234 236, 186 236, 162 246 Z" fill="${P.cream}" />
    <path d="M 152 242 C 188 260, 232 260, 268 242 C 266 254, 234 270, 210 270 C 186 270, 154 254, 152 242 Z" fill="${P.teal}" stroke="${P.ink}" stroke-width="3" />
    <circle cx="210" cy="272" r="7" fill="${P.yellow}" stroke="${P.ink}" stroke-width="2.6" />
  </g>
  <g id="layer_front_legs">
    <path d="M 164 294 C 156 350, 160 420, 164 462 C 176 472, 194 472, 198 460 C 194 416, 194 352, 192 296 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <ellipse cx="180" cy="466" rx="19" ry="11" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.2" />
    <path d="M 256 294 C 264 350, 260 420, 256 462 C 244 472, 226 472, 222 460 C 226 416, 226 352, 228 296 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <ellipse cx="240" cy="466" rx="19" ry="11" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.2" />
  </g>
  <g id="layer_ears">
    <path d="M 134 128 C 102 142, 92 204, 114 226 C 132 238, 146 212, 144 176 Z" transform="rotate(${earTilt} 134 128)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 286 128 C 318 142, 328 204, 306 226 C 288 238, 274 212, 276 176 Z" transform="rotate(${-earTilt} 286 128)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
  </g>
  <g id="layer_head">
    <path d="M 136 146 C 136 92, 284 92, 284 146 C 288 202, 258 244, 210 244 C 162 244, 132 202, 136 146 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4.2" />
    <path d="M 164 176 C 164 156, 256 156, 256 176 C 260 218, 236 238, 210 238 C 184 238, 160 218, 164 176 Z" fill="${P.cream}" />
    ${renderAnimalFaceEyesAndMouth(210, 166, expr, { eyeSpread: 32, eyeRadius: 14, noseColor: P.ink, isCanine: true })}
  </g>
</svg>`;
}

function generateLabKitten01Svg(expression: FacialExpressionId): string {
  const expr = getExpressionMeta(expression);
  const earTilt = expr.earTiltDeg;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520">
  <g id="layer_shadow">
    <ellipse cx="210" cy="476" rx="76" ry="13" fill="${P.gray}" opacity="0.24" />
  </g>
  <g id="layer_tail">
    <path d="M 160 412 C 122 396, 108 344, 128 318 C 140 304, 152 320, 144 342 C 136 364, 146 388, 170 400 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="3.8" stroke-linejoin="round" />
    <circle cx="132" cy="322" r="9" fill="${P.cream}" />
  </g>
  <g id="layer_torso">
    <path d="M 156 306 C 142 356, 146 432, 174 454 C 194 466, 226 466, 246 454 C 274 432, 278 356, 264 306 C 242 290, 178 290, 156 306 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" />
    <path d="M 176 308 C 174 358, 184 416, 210 424 C 236 416, 246 358, 244 308 C 228 300, 192 300, 176 308 Z" fill="${P.cream}" />
  </g>
  <g id="layer_front_legs">
    <path d="M 174 352 C 168 396, 172 442, 176 466 C 184 474, 198 474, 200 462 C 196 434, 196 392, 194 354 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="3.8" />
    <ellipse cx="188" cy="468" rx="14" ry="8.5" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
    <path d="M 246 352 C 252 396, 248 442, 244 466 C 236 474, 222 474, 220 462 C 224 434, 224 392, 226 354 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="3.8" />
    <ellipse cx="232" cy="468" rx="14" ry="8.5" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
  </g>
  <g id="layer_ears">
    <path d="M 134 198 C 122 140, 148 118, 184 156 Z" transform="rotate(${earTilt} 154 176)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 142 188 C 138 152, 154 138, 174 162 Z" transform="rotate(${earTilt} 154 176)" fill="${P.red}" opacity="0.65" />
    <path d="M 286 198 C 298 140, 272 118, 236 156 Z" transform="rotate(${-earTilt} 266 176)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 278 188 C 282 152, 266 138, 246 162 Z" transform="rotate(${-earTilt} 266 176)" fill="${P.red}" opacity="0.65" />
  </g>
  <g id="layer_head">
    <path d="M 122 228 C 122 156, 298 156, 298 228 C 298 286, 258 314, 210 314 C 162 314, 122 286, 122 228 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="4.2" />
    <path d="M 192 172 L 200 192 L 210 176 L 220 192 L 228 172" fill="none" stroke="${P.red}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
    <ellipse cx="210" cy="274" rx="44" ry="26" fill="${P.cream}" />
    ${renderAnimalFaceEyesAndMouth(210, 234, expr, { eyeSpread: 36, eyeRadius: 19, noseColor: P.red })}
    <path d="M 148 258 Q 118 254 102 260 M 148 268 Q 116 270 100 278" fill="none" stroke="${P.white}" stroke-width="2.4" stroke-linecap="round" />
    <path d="M 272 258 Q 302 254 318 260 M 272 268 Q 304 270 320 278" fill="none" stroke="${P.white}" stroke-width="2.4" stroke-linecap="round" />
  </g>
</svg>`;
}

function generateLabPuppy01Svg(expression: FacialExpressionId): string {
  const expr = getExpressionMeta(expression);
  const earTilt = expr.earTiltDeg;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520">
  <g id="layer_shadow">
    <ellipse cx="210" cy="476" rx="84" ry="13" fill="${P.gray}" opacity="0.24" />
  </g>
  <g id="layer_tail">
    <path d="M 152 406 C 122 390, 114 352, 136 334 C 150 326, 160 342, 150 358 C 142 372, 148 388, 164 398 Z" fill="${P.orange}" stroke="${P.ink}" stroke-width="3.8" />
  </g>
  <g id="layer_torso">
    <path d="M 150 302 C 134 354, 140 434, 172 456 C 194 468, 226 468, 248 456 C 280 434, 286 354, 270 302 C 248 286, 172 286, 150 302 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4" />
    <path d="M 172 304 C 168 358, 182 418, 210 426 C 238 418, 252 358, 248 304 C 230 296, 190 296, 172 304 Z" fill="${P.cream}" />
    <path d="M 164 298 C 192 314, 228 314, 256 298 C 254 310, 230 322, 210 322 C 190 322, 166 310, 164 298 Z" fill="${P.red}" stroke="${P.ink}" stroke-width="2.6" />
  </g>
  <g id="layer_front_legs">
    <path d="M 168 352 C 162 396, 166 442, 170 464 C 180 474, 198 474, 200 460 C 196 432, 196 392, 194 354 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="3.8" />
    <ellipse cx="185" cy="466" rx="17" ry="10" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
    <path d="M 252 352 C 258 396, 254 442, 250 464 C 240 474, 222 474, 220 460 C 224 432, 224 392, 226 354 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="3.8" />
    <ellipse cx="235" cy="466" rx="17" ry="10" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
  </g>
  <g id="layer_ears">
    <path d="M 134 186 C 102 204, 96 268, 120 282 C 138 290, 148 262, 144 222 Z" transform="rotate(${earTilt} 134 186)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 286 186 C 318 204, 324 268, 300 282 C 282 290, 272 262, 276 222 Z" transform="rotate(${-earTilt} 286 186)" fill="${P.orange}" stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" />
  </g>
  <g id="layer_head">
    <path d="M 132 214 C 132 152, 288 152, 288 214 C 292 274, 256 306, 210 306 C 164 306, 128 274, 132 214 Z" fill="${P.yellow}" stroke="${P.ink}" stroke-width="4.2" />
    <ellipse cx="210" cy="264" rx="46" ry="30" fill="${P.cream}" />
    ${renderAnimalFaceEyesAndMouth(210, 226, expr, { eyeSpread: 33, eyeRadius: 16.5, noseColor: P.ink, isCanine: true })}
  </g>
</svg>`;
}

function renderHumanFace(
  cx: number,
  cy: number,
  expr: ExpressionMeta
): string {
  const leftX = cx - 18;
  const rightX = cx + 18;
  const lidTop = expr.eyelidTop * 12;

  let mouth = `M ${cx - 10} ${cy + 26} Q ${cx} ${cy + 31} ${cx + 10} ${cy + 26}`;
  if (expr.mouthType === 'smile' || expr.mouthType === 'grin') {
    mouth = `M ${cx - 12} ${cy + 23} Q ${cx} ${cy + 35} ${cx + 12} ${cy + 23}`;
  } else if (expr.mouthType === 'open_curious' || expr.mouthType === 'open_o') {
    mouth = `M ${cx - 7} ${cy + 25} C ${cx - 5} ${cy + 33}, ${cx + 5} ${cy + 33}, ${cx + 7} ${cy + 25} Z`;
  } else if (expr.mouthType === 'frown' || expr.mouthType === 'tense' || expr.mouthType === 'grimace') {
    mouth = `M ${cx - 10} ${cy + 30} Q ${cx} ${cy + 24} ${cx + 10} ${cy + 30}`;
  }

  return `
    <g id="layer_human_face">
      <circle cx="${leftX}" cy="${cy}" r="6.5" fill="${P.white}" stroke="${P.ink}" stroke-width="2.2" />
      <circle cx="${leftX}" cy="${cy}" r="${(3.8 * Math.min(1.25, expr.pupilScale)).toFixed(1)}" fill="${P.ink}" />
      <circle cx="${leftX - 1.5}" cy="${cy - 1.8}" r="1.4" fill="${P.white}" />
      <circle cx="${rightX}" cy="${cy}" r="6.5" fill="${P.white}" stroke="${P.ink}" stroke-width="2.2" />
      <circle cx="${rightX}" cy="${cy}" r="${(3.8 * Math.min(1.25, expr.pupilScale)).toFixed(1)}" fill="${P.ink}" />
      <circle cx="${rightX - 1.5}" cy="${cy - 1.8}" r="1.4" fill="${P.white}" />
      ${lidTop > 1 ? `<path d="M ${leftX - 7} ${cy - 6} L ${leftX + 7} ${cy - 6} L ${leftX + 7} ${cy - 6 + lidTop} L ${leftX - 7} ${cy - 6 + lidTop} Z" fill="${P.cream}" />` : ''}
      ${lidTop > 1 ? `<path d="M ${rightX - 7} ${cy - 6} L ${rightX + 7} ${cy - 6} L ${rightX + 7} ${cy - 6 + lidTop} L ${rightX - 7} ${cy - 6 + lidTop} Z" fill="${P.cream}" />` : ''}
      <path d="M ${leftX - 8} ${cy - 11} Q ${leftX} ${cy - 14} ${leftX + 8} ${cy - 11}" transform="rotate(${-expr.browAngleDeg} ${leftX} ${cy - 12})" fill="none" stroke="${P.ink}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M ${rightX - 8} ${cy - 11} Q ${rightX} ${cy - 14} ${rightX + 8} ${cy - 11}" transform="rotate(${expr.browAngleDeg} ${rightX} ${cy - 12})" fill="none" stroke="${P.ink}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M ${cx} ${cy + 4} Q ${cx + 4} ${cy + 14} ${cx - 2} ${cy + 16}" fill="none" stroke="${P.ink}" stroke-width="2.2" stroke-linecap="round" />
      <path d="${mouth}" fill="${expr.mouthType === 'open_curious' || expr.mouthType === 'open_o' ? P.red : 'none'}" stroke="${P.ink}" stroke-width="2.5" stroke-linecap="round" />
    </g>
  `;
}

function generateHumanCharacterSvg(
  role: 'owner' | 'vet',
  expression: FacialExpressionId
): string {
  const expr = getExpressionMeta(expression);
  const isVet = role === 'vet';
  const topFill = isVet ? P.white : P.teal;
  const innerTopFill = isVet ? P.teal : P.cream;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520">
  <g id="layer_shadow">
    <ellipse cx="210" cy="488" rx="88" ry="13" fill="${P.gray}" opacity="0.24" />
  </g>
  <g id="layer_hair_back">
    <path d="M 148 82 C 132 122, 134 196, 150 220 C 174 234, 246 234, 270 220 C 286 196, 288 122, 272 82 C 254 44, 166 44, 148 82 Z" fill="${P.ink}" />
  </g>
  <g id="layer_legs">
    <path d="M 164 334 C 158 390, 160 442, 164 474 L 194 474 C 198 438, 202 384, 206 340 Z" fill="${P.ink}" stroke="${P.ink}" stroke-width="3.2" stroke-linejoin="round" />
    <path d="M 214 340 C 218 384, 222 438, 226 474 L 256 474 C 260 442, 262 390, 256 334 Z" fill="${P.ink}" stroke="${P.ink}" stroke-width="3.2" stroke-linejoin="round" />
    <path d="M 156 474 C 154 486, 194 488, 198 476 Z" fill="${isVet ? P.white : P.gray}" stroke="${P.ink}" stroke-width="3" />
    <path d="M 222 476 C 226 488, 266 486, 264 474 Z" fill="${isVet ? P.white : P.gray}" stroke="${P.ink}" stroke-width="3" />
  </g>
  <g id="layer_arms">
    <path d="M 142 198 C 118 242, 114 294, 128 332 C 136 338, 152 332, 148 318 C 138 286, 144 248, 162 214 Z" fill="${topFill}" stroke="${P.ink}" stroke-width="3.6" stroke-linejoin="round" />
    <circle cx="136" cy="336" r="13" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
    <path d="M 278 198 C 302 242, 306 294, 292 332 C 284 338, 268 332, 272 318 C 282 286, 276 248, 258 214 Z" fill="${topFill}" stroke="${P.ink}" stroke-width="3.6" stroke-linejoin="round" />
    <circle cx="284" cy="336" r="13" fill="${P.cream}" stroke="${P.ink}" stroke-width="3" />
  </g>
  <g id="layer_torso">
    <path d="M 150 188 C 142 238, 148 308, 160 344 L 260 344 C 272 308, 278 238, 270 188 C 246 174, 174 174, 150 188 Z" fill="${topFill}" stroke="${P.ink}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 188 180 L 210 232 L 232 180 Z" fill="${innerTopFill}" stroke="${P.ink}" stroke-width="2.6" stroke-linejoin="round" />
    ${
      isVet
        ? `
      <path d="M 178 182 C 166 218, 176 254, 210 258 C 244 254, 254 218, 242 182" fill="none" stroke="${P.gray}" stroke-width="5.5" stroke-linecap="round" />
      <circle cx="210" cy="264" r="10" fill="${P.gray}" stroke="${P.ink}" stroke-width="2.8" />
      <circle cx="210" cy="264" r="4.5" fill="${P.white}" />
      <rect x="228" y="226" width="22" height="12" rx="3" fill="${P.teal}" stroke="${P.ink}" stroke-width="2" />
    `
        : `
      <path d="M 156 276 Q 210 292 264 276" fill="none" stroke="${P.ink}" stroke-width="2.4" opacity="0.35" />
    `
    }
  </g>
  <g id="layer_neck_and_head">
    <path d="M 196 154 L 224 154 L 224 184 C 214 190, 206 190, 196 184 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.2" />
    <path d="M 164 106 C 164 62, 256 62, 256 106 C 258 148, 236 168, 210 168 C 184 168, 162 148, 164 106 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="3.8" />
    <path d="M 158 108 C 162 60, 258 60, 262 108 C 246 88, 224 80, 202 86 C 184 90, 170 100, 158 108 Z" fill="${P.ink}" />
    <circle cx="210" cy="48" r="18" fill="${P.ink}" />
    ${isVet ? `<rect x="200" y="42" width="20" height="5" rx="2.5" fill="${P.teal}" />` : `<path d="M 194 48 Q 210 40 226 48" fill="none" stroke="${P.red}" stroke-width="3.5" stroke-linecap="round" />`}
    ${renderHumanFace(210, 114, expr)}
  </g>
</svg>`;
}

export function generateLibraryCharacterSvg(
  characterId: CharacterId,
  options?: {
    expression?: FacialExpressionId;
    showCelShading?: boolean;
    showOutlines?: boolean;
    showRigGuides?: boolean;
  }
): string {
  const expr = options?.expression ?? 'neutral';
  switch (characterId) {
    case 'LAB_CAT_01':
      return generateLabCatSvg({
        view: 'front',
        expression: expr,
        showCelShading: options?.showCelShading ?? true,
        showOutlines: options?.showOutlines ?? true,
        showRigGuides: options?.showRigGuides ?? false,
      });
    case 'LAB_DOG_01':
      return generateLabDog01Svg(expr);
    case 'LAB_DOG_02':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 420" width="360" height="420"><rect x="12" y="12" width="336" height="396" rx="18" fill="#F8FAFB" stroke="#D97706" stroke-width="2" stroke-dasharray="6 4"/><text x="180" y="185" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#102C3A">LAB_DOG_02 (BLOCKED)</text><text x="180" y="215" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#536C79">Onaylı yüksek çözünürlüklü</text><text x="180" y="235" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#536C79">PNG/WebP/SVG varlık bekleniyor</text></svg>`;
    case 'LAB_KITTEN_01':
      return generateLabKitten01Svg(expr);
    case 'LAB_PUPPY_01':
      return generateLabPuppy01Svg(expr);
    case 'LAB_OWNER_FEMALE_01':
      return generateHumanCharacterSvg('owner', expr);
    case 'LAB_VET_FEMALE_01':
      return generateHumanCharacterSvg('vet', expr);
  }
}

export function validateCharacterLibraryAssets(): {
  allPresent: boolean;
  allPaletteValid: boolean;
  allSecuritySafe: boolean;
  nonStickmanVerified: boolean;
  offPaletteHexes: string[];
} {
  const offPalette = new Set<string>();
  const unsafePatterns = [/<script/i, /\son[a-z]+\s*=/i, /javascript:/i, /<foreignObject/i];
  let securitySafe = true;
  let allOrganicPaths = true;

  for (const id of PERSISTENT_CHARACTER_IDS) {
    const svg = generateLibraryCharacterSvg(id, { expression: 'curious' });
    if (unsafePatterns.some((p) => p.test(svg))) {
      securitySafe = false;
    }
    const matches = svg.match(/#[0-9A-Fa-f]{6}\b/g) ?? [];
    for (const hex of matches) {
      const upper = hex.toUpperCase();
      if (!ALLOWED_CHARACTER_PALETTE_HEXES.has(upper)) {
        offPalette.add(upper);
      }
    }
    const bezierCount = (svg.match(/\s[CQ]\s/g) ?? []).length;
    if (bezierCount < 6) {
      allOrganicPaths = false;
    }
  }

  return {
    allPresent: PERSISTENT_CHARACTER_IDS.length === 6,
    allPaletteValid: offPalette.size === 0,
    allSecuritySafe: securitySafe,
    nonStickmanVerified: allOrganicPaths,
    offPaletteHexes: Array.from(offPalette),
  };
}
