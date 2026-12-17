import type {
  HookAlternative,
  HumanizerIntensity,
  HumanizerStructuredOutput,
  NarrativeStyleId,
  ScientificClaim,
} from '../shared/studioTypes.ts';
import { runLocalTurkishHumanizer } from './turkishHumanizerEngine.ts';

export interface HumanizerTopicSeed {
  topicId: string;
  topicTr: string;
  defaultStyle: NarrativeStyleId;
  originalScript: string;
  curatedHumanizedByIntensity: Record<HumanizerIntensity, string>;
  claims: ScientificClaim[];
  alternativeHooks: HookAlternative[];
}

export const INITIAL_VALIDATION_TOPICS: HumanizerTopicSeed[] = [
  {
    topicId: 'topic_cat_bathroom',
    topicTr: 'Kediler neden tuvalete peşimizden gelir?',
    defaultStyle: 'samimi_veteriner',
    originalScript:
      'Merhaba sevgili hayvanseverler! Günümüzde pek çok kedi sahibi kedilerinin tuvalete neden girdiğini merak etmektedir. Gelin hep birlikte bu konuyu inceleyelim. Kedilerde territorial anksiyete ve/veya merak duygusu bu bağlamda önemli bir rol oynamaktadır. Unutulmamalıdır ki kediniz kapalı kapının arkasında sizi göremediğinde alan kontrolünü kaybettiğini düşünür ve sizi korumak ister. Bunun yanı sıra size duyduğu güven de bu davranışta önem arz etmektedir. Genellikle normal bir davranış olsa da aşırı miyavlama ve stres durumunda veterinere danışılmalıdır. Videomuzu beğenip abone olmayı unutmayın. Sağlıklı günler dileriz.',
    curatedHumanizedByIntensity: {
      hafif:
        'Kediniz tuvalete girdiğinizde bile peşinizden geliyorsa, bunun basit bir sebebi var. Çoğu kişi bunu inat sanır ama kediler kapalı kapı arkasında sizi göremediğinde bölge kontrolünü kaybetmiş hisseder ve sizi korumak ister. Ayrıca size duyduğu güven bağı da kapıda beklemesini tetikler. Genelde tamamen normaldir; ancak aşırı miyavlama ve stres görürseniz veteriner hekime danışın. Sizin kediniz de kapıyı tırmalıyor mu?',
      dengeli:
        'Kediniz tuvalete girdiğinizde bile kapıyı tırmalıyorsa, sebebi inat değil koruma içgüdüsü. Kapalı bir kapı arkasında sizi göremediğinde bölge kontrolünü sağlayamaz ve sizi savunmasızken yanında güvende tutmak ister. Yani bu takip, güçlü bağınızın doğal bir işaretidir. Genelde tamamen normaldir; fakat aşırı miyavlama, stres ya da iştahsızlık eşlik ederse veteriner hekime danışın. Sizin kediniz de kapıda bekliyor mu?',
      guclu:
        'Tuvalet kapısını kapattığınız an patiler alttan uzanıyorsa, kediniz sadece meraktan gelmiyor. Kapalı kapı kediler için kontrol edemedikleri kör bir alandır. Sizi göremediğinde hem bölgeyi kontrol etmek hem de güvendiği insanı korumak ister. Bu davranış çoğu zaman sağlıklı bir bağın göstergesidir. Sadece aşırı miyavlama ve yoğun stres varsa veteriner hekime danışın. Sizin kediniz de tuvalet nöbeti tutuyor mu?',
    },
    claims: [
      {
        claimId: 'CLAIM_CAT_01',
        originalStatement:
          'Kediler bölgesel canlılardır; kapalı kapı arkasında sahibini göremediklerinde alan kontrolü ve sosyal koruma içgüdüsü tetiklenebilir.',
        source: 'Feline ethology & territorial behavior literature',
        uncertaintyLevel: 'olasilik_egilim',
        clinicalSignificance: 'bilgilendirici',
        mandatoryWarnings: ['aşırı miyavlama', 'veteriner'],
        requiredMeaningTokens: ['kapalı kapı', 'kontrol', 'koruma|korumak|güven'],
      },
      {
        claimId: 'CLAIM_CAT_02',
        originalStatement:
          'Genellikle normal bir davranıştır; ancak aşırı ses çıkarma veya stres belirtileri eşlik ederse ayrılık kaygısı açısından veteriner değerlendirmesi gerekir.',
        source: 'AAFP Feline Behavior Guidelines',
        uncertaintyLevel: 'kesin_bilimsel_konsensus',
        clinicalSignificance: 'dikkat_gerektirir',
        mandatoryWarnings: ['stres', 'veteriner'],
        requiredMeaningTokens: ['normal', 'stres', 'veteriner'],
      },
    ],
    alternativeHooks: [
      {
        id: 'hook_cat_1',
        textTr: 'Kediniz tuvalete girdiğinizde bile kapıyı tırmalıyorsa, sebebi inat değil koruma içgüdüsü.',
        visualAnimationCueTr: 'LAB_CAT_01 aralık banyo kapısından patisini uzatır ve merakla bakar.',
        estimatedHookSec: 2.3,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_cat_2',
        textTr: 'Tuvalet kapısını kapattığınız an kediniz neden hemen içeri girmek ister?',
        visualAnimationCueTr: 'Kapalı kapı önünde kulakları öne eğilen LAB_CAT_01 yakın plan.',
        estimatedHookSec: 2.1,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_cat_3',
        textTr: 'Kediniz banyoda bile peşinizi bırakmıyorsa size önemli bir mesaj veriyor olabilir.',
        visualAnimationCueTr: 'LAB_OWNER_FEMALE_01 kapıyı açar, LAB_CAT_01 içeri süzülür.',
        estimatedHookSec: 2.2,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_cat_4',
        textTr: 'Çoğu kişi inat sanıyor ama kedinizin kapalı kapılardan nefret etmesinin biyolojik bir nedeni var.',
        visualAnimationCueTr: 'LAB_CAT_01 kapı eşiğinde dört vuruşlu yürüyüşle devriye atar.',
        estimatedHookSec: 2.4,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_cat_5',
        textTr: 'Evde tek bir kapalı kapıya bile tahammülü olmayan bir kediniz varsa sebebi burada.',
        visualAnimationCueTr: 'Kapı koluna doğru zıplamaya hazırlanan LAB_CAT_01 pozu.',
        estimatedHookSec: 2.2,
        preservesUrgentWarning: true,
      },
    ],
  },
  {
    topicId: 'topic_dog_disease',
    topicTr: 'Köpekler hastalıkları hissedebilir mi?',
    defaultStyle: 'merak_uyandiran',
    originalScript:
      'Merhaba sevgili hayvanseverler! Bugün köpeklerin hastalıkları hissedip hissedemediğini inceleyeceğiz. Köpeklerin olfaktör epitelinde insanlardan çok daha fazla koku reseptörü gözlemlenmektedir. Bu bağlamda vücuttaki metabolik değişikliklerin kokusunu algılayabilmektedirler. Sonuç olarak özetlemek gerekirse bazı araştırmalar köpeklerin kan şekeri düşüşü veya bazı kanser türlerindeki koku değişimlerini fark edebildiğini göstermektedir. Ancak unutulmamalıdır ki köpekler kesin tanı koyamaz ve hastalık şüphesinde tıbbi muayene şarttır. Öte yandan köpeklerin davranış değişimleri dikkatle izlenmelidir. Bir sonraki videoda görüşmek üzere.',
    curatedHumanizedByIntensity: {
      hafif:
        'Köpekler gerçekten hastalıkları hissedebilir mi? Köpeklerin koku algılayan burun bölgesinde insanlara kıyasla çok daha fazla alıcı bulunur. Bazı araştırmalar, bu güçlü koku duyusuyla kan şekeri düşüşü gibi vücut kimyası değişimlerini fark edebildiklerini gösteriyor. Ancak köpekler asla tıbbi tanı koyamaz; hastalık şüphesinde mutlaka tıbbi muayene gerekir. Köpeğiniz siz hastayken yanınızdan ayrılmıyor mu?',
      dengeli:
        'Köpeğiniz siz hastalanmadan önce yanınızdan ayrılmıyorsa bu tesadüf olmayabilir. Köpeklerin burnundaki güçlü koku algılama sistemi, vücut kimyası değiştiğinde ortaya çıkan çok hafif kokuları bile ayırt edebilir. Bilimsel çalışmalar bazı köpeklerin kan şekeri düşüşünü veya belirli metabolik değişimleri fark edebildiğini gösteriyor. Yine de köpekler tıbbi teşhis koyamaz; şüpheli belirtilerde hekim muayenesi şarttır. Sizin köpeğiniz hastayken nasıl davranıyor?',
      guclu:
        'Siz daha hastalandığınızı anlamadan köpeğiniz gelip başını dizinize koydu mu? Köpeklerin koku algılayan burun yapısı, vücut kimyamızdaki en ufak değişimin bile kokusunu yakalayabilir. Araştırmalar, eğitilmiş veya hassas bazı köpeklerin kan şekeri düşüşü gibi değişimleri fark edebildiğini gösteriyor. Elbette köpekler kesin tanı koyamaz; her sağlık şüphesinde tıbbi muayene gerekir. Sizin köpeğiniz de hastayken başucunuzdan ayrılmaz mı?',
    },
    claims: [
      {
        claimId: 'CLAIM_DOG_01',
        originalStatement:
          'Köpeklerin gelişmiş koku alma sistemi, metabolik değişimlere bağlı uçucu bileşik farklarını algılayabilir; bazı çalışmalarda hipoglisemi ve belirli hastalık kokularını ayırt edebildikleri bildirilmiştir.',
        source: 'Canine olfaction & medical detection studies',
        uncertaintyLevel: 'olasilik_egilim',
        clinicalSignificance: 'bilgilendirici',
        mandatoryWarnings: ['tanı|teşhis', 'muayene|hekim'],
        requiredMeaningTokens: ['koku', 'değişim|kimya|kan şekeri', 'fark edebilir|algıla|ayırt'],
        forbiddenCertaintyTokens: ['her zaman tespit eder', 'kesinlikle teşhis eder', 'doktora gerek yok'],
      },
      {
        claimId: 'CLAIM_DOG_02',
        originalStatement:
          'Köpeklerin tepkileri hiçbir zaman kesin tıbbi tanı yerine geçmez; belirti şüphesinde mutlaka profesyonel sağlık muayenesi gerekir.',
        source: 'Veterinary & Clinical Consensus',
        uncertaintyLevel: 'kesin_bilimsel_konsensus',
        clinicalSignificance: 'dikkat_gerektirir',
        mandatoryWarnings: ['tanı|teşhis', 'muayene'],
        requiredMeaningTokens: ['tanı|teşhis', 'muayene'],
      },
    ],
    alternativeHooks: [
      {
        id: 'hook_dog_1',
        textTr: 'Köpeğiniz siz hastalanmadan önce yanınızdan ayrılmıyorsa bu tesadüf olmayabilir.',
        visualAnimationCueTr: 'LAB_DOG_01 başını yana eğip dikkatle sahibini koklar.',
        estimatedHookSec: 2.2,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_dog_2',
        textTr: 'Köpekler vücudumuzdaki hastalık kokusunu gerçekten fark edebilir mi?',
        visualAnimationCueTr: 'LAB_DOG_01 burun yakın plan ve koku partikül vurgusu.',
        estimatedHookSec: 2.0,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_dog_3',
        textTr: 'Siz yataktan kalkamadığınız günlerde köpeğiniz neden başucunuzda nöbet tutar?',
        visualAnimationCueTr: 'Oturma odasında LAB_OWNER_FEMALE_01 yanında sakin bekleyen LAB_DOG_01.',
        estimatedHookSec: 2.3,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_dog_4',
        textTr: 'Köpeklerin güçlü burnu sadece mamayı değil, vücut kimyasındaki değişimi de yakalayabilir.',
        visualAnimationCueTr: 'LAB_DOG_01 meraklı kulak dikmesi ve kulak pivot animasyonu.',
        estimatedHookSec: 2.4,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_dog_5',
        textTr: 'Bilim insanları köpeklerin bazı metabolik değişimleri koklayabildiğini nasıl test etti?',
        visualAnimationCueTr: 'LAB_VET_FEMALE_01 ve LAB_DOG_01 klinik sahne açılışı.',
        estimatedHookSec: 2.4,
        preservesUrgentWarning: true,
      },
    ],
  },
  {
    topicId: 'topic_cat_urinary',
    topicTr: 'Kedilerde idrar yolu tıkanıklığı belirtileri.',
    defaultStyle: 'ciddi_uyarici',
    originalScript:
      'Merhaba sevgili hayvanseverler! Kedilerde ürolitiyazis, strangüri ve anüri son derece ciddi bir tablo olarak değerlendirilmektedir. Bu bağlamda kediniz kum kabına sık gidip gelmesine rağmen idrar yapamıyorsa zaman kaybetmemek önem arz etmektedir. Bunun yanı sıra kum kabında ağlama, karın bölgesinde ağrı, kusma veya halsizlik gözlemlenmektedir. Unutulmamalıdır ki tam idrar yolu tıkanıklığı 24 ila 48 saat içinde böbrek yetmezliği ve hayati tehlike oluşturabilir. Evde kendi başınıza müdahale etmeyin ve hemen acil veteriner hekime başvurun. Videomuzu beğenmeyi unutmayın.',
    curatedHumanizedByIntensity: {
      hafif:
        'Dikkat: Kediniz kum kabına sık gidip geliyor ama idrar yapamıyorsa bu acil bir durum olabilir. İdrar yolu tıkanıklığında kedi ağrılı şekilde ıkınır, kum kabında miyavlar, kusabilir veya halsizleşebilir. Tam tıkanıklık 24 ile 48 saat içinde böbreklere zarar verip hayati tehlike yaratabilir. Evde beklemeden hemen acil veteriner hekime gidin. Bu belirtilerden birini daha önce gördünüz mü?',
      dengeli:
        'Kediniz sık sık kum kabına girip hiç idrar yapamıyorsa beklemeyin; bu hayati tehlike taşıyan bir acildir. İdrar yolu tıkanıklığında kedi damla damla idrar çıkarır, kumda ağlar, karnına dokundurmaz ya da kusar. Tam tıkanıklık 24 ila 48 saat içinde böbrek yetmezliğine yol açabilir. Evde çözüm aramayın, kedinizi hemen acil veteriner hekime götürün. Siz kum kabında bu işaretlere dikkat ediyor musunuz?',
      guclu:
        'Kediniz kum kabında ıkınıp tek damla bile idrar çıkaramıyorsa hemen veterinere gitmelisiniz. Erkek kedilerde daha sık görülen idrar yolu tıkanıklığı, sadece saatler içinde hayati riske dönüşür. Kum kabında ağlama, sık girip çıkma, kusma ve saklanma en kritik alarm işaretleridir. 24–48 saatlik gecikme böbrek yetmezliğine yol açabilir. Asla evde beklemeyin, acil veteriner desteği alın. Bu belirtileri bilmek hayat kurtarır; sorunuz varsa yazın.',
    },
    claims: [
      {
        claimId: 'CLAIM_UTI_01',
        originalStatement:
          'Kum kabına sık gidip gelme, ağrılı ıkınma, damla damla idrar yapma veya hiç idrar yapamama (anüri) idrar yolu tıkanıklığının temel belirtileridir.',
        source: 'ACVIM / Merck Veterinary Manual — Feline Urethral Obstruction',
        uncertaintyLevel: 'kesin_bilimsel_konsensus',
        clinicalSignificance: 'acil_veteriner',
        mandatoryWarnings: ['idrar', 'acil|hemen', 'veteriner'],
        requiredMeaningTokens: ['kum kab', 'idrar', 'tıkanıkl'],
      },
      {
        claimId: 'CLAIM_UTI_02',
        originalStatement:
          'Tam idrar yolu tıkanıklığı 24–48 saat içinde akut böbrek yetmezliği ve hayati tehlike oluşturabilen acil bir veteriner durumdur; evde beklenmemelidir.',
        source: 'Merck Veterinary Manual',
        uncertaintyLevel: 'kesin_bilimsel_konsensus',
        clinicalSignificance: 'acil_veteriner',
        mandatoryWarnings: ['24', 'böbrek|hayati', 'veteriner'],
        requiredMeaningTokens: ['24', 'böbrek|hayati', 'veteriner'],
      },
    ],
    alternativeHooks: [
      {
        id: 'hook_uti_1',
        textTr: 'Kediniz sık sık kum kabına girip hiç idrar yapamıyorsa beklemeyin; bu acil bir durumdur.',
        visualAnimationCueTr: 'LAB_CAT_01 ağrı (pain) ifadesiyle kum kabı yanında gergin durur; acil uyarı bandı açılır.',
        estimatedHookSec: 2.3,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_uti_2',
        textTr: 'Dikkat: Kediniz kum kabında ağlayarak ıkınıyorsa saatler içinde hayati risk oluşabilir.',
        visualAnimationCueTr: 'LAB_VET_FEMALE_01 acil uyarı grafiği eşliğinde net başlangıç.',
        estimatedHookSec: 2.4,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_uti_3',
        textTr: 'Kedinizin kum kabında hiç idrar bırakmaması neden acil veterinerlik gerektirir?',
        visualAnimationCueTr: 'LAB_CAT_01 pain_idle duruşu ve klinik geçiş.',
        estimatedHookSec: 2.2,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_uti_4',
        textTr: 'Bir kedinin idrar yapamaması basit bir kabızlık değildir; 24 saat bile hayati risk taşır.',
        visualAnimationCueTr: 'Dr. Zeynep (LAB_VET_FEMALE_01) uyarıcı yakın plan.',
        estimatedHookSec: 2.4,
        preservesUrgentWarning: true,
      },
      {
        id: 'hook_uti_5',
        textTr: 'Kediniz kum kabına 5 kez gidip tek damla çıkaramıyorsa hemen veterinere gitmelisiniz.',
        visualAnimationCueTr: 'LAB_CAT_01 worried/pain geçişi ve acil klinik yönlendirme.',
        estimatedHookSec: 2.3,
        preservesUrgentWarning: true,
      },
    ],
  },
];

export function buildSeedValidationOutputs(
  intensity: HumanizerIntensity = 'dengeli'
): HumanizerStructuredOutput[] {
  return INITIAL_VALIDATION_TOPICS.map((seed) =>
    runLocalTurkishHumanizer({
      topicId: seed.topicId,
      topicTr: seed.topicTr,
      originalScript: seed.originalScript,
      claims: seed.claims,
      intensity,
      narrativeStyle: seed.defaultStyle,
      curatedHumanizedScript: seed.curatedHumanizedByIntensity[intensity],
      alternativeHooks: seed.alternativeHooks,
    })
  );
}
