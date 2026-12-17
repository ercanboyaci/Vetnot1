import { EXPRESSION_LIBRARY } from '../labCat01.ts';
import type {
  CharacterCustomizations,
  ExpressionMeta,
  FacialExpressionId,
  LabCatDesignVariantId,
} from '../../shared/studioTypes.ts';
import { DEFAULT_CUSTOMIZATIONS } from './artDirector.ts';

export interface RenderLabCatV2Options {
  variantId: LabCatDesignVariantId;
  expression?: FacialExpressionId;
  customizations?: Partial<CharacterCustomizations>;
  silhouetteOnly?: boolean;
  showOutlines?: boolean;
  showCelShading?: boolean;
}

interface VariantPalette {
  ink: string;
  coatLight: string;
  coatMain: string;
  coatShadow: string;
  coatAo: string;
  stripe: string;
  creamLight: string;
  creamMain: string;
  creamShadow: string;
  rim: string;
  irisTop: string;
  irisMid: string;
  irisLow: string;
  nose: string;
  noseHighlight: string;
  earInner: string;
  tealCollar: string;
  goldTag: string;
}

function getWarmthPalette(
  warmth: CharacterCustomizations['colorWarmth'],
  variantId: LabCatDesignVariantId
): VariantPalette {
  const base =
    warmth === 'sicak_kehribar'
      ? {
          coatLight: '#F9BF63',
          coatMain: '#E6832C',
          coatShadow: '#B5551B',
          coatAo: '#8C3B10',
          stripe: '#A14212',
          rim: '#FFE9A8',
        }
      : warmth === 'yumusak_kayisi'
      ? {
          coatLight: '#FAD699',
          coatMain: '#F1AA5E',
          coatShadow: '#C97B3A',
          coatAo: '#9D5620',
          stripe: '#BA6526',
          rim: '#FFF2C8',
        }
      : variantId === 'B_expressive_cartoon'
      ? {
          coatLight: '#F9B95E',
          coatMain: '#EA8D35',
          coatShadow: '#B8591E',
          coatAo: '#8E3F14',
          stripe: '#AE4715',
          rim: '#FFE59D',
        }
      : variantId === 'C_hand_drawn'
      ? {
          coatLight: '#F7C272',
          coatMain: '#EB9848',
          coatShadow: '#BC6827',
          coatAo: '#8E4718',
          stripe: '#B0531C',
          rim: '#FFECA8',
        }
      : {
          coatLight: '#F9C46F',
          coatMain: '#EE9B44',
          coatShadow: '#C06A27',
          coatAo: '#954B18',
          stripe: '#B6541D',
          rim: '#FFECA8',
        };

  return {
    ink: variantId === 'C_hand_drawn' ? '#182A3B' : '#112538',
    ...base,
    creamLight: '#FFFDF7',
    creamMain: '#FBF0DC',
    creamShadow: '#E5CEAC',
    irisTop: '#0E6A70',
    irisMid: '#21A49E',
    irisLow: '#93E6CC',
    nose: '#E57B72',
    noseHighlight: '#FAC0B9',
    earInner: '#EB968C',
    tealCollar: '#167D83',
    goldTag: '#F6D77A',
  };
}

function getExpr(id: FacialExpressionId): ExpressionMeta {
  return EXPRESSION_LIBRARY.find((e) => e.id === id) ?? EXPRESSION_LIBRARY[0];
}

function renderV2Eye(params: {
  cx: number;
  cy: number;
  scaleX: number;
  scaleY: number;
  isFar: boolean;
  expr: ExpressionMeta;
  palette: VariantPalette;
  variantId: LabCatDesignVariantId;
  custom: CharacterCustomizations;
  showCel: boolean;
  stroke: string;
  clipId: string;
}): string {
  const { cx, cy, scaleX, scaleY, isFar, expr, palette, variantId, custom, showCel, stroke, clipId } =
    params;

  const eyeMult = custom.eyeScale;
  const lidFactor = custom.eyelidExpressiveness;
  const pupilW = Math.max(4.0, Math.min(12.8, 7.8 * expr.pupilScale));
  const pupilH = Math.max(9.0, Math.min(16.0, 13.4 * Math.min(1.16, expr.pupilScale)));
  const topLidDrop = Math.min(0.95, expr.eyelidTop * lidFactor);
  const botLidLift = Math.min(0.65, expr.eyelidBottom * lidFactor);
  const topLidY = -17 + topLidDrop * 27;
  const botLidY = 16 - botLidLift * 19;
  const browTilt = isFar ? -expr.browAngleDeg * 0.85 : expr.browAngleDeg;
  const browShiftY =
    expr.id === 'surprised' || expr.id === 'curious' || expr.id === 'excited'
      ? -4
      : expr.id === 'angry'
      ? 4
      : 0;

  if (expr.id === 'relaxed') {
    return `
      <g transform="translate(${cx}, ${cy}) scale(${(scaleX * eyeMult).toFixed(3)}, ${(scaleY * eyeMult).toFixed(3)})">
        <path d="M -21,2 C -10,11 10,11 21,-1" fill="none" stroke="${palette.ink}" stroke-width="${(3.8 * custom.contourWeight).toFixed(2)}" stroke-linecap="round" />
        <path d="M 18,0 C 22,-2 25,-5 26,-8" fill="none" stroke="${palette.ink}" stroke-width="2.1" stroke-linecap="round" />
        <g transform="translate(0, -17) rotate(${browTilt})">
          <path d="M -14,0 Q 0,-6 15,2" fill="none" stroke="${palette.ink}" stroke-width="2.6" stroke-linecap="round" opacity="0.85" />
        </g>
      </g>`;
  }

  const lashThickness =
    variantId === 'B_expressive_cartoon'
      ? 4.8 * custom.contourWeight
      : variantId === 'C_hand_drawn'
      ? 3.7 * custom.contourWeight
      : 4.3 * custom.contourWeight;

  const irisGradId = `${clipId}_iris`;
  const eyeOutlinePath =
    variantId === 'B_expressive_cartoon'
      ? 'M -23,2 C -20,-17 10,-21 24,-3 C 21,13 1,17 -23,2 Z'
      : variantId === 'C_hand_drawn'
      ? 'M -21,1 C -16,-15 11,-18 21,-2 C 17,13 -7,15 -21,1 Z'
      : 'M -22,1 C -17,-17 13,-19 22,-2 C 18,14 -9,16 -22,1 Z';

  return `
    <g transform="translate(${cx}, ${cy}) scale(${(scaleX * eyeMult).toFixed(3)}, ${(scaleY * eyeMult).toFixed(3)})">
      <defs>
        <clipPath id="${clipId}">
          <path d="${eyeOutlinePath}" />
        </clipPath>
        <linearGradient id="${irisGradId}" x1="25%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stop-color="${palette.irisTop}" />
          <stop offset="55%" stop-color="${palette.irisMid}" />
          <stop offset="100%" stop-color="${palette.irisLow}" />
        </linearGradient>
      </defs>

      <!-- Soft cream orbital highlight patch matching feature animation style -->
      <path d="M -26,3 C -21,-21 15,-23 26,-2 C 21,17 -13,19 -26,3 Z" fill="${palette.creamMain}" opacity="0.65" />

      <!-- Sclera -->
      <path d="${eyeOutlinePath}" fill="#FFFDF9" />

      <g clip-path="url(#${clipId})">
        ${showCel ? `<path d="M -26,-20 L 26,-20 L 26,-9 Q 0,-4 -26,-9 Z" fill="#D5E3E8" opacity="0.6" />` : ''}

        <ellipse cx="${isFar ? 1 : 2}" cy="0" rx="15.2" ry="15.8" fill="url(#${irisGradId})" />
        <ellipse cx="${isFar ? 1 : 2}" cy="0" rx="14.8" ry="15.4" fill="none" stroke="${palette.ink}" stroke-width="2.0" opacity="0.32" />
        <path d="M -10,7 Q 2,15 13,6 Q 6,16 -4,16 Z" fill="${palette.irisLow}" opacity="0.65" />
        ${
          showCel
            ? `<path d="M -24,-18 L 24,-18 L 24,${(topLidY + 6).toFixed(1)} Q 0,${(topLidY + 10).toFixed(1)} -24,${(topLidY + 6).toFixed(1)} Z" fill="${palette.ink}" opacity="0.2" />`
            : ''
        }

        <ellipse cx="${isFar ? 1.5 : 2.5}" cy="-0.5" rx="${pupilW.toFixed(1)}" ry="${pupilH.toFixed(1)}" fill="${palette.ink}" />
        <ellipse cx="${isFar ? -4.2 : -3.5}" cy="-5.8" rx="4.3" ry="3.5" transform="rotate(-18 -4 -6)" fill="#FFFFFF" />
        <circle cx="${isFar ? 5.8 : 6.8}" cy="5.4" r="1.9" fill="#FFFFFF" opacity="0.92" />

        ${
          topLidDrop > 0.02
            ? `<path d="M -27,-24 L 27,-24 L 27,${topLidY.toFixed(1)} Q 0,${(topLidY + 4.5).toFixed(1)} -27,${topLidY.toFixed(1)} Z" fill="${palette.coatMain}" />
               <path d="M -27,${topLidY.toFixed(1)} Q 0,${(topLidY + 4.5).toFixed(1)} 27,${topLidY.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${(3.0 * custom.contourWeight).toFixed(2)}" stroke-linecap="round" />`
            : ''
        }
        ${
          botLidLift > 0.02
            ? `<path d="M -27,22 L 27,22 L 27,${botLidY.toFixed(1)} Q 0,${(botLidY - 4.5).toFixed(1)} -27,${botLidY.toFixed(1)} Z" fill="${palette.coatLight}" />
               <path d="M -25,${botLidY.toFixed(1)} Q 0,${(botLidY - 4.5).toFixed(1)} 25,${botLidY.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="2.0" stroke-linecap="round" opacity="0.8" />`
            : ''
        }
      </g>

      <path d="${eyeOutlinePath}" fill="none" stroke="${stroke}" stroke-width="${(2.0 * custom.contourWeight).toFixed(2)}" stroke-linejoin="round" />
      <path d="M -24,1 C -18,-17 11,-20 25,-3 C 27,-5 28,-7 29,-9" fill="none" stroke="${stroke}" stroke-width="${lashThickness.toFixed(2)}" stroke-linecap="round" />

      <g transform="translate(1, ${(-22 + browShiftY).toFixed(1)}) rotate(${browTilt})">
        <path d="M -13,2 C -5,-5 7,-5 15,2" fill="none" stroke="${palette.stripe}" stroke-width="4.4" stroke-linecap="round" opacity="0.78" />
        <path d="M -12,1 C -4,-4 7,-4 14,2" fill="none" stroke="${stroke}" stroke-width="${(1.9 * custom.contourWeight).toFixed(2)}" stroke-linecap="round" opacity="0.82" />
      </g>
    </g>`;
}

function renderV2Mouth(
  cx: number,
  cy: number,
  expr: ExpressionMeta,
  palette: VariantPalette,
  stroke: string,
  contourWeight: number
): string {
  const sw = (2.3 * contourWeight).toFixed(2);
  switch (expr.mouthType) {
    case 'smile':
    case 'grin':
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M 0,-4 L 0,2 M -15,0 C -9,9 -2,8 0,2 C 3,8 10,8 16,-1" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />
        ${
          expr.mouthType === 'grin'
            ? `<path d="M -8,4 C -5,14 6,14 9,4 Z" fill="${palette.nose}" stroke="${stroke}" stroke-width="1.9" />`
            : ''
        }
      </g>`;
    case 'open_curious':
    case 'open_o':
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M 0,-5 L 0,1 M -10,1 C -5,6 -2,5 0,1 C 2,5 6,5 11,1" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
        <path d="M -6.5,4 C -6.5,-1 6.5,-1 6.5,4 C 6.5,12 -6.5,12 -6.5,4 Z" fill="${palette.ink}" stroke="${stroke}" stroke-width="1.9" />
        <ellipse cx="0" cy="8.2" rx="3.8" ry="2.4" fill="${palette.nose}" />
      </g>`;
    case 'hiss':
    case 'tense':
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M -14,3 C -8,-3 8,-3 14,3 C 12,13 -12,13 -14,3 Z" fill="${palette.ink}" stroke="${stroke}" stroke-width="${sw}" />
        <path d="M -8,1 L -6,6.5 L -3.5,1 M 3.5,1 L 6,6.5 L 8,1" fill="#FFFFFF" />
        <ellipse cx="0" cy="9.5" rx="6.5" ry="2.8" fill="${palette.nose}" />
      </g>`;
    case 'frown':
    case 'wavy':
    case 'grimace':
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M 0,-5 L 0,1 M -13,7 Q -6,1 0,3 Q 6,1 13,7" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />
      </g>`;
    default:
      return `<g transform="translate(${cx}, ${cy})">
        <path d="M 0,-5 L 0,2 M -13,1 C -8,8 -2,7 0,2 C 3,7 9,7 14,0" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
  }
}

export function generateLabCatV2Svg(options: RenderLabCatV2Options): string {
  const custom: CharacterCustomizations = {
    ...DEFAULT_CUSTOMIZATIONS,
    ...(options.customizations ?? {}),
  };
  const expr = getExpr(options.expression ?? 'neutral');
  const p = getWarmthPalette(custom.colorWarmth, options.variantId);
  const showCel = options.showCelShading ?? true;
  const showOutlines = options.showOutlines ?? true;
  const sil = options.silhouetteOnly ?? false;

  const stroke = sil ? '#102C3A' : showOutlines ? p.ink : 'none';
  const cw = custom.contourWeight;
  const shadowOpacity = Math.min(0.95, 0.72 * custom.celShadingDepth);
  const stripeOpacity = Math.min(0.96, 0.85 * custom.furStripeIntensity);

  const bodyScaleX =
    custom.bodyProportions === 'atletik'
      ? 0.93
      : custom.bodyProportions === 'dolgun_sevimli'
      ? 1.07
      : 1.0;

  const headScale =
    options.variantId === 'B_expressive_cartoon'
      ? 1.04
      : options.variantId === 'C_hand_drawn'
      ? 0.98
      : 1.0;

  const earNearRot = -expr.earTiltDeg * 0.85;
  const earFarRot = expr.earTiltDeg * 0.85;
  const headTilt =
    expr.id === 'curious'
      ? 6
      : expr.id === 'worried'
      ? -5
      : expr.id === 'pain'
      ? -7
      : options.variantId === 'B_expressive_cartoon'
      ? 3
      : 0;

  const ruffScale = custom.chestRuffVolume;
  const seedBump = ((custom.variationSeed % 3) - 1) * 1.5;

  const uid = `${options.variantId}_${options.expression ?? 'neutral'}_${custom.variationSeed}`;
  const fillOrSil = (normalFill: string) => (sil ? '#102C3A' : normalFill);

  // Distinct, genuinely appealing standing 3/4 quadruped silhouettes matching A, B, and C!
  const isB = options.variantId === 'B_expressive_cartoon';
  const isC = options.variantId === 'C_hand_drawn';

  // Tail geometry & rim light strictly aligned per variant
  const tailPath = isB
    ? 'M 102,292 C 56,278 44,218 60,152 C 72,102 108,82 132,102 C 148,116 116,144 106,184 C 94,230 102,262 124,282 Z'
    : isC
    ? 'M 94,302 C 52,312 36,348 48,382 C 58,408 82,402 82,374 C 82,348 92,324 114,312 Z'
    : 'M 108,294 C 66,276 44,208 54,154 C 62,114 96,94 116,112 C 132,126 100,152 94,192 C 88,236 102,264 128,282 Z';

  const tailRimPath = isB
    ? 'M 62,162 C 70,118 96,96 118,104'
    : isC
    ? 'M 52,332 C 44,354 50,378 62,388'
    : 'M 58,162 C 66,122 92,104 108,112';

  const tailTipPath = isB
    ? 'M 98,94 C 116,88 138,98 134,120 C 118,120 108,128 96,126 C 88,112 90,100 98,94 Z'
    : isC
    ? 'M 44,358 C 44,380 62,402 78,390 C 82,378 76,368 64,362 C 56,358 48,356 44,358 Z'
    : 'M 84,104 C 102,98 122,108 118,128 C 104,128 94,136 82,134 C 74,120 78,110 84,104 Z';

  // Head anchor sits naturally over the shoulder/neck column with zero gap
  const headCenterX = isB ? 252 : isC ? 258 : 256;
  const headCenterY = isB ? 198 : isC ? 202 : 200;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 520" width="420" height="520" role="img" aria-label="LAB_CAT_01 ${options.variantId}" data-variable-taper="true">
  <defs>
    <linearGradient id="${uid}_coat" x1="15%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="${p.coatLight}" />
      <stop offset="55%" stop-color="${p.coatMain}" />
      <stop offset="100%" stop-color="${p.coatMain}" />
    </linearGradient>
    <linearGradient id="${uid}_cream" x1="0%" y1="0%" x2="25%" y2="100%">
      <stop offset="0%" stop-color="${p.creamLight}" />
      <stop offset="68%" stop-color="${p.creamMain}" />
      <stop offset="100%" stop-color="${p.creamShadow}" />
    </linearGradient>
    <linearGradient id="${uid}_ear" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${p.earInner}" />
      <stop offset="100%" stop-color="${p.creamMain}" />
    </linearGradient>
  </defs>

  <!-- Ground Contact Shadow -->
  <g id="layer_ground_shadow">
    <ellipse cx="210" cy="476" rx="146" ry="15" fill="${p.ink}" opacity="${sil ? '0.18' : '0.11'}" />
    <ellipse cx="222" cy="476" rx="108" ry="8" fill="${p.ink}" opacity="${sil ? '0.2' : '0.14'}" />
  </g>

  <g transform="translate(210, 476) scale(${bodyScaleX.toFixed(3)}, 1) translate(-210, -476)">
    <!-- Flexible S-Curved Striped Tail -->
    <g id="layer_tail">
      <path d="${tailPath}" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.6 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${
        !sil
          ? `
        ${
          showCel
            ? `<path d="${tailPath}" fill="${p.coatShadow}" opacity="${(shadowOpacity * 0.28).toFixed(2)}" />`
            : ''
        }
        ${
          custom.rimLightEnabled
            ? `<path d="${tailRimPath}" fill="none" stroke="${p.rim}" stroke-width="3.2" stroke-linecap="round" opacity="0.82" />`
            : ''
        }
        ${
          isC
            ? `<g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
                 <path d="M 60,322 C 74,322 86,328 92,336 C 80,336 68,334 56,336 Z" />
                 <path d="M 48,350 C 62,348 74,354 80,362 C 68,362 56,362 46,362 Z" />
               </g>`
            : `<g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
                 <path d="M 56,192 C 72,188 86,192 94,200 C 82,204 68,202 54,204 Z" />
                 <path d="M 62,232 C 78,228 92,232 100,240 C 88,244 74,244 64,246 Z" />
                 <path d="M 78,266 C 92,262 104,266 112,274 C 100,278 88,278 80,280 Z" />
               </g>`
        }
        <path d="${tailTipPath}" fill="url(#${uid}_cream)" stroke="${stroke}" stroke-width="${(2.4 * cw).toFixed(2)}" stroke-linejoin="round" />`
          : ''
      }
    </g>

    <!-- Far Hind Leg (3/4 standing perspective) -->
    <g id="layer_far_hind_leg">
      <path d="M 164,344 C 158,376 174,398 182,422 C 186,436 184,448 198,448 C 210,448 212,436 206,418 C 198,392 192,368 196,346 Z" fill="${fillOrSil(p.coatShadow)}" stroke="${stroke}" stroke-width="${(3.0 * cw).toFixed(2)}" stroke-linejoin="round" />
      <path d="M 182,438 C 176,450 184,462 204,462 C 222,462 226,450 216,438 C 206,432 190,432 182,438 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(2.8 * cw).toFixed(2)}" />
      ${!sil ? `<path d="M 196,452 L 197,461 M 208,452 L 209,461" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />` : ''}
    </g>

    <!-- Far Front Leg (3/4 standing perspective) -->
    <g id="layer_far_front_leg">
      ${
        isC
          ? `
        <!-- Raised friendly stepping paw in Hand-Drawn C -->
        <path d="M 272,306 C 282,340 296,374 304,404 C 308,418 286,424 278,410 C 268,384 256,350 250,316 Z" fill="${fillOrSil(p.coatShadow)}" stroke="${stroke}" stroke-width="${(3.1 * cw).toFixed(2)}" stroke-linejoin="round" />
        <path d="M 278,402 C 276,418 288,430 306,426 C 320,422 320,408 308,398 C 296,392 284,394 278,402 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(2.8 * cw).toFixed(2)}" />
        ${!sil ? `<path d="M 294,416 L 296,425 M 305,414 L 307,423" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />` : ''}`
          : `
        <path d="M 270,308 C 278,354 282,408 280,452 C 278,464 256,464 254,450 C 254,406 250,356 248,314 Z" fill="${fillOrSil(p.coatShadow)}" stroke="${stroke}" stroke-width="${(3.1 * cw).toFixed(2)}" stroke-linejoin="round" />
        <path d="M 254,442 C 248,456 254,470 276,470 C 296,470 300,458 288,442 C 278,434 262,434 254,442 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(2.8 * cw).toFixed(2)}" />
        ${!sil ? `<path d="M 268,460 L 269,469 M 280,459 L 281,468" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />` : ''}`
      }
    </g>

    <!-- Organic Neck & Torso Column (seamless shoulder-to-head curve) -->
    <g id="layer_torso">
      <path d="M 224,202 C 214,220 206,238 192,244 C 166,248 144,244 122,260 C 98,278 92,316 104,352 C 118,386 154,398 198,392 C 242,386 278,366 284,320 C 290,280 284,244 276,204 Z" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.9 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${
        !sil
          ? `
        <!-- Soft cream underbelly fur -->
        <path d="M 142,374 C 168,390 206,390 236,374 C 218,366 176,364 142,374 Z" fill="url(#${uid}_cream)" />
        ${
          showCel
            ? `<path d="M 116,350 C 134,380 176,392 224,382 C 254,376 274,358 280,330 C 256,358 214,372 174,368 C 144,364 126,358 116,350 Z" fill="${p.coatShadow}" opacity="${shadowOpacity.toFixed(2)}" />`
            : ''
        }
        ${
          custom.rimLightEnabled
            ? `<path d="M 134,258 C 166,246 198,248 216,236" fill="none" stroke="${p.rim}" stroke-width="3.6" stroke-linecap="round" opacity="0.78" />`
            : ''
        }
        <!-- Organic curved tabby spine/flank stripes -->
        <g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
          <path d="M 142,252 C 148,274 150,298 156,316 C 164,296 164,274 160,250 Z" />
          <path d="M 174,248 C 180,276 184,302 192,324 C 198,298 196,272 192,246 Z" />
          <path d="M 206,246 C 212,268 216,288 224,306 C 228,284 226,264 222,245 Z" />
          <path d="M 112,278 C 126,288 136,304 142,320 C 130,308 118,296 106,292 Z" />
        </g>`
          : ''
      }
    </g>

    <!-- Near Hind Leg (muscular haunch, hock bend, sculpted paw) -->
    <g id="layer_hind_legs">
      <path d="M 118,308 C 96,336 96,374 114,404 C 122,422 122,442 122,456 C 122,468 148,468 148,454 C 148,434 146,416 140,398 C 162,380 166,348 150,318" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.8 * cw).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />
      ${
        !sil
          ? `
        ${
          showCel
            ? `<path d="M 112,394 C 122,420 124,442 124,454 L 138,454 C 138,434 134,414 124,394 Z" fill="${p.coatShadow}" opacity="${shadowOpacity.toFixed(2)}" />`
            : ''
        }
        <g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
          <path d="M 104,344 C 120,342 134,348 144,358 C 130,356 116,356 104,358 Z" />
          <path d="M 110,378 C 124,376 136,382 142,390 C 130,388 118,388 112,390 Z" />
        </g>`
          : ''
      }
      <path d="M 118,448 C 106,456 110,474 136,474 C 158,474 166,464 156,450 C 148,442 130,442 118,448 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(3.2 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${!sil ? `<path d="M 128,464 L 129,473 M 142,464 L 143,473" stroke="${stroke}" stroke-width="${(2.0 * cw).toFixed(2)}" stroke-linecap="round" />` : ''}
    </g>

    <!-- Feathered Cream Chest Ruff & Clinical Teal Collar -->
    <g id="layer_chest_ruff" transform="translate(260, 266) scale(${ruffScale.toFixed(2)}, ${ruffScale.toFixed(2)}) translate(-260, -266)">
      <path d="M 224,220 C 222,258 232,296 244,322 L 252,312 C 258,334 274,342 284,330 L 288,316 C 298,318 304,300 300,276 C 296,252 286,232 274,218 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(3.1 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${
        !sil
          ? `
        ${
          showCel
            ? `<path d="M 228,224 C 244,244 270,246 282,230 C 276,252 250,260 228,244 Z" fill="${p.coatAo}" opacity="0.26" />`
            : ''
        }
        <path d="M 254,268 C 260,286 268,298 274,306" fill="none" stroke="${p.creamShadow}" stroke-width="2.1" stroke-linecap="round" />
        <path d="M 226,222 C 248,240 274,238 282,220" fill="none" stroke="${p.tealCollar}" stroke-width="5.2" stroke-linecap="round" />
        <circle cx="264" cy="238" r="6.0" fill="${p.goldTag}" stroke="${stroke}" stroke-width="${(2.2 * cw).toFixed(2)}" />`
          : ''
      }
    </g>

    <!-- Near Front Leg (deltoid shoulder seamlessly blended into torso, sculpted 3-toe paw) -->
    <g id="layer_front_near_leg">
      <path d="M 212,286 C 206,326 212,388 220,454 C 222,468 250,468 252,452 C 250,398 246,342 246,296" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.8 * cw).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />
      ${
        !sil
          ? `
        ${
          showCel
            ? `<path d="M 212,340 C 216,386 220,428 222,454 L 234,454 C 232,418 226,380 220,340 Z" fill="${p.coatShadow}" opacity="${(shadowOpacity * 0.7).toFixed(2)}" />`
            : ''
        }
        <g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
          <path d="M 212,334 C 224,332 236,336 244,344 C 234,346 222,346 212,344 Z" />
          <path d="M 215,374 C 228,372 240,376 246,384 C 236,386 224,386 216,384 Z" />
          <path d="M 218,412 C 230,410 242,414 248,422 C 238,424 228,424 220,422 Z" />
        </g>`
          : ''
      }
      <path d="M 218,444 C 212,460 218,476 242,476 C 266,476 272,462 260,446 C 250,436 228,436 218,444 Z" fill="${fillOrSil(`url(#${uid}_cream)`)}" stroke="${stroke}" stroke-width="${(3.2 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${!sil ? `<path d="M 234,464 L 235,475 M 248,464 L 249,475" stroke="${stroke}" stroke-width="${(2.0 * cw).toFixed(2)}" stroke-linecap="round" />` : ''}
    </g>
  </g>

  <!-- Expressive Head, Ears, Cheek Tufts & Facial Rig -->
  <g id="layer_head_root" transform="translate(${headCenterX}, ${headCenterY}) rotate(${headTilt}) scale(${headScale.toFixed(3)}) translate(-224, -206)">
    <!-- Anatomical Ears with tragus notch & inner fluff -->
    <g id="layer_ears">
      <g transform="translate(274, 114) rotate(${earFarRot})">
        <path d="M 16,12 C 26,-20 26,-54 10,-64 C -4,-52 -20,-20 -24,4 Z" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.6 * cw).toFixed(2)}" stroke-linejoin="round" />
        ${
          !sil
            ? `<path d="M 10,0 C 16,-18 16,-42 6,-50 C -2,-40 -10,-18 -12,-2 Z" fill="url(#${uid}_ear)" />
               <path d="M 3,-2 Q 8,-14 1,-22 Q -4,-12 -6,-2 Z" fill="${p.creamMain}" />`
            : ''
        }
      </g>
      <g transform="translate(164, 116) rotate(${earNearRot})">
        <path d="M -20,14 C -34,-22 -32,-60 -12,-70 C 4,-56 24,-22 30,2 Z" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(3.9 * cw).toFixed(2)}" stroke-linejoin="round" />
        ${
          !sil
            ? `<path d="M -12,2 C -20,-20 -18,-46 -8,-54 C 2,-42 14,-18 16,-2 Z" fill="url(#${uid}_ear)" />
               <path d="M -26,-4 C -32,-1 -31,9 -23,13" fill="none" stroke="${stroke}" stroke-width="${(2.5 * cw).toFixed(2)}" stroke-linecap="round" />
               <path d="M -7,-4 Q -13,-18 -1,-26 Q 6,-16 9,-4 Z" fill="${p.creamMain}" />`
            : ''
        }
      </g>
    </g>

    <!-- Organic 3/4 Feline Skull & Cheek Tufts -->
    <g id="layer_head">
      <path d="M 222,${(96 + seedBump).toFixed(1)} C 184,96 152,114 142,144 C 134,152 128,162 135,168 C 127,175 132,186 144,194 C 158,218 188,232 224,232 C 260,232 288,214 294,190 C 303,182 301,172 294,164 C 296,148 292,132 284,122 C 270,104 248,96 222,${(96 + seedBump).toFixed(1)} Z" fill="${fillOrSil(`url(#${uid}_coat)`)}" stroke="${stroke}" stroke-width="${(4.0 * cw).toFixed(2)}" stroke-linejoin="round" />
      ${
        !sil
          ? `
        ${
          showCel
            ? `<path d="M 148,192 C 164,218 194,228 224,228 C 252,228 274,218 286,196 C 270,220 242,231 214,230 C 180,228 158,214 148,192 Z" fill="${p.coatShadow}" opacity="${shadowOpacity.toFixed(2)}" />`
            : ''
        }
        ${
          custom.rimLightEnabled
            ? `<path d="M 184,104 Q 222,95 256,104" fill="none" stroke="${p.rim}" stroke-width="3.4" stroke-linecap="round" opacity="0.78" />`
            : ''
        }
        <g opacity="${stripeOpacity.toFixed(2)}" fill="${p.stripe}">
          <path d="M 206,104 C 209,116 210,128 212,138 C 216,128 218,116 222,105 C 216,104 210,104 206,104 Z" />
          <path d="M 224,104 C 226,118 226,130 227,140 C 232,128 234,116 238,106 Z" />
          <path d="M 240,108 C 242,118 242,128 242,136 C 246,126 248,116 250,110 Z" />
          <path d="M 146,158 C 162,158 174,164 182,172 C 170,170 158,168 144,168 Z" />
          <path d="M 144,174 C 160,174 172,180 180,188 C 168,186 156,184 146,184 Z" />
        </g>

        <path d="M 192,196 C 188,212 206,226 232,226 C 258,226 276,212 272,196 C 266,182 246,180 236,188 C 224,180 198,182 192,196 Z" fill="url(#${uid}_cream)" />
        <path d="M 212,222 C 222,228 242,228 252,222" fill="none" stroke="${stroke}" stroke-width="${(2.0 * cw).toFixed(2)}" stroke-linecap="round" opacity="0.65" />`
          : ''
      }
    </g>

    ${
      !sil
        ? `
    <g id="layer_face_rig">
      ${renderV2Eye({
        cx: 199,
        cy: 164,
        scaleX: 0.96,
        scaleY: 1.0,
        isFar: false,
        expr,
        palette: p,
        variantId: options.variantId,
        custom,
        showCel,
        stroke,
        clipId: `${uid}_eyeL`,
      })}
      ${renderV2Eye({
        cx: 263,
        cy: 162,
        scaleX: 0.85,
        scaleY: 0.98,
        isFar: true,
        expr,
        palette: p,
        variantId: options.variantId,
        custom,
        showCel,
        stroke,
        clipId: `${uid}_eyeR`,
      })}

      <path d="M 227,188 C 227,182 247,182 247,188 C 247,194 240,199 237,199 C 234,199 227,194 227,188 Z" fill="${p.nose}" stroke="${stroke}" stroke-width="${(2.3 * cw).toFixed(2)}" stroke-linejoin="round" />
      <ellipse cx="234" cy="186.5" rx="3.6" ry="1.5" fill="${p.noseHighlight}" opacity="0.85" />

      ${renderV2Mouth(237, 205, expr, p, stroke, cw)}

      <g fill="${p.coatShadow}" opacity="0.55">
        <circle cx="215" cy="197" r="1.4" /><circle cx="209" cy="202" r="1.4" /><circle cx="220" cy="204" r="1.4" />
        <circle cx="256" cy="197" r="1.4" /><circle cx="261" cy="202" r="1.4" /><circle cx="252" cy="204" r="1.4" />
      </g>

      <g id="layer_whiskers" stroke-linecap="round" fill="none">
        <path d="M 208,195 Q 178,188 152,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4" opacity="0.92" />
        <path d="M 208,195 Q 178,188 152,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${stroke}" stroke-width="1.15" opacity="0.72" />
        <path d="M 206,202 Q 174,200 148,${(207 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4" opacity="0.92" />
        <path d="M 206,202 Q 174,200 148,${(207 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${stroke}" stroke-width="1.15" opacity="0.72" />
        <path d="M 262,195 Q 290,188 314,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4" opacity="0.92" />
        <path d="M 262,195 Q 290,188 314,${(192 + expr.whiskerDroop * 0.6).toFixed(1)}" stroke="${stroke}" stroke-width="1.15" opacity="0.72" />
        <path d="M 264,202 Q 294,200 318,${(207 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4" opacity="0.92" />
        <path d="M 264,202 Q 294,200 318,${(207 + expr.whiskerDroop * 0.8).toFixed(1)}" stroke="${stroke}" stroke-width="1.15" opacity="0.72" />
      </g>
    </g>`
        : ''
    }
  </g>
</svg>`;
}
