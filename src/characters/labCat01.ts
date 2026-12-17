import type {
  CatViewAngle,
  CharacterAssetRecord,
  ExpressionMeta,
  FacialExpressionId,
  PaletteToken,
} from '../shared/studioTypes.ts';

export const VETSHORT_PALETTE: PaletteToken[] = [
  {
    id: 'ink',
    nameTr: 'Ana Kontur (Lacivert Mürekkep)',
    hex: '#102C3A',
    usageTr: 'Değişken kalınlıklı dış konturlar, göz bebekleri, kirpik ve anatomik çizgiler',
  },
  {
    id: 'teal',
    nameTr: 'Teal (Klinik Turkuaz)',
    hex: '#167D83',
    usageTr: 'İris ana rengi, tasma detayları ve stüdyo vurguları',
  },
  {
    id: 'cream',
    nameTr: 'Krem (Doğal Açık Tüy)',
    hex: '#F5EFE3',
    usageTr: 'Göğüs kabarıklığı, ağız yastıkçıkları, patiler, kulak içi tüyleri ve kuyruk ucu',
  },
  {
    id: 'orange',
    nameTr: 'Turuncu (Tekir Ana Kürk)',
    hex: '#EBA65A',
    usageTr: 'Ana kürk dolgu katmanı ve vücut silüeti',
  },
  {
    id: 'yellow',
    nameTr: 'Sarı (Işık Vurgusu)',
    hex: '#F6D77A',
    usageTr: 'Üst kürk ışık kırılımları ve alt iris yansımaları',
  },
  {
    id: 'alert_red',
    nameTr: 'Uyarı Kırmızısı (Mercan)',
    hex: '#D95B55',
    usageTr: 'Burun derisi, iç kulak tonu, dil ve tekir şerit sıcaklığı',
  },
  {
    id: 'white',
    nameTr: 'Beyaz (Işık Parlaması)',
    hex: '#FFFFFF',
    usageTr: 'Göz parıltıları (catchlight), bıyıklar ve sklera',
  },
  {
    id: 'slate_gray',
    nameTr: 'Yardımcı Gri (Cel-Gölge)',
    hex: '#536C79',
    usageTr: 'Cel-shading gölge katmanları ve zemin temas gölgesi',
  },
];

export const CAT_VIEW_LABELS: Record<CatViewAngle, { labelTr: string; descTr: string }> = {
  front: {
    labelTr: 'Ön Görünüm',
    descTr: 'Simetrik kafa oranları, alın M tekir işareti, göğüs tüy katmanı ve ön pati duruşu',
  },
  three_quarter: {
    labelTr: 'Üç Çeyrek Görünüm',
    descTr: 'Ana animasyon kamera açısı; omuz-göğüs derinliği ve ön/arka bacak örtüşmesi',
  },
  side: {
    labelTr: 'Yan Görünüm',
    descTr: 'Tam profil burun eğimi, kürek kemiği, karın kavisi, arka diz (hock) açısı ve S kuyruk',
  },
  back: {
    labelTr: 'Arka Görünüm',
    descTr: 'Kulak arkası cepleri, ense çizgileri, omurga tekir deseni ve kuyruk kökü bağlantısı',
  },
};

export const EXPRESSION_LIBRARY: ExpressionMeta[] = [
  {
    id: 'neutral',
    labelTr: 'Nötr',
    clinicalNoteTr: 'Rahat ve dikkatli baz duruş; kulaklar doğal dik konumda.',
    earTiltDeg: 0,
    pupilScale: 1,
    eyelidTop: 0.08,
    eyelidBottom: 0.04,
    browAngleDeg: 0,
    mouthType: 'neutral',
    whiskerDroop: 0,
  },
  {
    id: 'happy',
    labelTr: 'Mutlu',
    clinicalNoteTr: 'Yumuşak göz kısılması ve yukarı kalkık ağız kenarları.',
    earTiltDeg: -3,
    pupilScale: 1.15,
    eyelidTop: 0.14,
    eyelidBottom: 0.34,
    browAngleDeg: -6,
    mouthType: 'smile',
    whiskerDroop: -4,
  },
  {
    id: 'curious',
    labelTr: 'Meraklı',
    clinicalNoteTr: 'Genişlemiş göz bebekleri, öne eğilmiş kulak ve aralık burun-ağız hattı.',
    earTiltDeg: -8,
    pupilScale: 1.32,
    eyelidTop: 0,
    eyelidBottom: 0,
    browAngleDeg: -8,
    mouthType: 'open_curious',
    whiskerDroop: -2,
  },
  {
    id: 'surprised',
    labelTr: 'Şaşkın',
    clinicalNoteTr: 'Tam açık göz kapakları, yüksek kaş kavisleri ve açık ağız.',
    earTiltDeg: -6,
    pupilScale: 1.38,
    eyelidTop: 0,
    eyelidBottom: 0,
    browAngleDeg: -12,
    mouthType: 'open_o',
    whiskerDroop: -6,
  },
  {
    id: 'sad',
    labelTr: 'Üzgün',
    clinicalNoteTr: 'Dışa düşen kaş çizgisi, hafif düşük kulaklar ve aşağı kıvrık ağız.',
    earTiltDeg: 14,
    pupilScale: 1.18,
    eyelidTop: 0.34,
    eyelidBottom: 0.1,
    browAngleDeg: 14,
    mouthType: 'frown',
    whiskerDroop: 9,
  },
  {
    id: 'scared',
    labelTr: 'Korkmuş',
    clinicalNoteTr: 'Yana yatan kulaklar, maksimum pupil genişlemesi (midriyazis) ve gergin bıyıklar.',
    earTiltDeg: 26,
    pupilScale: 1.5,
    eyelidTop: 0,
    eyelidBottom: 0,
    browAngleDeg: 16,
    mouthType: 'tense',
    whiskerDroop: 11,
  },
  {
    id: 'angry',
    labelTr: 'Sinirli',
    clinicalNoteTr: 'Sert V-kaş çatması, daralmış dikey pupil ve tıslama ağzı.',
    earTiltDeg: 28,
    pupilScale: 0.56,
    eyelidTop: 0.28,
    eyelidBottom: 0.14,
    browAngleDeg: -18,
    mouthType: 'hiss',
    whiskerDroop: 8,
  },
  {
    id: 'sleepy',
    labelTr: 'Uykulu',
    clinicalNoteTr: 'Ağırlaşmış üst göz kapakları ve gevşek bıyık duruşu.',
    earTiltDeg: 10,
    pupilScale: 0.85,
    eyelidTop: 0.64,
    eyelidBottom: 0.12,
    browAngleDeg: 4,
    mouthType: 'neutral',
    whiskerDroop: 5,
  },
  {
    id: 'relaxed',
    labelTr: 'Rahatlamış',
    clinicalNoteTr: 'Yavaş göz kırpma (slow blink) pozisyonu; güvenli bağlanma göstergesi.',
    earTiltDeg: 3,
    pupilScale: 0.9,
    eyelidTop: 0.92,
    eyelidBottom: 0.1,
    browAngleDeg: -3,
    mouthType: 'closed_calm',
    whiskerDroop: 1,
  },
  {
    id: 'excited',
    labelTr: 'Heyecanlı',
    clinicalNoteTr: 'Parlak geniş gözler, öne dikilmiş kulaklar ve açık neşeli ifade.',
    earTiltDeg: -10,
    pupilScale: 1.35,
    eyelidTop: 0,
    eyelidBottom: 0.08,
    browAngleDeg: -11,
    mouthType: 'grin',
    whiskerDroop: -5,
  },
  {
    id: 'worried',
    labelTr: 'Endişeli',
    clinicalNoteTr: 'İç kaş kasılması, yana çekik kulaklar ve dalgalı gergin ağız.',
    earTiltDeg: 18,
    pupilScale: 1.24,
    eyelidTop: 0.22,
    eyelidBottom: 0.14,
    browAngleDeg: 17,
    mouthType: 'wavy',
    whiskerDroop: 7,
  },
  {
    id: 'pain',
    labelTr: 'Ağrılı',
    clinicalNoteTr: 'Kedi Yüz Ağrı Ölçeği (FGS): kısık gözler, yanık kulaklar ve gergin bıyık yastığı.',
    earTiltDeg: 30,
    pupilScale: 0.68,
    eyelidTop: 0.56,
    eyelidBottom: 0.36,
    browAngleDeg: 15,
    mouthType: 'grimace',
    whiskerDroop: 10,
  },
];

export interface RenderCatOptions {
  view: CatViewAngle;
  expression: FacialExpressionId;
  showCelShading?: boolean;
  showOutlines?: boolean;
  showRigGuides?: boolean;
}

const C = {
  ink: '#102C3A',
  teal: '#167D83',
  cream: '#F5EFE3',
  orange: '#EBA65A',
  yellow: '#F6D77A',
  red: '#D95B55',
  white: '#FFFFFF',
  gray: '#536C79',
};

function getExprMeta(id: FacialExpressionId): ExpressionMeta {
  return EXPRESSION_LIBRARY.find((e) => e.id === id) ?? EXPRESSION_LIBRARY[0];
}

function buildSharedDefs(showCelShading: boolean): string {
  return `
  <defs>
    <linearGradient id="catOrangeCoat" x1="0%" y1="0%" x2="18%" y2="100%">
      <stop offset="0%" stop-color="${C.yellow}" stop-opacity="${showCelShading ? '0.45' : '0'}" />
      <stop offset="28%" stop-color="${C.orange}" />
      <stop offset="100%" stop-color="${C.orange}" />
    </linearGradient>
    <linearGradient id="catCreamFur" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${C.white}" />
      <stop offset="45%" stop-color="${C.cream}" />
      <stop offset="100%" stop-color="${C.cream}" />
    </linearGradient>
    <radialGradient id="catIrisTeal" cx="45%" cy="38%" r="62%">
      <stop offset="0%" stop-color="${C.teal}" />
      <stop offset="68%" stop-color="${C.teal}" />
      <stop offset="100%" stop-color="${C.yellow}" />
    </radialGradient>
    <linearGradient id="catInnerEar" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${C.red}" stop-opacity="0.72" />
      <stop offset="100%" stop-color="${C.cream}" />
    </linearGradient>
    <clipPath id="clipLeftEyeFront"><path d="M -26,0 C -20,-18 14,-20 24,-2 C 16,16 -18,17 -26,0 Z" /></clipPath>
    <clipPath id="clipRightEyeFront"><path d="M -24,-2 C -14,-20 20,-18 26,0 C 18,17 -16,16 -24,-2 Z" /></clipPath>
    <clipPath id="clipLeftEye34"><path d="M -22,-1 C -15,-17 13,-18 21,-1 C 14,15 -14,15 -22,-1 Z" /></clipPath>
    <clipPath id="clipRightEye34"><path d="M -18,-1 C -11,-17 13,-17 19,0 C 12,15 -12,15 -18,-1 Z" /></clipPath>
    <clipPath id="clipEyeSide"><path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" /></clipPath>
  </defs>`;
}

function renderEye(
  cx: number,
  cy: number,
  clipId: string,
  expr: ExpressionMeta,
  scaleX: number,
  isRight: boolean,
  strokeColor: string,
  showCelShading: boolean
): string {
  const pupilW = Math.max(4.2, Math.min(13.5, 8.2 * expr.pupilScale));
  const pupilH = Math.max(10, Math.min(17.5, 13.8 * Math.min(1.22, expr.pupilScale)));
  const topLidY = -19 + expr.eyelidTop * 29;
  const botLidY = 18 - expr.eyelidBottom * 22;
  const browTilt = isRight ? -expr.browAngleDeg : expr.browAngleDeg;

  if (expr.id === 'relaxed') {
    return `
      <g transform="translate(${cx}, ${cy}) scale(${scaleX}, 1)">
        <path d="M -23,1 C -12,11 12,11 23,0" fill="none" stroke="${C.ink}" stroke-width="4.2" stroke-linecap="round" />
        <path d="M 18,1 C 22,0 25,-3 26,-6" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linecap="round" />
        <g transform="translate(0, -21) rotate(${browTilt})">
          <path d="M -16,0 Q 0,-5 16,2" fill="none" stroke="${C.ink}" stroke-width="2.8" stroke-linecap="round" opacity="0.82" />
        </g>
      </g>`;
  }

  return `
    <g transform="translate(${cx}, ${cy}) scale(${scaleX}, 1)">
      <path d="M -25,-1 C -16,-19 16,-19 25,-1 C 16,17 -16,17 -25,-1 Z" fill="${C.white}" />
      <g clip-path="url(#${clipId})">
        <ellipse cx="0" cy="0" rx="16.5" ry="16.5" fill="url(#catIrisTeal)" />
        ${
          showCelShading
            ? `<path d="M -16,-16 L 16,-16 L 16,-5 Q 0,-1 -16,-5 Z" fill="${C.ink}" opacity="0.22" />
               <path d="M -13,7 Q 0,14 13,7 Q 6,16 -6,16 Z" fill="${C.yellow}" opacity="0.58" />`
            : ''
        }
        <ellipse cx="0" cy="0" rx="${pupilW.toFixed(1)}" ry="${pupilH.toFixed(1)}" fill="${C.ink}" />
        <circle cx="-5.8" cy="-6.2" r="4.1" fill="${C.white}" />
        <circle cx="5.2" cy="5.5" r="2.0" fill="${C.white}" opacity="0.9" />
        ${
          expr.eyelidTop > 0.02
            ? `<path d="M -30,-26 L 30,-26 L 30,${topLidY.toFixed(1)} Q 0,${(topLidY + 5).toFixed(1)} -30,${topLidY.toFixed(1)} Z" fill="${C.orange}" />
               <path d="M -28,${topLidY.toFixed(1)} Q 0,${(topLidY + 5).toFixed(1)} 28,${topLidY.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="3.2" stroke-linecap="round" />`
            : ''
        }
        ${
          expr.eyelidBottom > 0.02
            ? `<path d="M -30,26 L 30,26 L 30,${botLidY.toFixed(1)} Q 0,${(botLidY - 6).toFixed(1)} -30,${botLidY.toFixed(1)} Z" fill="${C.orange}" />
               <path d="M -28,${botLidY.toFixed(1)} Q 0,${(botLidY - 6).toFixed(1)} 28,${botLidY.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" />`
            : ''
        }
      </g>
      <path d="M -25,-1 C -16,-19 16,-19 25,-1 C 16,17 -16,17 -25,-1 Z" fill="none" stroke="${strokeColor}" stroke-width="3.4" stroke-linejoin="round" />
      <path d="M -24,-2 C -14,-18 14,-18 26,-1" fill="none" stroke="${strokeColor}" stroke-width="4.6" stroke-linecap="round" />
      <g transform="translate(0, -24) rotate(${browTilt})">
        <path d="M -16,2 Q 0,-6 16,2" fill="none" stroke="${strokeColor}" stroke-width="2.9" stroke-linecap="round" opacity="0.88" />
      </g>
    </g>`;
}

function renderMouth(
  cx: number,
  cy: number,
  expr: ExpressionMeta,
  strokeColor: string,
  isThreeQuarter: boolean
): string {
  const sx = isThreeQuarter ? 0.92 : 1;
  switch (expr.mouthType) {
    case 'smile':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,2 M -17,-1 C -12,10 -2,9 0,2 C 2,9 12,10 17,-1" fill="none" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
    case 'open_curious':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,1 M -13,1 C -8,6 -2,6 0,1 C 2,6 8,6 13,1" fill="none" stroke="${strokeColor}" stroke-width="2.6" stroke-linecap="round" />
        <ellipse cx="0" cy="7" rx="5.5" ry="4.5" fill="${C.red}" stroke="${strokeColor}" stroke-width="2.2" />
      </g>`;
    case 'open_o':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-6 L 0,0" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" />
        <path d="M -9,3 C -9,-2 9,-2 9,3 C 9,14 -9,14 -9,3 Z" fill="${C.ink}" stroke="${strokeColor}" stroke-width="2.4" />
        <ellipse cx="0" cy="9" rx="5.2" ry="3.2" fill="${C.red}" />
      </g>`;
    case 'frown':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,1 M -14,7 C -8,1 -2,1 0,2 C 2,1 8,1 14,7" fill="none" stroke="${strokeColor}" stroke-width="2.7" stroke-linecap="round" />
      </g>`;
    case 'tense':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,0" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" />
        <path d="M -14,4 C -9,-1 9,-1 14,4 C 12,12 -12,12 -14,4 Z" fill="${C.ink}" stroke="${strokeColor}" stroke-width="2.4" />
        <path d="M -7,2 L -5,6 L -3,2 M 3,2 L 5,6 L 7,2" fill="${C.white}" />
      </g>`;
    case 'hiss':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M -17,3 C -11,-4 11,-4 17,3 C 15,16 -15,16 -17,3 Z" fill="${C.ink}" stroke="${strokeColor}" stroke-width="2.6" />
        <path d="M -11,1 L -8,8 L -5,1 M 5,1 L 8,8 L 11,1" fill="${C.white}" />
        <ellipse cx="0" cy="11" rx="8" ry="3.6" fill="${C.red}" />
      </g>`;
    case 'closed_calm':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,1 M -13,1 C -8,6 -2,6 0,1 C 2,6 8,6 13,1" fill="none" stroke="${strokeColor}" stroke-width="2.5" stroke-linecap="round" />
      </g>`;
    case 'grin':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,1 M -16,0 C -10,6 -3,6 0,1 C 3,6 10,6 16,0" fill="none" stroke="${strokeColor}" stroke-width="2.6" stroke-linecap="round" />
        <path d="M -12,3 C -8,17 8,17 12,3 Z" fill="${C.red}" stroke="${strokeColor}" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M -5,5 Q 0,10 5,5" fill="none" stroke="${C.white}" stroke-width="1.6" stroke-linecap="round" opacity="0.55" />
      </g>`;
    case 'wavy':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,1 M -15,4 Q -8,0 -2,4 Q 4,8 10,3 Q 13,1 16,4" fill="none" stroke="${strokeColor}" stroke-width="2.6" stroke-linecap="round" />
      </g>`;
    case 'grimace':
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M -15,3 Q -7,-2 0,2 Q 7,-2 15,3" fill="none" stroke="${strokeColor}" stroke-width="2.9" stroke-linecap="round" />
        <path d="M -11,6 Q 0,9 11,6" fill="none" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round" opacity="0.7" />
      </g>`;
    case 'neutral':
    default:
      return `<g transform="translate(${cx}, ${cy}) scale(${sx}, 1)">
        <path d="M 0,-5 L 0,2 M -15,1 C -10,8 -2,8 0,2 C 2,8 10,8 15,1" fill="none" stroke="${strokeColor}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
  }
}

function renderWhiskers(
  cx: number,
  cy: number,
  expr: ExpressionMeta,
  strokeColor: string,
  dir: 'front' | 'three_quarter'
): string {
  const d = expr.whiskerDroop;
  const leftScale = dir === 'three_quarter' ? 0.88 : 1;
  return `
  <g id="layer_whiskers" stroke-linecap="round" fill="none">
    <g transform="translate(${cx - 28}, ${cy}) scale(${leftScale}, 1)">
      <path d="M 0,-4 Q -28,-12 -56,${(-8 + d * 0.6).toFixed(1)}" stroke="${C.white}" stroke-width="3.2" opacity="0.92" />
      <path d="M 0,-4 Q -28,-12 -56,${(-8 + d * 0.6).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.3" opacity="0.6" />
      <path d="M -3,3 Q -32,1 -60,${(6 + d * 0.8).toFixed(1)}" stroke="${C.white}" stroke-width="3.2" opacity="0.92" />
      <path d="M -3,3 Q -32,1 -60,${(6 + d * 0.8).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.3" opacity="0.6" />
      <path d="M -1,10 Q -26,14 -50,${(20 + d).toFixed(1)}" stroke="${C.white}" stroke-width="3.0" opacity="0.92" />
      <path d="M -1,10 Q -26,14 -50,${(20 + d).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.2" opacity="0.55" />
    </g>
    <g transform="translate(${cx + 28}, ${cy})">
      <path d="M 0,-4 Q 28,-12 56,${(-8 + d * 0.6).toFixed(1)}" stroke="${C.white}" stroke-width="3.2" opacity="0.92" />
      <path d="M 0,-4 Q 28,-12 56,${(-8 + d * 0.6).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.3" opacity="0.6" />
      <path d="M 3,3 Q 32,1 60,${(6 + d * 0.8).toFixed(1)}" stroke="${C.white}" stroke-width="3.2" opacity="0.92" />
      <path d="M 3,3 Q 32,1 60,${(6 + d * 0.8).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.3" opacity="0.6" />
      <path d="M 1,10 Q 26,14 50,${(20 + d).toFixed(1)}" stroke="${C.white}" stroke-width="3.0" opacity="0.92" />
      <path d="M 1,10 Q 26,14 50,${(20 + d).toFixed(1)}" stroke="${strokeColor}" stroke-width="1.2" opacity="0.55" />
    </g>
  </g>`;
}

function renderRigOverlay(view: CatViewAngle): string {
  const joints: Record<CatViewAngle, Array<[number, number, string]>> = {
    front: [
      [210, 168, 'Kafa Merkezi'],
      [210, 236, 'Boyun Eklemi'],
      [174, 294, 'Sol Omuz'],
      [246, 294, 'Sağ Omuz'],
      [178, 384, 'Sol Dirsek'],
      [242, 384, 'Sağ Dirsek'],
      [182, 466, 'Sol Pati IK'],
      [238, 466, 'Sağ Pati IK'],
      [284, 434, 'Kuyruk Kökü'],
    ],
    three_quarter: [
      [218, 166, 'Kafa Merkezi'],
      [204, 236, 'Boyun Eklemi'],
      [194, 296, 'Ön Omuz'],
      [242, 296, 'Uzak Omuz'],
      [194, 386, 'Ön Dirsek'],
      [196, 466, 'Ön Pati IK'],
      [246, 464, 'Uzak Pati IK'],
      [130, 428, 'Arka Kalça'],
      [114, 438, 'Kuyruk Kökü'],
    ],
    side: [
      [294, 164, 'Kafa Merkezi'],
      [242, 224, 'Boyun Eklemi'],
      [238, 296, 'Kürek Kemiği'],
      [252, 384, 'Ön Dirsek'],
      [266, 468, 'Ön Pati IK'],
      [148, 378, 'Arka Kalça'],
      [132, 428, 'Arka Topuk (Hock)'],
      [158, 468, 'Arka Pati IK'],
      [116, 404, 'Kuyruk Kökü'],
    ],
    back: [
      [210, 164, 'Kafa Arkası'],
      [210, 234, 'Ense Eklemi'],
      [170, 292, 'Sol Kürek'],
      [250, 292, 'Sağ Kürek'],
      [168, 464, 'Sol Arka Pati'],
      [252, 464, 'Sağ Arka Pati'],
      [210, 430, 'Kuyruk Kökü'],
    ],
  };

  const pts = joints[view];
  const lines = pts
    .slice(0, -1)
    .map(([x, y], idx) => {
      const [nx, ny] = pts[idx + 1];
      return `<line x1="${x}" y1="${y}" x2="${nx}" y2="${ny}" stroke="${C.teal}" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.7" />`;
    })
    .join('');
  const nodes = pts
    .map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="5.5" fill="${C.white}" stroke="${C.teal}" stroke-width="2.2" />
         <circle cx="${x}" cy="${y}" r="2.1" fill="${C.red}" />`
    )
    .join('');

  return `<g id="layer_rig_preview">${lines}${nodes}</g>`;
}

function buildFrontSvg(opts: RenderCatOptions): string {
  const expr = getExprMeta(opts.expression);
  const cel = opts.showCelShading ?? true;
  const out = opts.showOutlines ?? true;
  const stroke = out ? C.ink : 'none';
  const earL = -expr.earTiltDeg;
  const earR = expr.earTiltDeg;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Ön Görünüm">
  ${buildSharedDefs(cel)}
  <g id="layer_ground_shadow">
    <ellipse cx="210" cy="476" rx="108" ry="16" fill="${C.gray}" opacity="0.2" />
  </g>

  <g id="layer_tail">
    <path d="M 262,434 C 316,440 356,412 362,364 C 366,332 342,312 328,328 C 316,342 332,374 316,396 C 302,415 276,416 254,412 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
    <path d="M 334,378 C 344,380 354,388 358,396 M 322,398 C 330,404 338,414 338,424 M 298,416 C 302,424 302,432 298,438" fill="none" stroke="${C.red}" stroke-width="7.5" stroke-linecap="round" opacity="0.46" />
    <path d="M 340,322 C 354,322 364,336 362,356 C 352,350 344,352 336,346 C 328,338 332,324 340,322 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3" stroke-linejoin="round" />
    ${
      cel
        ? `<path d="M 262,434 C 314,440 346,418 354,384 C 340,404 306,422 260,420 Z" fill="${C.gray}" opacity="0.2" />`
        : ''
    }
  </g>

  <g id="layer_hind_legs">
    <path d="M 150,342 C 122,364 114,412 128,448 C 134,462 152,468 168,466 L 176,414 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
    <path d="M 270,342 C 298,364 306,412 292,448 C 286,462 268,468 252,466 L 244,414 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
    <path d="M 125,392 C 134,394 142,398 148,404 M 295,392 C 286,394 278,398 272,404" fill="none" stroke="${C.red}" stroke-width="6.5" stroke-linecap="round" opacity="0.44" />
    ${
      cel
        ? `<path d="M 150,350 C 132,374 128,424 142,456 L 166,460 L 170,414 Z" fill="${C.gray}" opacity="0.22" />
           <path d="M 270,350 C 288,374 292,424 278,456 L 254,460 L 250,414 Z" fill="${C.gray}" opacity="0.22" />`
        : ''
    }
    <path d="M 134,452 C 124,458 122,472 138,474 C 154,476 168,472 168,462 C 168,454 148,448 134,452 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
    <path d="M 286,452 C 296,458 298,472 282,474 C 266,476 252,472 252,462 C 252,454 272,448 286,452 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="layer_torso">
    <path d="M 164,238 C 142,276 136,340 144,394 C 150,434 172,456 210,456 C 248,456 270,434 276,394 C 284,340 278,276 256,238 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 148,308 C 160,312 170,318 176,326 M 144,344 C 156,348 166,354 172,362 M 272,308 C 260,312 250,318 244,326 M 276,344 C 264,348 254,354 248,362" fill="none" stroke="${C.red}" stroke-width="7.5" stroke-linecap="round" opacity="0.44" />
    ${
      cel
        ? `<path d="M 152,374 C 166,422 184,442 210,442 C 236,442 254,422 268,374 C 262,424 242,454 210,454 C 178,454 158,424 152,374 Z" fill="${C.gray}" opacity="0.22" />`
        : ''
    }
  </g>

  <g id="layer_chest_ruff">
    <path d="M 166,236 C 160,264 156,288 168,306 L 178,298 C 184,320 198,334 210,342 C 222,334 236,320 242,298 L 252,306 C 264,288 260,264 254,236 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round" />
    <path d="M 186,250 C 194,274 202,294 210,304 C 218,294 226,274 234,250" fill="none" stroke="${C.gray}" stroke-width="1.8" stroke-linecap="round" opacity="0.26" />
    <path d="M 176,240 C 190,256 230,256 244,240" fill="none" stroke="${C.teal}" stroke-width="5.2" stroke-linecap="round" />
    <circle cx="210" cy="256" r="6.5" fill="${C.yellow}" stroke="${stroke}" stroke-width="2.4" />
  </g>

  <g id="layer_front_legs">
    <path d="M 166,294 C 158,342 162,402 166,454 C 168,466 196,466 198,452 C 200,404 198,354 198,314" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 254,294 C 262,342 258,402 254,454 C 252,466 224,466 222,452 C 220,404 222,354 222,314" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 164,438 C 160,456 156,474 178,476 C 198,478 204,464 200,446 C 192,434 172,434 164,438 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.3" />
    <path d="M 256,438 C 260,456 264,474 242,476 C 222,478 216,464 220,446 C 228,434 248,434 256,438 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.3" />
    <path d="M 172,464 L 172,474 M 184,464 L 184,475 M 236,464 L 236,475 M 248,464 L 248,474" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" />
  </g>

  <g id="layer_ears">
    <g transform="translate(152, 118) rotate(${earL})">
      <path d="M -24,10 C -34,-24 -32,-56 -16,-68 C 2,-56 24,-24 30,2 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M -16,0 C -22,-22 -20,-46 -12,-54 C -1,-44 12,-20 16,-2 Z" fill="url(#catInnerEar)" />
      <path d="M -28,-6 C -33,-4 -33,6 -26,10" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M -8,-4 Q -14,-16 -4,-24 Q 2,-14 6,-4 Z" fill="${C.cream}" />
    </g>
    <g transform="translate(268, 118) rotate(${earR})">
      <path d="M 24,10 C 34,-24 32,-56 16,-68 C -2,-56 -24,-24 -30,2 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M 16,0 C 22,-22 20,-46 12,-54 C 1,-44 -12,-20 -16,-2 Z" fill="url(#catInnerEar)" />
      <path d="M 28,-6 C 33,-4 33,6 26,10" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M 8,-4 Q 14,-16 4,-24 Q -2,-14 -6,-4 Z" fill="${C.cream}" />
    </g>
  </g>

  <g id="layer_head">
    <path d="M 210,96 C 174,96 144,114 134,142 C 122,154 114,164 126,170 C 118,178 118,186 130,190 C 138,214 170,234 210,234 C 250,234 282,214 290,190 C 302,186 302,178 294,170 C 306,164 298,154 286,142 C 276,114 246,96 210,96 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />
    ${
      cel
        ? `<path d="M 140,192 C 154,218 182,228 210,228 C 238,228 266,218 280,192 C 272,216 244,232 210,232 C 176,232 148,216 140,192 Z" fill="${C.gray}" opacity="0.22" />
           <path d="M 168,108 Q 210,98 252,108 Q 230,118 210,116 Q 190,118 168,108 Z" fill="${C.yellow}" opacity="0.52" />`
        : ''
    }
    <path d="M 192,108 L 198,136 L 210,114 L 222,136 L 228,108 M 210,100 L 210,138" fill="none" stroke="${C.red}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.5" />
    <path d="M 142,162 C 152,166 158,172 164,176 M 138,176 C 148,180 156,184 162,188 M 278,162 C 268,166 262,172 256,176 M 282,176 C 272,180 264,184 258,188" fill="none" stroke="${C.red}" stroke-width="5.2" stroke-linecap="round" opacity="0.45" />
    <path d="M 168,196 C 164,212 184,224 210,224 C 236,224 256,212 252,196 C 244,182 224,180 210,188 C 196,180 176,182 168,196 Z" fill="url(#catCreamFur)" />
    <path d="M 190,220 C 198,230 222,230 230,220" fill="${C.cream}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" opacity="0.7" />
  </g>

  <g id="layer_face_rig">
    ${renderEye(174, 166, 'clipLeftEyeFront', expr, 1, false, stroke, cel)}
    ${renderEye(246, 166, 'clipRightEyeFront', expr, 1, true, stroke, cel)}
    <path d="M 199,189 C 199,184 221,184 221,189 C 221,195 214,200 210,200 C 206,200 199,195 199,189 Z" fill="${C.red}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round" />
    <ellipse cx="206" cy="188.5" rx="3.8" ry="1.6" fill="${C.white}" opacity="0.65" />
    ${renderMouth(210, 206, expr, stroke, false)}
    <g fill="${C.gray}" opacity="0.45">
      <circle cx="188" cy="199" r="1.5" /><circle cx="181" cy="203" r="1.5" /><circle cx="192" cy="205" r="1.5" />
      <circle cx="232" cy="199" r="1.5" /><circle cx="239" cy="203" r="1.5" /><circle cx="228" cy="205" r="1.5" />
    </g>
    ${renderWhiskers(210, 200, expr, stroke, 'front')}
  </g>
  ${opts.showRigGuides ? renderRigOverlay('front') : ''}
</svg>`;
}

function buildThreeQuarterSvg(opts: RenderCatOptions): string {
  const expr = getExprMeta(opts.expression);
  const cel = opts.showCelShading ?? true;
  const out = opts.showOutlines ?? true;
  const stroke = out ? C.ink : 'none';
  const earNear = -expr.earTiltDeg * 0.9;
  const earFar = expr.earTiltDeg * 0.9;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Üç Çeyrek Görünüm">
  ${buildSharedDefs(cel)}
  <g id="layer_ground_shadow">
    <ellipse cx="204" cy="476" rx="112" ry="16" fill="${C.gray}" opacity="0.2" />
  </g>

  <g id="layer_tail">
    <path d="M 122,428 C 72,418 54,370 68,318 C 80,274 114,258 124,278 C 134,298 104,334 106,368 C 108,396 130,410 144,414 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
    <path d="M 68,354 C 78,350 92,354 100,362 M 76,386 C 86,382 98,386 106,394 M 96,412 C 106,406 116,408 124,414" fill="none" stroke="${C.red}" stroke-width="7.2" stroke-linecap="round" opacity="0.46" />
    <path d="M 102,268 C 118,262 128,274 124,292 C 112,292 104,300 94,298 C 88,284 94,272 102,268 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3" />
  </g>

  <g id="layer_hind_legs">
    <path d="M 152,320 C 114,344 108,402 124,442 C 130,458 156,466 176,462 L 184,410 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 118,376 C 130,378 140,382 148,388 M 120,408 C 132,410 142,414 148,420" fill="none" stroke="${C.red}" stroke-width="7" stroke-linecap="round" opacity="0.45" />
    ${
      cel
        ? `<path d="M 122,394 C 122,428 134,454 166,460 L 174,432 C 148,434 134,418 122,394 Z" fill="${C.gray}" opacity="0.24" />`
        : ''
    }
    <path d="M 142,448 C 128,454 126,472 146,474 C 166,476 178,470 176,458 C 172,448 156,444 142,448 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="layer_torso">
    <path d="M 178,236 C 148,266 132,332 142,396 C 148,438 182,456 218,454 C 254,452 274,418 272,366 C 270,308 260,262 240,236 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 144,304 C 158,308 170,316 178,324 M 142,340 C 156,344 168,350 176,358" fill="none" stroke="${C.red}" stroke-width="7.5" stroke-linecap="round" opacity="0.44" />
    ${
      cel
        ? `<path d="M 146,352 C 146,416 172,450 214,452 C 186,440 166,406 158,348 Z" fill="${C.gray}" opacity="0.22" />`
        : ''
    }
  </g>

  <g id="layer_front_legs">
    <path d="M 250,294 C 260,344 260,400 258,450 C 256,464 232,464 230,450 C 228,402 228,352 228,314" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
    <path d="M 256,436 C 264,454 268,472 248,474 C 228,476 222,464 226,446 C 234,434 250,434 256,436 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="layer_chest_ruff">
    <path d="M 188,238 C 186,272 192,302 208,322 L 216,314 C 224,332 238,340 248,334 C 260,318 266,282 254,238 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round" />
    <path d="M 192,240 C 212,256 244,254 254,238" fill="none" stroke="${C.teal}" stroke-width="5.2" stroke-linecap="round" />
    <circle cx="230" cy="255" r="6.5" fill="${C.yellow}" stroke="${stroke}" stroke-width="2.4" />
  </g>

  <g id="layer_front_near_leg">
    <path d="M 180,296 C 174,344 176,404 180,454 C 182,468 212,468 214,452 C 214,404 210,352 208,312" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 178,438 C 174,458 176,474 198,476 C 218,478 224,464 218,446 C 208,434 188,434 178,438 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.3" />
    <path d="M 192,464 L 194,474 M 206,464 L 207,474" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" />
  </g>

  <g id="layer_ears">
    <g transform="translate(274, 118) rotate(${earFar})">
      <path d="M 18,10 C 26,-22 24,-54 10,-64 C -6,-52 -22,-22 -26,4 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" />
      <path d="M 12,0 C 18,-20 16,-42 8,-50 C -2,-40 -10,-18 -14,-2 Z" fill="url(#catInnerEar)" />
    </g>
    <g transform="translate(162, 118) rotate(${earNear})">
      <path d="M -22,12 C -34,-24 -32,-58 -14,-70 C 4,-56 26,-24 32,2 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M -14,2 C -22,-22 -20,-46 -10,-54 C 2,-42 14,-20 18,-2 Z" fill="url(#catInnerEar)" />
      <path d="M -27,-6 C -33,-3 -32,7 -25,11" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M -8,-4 Q -14,-16 -4,-24 Q 4,-14 8,-4 Z" fill="${C.cream}" />
    </g>
  </g>

  <g id="layer_head">
    <path d="M 222,96 C 184,96 154,114 144,142 C 132,154 126,164 136,172 C 130,180 132,188 144,194 C 156,218 186,234 224,234 C 262,234 288,214 294,190 C 304,184 302,174 294,166 C 296,152 292,138 284,126 C 270,104 248,96 222,96 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />
    ${
      cel
        ? `<path d="M 152,192 C 166,218 194,228 224,228 C 250,228 272,218 284,198 C 270,220 244,232 216,232 C 184,232 160,218 152,192 Z" fill="${C.gray}" opacity="0.22" />
           <path d="M 184,108 Q 222,98 260,108 Q 240,118 222,116 Q 204,118 184,108 Z" fill="${C.yellow}" opacity="0.52" />`
        : ''
    }
    <path d="M 206,108 L 214,136 L 226,114 L 238,136 L 244,108 M 224,100 L 226,138" fill="none" stroke="${C.red}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.48" />
    <path d="M 154,162 C 164,166 172,172 178,176 M 152,176 C 162,180 170,184 176,188" fill="none" stroke="${C.red}" stroke-width="5" stroke-linecap="round" opacity="0.44" />
    <path d="M 192,196 C 188,212 206,224 232,224 C 256,224 274,212 270,196 C 264,182 246,180 234,188 C 222,180 198,182 192,196 Z" fill="url(#catCreamFur)" />
  </g>

  <g id="layer_face_rig">
    ${renderEye(198, 166, 'clipLeftEye34', expr, 0.94, false, stroke, cel)}
    ${renderEye(264, 165, 'clipRightEye34', expr, 0.84, true, stroke, cel)}
    <path d="M 226,189 C 226,184 246,184 246,189 C 246,195 240,200 236,200 C 232,200 226,195 226,189 Z" fill="${C.red}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round" />
    <ellipse cx="233" cy="188.5" rx="3.4" ry="1.5" fill="${C.white}" opacity="0.65" />
    ${renderMouth(236, 206, expr, stroke, true)}
    ${renderWhiskers(234, 200, expr, stroke, 'three_quarter')}
  </g>
  ${opts.showRigGuides ? renderRigOverlay('three_quarter') : ''}
</svg>`;
}

function buildSideSvg(opts: RenderCatOptions): string {
  const expr = getExprMeta(opts.expression);
  const cel = opts.showCelShading ?? true;
  const out = opts.showOutlines ?? true;
  const stroke = out ? C.ink : 'none';
  const earTilt = expr.earTiltDeg * 0.85;
  const pupilW = Math.max(3.6, Math.min(10.5, 6.2 * expr.pupilScale));
  const pupilH = Math.max(9.5, Math.min(15.5, 12.2 * Math.min(1.2, expr.pupilScale)));
  const topLidY = -16 + expr.eyelidTop * 25;
  const botLidY = 15 - expr.eyelidBottom * 19;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Yan Görünüm">
  ${buildSharedDefs(cel)}
  <g id="layer_ground_shadow">
    <ellipse cx="204" cy="476" rx="116" ry="15" fill="${C.gray}" opacity="0.2" />
  </g>

  <g id="layer_tail">
    <path d="M 118,408 C 72,394 52,340 62,280 C 70,232 96,210 112,226 C 126,240 100,286 98,324 C 96,356 110,378 130,388 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linejoin="round" />
    <path d="M 60,308 C 72,306 86,310 96,318 M 64,344 C 76,342 90,346 98,354 M 78,378 C 88,374 102,376 110,384" fill="none" stroke="${C.red}" stroke-width="7.2" stroke-linecap="round" opacity="0.46" />
    <path d="M 94,220 C 108,212 118,224 114,244 C 102,246 92,254 82,252 C 78,238 84,224 94,220 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3" />
  </g>

  <g id="layer_far_limbs">
    <path d="M 224,314 C 228,360 230,410 232,452 C 234,466 254,466 254,452 C 254,404 250,356 248,314" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.4" opacity="0.92" />
    <path d="M 232,440 C 230,456 232,470 250,470 C 266,470 268,458 260,442 C 252,434 238,434 232,440 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.1" />
    ${cel ? `<path d="M 226,318 L 250,318 L 252,448 L 232,448 Z" fill="${C.gray}" opacity="0.24" />` : ''}
  </g>

  <g id="layer_torso">
    <path d="M 218,224 C 184,240 132,292 118,356 C 106,408 122,448 164,452 C 202,456 234,442 252,404 C 272,362 282,296 274,244 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.9" stroke-linejoin="round" />
    <path d="M 152,290 C 168,298 182,312 190,326 M 136,326 C 154,334 170,348 178,362 M 126,364 C 144,370 158,382 166,396" fill="none" stroke="${C.red}" stroke-width="7.8" stroke-linecap="round" opacity="0.45" />
    ${
      cel
        ? `<path d="M 122,384 C 128,432 156,450 202,448 C 228,446 244,434 254,414 C 228,432 192,436 164,424 C 142,414 130,398 122,384 Z" fill="${C.gray}" opacity="0.22" />`
        : ''
    }
  </g>

  <g id="layer_chest_ruff">
    <path d="M 264,228 C 280,256 286,294 276,324 L 266,318 C 262,334 252,342 242,336 C 234,316 236,274 242,236 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round" />
    <path d="M 240,236 C 254,248 268,248 274,234" fill="none" stroke="${C.teal}" stroke-width="5" stroke-linecap="round" />
    <circle cx="272" cy="248" r="6" fill="${C.yellow}" stroke="${stroke}" stroke-width="2.4" />
  </g>

  <g id="layer_hind_legs">
    <path d="M 150,334 C 118,354 114,404 128,442 C 134,458 152,464 166,464 L 182,456 C 166,440 164,422 178,402 C 194,378 192,346 168,332" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 134,448 C 130,462 136,474 160,476 C 180,478 186,466 176,452 C 166,442 144,442 134,448 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.3" />
    <path d="M 164,466 L 166,475" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" />
  </g>

  <g id="layer_front_legs">
    <path d="M 244,296 C 242,344 244,402 252,452 C 254,466 278,466 278,450 C 276,402 272,350 270,308" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 252,442 C 250,460 256,476 280,476 C 298,476 302,464 290,446 C 280,436 258,436 252,442 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.3" />
    <path d="M 278,466 L 280,475 M 288,464 L 290,473" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" />
  </g>

  <g id="layer_ears">
    <g transform="translate(274, 118) rotate(${earTilt * 0.6})">
      <path d="M -8,8 C -6,-26 4,-54 18,-62 C 26,-48 28,-20 20,8 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.5" />
    </g>
    <g transform="translate(244, 118) rotate(${earTilt})">
      <path d="M -22,12 C -26,-24 -22,-60 -4,-70 C 14,-56 26,-22 24,6 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M -10,0 C -12,-22 -8,-44 0,-52 C 10,-40 16,-18 14,0 Z" fill="url(#catInnerEar)" />
      <path d="M -24,-6 C -30,-2 -29,8 -22,12" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
      <path d="M -4,-2 Q -8,-14 2,-22 Q 8,-12 8,-2 Z" fill="${C.cream}" />
    </g>
  </g>

  <g id="layer_head">
    <path d="M 268,98 C 234,98 206,118 200,152 C 194,180 204,210 226,226 C 244,238 278,236 302,226 C 324,224 338,214 340,198 C 344,184 334,174 322,166 C 318,142 308,120 290,108 C 282,102 276,98 268,98 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />
    ${
      cel
        ? `<path d="M 212,196 C 228,224 264,234 304,224 C 286,236 250,238 226,226 C 216,218 212,208 212,196 Z" fill="${C.gray}" opacity="0.22" />
           <path d="M 244,106 Q 272,98 296,114 Q 278,120 264,116 Q 252,114 244,106 Z" fill="${C.yellow}" opacity="0.52" />`
        : ''
    }
    <path d="M 218,158 C 234,162 248,168 258,174 M 214,176 C 230,178 244,184 254,190" fill="none" stroke="${C.red}" stroke-width="5.2" stroke-linecap="round" opacity="0.45" />
    <path d="M 294,192 C 290,210 302,224 320,224 C 336,222 342,208 338,194 C 334,182 316,180 294,192 Z" fill="url(#catCreamFur)" />
  </g>

  <g id="layer_face_rig">
    ${
      expr.id === 'relaxed'
        ? `<path d="M 284,166 C 292,174 306,174 314,164" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" />`
        : `<g transform="translate(298, 165)">
            <path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" fill="${C.white}" />
            <g clip-path="url(#clipEyeSide)">
              <ellipse cx="4" cy="0" rx="12.5" ry="14" fill="url(#catIrisTeal)" />
              <ellipse cx="6" cy="0" rx="${pupilW.toFixed(1)}" ry="${pupilH.toFixed(1)}" fill="${C.ink}" />
              <circle cx="1" cy="-5" r="3.4" fill="${C.white}" />
              ${
                expr.eyelidTop > 0.02
                  ? `<path d="M -22,-22 L 22,-22 L 22,${topLidY.toFixed(1)} Q 0,${(topLidY + 4).toFixed(1)} -22,${topLidY.toFixed(1)} Z" fill="${C.orange}" />
                     <path d="M -20,${topLidY.toFixed(1)} Q 0,${(topLidY + 4).toFixed(1)} 20,${topLidY.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" />`
                  : ''
              }
              ${
                expr.eyelidBottom > 0.02
                  ? `<path d="M -22,22 L 22,22 L 22,${botLidY.toFixed(1)} Q 0,${(botLidY - 5).toFixed(1)} -22,${botLidY.toFixed(1)} Z" fill="${C.orange}" />`
                  : ''
              }
            </g>
            <path d="M -17,0 C -11,-16 12,-15 17,0 C 11,14 -11,14 -17,0 Z" fill="none" stroke="${stroke}" stroke-width="3.4" />
            <g transform="translate(0, -21) rotate(${-expr.browAngleDeg})">
              <path d="M -12,2 Q 0,-5 12,2" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" opacity="0.88" />
            </g>
          </g>`
    }
    <path d="M 332,184 C 338,184 343,189 340,196 C 336,199 328,197 328,190 C 328,186 330,184 332,184 Z" fill="${C.red}" stroke="${stroke}" stroke-width="2.5" />
    <path d="M 336,202 C 330,210 318,214 308,210" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" />
    ${
      expr.mouthType === 'hiss' || expr.mouthType === 'grin' || expr.mouthType === 'open_o'
        ? `<path d="M 332,208 C 324,218 312,218 308,210" fill="${C.red}" stroke="${stroke}" stroke-width="2.4" />`
        : ''
    }
    <g id="layer_whiskers" stroke-linecap="round" fill="none">
      <path d="M 322,196 Q 350,190 374,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${C.white}" stroke-width="3.1" />
      <path d="M 322,196 Q 350,190 374,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${stroke}" stroke-width="1.3" opacity="0.6" />
      <path d="M 320,203 Q 348,202 372,${(208 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${C.white}" stroke-width="3.1" />
      <path d="M 320,203 Q 348,202 372,${(208 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${stroke}" stroke-width="1.3" opacity="0.6" />
      <path d="M 318,210 Q 344,214 364,${(224 + expr.whiskerDroop).toFixed(1)}" stroke="${C.white}" stroke-width="2.9" />
      <path d="M 318,210 Q 344,214 364,${(224 + expr.whiskerDroop).toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.55" />
    </g>
  </g>
  ${opts.showRigGuides ? renderRigOverlay('side') : ''}
</svg>`;
}

function buildBackSvg(opts: RenderCatOptions): string {
  const expr = getExprMeta(opts.expression);
  const cel = opts.showCelShading ?? true;
  const out = opts.showOutlines ?? true;
  const stroke = out ? C.ink : 'none';
  const earL = -expr.earTiltDeg;
  const earR = expr.earTiltDeg;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 Arka Görünüm">
  ${buildSharedDefs(cel)}
  <g id="layer_ground_shadow">
    <ellipse cx="210" cy="476" rx="108" ry="16" fill="${C.gray}" opacity="0.2" />
  </g>

  <g id="layer_hind_legs">
    <path d="M 150,336 C 122,360 116,410 130,448 C 136,464 156,470 176,466 L 182,418 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linejoin="round" />
    <path d="M 270,336 C 298,360 304,410 290,448 C 284,464 264,470 244,466 L 238,418 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linejoin="round" />
    <path d="M 134,452 C 126,460 128,474 148,476 C 166,478 176,470 174,458 C 166,448 144,448 134,452 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
    <path d="M 286,452 C 294,460 292,474 272,476 C 254,478 244,470 246,458 C 254,448 276,448 286,452 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3.2" />
  </g>

  <g id="layer_torso">
    <path d="M 164,234 C 142,274 136,338 144,394 C 150,436 174,456 210,456 C 246,456 270,436 276,394 C 284,338 278,274 256,234 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
    <path d="M 210,236 L 210,428" fill="none" stroke="${C.red}" stroke-width="9" stroke-linecap="round" opacity="0.46" />
    <path d="M 166,276 Q 188,288 210,282 Q 232,288 254,276 M 156,314 Q 182,328 210,320 Q 238,328 264,314 M 152,354 Q 180,368 210,360 Q 240,368 268,354 M 160,392 Q 184,404 210,398 Q 236,404 260,392" fill="none" stroke="${C.red}" stroke-width="7.2" stroke-linecap="round" opacity="0.44" />
    ${
      cel
        ? `<path d="M 150,384 C 164,428 184,446 210,446 C 236,446 256,428 270,384 C 262,430 240,454 210,454 C 180,454 158,430 150,384 Z" fill="${C.gray}" opacity="0.22" />`
        : ''
    }
    <path d="M 176,236 C 194,248 226,248 244,236" fill="none" stroke="${C.teal}" stroke-width="5.5" stroke-linecap="round" />
  </g>

  <g id="layer_ears">
    <g transform="translate(152, 118) rotate(${earL})">
      <path d="M -24,10 C -34,-24 -32,-56 -16,-68 C 2,-56 24,-24 30,2 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M -22,-8 C -14,-18 -4,-20 6,-14" fill="none" stroke="${C.red}" stroke-width="6.5" stroke-linecap="round" opacity="0.45" />
      <path d="M -28,-6 C -33,-4 -33,6 -26,10" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
    </g>
    <g transform="translate(268, 118) rotate(${earR})">
      <path d="M 24,10 C 34,-24 32,-56 16,-68 C -2,-56 -24,-24 -30,2 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.8" stroke-linejoin="round" />
      <path d="M 22,-8 C 14,-18 4,-20 -6,-14" fill="none" stroke="${C.red}" stroke-width="6.5" stroke-linecap="round" opacity="0.45" />
      <path d="M 28,-6 C 33,-4 33,6 26,10" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round" />
    </g>
  </g>

  <g id="layer_head">
    <path d="M 210,96 C 174,96 144,114 134,142 C 122,154 114,164 126,170 C 118,178 118,186 130,190 C 140,214 170,234 210,234 C 250,234 280,214 290,190 C 302,186 302,178 294,170 C 306,164 298,154 286,142 C 276,114 246,96 210,96 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />
    <path d="M 210,104 L 210,232 M 178,128 Q 194,142 210,136 Q 226,142 242,128 M 162,164 Q 186,178 210,172 Q 234,178 258,164 M 174,198 Q 192,210 210,204 Q 228,210 246,198" fill="none" stroke="${C.red}" stroke-width="6.5" stroke-linecap="round" opacity="0.46" />
    ${
      cel
        ? `<path d="M 168,108 Q 210,98 252,108 Q 230,118 210,116 Q 190,118 168,108 Z" fill="${C.yellow}" opacity="0.52" />`
        : ''
    }
  </g>

  <g id="layer_tail">
    <path d="M 196,432 C 194,394 226,374 268,354 C 304,336 320,294 300,264 C 284,242 260,256 270,276 C 280,296 266,318 234,334 C 196,352 174,386 184,432 Z" fill="url(#catOrangeCoat)" stroke="${stroke}" stroke-width="3.7" stroke-linejoin="round" />
    <path d="M 206,386 C 216,388 226,396 230,404 M 234,344 C 244,348 252,356 256,364 M 270,312 C 280,316 288,322 292,332" fill="none" stroke="${C.red}" stroke-width="7.2" stroke-linecap="round" opacity="0.48" />
    <path d="M 284,250 C 300,250 312,266 306,284 C 296,282 288,286 278,282 C 268,274 270,256 284,250 Z" fill="url(#catCreamFur)" stroke="${stroke}" stroke-width="3" />
  </g>
  ${opts.showRigGuides ? renderRigOverlay('back') : ''}
</svg>`;
}

export function generateLabCatSvg(opts: RenderCatOptions): string {
  switch (opts.view) {
    case 'front':
      return buildFrontSvg(opts);
    case 'three_quarter':
      return buildThreeQuarterSvg(opts);
    case 'side':
      return buildSideSvg(opts);
    case 'back':
      return buildBackSvg(opts);
  }
}

export function buildLabCat01AssetRecord(): CharacterAssetRecord {
  const views: Record<CatViewAngle, string> = {
    front: generateLabCatSvg({ view: 'front', expression: 'neutral' }),
    side: generateLabCatSvg({ view: 'side', expression: 'neutral' }),
    back: generateLabCatSvg({ view: 'back', expression: 'neutral' }),
    three_quarter: generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' }),
  };

  const encoder = new TextEncoder();
  const svgByteSizes: Record<CatViewAngle, number> = {
    front: encoder.encode(views.front).length,
    side: encoder.encode(views.side).length,
    back: encoder.encode(views.back).length,
    three_quarter: encoder.encode(views.three_quarter).length,
  };

  const now = new Date().toISOString();

  return {
    id: 'LAB_CAT_01',
    code: 'LAB_CAT_01',
    nameTr: 'Turuncu Tekir Kedi',
    species: 'cat',
    breedStyleTr: 'Kısa tüylü yerli turuncu tekir (M alın işaretli, krem göğüs ve patiler)',
    phase: 1,
    approved: false,
    createdAt: now,
    updatedAt: now,
    palette: VETSHORT_PALETTE,
    proportions: {
      headToBodyRatio: '1 : 2.3 (Kafa 138px / Gövde 320px — Stilize anatomik denge)',
      earHeightRatio: 'Kafa yüksekliğinin %44’ü (Kulak ucu y=48, kafa tabanı y=234)',
      tailLengthRatio: 'Gövde uzunluğunun %92’si (Esnek S-eğrisi)',
      pawWidthRatio: 'Önkol genişliğinin 1.18 katı (Zemin teması y=476)',
      canvasViewBox: '0 0 420 520',
    },
    views,
    svgByteSizes,
  };
}
