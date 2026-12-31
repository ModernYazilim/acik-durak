# Değişiklikler

Bu dosyada her sürümdeki önemli değişiklikler yer alır.

## 1.1.3 (31 Aralık 2026, Android)

### Eklenenler

- Ekran okuyucu desteği: TalkBack ve VoiceOver favori, paylaş, hatırlatıcı zili ve kapat butonlarının adını, tüm butonları da buton olarak okuyor
- Varış süreleri "5 dakika", hat plakaları "34 hattı" diye okunuyor
- Favoriye ekleyip çıkarınca sonuç sesli bildiriliyor

### Düzeltilenler

- Vapur güzergahında art arda gelen aynı iskele iki kez çiziliyordu
- Bağımlılık güncellemeleri ve güvenlik düzeltmeleri

## 1.1.2 (21 Aralık 2026, Android)

### Eklenenler

- Hareketli otobüs maskotu: boş listelerde, sefer kalmadığında ve veri alınamadığında duruma uygun maskot görünüyor

### Düzeltilenler

- Bazı vapur hatlarında güzergah haritası sefer tablosu yüklenince kayboluyordu

## 1.1.1 (20 Aralık 2026, Android)

### Eklenenler

- Haritada otobüslerin gidiş yönü güzergaha göre okla gösteriliyor
- 1 dakika ve altında kalan varış süreleri nabız gibi atıyor
- Puanlama penceresi açılışta değil, varış süreleri görüldükten sonra soruluyor
- İneceğim durak alarmı ilk kurulurken alarmın tahmini olduğu, geç ya da hiç çalmayabileceği anlatılıyor. Açık alarm bandında da not var

### Düzeltilenler

- Şehir değiştirince uygulamanın uzun süre donması giderildi, arama da hızlandı
- İzmir'de bazı hatların haritası yanlış yere uzaklaşıyordu
- Ankara'da durak konumu yayınlanmadığı için çalışmayan ineceğim durak alarmı gizlendi
- Uzun hat duyuruları kısaltılıyor, dokununca tamamı açılıyor

## 1.1.0 (18 Aralık 2026, Android)

### Eklenenler

- Yeni harita: daha akıcı, telefonun kendi harita motoruyla çiziliyor. Açık ve koyu temaya uygun
- Durak ve Yakınımda sayfaları tam ekran harita ve alttan açılan panelle yenilendi. Panel yukarı çekilip indirilebiliyor
- Haritadaki otobüsler konum değiştirince kayarak ilerliyor, gittiği yönü gösteren okla çiziliyor
- Seçilen otobüsün durağa kadar izleyeceği yol ve aradaki duraklar haritada işaretleniyor
- Ana sayfadaki favori duraklarda hat başına büyük geri sayım kutuları
- Ana ekran widget'ı: favori durağa yaklaşan otobüsler, hat rozetleri ve kalan dakikalar
- Widget tanıtım sayfası: canlı önizleme, Android'de tek dokunuşla ana ekrana ekleme, iPhone ve Android için adım adım tarif. Ana sayfada ve Daha fazla menüsünde bağlantısı var
- İneceğim durak alarmı: hat ya da durak sayfasından durak seçiliyor, durağa yaklaşınca telefon çalıyor ve titriyor. Konum yalnızca alarm açıkken kullanılıyor
- iPhone'da kilit ekranında otobüs takibi (Live Activity)

### Değişenler

- Durak, hat ve diğer sayfalar açıldığı sekmenin içinde açılıyor, alt menü her sayfada görünüyor
- Sayfalar telefonun alttaki gezinme tuşlarının altında kalmıyor

### Düzeltilenler

- Sayfanın içindeki haritalarda (durak, gezi rehberi, vapur ve raylı sistem hatları) parmak haritadayken sayfa kaymıyor, iki parmakla yakınlaştırma ve uzaklaştırma haritaya gidiyor
- Takip edilen araç varken haritayı elle yakınlaştırıp uzaklaştırınca harita her yenilemede araca geri dönmüyor. Araca tekrar dokununca takip yeniden başlıyor
- Durak haritası yeni araç geldikçe yeniden sığdırılmıyor, kullanıcının baktığı yer korunuyor

## 1.0.4 (15 Aralık 2026, Android)

### Değişenler

- Durak sayfasında yaklaşan otobüse dokununca harita o otobüse ve durağa yakınlaşıyor, araç hareket ettikçe takip ediyor. Hat sayfasına alttaki "Hattı gör" ile geçiliyor
- Hat sayfası bir duraktan açıldığında bütün güzergah yerine seçilen otobüs gösteriliyor, "Tüm güzergah" düğmesiyle güzergahın tamamına dönülüyor
- Haritaya dokunulan araç öne çıkıyor ve harita onu takip ediyor
- Durak, hat, gezi rehberi ve otopark haritalarında "Konumum" düğmesi. Durakta konumla durak birlikte gösteriliyor

## 1.0.3 (13 Aralık 2026)

### Eklenenler

- İngilizce dil desteği. Uygulama telefonun dilini algılıyor, Profil sayfasından ya da ilk açılışta dil değiştirilebiliyor
- Gezi rehberi (İstanbul): bölgelere göre gezilecek yerler, gezi rotaları ve toplu taşımayla nasıl gidileceği. Havalimanı bağlantıları, İstanbulkart ve Boğaz turu bilgisi
- Ana sayfada konuma en yakın durağın canlı varış süreleri
- Durak sayfasında sadece durağa doğru gelen otobüsler haritada görünüyor, durağı geçmiş olanlar gösterilmiyor
- Yaklaşan otobüs listesinde aracın kaç durak önce olduğu yazıyor
- Canlı araçlar haritada beyaz kutulu otobüs işaretiyle gösteriliyor. Rengi aracın gittiği yönün güzergah rengiyle aynı

### Kaldırılanlar

- Durak sayfasındaki "Araç detaylarını göster" düğmesi. İETT'nin bu servisi her sorguda doğrulama kodu istiyor ve çoğu zaman sonuç dönmüyordu

### Düzeltilenler

- Durak haritası bazen hiç yakınlaşmamış, çok uzaktan açılıyordu. Harita artık durağa ve en yakın birkaç araca odaklanıyor
- iOS: alttaki sekme çubuğu bazı ekranlarda şeffaf kalıyor, liste yazıları sekme adlarıyla üst üste biniyordu

## 1.0.2 (8 Aralık 2026)

### Eklenenler

- Durak sayfasında yaklaşan otobüslerin canlı konumu haritada görünüyor. Hat filtresi seçilince sadece o hattın araçları kalıyor. Canlı konum yayınlanan şehirlerde: İstanbul, İzmir, Ankara, Kayseri, Mersin
- Kullanım istatistiğine hangi özelliklerin kullanıldığı eklendi (arama, favori, hatırlatıcı, yol tarifi gibi). Aranan metin, durak kodu ya da favorinin kendisi gönderilmez. Profil ekranından kapatılabilir

### Düzeltilenler

- Android: bazı cihazlarda harita içeren ekranlarda görülen çökme

## 1.0.1 (5 Aralık 2026)

### Eklenenler

- iOS: uygulama App Store'da da yayında
- Duyuru bildirimleri (Firebase Cloud Messaging). Profilden kapatılabilir
- Anonim kullanım istatistiği ve çökme raporu (Firebase Analytics ve Crashlytics). Profilden kapatılabilir, reklam kimliği kullanılmaz

## 1.0.0

### Değişenler

- Mağaza adı ve açıklaması tek şehre bağlı değil: "Açık Durak: Otobüs Nerede?"
- Yeni tasarım: lacivert başlık bandı, tabela yazı tipiyle iri hat plakaları ve dakika rakamları, tek tip ikon seti, çerçevesiz beyaz yüzeyler
- Ana sayfada favori duraklar durak tabelası gibi listeleniyor, ev ve iş kısayolları arama kutusunun altında

### Düzeltilenler

- Vapur seferleri: tarife seçenekleri hep "Yön kalkışlı" görünüyordu, artık kalkış iskelesi ve gün ayrı seçiliyor, bugünün tarifesi otomatik açılıyor
- Bazı vapur hatlarında sefer tablosu okunamıyordu

### Eklenenler

- Şehir seçimi: uygulama ilk açılışta şehri soruyor, profilden ya da ana sayfadaki şehir düğmesinden değiştirilebiliyor. Favoriler, son bakılanlar, ev ve iş adresi her şehir için ayrı tutuluyor
- İzmir: ESHOT otobüsleri (varış süreleri, canlı araç konumu, güzergah, saatler, duyurular), metro ve tramvay sefer sıklığı, İZBAN kalkış saatleri, İzdeniz vapur seferleri, taksi durakları
- Ankara, Kayseri, Manisa ve Mersin: otobüs hatları, durak varış süreleri, hat durakları ve sefer saatleri. Manisa dışında canlı araç konumu da var
- Bir veri seçili şehirde yayınlanmıyorsa ilgili menü kapalı görünüyor ve nedenini yazıyor
- Otobüs: hat ve durak arama, duraktaki yaklaşan otobüsler, canlı araç konumları, sefer saatleri, araç özellikleri
- Raylı sistemler: Metro İstanbul hatları, istasyonlar, sonraki seferler, hat durumu
- Vapur: Şehir Hatları tarifeleri ve iptal seferler
- Yakınımda: duraklar, istasyonlar, iskeleler, İSPARK ve taksi durakları
- Profil, ana sayfa panosu, favoriler, hatırlatıcılar, yedekleme
- Tema, yenileme sıklığı ve erişilebilirlik ayarları
- Otobüs, tramvay ve vapuru bir arada gösteren yeni uygulama simgesi
- Simgeyle uyumlu, koyu modda lacivert zeminli ve göz yormayan renk paleti
- Zorunlu güncelleme: Play'de yeni sürüm varsa uygulama açılışta güncellenmeden kullanılamıyor
- Birkaç gün kullanımdan sonra mağaza puanlama penceresi, profilde "Uygulamayı puanla" bağlantısı
- Ana sayfa ve raylı sistemler ekranı ayrı bölümlere ayrıldı: renkli başlıklar, her bölüm kendi kartında
- Yakınımda: sekme ilk açıldığında konum izni soruluyor, harita konuma ortalanıyor; konum alınamazsa neden Taksim gösterildiği yazıyor
- Yakınımda: seçili filtreler artık dolu renk ve onay işaretiyle belli oluyor
- Vapur hattı sayfasında iskeleleri ve güzergahı gösteren harita
