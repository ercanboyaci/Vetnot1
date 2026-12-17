import {
  CHARACTER_LIBRARY_META,
  PERSISTENT_CHARACTER_IDS,
  generateLibraryCharacterSvg,
} from '../characterLibrary.ts';
import { generateLabCatSvg } from '../labCat01.ts';
import type {
  CharacterAuditFinding,
  CharacterAuditReport,
  CharacterId,
} from '../../shared/studioTypes.ts';

function measureV1SvgPrimitives(svg: string): {
  bezierCount: number;
  rawCircleEllipseCount: number;
  fixedStrokeOnly: boolean;
} {
  const bezierCount = (svg.match(/\s[CQ]\s/g) ?? []).length;
  const rawCircleEllipseCount = (svg.match(/<(circle|ellipse)\b/gi) ?? []).length;
  const strokeWidths = new Set(
    Array.from(svg.matchAll(/stroke-width="([^"]+)"/g)).map((m) => m[1])
  );
  // V1 uses constant stroke-width per path without calligraphy taper overlays
  const fixedStrokeOnly = strokeWidths.size <= 7 && !svg.includes('data-variable-taper="true"');
  return { bezierCount, rawCircleEllipseCount, fixedStrokeOnly };
}

const LAB_CAT_01_FINDINGS: CharacterAuditFinding[] = [
  {
    dimensionId: 'silhouette',
    labelTr: 'Silüet',
    severity: 'kritik',
    technicalDefectTr:
      'Yanak bölgesi çıkıntıları sert kırıklı noktalarla (122,154 → 114,164 → 126,170) çizilmiş; gövde düz armut tüpüne benziyor ve omuz-kalça akışı kesintili.',
    visualEvidenceTr:
      'Ön ve 3/4 görünümde yanak tüyleri yapay testere dişi gibi dışarı fırlarken, ön bacaklar omuz hacmi olmadan gövdeden düz dikdörtgen gibi iniyor.',
    v2FixPlanTr:
      'S-eğrili boyun-omuz geçişi, organik kürk tutamı kademelendirmesi ve anatomik sırt/göğüs kafesi silüeti kurulacak.',
  },
  {
    dimensionId: 'anatomical_proportions',
    labelTr: 'Anatomik Oranlar',
    severity: 'yuksek',
    technicalDefectTr:
      'Ön bacak kalınlığı boyunca daralma (taper) yok; arka bacaklar 3/4 açıda bile gövdeye parantez gibi yanlardan yapışık duruyor.',
    visualEvidenceTr:
      '3/4 görünümde göğüs kafesi derinliği yetersiz; patiler gövde ağırlığını taşıyan parmak yastıklarından yoksun düz dairemsi bloklar.',
    v2FixPlanTr:
      'Doğal kürek kemiği–dirsek–bilek daralması, parmak boğumlu pati yapısı ve 3/4 perspektifte doğru arka bacak (hock) açısı uygulanacak.',
  },
  {
    dimensionId: 'eye_design',
    labelTr: 'Göz Tasarımı',
    severity: 'kritik',
    technicalDefectTr:
      'Gözler simetrik badem/top formunda; üst kirpik kıvrımı, gözyaşı kanalı (medial canthus) ve göz kapağı altındaki gölge derinliği eksik.',
    visualEvidenceTr:
      'İris tek düz radial gradient olarak kalıyor; göz çevresindeki orbital kürk çerçevesi olmadığı için gözler yüze yapıştırılmış gibi görünüyor.',
    v2FixPlanTr:
      'Çok katmanlı iris (üst kapak gölgesi, derin teal halka, sıcak altın alt yansıma, çift catchlight) ve ifadeli kalın üst göz kapağı çizgisi eklenecek.',
  },
  {
    dimensionId: 'facial_expressions',
    labelTr: 'Yüz İfadeleri',
    severity: 'yuksek',
    technicalDefectTr:
      'İfade değişimleri gövde veya yanak hacmini dönüştürmeden yalnızca kaş çizgisini döndürüyor ve göz kapağına dikdörtgen kırpma maskesi (clip-path) uyguluyor.',
    visualEvidenceTr:
      'Klip kapak üstünde kaş çizgisi havada asılı duruyor; yanak kasları, burun köprüsü ve baş açısı ifadeyle birlikte tepki vermiyor.',
    v2FixPlanTr:
      'Göz kapağı, kaş, kulak kökü, bıyık yastığı ve ağız-çene kavisini birlikte çalıştıran ifadeli acting katmanı kurulacak.',
  },
  {
    dimensionId: 'contour_quality',
    labelTr: 'Kontur Kalitesi',
    severity: 'kritik',
    technicalDefectTr:
      'Tüm dış hatlarda tekdüze sabit stroke-width (3.6–4.0 px) kullanılıyor; kalın-ince kaligrafik çizgi hiyerarşisi yok.',
    visualEvidenceTr:
      'Dış silüet ile iç detaylar aynı kalınlıkta olduğu için karakter hacimsiz ve vektör şablon görünümünde kalıyor.',
    v2FixPlanTr:
      'Dış gölge alt kenarlarında kalın (4.2–5.0 px), ışık alan üst kenarlarda ve iç kürk çizgilerinde incelen (1.4–2.4 px) değişken kontur sistemi uygulanacak.',
  },
  {
    dimensionId: 'fur_details',
    labelTr: 'Kürk Detayları',
    severity: 'kritik',
    technicalDefectTr:
      'Tekir şeritleri opacity="0.45" tekil kalın mercan-kırmızı çizgiler (#D95B55) olarak çizilmiş; göğüs tüyü ise iki yapay çentikli düz blok.',
    visualEvidenceTr:
      'Alındaki M işareti tekil kırık çizgi (L komutu) ile çizilmiş; yan ve karın bölgesinde organik tüy tutamı geçişi yok.',
    v2FixPlanTr:
      'Kürk yönüne uyan kavisli, uca doğru incelen sıcak kehribar-kestane tekir bantları ve katmanlı krem göğüs kürkü eklenecek.',
  },
  {
    dimensionId: 'color_harmony',
    labelTr: 'Renk Uyumu',
    severity: 'kritik',
    technicalDefectTr:
      'Burun kırmızısı (#D95B55) hem tekir çizgilerinde hem iç kulakta hem dilde kullanıldığı için kürk sıcaklığı bozuluyor; gölgeler soğuk gri (#536C79).',
    visualEvidenceTr:
      'Turuncu (#EBA65A) üzerine atılan gri (#536C79) gölge ve mercan (#D95B55) çizgi birleşimi çamurlu ve uyumsuz bir renk lekesi üretiyor.',
    v2FixPlanTr:
      'Sıcak turuncu kürk için koyu yanık amber/tarçın cel-gölge (#BD6324), sıcak krem alt tonu (#FDF5E6) ve koyu lacivert mürekkep (#12263A) armonisi kurulacak.',
  },
  {
    dimensionId: 'shading',
    labelTr: 'Gölgelendirme',
    severity: 'yuksek',
    technicalDefectTr:
      'Gölgeler yalnızca çene altı ve karın kenarında ince opacity=0.22 şeritler halinde; ışık kaynağı tutarlı değil ve form hacmini okumuyor.',
    visualEvidenceTr:
      'Kulak içi, göz çukuru, göğüs tüyü altı ve bacakların gövdeye girdiği yerlerde temas gölgesi (ambient occlusion) bulunmuyor.',
    v2FixPlanTr:
      'Üst-sağ ana ışık kaynağına göre net 2 tonlu profesyonel cel-shading, çene-göğüs arası AO gölgesi ve sıcak sırt kenar ışığı (rim light) uygulanacak.',
  },
  {
    dimensionId: 'joint_connections',
    labelTr: 'Eklem Bağlantıları',
    severity: 'kritik',
    technicalDefectTr:
      'Ön bacakların üst ucu (y=314) açık stroke ucu olarak gövdenin üzerinde havada bitiyor; omuz ve kalça birleşimleri anatomik devamlılık göstermiyor.',
    visualEvidenceTr:
      '3/4 ve ön görünümde ön bacak çizgisi göğüs tüyü kenarıyla çarpışıyor ve kuyruk kökü arka bacağın arkasında kesik kalıyor.',
    v2FixPlanTr:
      'Omuz kasını gövdeye kürk geçişiyle bağlayan kesintisiz eklem örtüşmesi ve sahne hiyerarşisinde doğru derinlik katmanlaması yapılacak.',
  },
  {
    dimensionId: 'visual_appeal',
    labelTr: 'Görsel Çekicilik',
    severity: 'kritik',
    technicalDefectTr:
      'Genel görünüm el çizimi bir animasyon başrolü yerine şematik diyagram hissi veriyor; izleyiciyle ilk 2 saniyede duygusal bağ kurma gücü düşük.',
    visualEvidenceTr:
      'Buzlu yüz ifadesi, sert çizgiler ve tekdüze duruş YouTube Shorts akışında izleyici kaydırmasını durduracak karizma taşımıyor.',
    v2FixPlanTr:
      'Disney/TV feature kalitesinde çekici kafa eğimi, canlı iris parıltısı, sıcak renk kontrastı ve ifade gücü yüksek 3 ayrı Premium 2D tasarım üretilecek.',
  },
  {
    dimensionId: 'character_originality',
    labelTr: 'Karakter Özgünlüğü',
    severity: 'yuksek',
    technicalDefectTr:
      'Jenerik vektör kedi şablonu izlenimi veriyor; imza niteliğinde bir silüet ritmi, karakter duruşu veya ikonik kürk işareti belirgin değil.',
    visualEvidenceTr:
      'Silüet kapatıldığında (tüm karakter siyah boyandığında) göğüs tüyü, kulak ucu tutamı ve kuyruk S-kavisi yeterince okunmuyor.',
    v2FixPlanTr:
      'İmza alın tekir deseni, karakteristik yanak-göğüs kürk silüeti ve klinik turkuaz tasma/madalyon detayıyla akılda kalıcı VetShort Lab yıldızı oluşturulacak.',
  },
];

function buildLibraryCharacterFindings(charId: CharacterId): CharacterAuditFinding[] {
  const isHuman = charId === 'LAB_OWNER_FEMALE_01' || charId === 'LAB_VET_FEMALE_01';
  if (isHuman) {
    return [
      {
        dimensionId: 'silhouette',
        labelTr: 'Silüet',
        severity: 'kritik',
        technicalDefectTr: 'Gövde simetrik ikizkenar yamuk, saç ise tek siyah kemer olarak çizilmiş.',
        visualEvidenceTr: 'Omuz, bel ve kalça arasında doğal insan anatomisi kıvrımı bulunmuyor.',
        v2FixPlanTr: 'LAB_CAT_01 onayı sonrası Faz 2’de tam anatomik 2D illüstrasyon seviyesine çıkarılacak.',
      },
      {
        dimensionId: 'eye_design',
        labelTr: 'Göz Tasarımı',
        severity: 'kritik',
        technicalDefectTr: 'İnsan gözleri r=6.5 ham <circle> primitifinden ibaret.',
        visualEvidenceTr: 'Göz kapağı, iris rengi ve kirpik çizgisi olmadığı için donuk bakış oluşturuyor.',
        v2FixPlanTr: 'Anatomik göz kapağı ve ifadeli kaş/ağız acting sistemi tasarlanacak.',
      },
      {
        dimensionId: 'joint_connections',
        labelTr: 'Eklem Bağlantıları',
        severity: 'kritik',
        technicalDefectTr: 'Eller literal <circle cx="..." r="13" /> topu olarak çizilmiş.',
        visualEvidenceTr: 'Parmak ve bilek anatomisi yerine kolların ucunda dairesel toplar var.',
        v2FixPlanTr: 'Çok pozlu el kütüphanesi ve eklemli kol katmanları eklenecek.',
      },
      {
        dimensionId: 'shading',
        labelTr: 'Gölgelendirme',
        severity: 'yuksek',
        technicalDefectTr: 'Önlük, scrub, yüz ve saçta hiçbir cel-shading gölge katmanı bulunmuyor.',
        visualEvidenceTr: 'Düz vektör dolgu nedeniyle karakter derinliksiz duruyor.',
        v2FixPlanTr: 'Kumaş kırışıklığı ve yüz/çene cel-gölgelendirmesi eklenecek.',
      },
    ];
  }

  return [
    {
      dimensionId: 'silhouette',
      labelTr: 'Silüet',
      severity: 'kritik',
      technicalDefectTr: 'Kafa ovali neredeyse simetrik elips; patiler doğrudan <ellipse> primitifinden oluşuyor.',
      visualEvidenceTr: 'Burun köprüsü ve yanak-çene geçişi 3/4 derinlik taşımıyor.',
      v2FixPlanTr: 'LAB_CAT_01 onayından sonra türlere özgü Premium 2D konsept + hibrit sprite aşamasına geçilecek.',
    },
    {
      dimensionId: 'eye_design',
      labelTr: 'Göz Tasarımı',
      severity: 'kritik',
      technicalDefectTr: 'Gözler iç içe iki <circle> ve dikdörtgen kırpmasız göz kapağı parçasından oluşuyor.',
      visualEvidenceTr: 'Üst kapak kürkü (#F5EFE3) gözün üstüne düz yama gibi oturuyor.',
      v2FixPlanTr: 'Organik badem göz formu ve katmanlı iris-kapak sistemi uygulanacak.',
    },
    {
      dimensionId: 'fur_details',
      labelTr: 'Kürk Detayları',
      severity: 'yuksek',
      technicalDefectTr: 'Kürk tutamları, tekir/tüy katmanları ve gölge hacmi hiç eklenmemiş.',
      visualEvidenceTr: 'Gövde ve kulaklar pürüzsüz plastik dolgu gibi görünüyor.',
      v2FixPlanTr: 'Tüy tutamları ve sıcak tonlu cel-shading uygulanacak.',
    },
    {
      dimensionId: 'shading',
      labelTr: 'Gölgelendirme',
      severity: 'kritik',
      technicalDefectTr: 'Cel-shading sıfır; hiçbir ışık veya gölge katmanı çizilmemiş.',
      visualEvidenceTr: 'Karakter tamamen düz 2-renkli clipart görünümünde.',
      v2FixPlanTr: 'Çok tonlu cel-shading ve kenar ışığı eklenecek.',
    },
  ];
}

export function runExistingCharactersAudit(): CharacterAuditReport[] {
  return PERSISTENT_CHARACTER_IDS.map((charId) => {
    const meta = CHARACTER_LIBRARY_META[charId];
    const sampleSvg =
      charId === 'LAB_CAT_01'
        ? generateLabCatSvg({ view: 'three_quarter', expression: 'neutral' })
        : generateLibraryCharacterSvg(charId, { expression: 'neutral' });
    const metrics = measureV1SvgPrimitives(sampleSvg);

    if (charId === 'LAB_CAT_01') {
      return {
        characterId: charId,
        nameTr: meta.nameTr,
        sourceFile: 'src/characters/labCat01.ts',
        primitiveCountSummary: metrics,
        overallVerdictTr:
          'V1 LAB_CAT_01; sabit kalınlıklı kontur, çamurlu gri cel-gölge (#536C79), aşırı mercan (#D95B55) şeritler, kopuk ön bacak ucu ve ilkel göz/pati geometrisi nedeniyle Premium YouTube Shorts standardının altındadır.',
        findings: LAB_CAT_01_FINDINGS,
      };
    }

    return {
      characterId: charId,
      nameTr: meta.nameTr,
      sourceFile: 'src/characters/characterLibrary.ts',
      primitiveCountSummary: metrics,
      overallVerdictTr:
        `${meta.id} henüz temel V1 yer tutucu çizim seviyesindedir (<circle> göz/el ve <ellipse> patiler, sıfır cel-shading). V1.2 planı gereği önce LAB_CAT_01 onaylanacak, ardından bu karakterler ayrı aşamada yenilenecektir.`,
      findings: buildLibraryCharacterFindings(charId),
    };
  });
}
