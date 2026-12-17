import type { EnvironmentId } from '../shared/studioTypes.ts';

export interface EnvironmentMeta {
  id: EnvironmentId;
  labelTr: string;
  descTr: string;
  wallHex: string;
  floorHex: string;
}

export const ENVIRONMENT_LIBRARY: Record<EnvironmentId, EnvironmentMeta> = {
  koridor_kapi: {
    id: 'koridor_kapi',
    labelTr: 'Ev Koridoru ve Aralık Kapı',
    descTr: 'Yarı aralık ahşap banyo kapısı, kapı eşiği ve sıcak ev aydınlatması',
    wallHex: '#F5EFE3',
    floorHex: '#EBA65A',
  },
  banyo: {
    id: 'banyo',
    labelTr: 'Ev Banyosu (İç Mekân)',
    descTr: 'Klinik/ev seramik fayans duvar, banyo paspası ve kapalı kapı iç yüzü',
    wallHex: '#EBF4F5',
    floorHex: '#D8E7EA',
  },
  oturma_odasi: {
    id: 'oturma_odasi',
    labelTr: 'Oturma Odası',
    descTr: 'Yumuşak kanepe köşesi, sıcak halı ve pencere gün ışığı',
    wallHex: '#F5EFE3',
    floorHex: '#DFC9AD',
  },
  mutfak: {
    id: 'mutfak',
    labelTr: 'Ev Mutfağı',
    descTr: 'Mama/su köşesi, mutfak dolap silüeti ve temiz fayans zemin',
    wallHex: '#F8FAFB',
    floorHex: '#DCE6EA',
  },
  veteriner_klinigi: {
    id: 'veteriner_klinigi',
    labelTr: 'Veteriner Kliniği Muayene Odası',
    descTr: 'Turkuaz klinik şeritli muayene duvarı, muayene masası ve anatomi panosu',
    wallHex: '#F2F8F9',
    floorHex: '#D9EAEB',
  },
  dis_mekan_bahce: {
    id: 'dis_mekan_bahce',
    labelTr: 'Ev Bahçesi / Park Kenarı',
    descTr: 'Açık gökyüzü, yumuşak çim zemin ve yürüyüş yolu',
    wallHex: '#E5F2F4',
    floorHex: '#B6D8C4',
  },
};

export function generatePortraitEnvironmentSvg(
  envId: EnvironmentId,
  props: string[] = []
): string {
  const hasDoorCrack = props.some((p) => p.toLowerCase().includes('kapı'));
  const hasMat = props.some((p) => p.toLowerCase().includes('paspas') || p.toLowerCase().includes('halı'));
  const hasClipboard = props.some((p) => p.toLowerCase().includes('pano') || p.toLowerCase().includes('steteskop'));

  if (envId === 'koridor_kapi') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
      <rect width="1080" height="1920" fill="#F5EFE3" />
      <rect x="0" y="0" width="1080" height="1320" fill="#F5EFE3" />
      <rect x="0" y="1320" width="1080" height="600" fill="#EBA65A" opacity="0.35" />
      <line x1="0" y1="1320" x2="1080" y2="1320" stroke="#102C3A" stroke-width="6" />
      <rect x="0" y="1280" width="1080" height="40" fill="#FFFFFF" stroke="#102C3A" stroke-width="4" />
      <!-- Kapı kasası -->
      <rect x="200" y="210" width="640" height="1110" fill="#102C3A" opacity="0.14" rx="12" />
      <rect x="224" y="232" width="592" height="1088" fill="#167D83" opacity="0.14" />
      <!-- Aralık kapı kanadı -->
      <path d="M 224 232 L 700 264 L 700 1304 L 224 1320 Z" fill="#FFFFFF" stroke="#102C3A" stroke-width="6" stroke-linejoin="round" />
      <rect x="280" y="340" width="350" height="380" rx="8" fill="#F5EFE3" stroke="#102C3A" stroke-width="4" />
      <rect x="280" y="790" width="350" height="410" rx="8" fill="#F5EFE3" stroke="#102C3A" stroke-width="4" />
      <circle cx="648" cy="800" r="18" fill="#F6D77A" stroke="#102C3A" stroke-width="4" />
      ${hasDoorCrack ? `<rect x="700" y="232" width="116" height="1088" fill="#102C3A" opacity="0.72" />` : ''}
      ${hasMat ? `<ellipse cx="540" cy="1470" rx="340" ry="64" fill="#167D83" opacity="0.28" stroke="#102C3A" stroke-width="4" />` : ''}
    </svg>`;
  }

  if (envId === 'banyo') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
      <rect width="1080" height="1920" fill="#F5EFE3" />
      <rect x="0" y="0" width="1080" height="1320" fill="#FFFFFF" />
      <g opacity="0.18" stroke="#167D83" stroke-width="3">
        <line x1="0" y1="320" x2="1080" y2="320" />
        <line x1="0" y1="540" x2="1080" y2="540" />
        <line x1="0" y1="760" x2="1080" y2="760" />
        <line x1="0" y1="980" x2="1080" y2="980" />
        <line x1="270" y1="0" x2="270" y2="1320" />
        <line x1="540" y1="0" x2="540" y2="1320" />
        <line x1="810" y1="0" x2="810" y2="1320" />
      </g>
      <!-- Banyo kapısı kapalı -->
      <rect x="72" y="240" width="380" height="1080" fill="#F5EFE3" stroke="#102C3A" stroke-width="5" />
      <circle cx="404" cy="790" r="15" fill="#F6D77A" stroke="#102C3A" stroke-width="4" />
      <!-- Lavabo ve ayna silüeti -->
      <rect x="640" y="320" width="320" height="420" rx="160" fill="#167D83" opacity="0.14" stroke="#102C3A" stroke-width="5" />
      <path d="M 590 880 L 1010 880 L 980 990 L 620 990 Z" fill="#FFFFFF" stroke="#102C3A" stroke-width="5" stroke-linejoin="round" />
      <rect x="770" y="990" width="60" height="330" fill="#F5EFE3" stroke="#102C3A" stroke-width="4" />
      <!-- Zemin ve paspas -->
      <rect x="0" y="1320" width="1080" height="600" fill="#536C79" opacity="0.16" />
      <line x1="0" y1="1320" x2="1080" y2="1320" stroke="#102C3A" stroke-width="6" />
      <rect x="260" y="1420" width="560" height="120" rx="36" fill="#167D83" opacity="0.28" stroke="#102C3A" stroke-width="4" />
    </svg>`;
  }

  if (envId === 'veteriner_klinigi') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
      <rect width="1080" height="1920" fill="#FFFFFF" />
      <rect x="0" y="940" width="1080" height="380" fill="#167D83" opacity="0.14" />
      <line x1="0" y1="940" x2="1080" y2="940" stroke="#167D83" stroke-width="8" />
      <rect x="0" y="1320" width="1080" height="600" fill="#F5EFE3" />
      <line x1="0" y1="1320" x2="1080" y2="1320" stroke="#102C3A" stroke-width="6" />
      <!-- Klinik duvar panosu -->
      <rect x="120" y="280" width="380" height="460" rx="18" fill="#F5EFE3" stroke="#102C3A" stroke-width="5" />
      <circle cx="310" cy="430" r="68" fill="#167D83" opacity="0.2" stroke="#167D83" stroke-width="4" />
      <path d="M 275 430 L 345 430 M 310 395 L 310 465" stroke="#167D83" stroke-width="10" stroke-linecap="round" />
      <line x1="175" y1="560" x2="445" y2="560" stroke="#102C3A" stroke-width="5" stroke-linecap="round" />
      <line x1="175" y1="615" x2="395" y2="615" stroke="#536C79" stroke-width="4" stroke-linecap="round" />
      ${hasClipboard ? `<rect x="650" y="340" width="280" height="340" rx="14" fill="#FFFFFF" stroke="#102C3A" stroke-width="4" />` : ''}
      <!-- Muayene masası kenarı -->
      <rect x="640" y="1060" width="400" height="58" rx="14" fill="#FFFFFF" stroke="#102C3A" stroke-width="5" />
      <rect x="700" y="1118" width="28" height="202" fill="#536C79" stroke="#102C3A" stroke-width="4" />
      <rect x="950" y="1118" width="28" height="202" fill="#536C79" stroke="#102C3A" stroke-width="4" />
    </svg>`;
  }

  // Oturma odası, mutfak, dış mekan ortak temiz 2D katman
  const meta = ENVIRONMENT_LIBRARY[envId];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
    <rect width="1080" height="1320" fill="${meta.wallHex}" />
    <rect x="0" y="1320" width="1080" height="600" fill="${meta.floorHex}" />
    <line x1="0" y1="1320" x2="1080" y2="1320" stroke="#102C3A" stroke-width="6" />
    <rect x="180" y="280" width="720" height="460" rx="22" fill="#FFFFFF" stroke="#102C3A" stroke-width="5" opacity="0.85" />
    <line x1="540" y1="280" x2="540" y2="740" stroke="#102C3A" stroke-width="4" opacity="0.5" />
    <line x1="180" y1="510" x2="900" y2="510" stroke="#102C3A" stroke-width="4" opacity="0.5" />
    <ellipse cx="540" cy="1480" rx="380" ry="70" fill="#167D83" opacity="0.18" stroke="#102C3A" stroke-width="4" />
  </svg>`;
}
