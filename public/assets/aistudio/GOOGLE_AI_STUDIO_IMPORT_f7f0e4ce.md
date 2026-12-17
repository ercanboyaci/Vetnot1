# LAB_DOG_02 — Premium 2D karakter entegrasyonu
Mevcut deneysel VetShort Lab uygulamasında yalnızca LAB_DOG_02 üzerinde çalış. Gerçek Vet Not projesini değiştirme. Ücretli API kullanma. Yeni resim üretme; mevcut referansları kullan. Yüklenen paketteki düşük çözünürlüklü kaynakları nihai varlık olarak kabul etme.

1. manifest.json ve reference klasörünü incele. Kahverengi-beyaz kürk, sarkık kulaklar, mavi tasma ve altın madalyon kimliğini koru. Kaynaklar arasındaki farklılıkları kullanıcıya göster.
2. Varlık yöneticisine gerçek yüksek çözünürlüklü PNG/WebP/SVG yükleme alanları ekle: master, front, three_quarter, side, back; her tam boy görünüm için en az 1600 piksel uzun kenar hedefle. Gerçek alfa kanalı ve karakter sınırlarını kontrol et. Yapay büyütmeyi özgün detay olarak raporlama.
3. neutral, happy, curious, surprised, excited, sad, worried, scared, angry, sleepy, relaxed, pain için ayrı ifade yükleme alanları oluştur. Her birini kimlik ve görünüm açısından kullanıcı onayına sun.
4. Sprite editöründe manuel maske, katman, pivot, örtüşme ve eksik örtülü bölge denetimi sun. Baş, gövde, kulaklar, dört bacak ve patiler, kuyruk, gözler, ağız, tasma ve madalyon ayrı varlıklar olmalı. Eksik çizimleri uydurma.
5. Yalnızca onaylı sprite varlıkları geldiğinde PixiJS tabanlı 2D rig oluştur: kemik hiyerarşisi, yerel pivotlar, katman sırası, IK, kuyruk ve yüz hareketleri. Atlas ve rig JSON dosyalarını gerçek varlıklara bağla.
6. Nefes, göz kırpma, kuyruk sallama ve dört vuruşlu yürüyüşü çalışan önizlemede test et. Pati kayması, eklem boşluğu ve kimlik değişimi kontrolü yap. PASS/FAIL/NOT_VERIFIED raporla.
7. Master Timeline içinde LAB_DOG_02 kimliğini koru; diğer karakterlere ve mevcut motorlara dokunma. ZIP içe/dışa aktarımı ve IndexedDB saklama ekle. Gerçek dosya yoksa BLOCKED bildir. Kullanıcı onayı olmadan üretim kullanımına geçme.

İlk teslimat: çalışan varlık yükleme ve doğrulama ekranı, eksik dosya listesi, kaynak önizlemesi ve doğrulama raporu. Nihai rig ve animasyon ancak gerçek kaynaklar sağlandığında teslim edilebilir.
