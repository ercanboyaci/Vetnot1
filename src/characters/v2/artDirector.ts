import type {
  CharacterCustomizations,
  LabCatDesignVariantId,
  ProductionPipelineStep,
  VisualQualityCriterionId,
  VisualQualityCriterionItem,
} from '../../shared/studioTypes.ts';

export interface DesignVariantMeta {
  id: LabCatDesignVariantId;
  codeLabel: string;
  titleTr: string;
  subtitleTr: string;
  artDirectionSummaryTr: string;
  lineStyleTr: string;
  shadingStyleTr: string;
  conceptImagePath: string;
}

export const LAB_CAT_DESIGN_VARIANTS: DesignVariantMeta[] = [
  {
    id: 'A_premium_cartoon',
    codeLabel: 'Tasarım A',
    titleTr: 'Premium Cartoon',
    subtitleTr: 'Modern 2D Uzun Metraj / Yüksek Bütçeli Seri Animasyon Stili',
    artDirectionSummaryTr:
      'Dengeli anatomik kafa-gövde oranı, temiz yuvarlatılmış yanak ve göğüs kürkü silüeti, büyük ama doğal oranlı teal gözler ve pürüzsüz iki tonlu sıcak cel-shading.',
    lineStyleTr: 'Temiz, kontrollü kalın-ince lacivert kontur (#12263A)',
    shadingStyleTr: 'Net 2 tonlu sıcak kehribar gölge + yumuşak alt çene temas gölgesi',
    conceptImagePath: '/src/assets/images/lab_cat_design_a_premium_1797400800037.jpg',
  },
  {
    id: 'B_expressive_cartoon',
    codeLabel: 'Tasarım B',
    titleTr: 'Expressive Cartoon',
    subtitleTr: 'Yüksek Mimik Gücü ve Dinamik Karakter Oyunculuğu Stili',
    artDirectionSummaryTr:
      'Daha keskin kulak-yanak ritmi, belirgin tekir şerit kontrastı, dinamik kaş/üst göz kapağı kıvrımı ve canlı S-kuyruk silüeti ile 2 saniyelik hook enerjisi.',
    lineStyleTr: 'Kalın dış silüet – ince iç kürk çizgili güçlü kaligrafik kontur',
    shadingStyleTr: 'Yüksek kontrastlı iki katmanlı cel-gölge + sıcak sırt rim ışığı',
    conceptImagePath: '/src/assets/images/lab_cat_design_b_expressive_1797400801928.jpg',
  },
  {
    id: 'C_hand_drawn',
    codeLabel: 'Tasarım C',
    titleTr: 'Hand-Drawn Premium Cartoon',
    subtitleTr: 'El Çizimi Veteriner İllüstrasyonu & Klasik 2D Cel Animasyon',
    artDirectionSummaryTr:
      'Organik el çizimi tüy tutamları, sıcak kayısı-kehribar ton geçişleri, derin ruhlu iris vurgusu ve samimi veteriner hikâye anlatımı sıcaklığı.',
    lineStyleTr: 'Organik kalem dokulu, köşelerde incelen el çizimi lacivert mürekkep',
    shadingStyleTr: 'Katmanlı ressamane cel-gölge + yumuşak kürk içi vurgu ışığı',
    conceptImagePath: '/src/assets/images/lab_cat_design_c_handdrawn_1797400801120.jpg',
  },
];

export const DEFAULT_CUSTOMIZATIONS: CharacterCustomizations = {
  eyeScale: 1.0,
  eyelidExpressiveness: 1.0,
  bodyProportions: 'dengeli',
  chestRuffVolume: 1.0,
  furStripeIntensity: 0.9,
  colorWarmth: 'klasik_altin_tekir',
  contourWeight: 1.0,
  celShadingDepth: 1.0,
  rimLightEnabled: true,
  variationSeed: 1,
};

export const REJECTED_STYLE_RULES_TR: string[] = [
  'Stickman / çöp adam çizimleri yasaktır.',
  'Clipart, emoji ve hazır simge (icon) görünümü yasaktır.',
  'Daire ve elips primitiflerine dayalı ilkel hayvan gövdeleri yasaktır.',
  'Tekdüze düz, ifadesiz ve katmansız yüzler yasaktır.',
  'Gövdeden kopuk veya havada biten eklem bağlantıları yasaktır.',
];

export const ACCEPTED_STYLE_PRINCIPLES_TR: string[] = [
  'Premium 2D cartoon ve yüksek karakter oyunculuğu (expressive acting)',
  'El çizimi organik Bézier eğrileri ve kalın-ince değişken lacivert kontur',
  'Sıcak renk uyumlu profesyonel cel-shading ve temas gölgeleri',
  'Silüetten tanınabilir özgün ve anatomik olarak tutarlı veteriner eğitim estetiği',
];

export function getReferenceFirstPipelineSteps(
  labCatApproved: boolean,
  hasReferenceUploaded: boolean
): ProductionPipelineStep[] {
  return [
    { order: 1, id: 'concept', titleTr: '01. Karakter Konsepti', status: 'tamamlandi', detailTr: 'LAB_CAT_01 Turuncu Tekir sanat yönü belirlendi' },
    { order: 2, id: 'master_ref', titleTr: '02. Ana Referans İllüstrasyonu', status: 'tamamlandi', detailTr: hasReferenceUploaded ? 'Referans görsel yüklendi + konsept plakaları hazır' : '3 konsept referans illüstrasyonu oluşturuldu' },
    { order: 3, id: 'alternatives', titleTr: '03. Alternatif Tasarımlar (A/B/C)', status: 'tamamlandi', detailTr: 'A: Premium, B: Expressive, C: Hand-Drawn hazır' },
    { order: 4, id: 'user_approval', titleTr: '04. Kullanıcı Görsel Onayı', status: labCatApproved ? 'tamamlandi' : 'aktif', detailTr: labCatApproved ? 'Kullanıcı tarafından onaylandı' : 'İlk teslimat durak noktası — onay bekleniyor' },
    { order: 5, id: 'model_sheet', titleTr: '05. Character Model Sheet (10 Poz)', status: labCatApproved ? 'aktif' : 'kilitli', detailTr: 'Ön/Yan/Arka/3-4 + 6 poz (Onay sonrası)' },
    { order: 6, id: 'part_split', titleTr: '06. Vücut Parçalarının Ayrılması', status: 'kilitli', detailTr: 'Onay öncesi kilitli' },
    { order: 7, id: 'sprite_atlas', titleTr: '07. Sprite Atlas', status: 'kilitli', detailTr: 'Önizleme hazır; tam üretim onay sonrası' },
    { order: 8, id: 'mesh_deform', titleTr: '08. Mesh Deformation', status: 'kilitli', detailTr: 'Onay öncesi kilitli' },
    { order: 9, id: 'skeletal_rig', titleTr: '09. Skeletal Rig', status: 'kilitli', detailTr: 'Onaylanmamış karaktere rig oluşturulmaz' },
    { order: 10, id: 'ik_solver', titleTr: '10. Inverse Kinematics', status: 'kilitli', detailTr: 'Onay öncesi kilitli' },
    { order: 11, id: 'facial_rig', titleTr: '11. Facial Rig (12 İfade)', status: 'kilitli', detailTr: 'Tasarım onayı sonrası aktifleşir' },
    { order: 12, id: 'anim_tests', titleTr: '12. Animasyon Testleri', status: 'kilitli', detailTr: 'Tüm görsel kapılar sonrası açılır' },
  ];
}

export function buildVisualQualityGateCriteria(
  variantId: LabCatDesignVariantId,
  checklist: Record<VisualQualityCriterionId, boolean>
): VisualQualityCriterionItem[] {
  const variant =
    LAB_CAT_DESIGN_VARIANTS.find((v) => v.id === variantId) ?? LAB_CAT_DESIGN_VARIANTS[0];

  return [
    {
      id: 'visual_appeal',
      labelTr: 'Visual Appeal (Görsel Çekicilik)',
      evaluationNoteTr: `${variant.titleTr} tasarımında büyük ama dengeli gözler, sıcak kürk paleti ve ilk bakışta empati kuran duruş sağlandı.`,
      visualEvidenceTr: 'Eski LAB_CAT_01 ile 4’lü karşılaştırma ekranında aynı ölçekte yan yana doğrulanabilir.',
      userConfirmed: Boolean(checklist.visual_appeal),
    },
    {
      id: 'character_identity',
      labelTr: 'Character Identity (Karakter Özgünlüğü)',
      evaluationNoteTr: 'Turuncu tekir kedi, krem göğüs-ağız çevresi, alın M deseni ve klinik teal göz/tasma vurgusu tek bir tutarlı kimlikte birleşti.',
      visualEvidenceTr: 'V1.0–V1.2 boyunca kalıcı LAB_CAT_01 kimliğiyle eşleştirildi.',
      userConfirmed: Boolean(checklist.character_identity),
    },
    {
      id: 'silhouette_quality',
      labelTr: 'Silhouette Quality (Silüet Kalitesi)',
      evaluationNoteTr: 'Kulak tutamları, göğüs kürkü, bel kavisi ve S-kuyruk siyah silüette bile okunaklıdır.',
      visualEvidenceTr: 'Silüet modunda yanak testere çıkıntıları kaldırılıp organik akış sağlandı.',
      userConfirmed: Boolean(checklist.silhouette_quality),
    },
    {
      id: 'anatomical_consistency',
      labelTr: 'Anatomical Consistency (Anatomik Tutarlılık)',
      evaluationNoteTr: 'Kafa-gövde oranı, kürek kemiği, arka hock açısı ve 4-parmaklı patiler kedi anatomisine uygundur.',
      visualEvidenceTr: 'Üç alternatifin tamamı aynı zemin tabanı (y=476) ve 3/4 ölçek standardında hizalı.',
      userConfirmed: Boolean(checklist.anatomical_consistency),
    },
    {
      id: 'facial_expressiveness',
      labelTr: 'Facial Expressiveness (Yüz İfade Gücü)',
      evaluationNoteTr: '12 klinik ifade yalnızca ağız eğrisini değil göz kapağı, pupil, kaş, kulak eğimi ve yanak-bıyık hattını birlikte dönüştürür.',
      visualEvidenceTr: 'Onay ekranındaki 12 ifadeli canlı test ızgarasında doğrulanabilir.',
      userConfirmed: Boolean(checklist.facial_expressiveness),
    },
    {
      id: 'line_art_quality',
      labelTr: 'Line Art Quality (Kontur Kalitesi)',
      evaluationNoteTr: `${variant.lineStyleTr}; dış gölge kenarlarında kalınlaşan, iç kürk detaylarında incelen değişken çizgi kullanıldı.`,
      visualEvidenceTr: 'V1 sabit 3.8px çizgilerden çift katmanlı kaligrafik lacivert mürekkebe geçildi.',
      userConfirmed: Boolean(checklist.line_art_quality),
    },
    {
      id: 'color_harmony',
      labelTr: 'Color Harmony (Renk Uyumu)',
      evaluationNoteTr: 'Çamurlu gri gölge (#536C79) ve sert mercan şerit (#D95B55) kaldırılarak sıcak amber-kestane ve krem armonisi kuruldu.',
      visualEvidenceTr: 'Teal irisler sıcak turuncu kürkle tamamlayıcı kontrast oluşturur.',
      userConfirmed: Boolean(checklist.color_harmony),
    },
    {
      id: 'cel_shading_quality',
      labelTr: 'Cel-Shading Quality (Gölgelendirme)',
      evaluationNoteTr: `${variant.shadingStyleTr}; çene altı, kulak içi ve göğüs tüyü altında net temas gölgesi (AO) işlendi.`,
      visualEvidenceTr: 'Gölgelendirmeyi düzenle kontrolüyle gerçek zamanlı kontrol edilebilir.',
      userConfirmed: Boolean(checklist.cel_shading_quality),
    },
    {
      id: 'fur_detail',
      labelTr: 'Fur Detail (Kürk Detayı)',
      evaluationNoteTr: 'Alın M tekir işareti, yanak, omuz, kalça ve kuyruk halkaları kürk akış yönüne uygun kıvrımlı bantlarla çizildi.',
      visualEvidenceTr: 'Göğüs kürkü ve kulak içi tutamları çok katmanlı olarak işlendi.',
      userConfirmed: Boolean(checklist.fur_detail),
    },
    {
      id: 'animation_readiness',
      labelTr: 'Animation Readiness (Animasyona Hazırlık)',
      evaluationNoteTr: 'Her vücut bölümü (kafa, kulaklar, gövde, göğüs, ön/arka bacaklar, kuyruk, yüz katmanı) ayrı temiz katmanlarda; PNG Sprite Atlas önizlemesi hazır.',
      visualEvidenceTr: 'PixiJS WebGL2 ve Canvas2D Sprite Atlas sekmesinde parça ayrımı görülebilir. (Rig kurulumu kullanıcı onayı sonrasıdır.)',
      userConfirmed: Boolean(checklist.animation_readiness),
    },
  ];
}
