// Gezi rehberi: bölgeler, gezilecek yerler, gezi rotaları ve toplu taşımayla nasıl gidileceği.
// Metinler iki dilli yazılır. Sefer ve durak bilgisi değişebileceği için yolculuk adımlarında
// sabit saat verilmez, süreler yaklaşıktır.
import type { CityId } from '@/constants/cities';
import type { Text } from '@/i18n';

export type Mode = 'walk' | 'tram' | 'metro' | 'funicular' | 'ferry' | 'bus' | 'marmaray' | 'cable';

/** line: hat kodu. Otobüs hatlarında dokununca hat sayfası açılır. */
export type Step = { mode: Mode; line?: string; text: Text };

export type GuidePlace = { id: string; name: Text; desc: Text; lat: number; lng: number; time?: Text };

export type Trip = { from: Text; steps: Step[]; minutes?: number };

export type GuideRoute = { id: string; title: Text; duration: Text; places: string[]; steps: Step[] };

export type GuideArea = {
  id: string;
  title: Text;
  sub: Text;
  color: string;
  places: GuidePlace[];
  /** Bölgeye şehrin bilinen noktalarından nasıl gidilir */
  getThere: Trip[];
  routes: GuideRoute[];
  tips?: Text[];
};

/** Rehberin sonundaki genel bilgi kartları (kart, havalimanı vb.). */
export type GuideInfo = { id: string; title: Text; sub: Text; color: string; icon: 'card' | 'flight' | 'ferry'; items: { title: Text; body: Text; steps?: Step[] }[] };

export type Guide = { areas: GuideArea[]; info: GuideInfo[] };

const istanbul: Guide = {
  areas: [
    {
      id: 'tarihi-yarimada',
      title: { tr: 'Tarihi Yarımada', en: 'Historic Peninsula' },
      sub: { tr: 'Sultanahmet, Ayasofya, Topkapı, çarşılar', en: 'Sultanahmet, Hagia Sophia, Topkapı, bazaars' },
      color: '#B23A2E',
      places: [
        { id: 'ayasofya', name: { tr: 'Ayasofya', en: 'Hagia Sophia' }, desc: { tr: '1500 yıllık yapı, bugün cami. Namaz saatlerinde ziyaret kısa süre kapanır.', en: 'A 1,500 year old building, now a mosque. Closed to visitors briefly during prayer times.' }, lat: 41.0086, lng: 28.9802, time: { tr: '45 dk', en: '45 min' } },
        { id: 'sultanahmet', name: { tr: 'Sultanahmet Camii', en: 'Blue Mosque' }, desc: { tr: 'Altı minareli cami, Ayasofya ile karşı karşıya. Giriş ücretsiz.', en: 'The six-minaret mosque facing Hagia Sophia. Free entry.' }, lat: 41.0054, lng: 28.9768, time: { tr: '30 dk', en: '30 min' } },
        { id: 'yerebatan', name: { tr: 'Yerebatan Sarnıcı', en: 'Basilica Cistern' }, desc: { tr: 'Bizans döneminden yeraltı su deposu. Sıra olabilir, sabah erken git.', en: 'Byzantine underground cistern. Queues can be long, go early.' }, lat: 41.0084, lng: 28.9779, time: { tr: '40 dk', en: '40 min' } },
        { id: 'topkapi', name: { tr: 'Topkapı Sarayı', en: 'Topkapı Palace' }, desc: { tr: 'Osmanlı sarayı ve müzesi. Salı günleri kapalı.', en: 'Ottoman palace and museum. Closed on Tuesdays.' }, lat: 41.0115, lng: 28.9834, time: { tr: '2-3 saat', en: '2-3 hours' } },
        { id: 'kapalicarsi', name: { tr: 'Kapalıçarşı', en: 'Grand Bazaar' }, desc: { tr: 'Dünyanın en eski kapalı çarşılarından. Pazar günleri kapalı.', en: 'One of the oldest covered markets in the world. Closed on Sundays.' }, lat: 41.0107, lng: 28.9681, time: { tr: '1-2 saat', en: '1-2 hours' } },
        { id: 'suleymaniye', name: { tr: 'Süleymaniye Camii', en: 'Süleymaniye Mosque' }, desc: { tr: 'Mimar Sinan eseri. Arka bahçesinden Haliç manzarası.', en: 'Built by Mimar Sinan. Golden Horn view from the back garden.' }, lat: 41.0162, lng: 28.9639, time: { tr: '40 dk', en: '40 min' } },
        { id: 'misir', name: { tr: 'Mısır Çarşısı', en: 'Spice Bazaar' }, desc: { tr: 'Baharat, lokum ve kuruyemiş. Eminönü iskelesinin hemen yanında.', en: 'Spices, Turkish delight and nuts. Right next to Eminönü pier.' }, lat: 41.0166, lng: 28.9706, time: { tr: '45 dk', en: '45 min' } },
      ],
      getThere: [
        {
          from: { tr: 'Taksim\'den', en: 'From Taksim' },
          minutes: 30,
          steps: [
            { mode: 'funicular', line: 'F1', text: { tr: 'Taksim\'den F1 füniküleri ile Kabataş\'a in', en: 'Take the F1 funicular from Taksim down to Kabataş' } },
            { mode: 'tram', line: 'T1', text: { tr: 'Kabataş\'tan T1 tramvayına bin, Sultanahmet durağında in', en: 'Take the T1 tram from Kabataş and get off at Sultanahmet' } },
          ],
        },
        {
          from: { tr: 'Kadıköy\'den', en: 'From Kadıköy' },
          minutes: 35,
          steps: [
            { mode: 'ferry', text: { tr: 'Kadıköy iskelesinden Eminönü vapuruna bin (yaklaşık 20 dk)', en: 'Take the ferry from Kadıköy pier to Eminönü (about 20 min)' } },
            { mode: 'tram', line: 'T1', text: { tr: 'Eminönü\'nden T1 tramvayıyla üç durak, Sultanahmet\'te in', en: 'From Eminönü take the T1 tram three stops to Sultanahmet' } },
          ],
        },
        {
          from: { tr: 'Anadolu yakasından Marmaray ile', en: 'From the Asian side by Marmaray' },
          minutes: 30,
          steps: [
            { mode: 'marmaray', text: { tr: 'Marmaray ile Sirkeci istasyonunda in', en: 'Take Marmaray and get off at Sirkeci' } },
            { mode: 'walk', text: { tr: 'Sirkeci\'den Sultanahmet\'e 10-15 dk yürü ya da T1 ile iki durak git', en: 'Walk 10-15 min from Sirkeci to Sultanahmet or take the T1 tram two stops' } },
          ],
        },
      ],
      routes: [
        {
          id: 'sultanahmet-klasikleri',
          title: { tr: 'Sultanahmet klasikleri', en: 'Sultanahmet classics' },
          duration: { tr: 'Yarım gün, hepsi yürüme mesafesinde', en: 'Half a day, all within walking distance' },
          places: ['yerebatan', 'ayasofya', 'sultanahmet', 'topkapi'],
          steps: [
            { mode: 'tram', line: 'T1', text: { tr: 'T1 tramvayıyla Sultanahmet durağında in', en: 'Get off the T1 tram at Sultanahmet' } },
            { mode: 'walk', text: { tr: 'Yerebatan Sarnıcı durağın karşısında. Sabah ilk iş buraya git, sıra kısa olur', en: 'The Basilica Cistern is across the stop. Go there first in the morning when queues are short' } },
            { mode: 'walk', text: { tr: 'Ayasofya ve Sultanahmet Camii aynı meydanda, aralarında 3 dk yürüme', en: 'Hagia Sophia and the Blue Mosque share the same square, 3 min apart' } },
            { mode: 'walk', text: { tr: 'Ayasofya\'nın arkasından Topkapı Sarayı kapısına 5 dk yürü', en: 'Walk 5 min from behind Hagia Sophia to the Topkapı Palace gate' } },
            { mode: 'tram', line: 'T1', text: { tr: 'Dönüşte Gülhane parkından geçip Gülhane durağından T1\'e bin', en: 'On the way back walk through Gülhane Park and take the T1 from Gülhane stop' } },
          ],
        },
        {
          id: 'carsilar',
          title: { tr: 'Çarşılar ve Süleymaniye', en: 'Bazaars and Süleymaniye' },
          duration: { tr: '3-4 saat, çoğu yokuş aşağı yürüyüş', en: '3-4 hours, mostly downhill walking' },
          places: ['kapalicarsi', 'suleymaniye', 'misir'],
          steps: [
            { mode: 'tram', line: 'T1', text: { tr: 'T1 tramvayıyla Beyazıt-Kapalıçarşı durağında in', en: 'Get off the T1 tram at Beyazıt-Kapalıçarşı' } },
            { mode: 'walk', text: { tr: 'Kapalıçarşı\'yı gez, Beyazıt kapısından çık', en: 'Explore the Grand Bazaar and exit from the Beyazıt gate' } },
            { mode: 'walk', text: { tr: 'İstanbul Üniversitesi\'nin yanından Süleymaniye Camii\'ne 10 dk yürü', en: 'Walk 10 min past Istanbul University to the Süleymaniye Mosque' } },
            { mode: 'walk', text: { tr: 'Esnaf sokaklarından yokuş aşağı Mısır Çarşısı\'na in (15 dk)', en: 'Walk downhill through the shopping streets to the Spice Bazaar (15 min)' } },
            { mode: 'ferry', text: { tr: 'Eminönü iskelesinden vapurla Kadıköy ya da Üsküdar\'a geç', en: 'Take a ferry from Eminönü pier to Kadıköy or Üsküdar' } },
          ],
        },
      ],
      tips: [
        { tr: 'Camilere girerken omuz ve dizler kapalı olmalı, kadınlar başını örter. Girişte örtü verilir.', en: 'Cover shoulders and knees in mosques, women cover their hair. Scarves are provided at the entrance.' },
        { tr: 'Cuma öğle namazı saatinde camiler ziyarete kapalıdır.', en: 'Mosques are closed to visitors during Friday noon prayer.' },
      ],
    },
    {
      id: 'beyoglu',
      title: { tr: 'Beyoğlu ve Galata', en: 'Beyoğlu and Galata' },
      sub: { tr: 'Taksim, İstiklal Caddesi, Galata Kulesi, Karaköy', en: 'Taksim, İstiklal Avenue, Galata Tower, Karaköy' },
      color: '#7B3FA0',
      places: [
        { id: 'taksim', name: { tr: 'Taksim Meydanı', en: 'Taksim Square' }, desc: { tr: 'Şehrin merkezi, İstiklal Caddesi buradan başlar.', en: 'The city centre, where İstiklal Avenue starts.' }, lat: 41.0369, lng: 28.985 },
        { id: 'istiklal', name: { tr: 'İstiklal Caddesi', en: 'İstiklal Avenue' }, desc: { tr: '1,4 km yaya caddesi. Nostaljik tramvay Taksim ile Tünel arasında çalışır.', en: 'A 1.4 km pedestrian street. The nostalgic tram runs between Taksim and Tünel.' }, lat: 41.0335, lng: 28.9779, time: { tr: '1 saat', en: '1 hour' } },
        { id: 'pera', name: { tr: 'Pera Müzesi', en: 'Pera Museum' }, desc: { tr: 'Kaplumbağa Terbiyecisi tablosuyla bilinen müze. Pazartesi kapalı.', en: 'Home of the Tortoise Trainer painting. Closed on Mondays.' }, lat: 41.0319, lng: 28.9751, time: { tr: '1 saat', en: '1 hour' } },
        { id: 'galata', name: { tr: 'Galata Kulesi', en: 'Galata Tower' }, desc: { tr: 'Tepesinden Haliç ve Tarihi Yarımada manzarası. Akşamüstü sıra uzar.', en: 'Views over the Golden Horn and the old city. Queues get long in the late afternoon.' }, lat: 41.0256, lng: 28.9742, time: { tr: '45 dk', en: '45 min' } },
        { id: 'karakoy', name: { tr: 'Karaköy', en: 'Karaköy' }, desc: { tr: 'Kafeler, sanat galerileri ve iskele. İstanbul Modern de burada.', en: 'Cafés, galleries and a ferry pier. Istanbul Modern is here too.' }, lat: 41.0227, lng: 28.977 },
      ],
      getThere: [
        {
          from: { tr: 'Sultanahmet\'ten', en: 'From Sultanahmet' },
          minutes: 25,
          steps: [
            { mode: 'tram', line: 'T1', text: { tr: 'T1 tramvayıyla Kabataş yönüne bin, Kabataş\'ta in', en: 'Take the T1 tram towards Kabataş and get off at the last stop' } },
            { mode: 'funicular', line: 'F1', text: { tr: 'F1 füniküleri ile Taksim\'e çık (2 dk)', en: 'Take the F1 funicular up to Taksim (2 min)' } },
          ],
        },
        {
          from: { tr: 'Havalimanından ya da Şişli\'den', en: 'From the airport or Şişli' },
          steps: [{ mode: 'metro', line: 'M2', text: { tr: 'M2 metrosuyla Taksim ya da Şişhane istasyonunda in. Şişhane, Galata Kulesi\'ne en yakın istasyon', en: 'Take the M2 metro to Taksim or Şişhane. Şişhane is the closest station to Galata Tower' } }],
        },
        {
          from: { tr: 'Kadıköy\'den', en: 'From Kadıköy' },
          minutes: 25,
          steps: [{ mode: 'ferry', text: { tr: 'Kadıköy\'den Karaköy vapuruna bin (yaklaşık 20 dk)', en: 'Take the ferry from Kadıköy to Karaköy (about 20 min)' } }],
        },
      ],
      routes: [
        {
          id: 'taksimden-karakoye',
          title: { tr: 'Taksim\'den Karaköy\'e yürüyüş', en: 'Taksim to Karaköy on foot' },
          duration: { tr: '2-3 saat, hep yokuş aşağı', en: '2-3 hours, all downhill' },
          places: ['taksim', 'istiklal', 'pera', 'galata', 'karakoy'],
          steps: [
            { mode: 'metro', line: 'M2', text: { tr: 'M2 ile Taksim\'de in ya da Kabataş\'tan F1 füniküleri ile çık', en: 'Get off the M2 at Taksim or ride the F1 funicular up from Kabataş' } },
            { mode: 'walk', text: { tr: 'İstiklal Caddesi boyunca Tünel\'e yürü. Yorulursan nostaljik tramvaya bin', en: 'Walk down İstiklal Avenue to Tünel. Hop on the nostalgic tram if you get tired' } },
            { mode: 'walk', text: { tr: 'Galatasaray Lisesi\'nden sonra sağa dönüp Pera Müzesi\'ne uğra', en: 'Turn right after Galatasaray High School to visit the Pera Museum' } },
            { mode: 'walk', text: { tr: 'Tünel meydanından Galip Dede Caddesi\'yle Galata Kulesi\'ne in (5 dk)', en: 'From Tünel square walk down Galip Dede Street to Galata Tower (5 min)' } },
            { mode: 'walk', text: { tr: 'Kuleden Karaköy\'e merdivenli sokaklardan 10 dk', en: 'From the tower it is 10 min down stepped streets to Karaköy' } },
            { mode: 'ferry', text: { tr: 'Karaköy iskelesinden vapurla Kadıköy\'e geçip günü Anadolu yakasında bitir', en: 'End the day with a ferry from Karaköy to Kadıköy on the Asian side' } },
          ],
        },
      ],
      tips: [{ tr: 'Karaköy ile Beyoğlu arasında 1875\'ten beri çalışan Tünel (F2) var. Yokuş çıkmak istemezsen kullan.', en: 'The historic Tünel funicular (F2) has linked Karaköy and Beyoğlu since 1875. Use it to skip the climb.' }],
    },
    {
      id: 'bogaz',
      title: { tr: 'Boğaz kıyısı', en: 'Bosphorus shore' },
      sub: { tr: 'Dolmabahçe, Ortaköy, Bebek, Rumeli Hisarı', en: 'Dolmabahçe, Ortaköy, Bebek, Rumeli Fortress' },
      color: '#0F7DB8',
      places: [
        { id: 'dolmabahce', name: { tr: 'Dolmabahçe Sarayı', en: 'Dolmabahçe Palace' }, desc: { tr: '19. yüzyıl sarayı. Pazartesi kapalı, giriş saatli olabilir.', en: '19th century palace. Closed on Mondays, entry may be timed.' }, lat: 41.0391, lng: 29.0004, time: { tr: '1,5 saat', en: '1.5 hours' } },
        { id: 'ortakoy', name: { tr: 'Ortaköy', en: 'Ortaköy' }, desc: { tr: 'Köprü manzaralı cami ve kumpir tezgahları.', en: 'The mosque under the bridge and kumpir stalls.' }, lat: 41.0473, lng: 29.027 },
        { id: 'bebek', name: { tr: 'Bebek', en: 'Bebek' }, desc: { tr: 'Sahil yürüyüşü ve kafeler.', en: 'Seaside walk and cafés.' }, lat: 41.077, lng: 29.0435 },
        { id: 'rumelihisari', name: { tr: 'Rumeli Hisarı', en: 'Rumeli Fortress' }, desc: { tr: '1452\'de yapılan hisar, Boğaz\'ın en dar yerinde.', en: 'Fortress built in 1452 at the narrowest point of the Bosphorus.' }, lat: 41.0847, lng: 29.0563, time: { tr: '1 saat', en: '1 hour' } },
      ],
      getThere: [
        {
          from: { tr: 'Sultanahmet\'ten', en: 'From Sultanahmet' },
          minutes: 25,
          steps: [
            { mode: 'tram', line: 'T1', text: { tr: 'T1 tramvayıyla Kabataş\'a git', en: 'Take the T1 tram to Kabataş' } },
            { mode: 'walk', text: { tr: 'Kabataş\'tan Dolmabahçe Sarayı\'na sahil boyunca 10 dk yürü', en: 'Walk 10 min along the shore from Kabataş to Dolmabahçe Palace' } },
          ],
        },
        {
          from: { tr: 'Anadolu yakasından', en: 'From the Asian side' },
          steps: [{ mode: 'ferry', text: { tr: 'Kadıköy ya da Üsküdar\'dan Beşiktaş vapuruna bin', en: 'Take a ferry from Kadıköy or Üsküdar to Beşiktaş' } }],
        },
      ],
      routes: [
        {
          id: 'saraydan-hisara',
          title: { tr: 'Saraydan hisara sahil boyu', en: 'Palace to fortress along the shore' },
          duration: { tr: 'Tam gün, yürüyüş ve otobüs', en: 'Full day, walking and bus' },
          places: ['dolmabahce', 'ortakoy', 'bebek', 'rumelihisari'],
          steps: [
            { mode: 'tram', line: 'T1', text: { tr: 'T1 ile Kabataş\'ta in, Dolmabahçe Sarayı\'na yürü', en: 'Get off the T1 at Kabataş and walk to Dolmabahçe Palace' } },
            { mode: 'walk', text: { tr: 'Saraydan Beşiktaş\'a 10 dk yürü', en: 'Walk 10 min from the palace to Beşiktaş' } },
            { mode: 'bus', line: '22', text: { tr: 'Beşiktaş\'tan sahil yolundan giden otobüsle Ortaköy\'de in. 22 ve 25E bu yoldan geçer', en: 'From Beşiktaş take a bus along the coast road to Ortaköy. Lines 22 and 25E go this way' } },
            { mode: 'bus', line: '25E', text: { tr: 'Ortaköy\'den aynı yönde devam edip Bebek\'te in, sahilde Rumeli Hisarı\'na 15 dk yürü', en: 'Continue the same way to Bebek and walk 15 min along the shore to Rumeli Fortress' } },
            { mode: 'ferry', text: { tr: 'Dönüşte Bebek ya da Rumeli Hisarı iskelesinden vapur varsa tercih et, sefer saatlerine Vapur sekmesinden bak', en: 'On the way back take a ferry from Bebek or Rumeli Hisarı pier if one runs, check the Ferry tab for times' } },
          ],
        },
      ],
    },
    {
      id: 'anadolu',
      title: { tr: 'Anadolu yakası', en: 'Asian side' },
      sub: { tr: 'Kadıköy, Moda, Üsküdar, Kız Kulesi', en: 'Kadıköy, Moda, Üsküdar, Maiden\'s Tower' },
      color: '#1E8E3E',
      places: [
        { id: 'kadikoy', name: { tr: 'Kadıköy Çarşısı', en: 'Kadıköy Market' }, desc: { tr: 'Balıkçılar, meyhaneler ve kafeler. İskelenin hemen karşısında.', en: 'Fishmongers, taverns and cafés right across from the pier.' }, lat: 40.9905, lng: 29.0265, time: { tr: '1-2 saat', en: '1-2 hours' } },
        { id: 'moda', name: { tr: 'Moda sahili', en: 'Moda seafront' }, desc: { tr: 'Gün batımı için şehrin en güzel yerlerinden.', en: 'One of the best sunset spots in the city.' }, lat: 40.981, lng: 29.026 },
        { id: 'uskudar', name: { tr: 'Üsküdar', en: 'Üsküdar' }, desc: { tr: 'Tarihi camiler ve sahil.', en: 'Historic mosques and the waterfront.' }, lat: 41.0262, lng: 29.015 },
        { id: 'kizkulesi', name: { tr: 'Kız Kulesi', en: 'Maiden\'s Tower' }, desc: { tr: 'Salacak sahilinden en iyi görünür. Kuleye tekneyle gidilir.', en: 'Best seen from Salacak shore. Boats take you to the tower.' }, lat: 41.0211, lng: 29.0041 },
        { id: 'camlica', name: { tr: 'Çamlıca Tepesi', en: 'Çamlıca Hill' }, desc: { tr: 'Şehrin iki yakasını birden gören tepe ve Çamlıca Camii.', en: 'Hilltop with views of both sides of the city and Çamlıca Mosque.' }, lat: 41.0275, lng: 29.0686 },
      ],
      getThere: [
        {
          from: { tr: 'Eminönü ya da Karaköy\'den', en: 'From Eminönü or Karaköy' },
          minutes: 20,
          steps: [{ mode: 'ferry', text: { tr: 'Kadıköy ya da Üsküdar vapuruna bin. Martılara simit atmayı unutma', en: 'Take a ferry to Kadıköy or Üsküdar. Feeding the seagulls simit is tradition' } }],
        },
        {
          from: { tr: 'Sirkeci ya da Yenikapı\'dan', en: 'From Sirkeci or Yenikapı' },
          minutes: 10,
          steps: [{ mode: 'marmaray', text: { tr: 'Marmaray ile denizin altından geçip Üsküdar\'da in', en: 'Take Marmaray under the sea and get off at Üsküdar' } }],
        },
        {
          from: { tr: 'Sabiha Gökçen Havalimanı\'ndan', en: 'From Sabiha Gökçen Airport' },
          steps: [{ mode: 'metro', line: 'M4', text: { tr: 'M4 metrosuyla son durak Kadıköy\'e git', en: 'Take the M4 metro to its last stop, Kadıköy' } }],
        },
      ],
      routes: [
        {
          id: 'kadikoy-moda',
          title: { tr: 'Kadıköy ve Moda', en: 'Kadıköy and Moda' },
          duration: { tr: 'Yarım gün, akşamüstü en güzeli', en: 'Half a day, best in the late afternoon' },
          places: ['kadikoy', 'moda'],
          steps: [
            { mode: 'ferry', text: { tr: 'Eminönü ya da Karaköy\'den vapurla Kadıköy\'e geç', en: 'Ferry from Eminönü or Karaköy to Kadıköy' } },
            { mode: 'walk', text: { tr: 'İskelenin karşısındaki çarşı sokaklarında dolaş', en: 'Wander the market streets across from the pier' } },
            { mode: 'walk', text: { tr: 'Moda Caddesi\'nden sahile 15 dk yürü, gün batımını izle', en: 'Walk 15 min down Moda Street to the seafront for the sunset' } },
          ],
        },
        {
          id: 'uskudar-camlica',
          title: { tr: 'Üsküdar, Kız Kulesi ve Çamlıca', en: 'Üsküdar, Maiden\'s Tower and Çamlıca' },
          duration: { tr: 'Yarım gün', en: 'Half a day' },
          places: ['uskudar', 'kizkulesi', 'camlica'],
          steps: [
            { mode: 'marmaray', text: { tr: 'Marmaray ya da vapurla Üsküdar\'a gel', en: 'Arrive in Üsküdar by Marmaray or ferry' } },
            { mode: 'walk', text: { tr: 'Sahilden Salacak\'a 15 dk yürü, Kız Kulesi karşında', en: 'Walk 15 min along the shore to Salacak, facing the Maiden\'s Tower' } },
            { mode: 'metro', line: 'M5', text: { tr: 'Üsküdar\'a dönüp M5 metrosuyla Kısıklı\'da in', en: 'Back in Üsküdar take the M5 metro to Kısıklı' } },
            { mode: 'walk', text: { tr: 'Kısıklı\'dan Çamlıca Tepesi\'ne 15-20 dk yokuş yukarı yürü', en: 'Walk 15-20 min uphill from Kısıklı to Çamlıca Hill' } },
          ],
        },
      ],
      tips: [{ tr: 'Kadıköy ile Üsküdar arasında M4 ve Marmaray\'ı Ayrılık Çeşmesi istasyonunda aktarma yaparak kullanabilirsin.', en: 'Between Kadıköy and Üsküdar you can take the M4 and change to Marmaray at Ayrılık Çeşmesi.' }],
    },
    {
      id: 'halic',
      title: { tr: 'Haliç, Balat ve Eyüp', en: 'Golden Horn, Balat and Eyüp' },
      sub: { tr: 'Renkli evler, Eyüp Sultan, Pierre Loti teleferiği', en: 'Colourful houses, Eyüp Sultan, Pierre Loti cable car' },
      color: '#C77700',
      places: [
        { id: 'fener', name: { tr: 'Fener', en: 'Fener' }, desc: { tr: 'Rum Patrikhanesi ve kırmızı tuğlalı Fener Rum Lisesi.', en: 'The Greek Orthodox Patriarchate and the red-brick Phanar Greek School.' }, lat: 41.029, lng: 28.952 },
        { id: 'balat', name: { tr: 'Balat', en: 'Balat' }, desc: { tr: 'Renkli evleri ve antikacılarıyla fotoğraf sokakları.', en: 'Photogenic streets with colourful houses and antique shops.' }, lat: 41.03, lng: 28.948, time: { tr: '1-2 saat', en: '1-2 hours' } },
        { id: 'eyup', name: { tr: 'Eyüp Sultan Camii', en: 'Eyüp Sultan Mosque' }, desc: { tr: 'Şehrin en çok ziyaret edilen camilerinden.', en: 'One of the most visited mosques in the city.' }, lat: 41.0479, lng: 28.9339 },
        { id: 'pierreloti', name: { tr: 'Pierre Loti Tepesi', en: 'Pierre Loti Hill' }, desc: { tr: 'Haliç manzaralı kahve. Teleferikle çıkılır.', en: 'Café with a Golden Horn view, reached by cable car.' }, lat: 41.0532, lng: 28.9339 },
      ],
      getThere: [
        {
          from: { tr: 'Eminönü\'nden', en: 'From Eminönü' },
          minutes: 20,
          steps: [{ mode: 'tram', line: 'T5', text: { tr: 'T5 tramvayıyla Haliç kıyısından Fener ya da Balat\'ta in', en: 'Take the T5 tram along the Golden Horn to Fener or Balat' } }],
        },
        {
          from: { tr: 'Karaköy ya da Üsküdar\'dan', en: 'From Karaköy or Üsküdar' },
          steps: [{ mode: 'ferry', text: { tr: 'Haliç vapuru Fener, Balat ve Eyüp iskelelerine uğrar', en: 'The Golden Horn ferry stops at Fener, Balat and Eyüp' } }],
        },
      ],
      routes: [
        {
          id: 'balat-eyup',
          title: { tr: 'Balat\'tan Pierre Loti\'ye', en: 'Balat to Pierre Loti' },
          duration: { tr: 'Yarım gün', en: 'Half a day' },
          places: ['fener', 'balat', 'eyup', 'pierreloti'],
          steps: [
            { mode: 'tram', line: 'T5', text: { tr: 'T5 ile Fener\'de in, Patrikhane\'yi gör', en: 'Get off the T5 at Fener and see the Patriarchate' } },
            { mode: 'walk', text: { tr: 'Fener\'den Balat\'a renkli sokaklardan 10 dk yürü', en: 'Walk 10 min through the colourful streets from Fener to Balat' } },
            { mode: 'tram', line: 'T5', text: { tr: 'Balat\'tan T5 ile Eyüp yönüne devam et ya da Haliç vapuruna bin', en: 'From Balat continue to Eyüp on the T5 or take the Golden Horn ferry' } },
            { mode: 'cable', line: 'TF2', text: { tr: 'Eyüp Sultan Camii\'nden sonra TF2 teleferiğiyle Pierre Loti\'ye çık', en: 'After Eyüp Sultan Mosque take the TF2 cable car up to Pierre Loti' } },
          ],
        },
      ],
    },
    {
      id: 'adalar',
      title: { tr: 'Adalar', en: 'Princes\' Islands' },
      sub: { tr: 'Büyükada ve Heybeliada, araba yok', en: 'Büyükada and Heybeliada, car free' },
      color: '#0B5CAD',
      places: [
        { id: 'buyukada', name: { tr: 'Büyükada', en: 'Büyükada' }, desc: { tr: 'Köşkler, çam ormanı ve Aya Yorgi tepesi. Adada elektrikli araç ve bisiklet var.', en: 'Mansions, pine forest and Aya Yorgi hill. Get around by electric vehicle or bike.' }, lat: 40.876, lng: 29.129, time: { tr: 'Tam gün', en: 'Full day' } },
        { id: 'heybeliada', name: { tr: 'Heybeliada', en: 'Heybeliada' }, desc: { tr: 'Daha sakin, yürüyüş için uygun.', en: 'Quieter and good for walking.' }, lat: 40.8775, lng: 29.1, time: { tr: 'Yarım gün', en: 'Half a day' } },
      ],
      getThere: [
        {
          from: { tr: 'Avrupa yakasından', en: 'From the European side' },
          minutes: 90,
          steps: [{ mode: 'ferry', text: { tr: 'Kabataş iskelesinden Adalar vapuruna bin. Büyükada yaklaşık 1,5 saat', en: 'Take the Islands ferry from Kabataş. Büyükada is about 1.5 hours' } }],
        },
        {
          from: { tr: 'Anadolu yakasından', en: 'From the Asian side' },
          minutes: 40,
          steps: [
            { mode: 'marmaray', text: { tr: 'Marmaray ile Bostancı\'ya git', en: 'Take Marmaray to Bostancı' } },
            { mode: 'ferry', text: { tr: 'Bostancı iskelesinden Adalar vapuru ya da motoruyla geç', en: 'Cross by ferry or boat from Bostancı pier' } },
          ],
        },
      ],
      routes: [
        {
          id: 'iki-ada',
          title: { tr: 'İki ada bir günde', en: 'Two islands in a day' },
          duration: { tr: 'Tam gün', en: 'Full day' },
          places: ['heybeliada', 'buyukada'],
          steps: [
            { mode: 'ferry', text: { tr: 'Sabah Kabataş\'tan Adalar vapuruyla Heybeliada\'da in', en: 'Take the morning Islands ferry from Kabataş and get off at Heybeliada' } },
            { mode: 'walk', text: { tr: 'Heybeliada\'yı yürüyerek gez, öğleden sonra aynı hattın vapuruyla Büyükada\'ya geç', en: 'Explore Heybeliada on foot, then take a later ferry on the same line to Büyükada' } },
            { mode: 'walk', text: { tr: 'Büyükada\'da bisiklet kirala ya da elektrikli araçla tur at', en: 'Rent a bike or take an electric vehicle tour in Büyükada' } },
            { mode: 'ferry', text: { tr: 'Son dönüş seferini kaçırmamak için Vapur sekmesinden saatlere bak', en: 'Check the Ferry tab so you don\'t miss the last ferry back' } },
          ],
        },
      ],
    },
  ],
  info: [
    {
      id: 'havalimani',
      title: { tr: 'Havalimanı bağlantıları', en: 'Airport connections' },
      sub: { tr: 'İstanbul Havalimanı ve Sabiha Gökçen', en: 'Istanbul Airport and Sabiha Gökçen' },
      color: '#455A64',
      icon: 'flight',
      items: [
        {
          title: { tr: 'İstanbul Havalimanı (IST)', en: 'Istanbul Airport (IST)' },
          body: { tr: 'Metro en hızlı yol. Havaist otobüsleri de Taksim, Sultanahmet ve Kadıköy gibi merkezlere gider.', en: 'The metro is the fastest way. Havaist buses also go to central areas like Taksim, Sultanahmet and Kadıköy.' },
          steps: [
            { mode: 'metro', line: 'M11', text: { tr: 'M11 metrosuyla Gayrettepe\'ye git (yaklaşık 35 dk)', en: 'Take the M11 metro to Gayrettepe (about 35 min)' } },
            { mode: 'metro', line: 'M2', text: { tr: 'Gayrettepe\'de M2\'ye aktarma yap: Taksim 3, Şişhane 4 durak', en: 'Change to the M2 at Gayrettepe: Taksim is 3 stops, Şişhane 4' } },
          ],
        },
        {
          title: { tr: 'Sabiha Gökçen Havalimanı (SAW)', en: 'Sabiha Gökçen Airport (SAW)' },
          body: { tr: 'M4 metrosu terminalden Kadıköy\'e gider. Avrupa yakasına Kadıköy\'den vapurla geçebilirsin.', en: 'The M4 metro runs from the terminal to Kadıköy. From Kadıköy take a ferry to the European side.' },
          steps: [
            { mode: 'metro', line: 'M4', text: { tr: 'M4 metrosuyla Kadıköy\'e git', en: 'Take the M4 metro to Kadıköy' } },
            { mode: 'marmaray', text: { tr: 'Sultanahmet için Ayrılık Çeşmesi\'nde Marmaray\'a aktarma yapıp Sirkeci\'de in', en: 'For Sultanahmet change to Marmaray at Ayrılık Çeşmesi and get off at Sirkeci' } },
          ],
        },
      ],
    },
    {
      id: 'istanbulkart',
      title: { tr: 'İstanbulkart rehberi', en: 'Istanbulkart guide' },
      sub: { tr: 'Nereden alınır, nasıl kullanılır', en: 'Where to buy it, how to use it' },
      color: '#E58A00',
      icon: 'card',
      items: [
        { title: { tr: 'Nereden alınır', en: 'Where to buy' }, body: { tr: 'Metro ve tramvay istasyonlarındaki Biletmatik makinelerinden, iskelelerden ve büfelerden alınır. Makineler nakit ve çoğu zaman kart kabul eder.', en: 'From the Biletmatik machines at metro and tram stations, piers and kiosks. Machines take cash and usually cards.' } },
        { title: { tr: 'Tek kart, birden fazla kişi', en: 'One card, several people' }, body: { tr: 'Aynı kartı turnikeye arka arkaya basarak yanındakiler için de kullanabilirsin.', en: 'You can tap the same card again for each person travelling with you.' } },
        { title: { tr: 'Aktarma indirimi', en: 'Transfer discount' }, body: { tr: 'İlk binişten kısa süre sonra yapılan aktarmalarda daha az ücret düşer. Metro, tramvay, otobüs, metrobüs, Marmaray ve vapurda geçerlidir.', en: 'Transfers shortly after your first ride cost less. Valid on metro, tram, bus, metrobus, Marmaray and ferries.' } },
        { title: { tr: 'Bakiye yükleme', en: 'Top up' }, body: { tr: 'Biletmatik makinelerinden ya da İstanbulkart uygulamasından yükleme yapabilirsin. Güncel ücretleri Ücret tarifesi sayfasında görebilirsin.', en: 'Top up at Biletmatik machines or in the Istanbulkart app. See the Fares page for current prices.' } },
      ],
    },
    {
      id: 'bogaz-turu',
      title: { tr: 'Boğaz turu', en: 'Bosphorus cruise' },
      sub: { tr: 'Şehir Hatları vapuruyla Boğaz', en: 'The Bosphorus on a public ferry' },
      color: '#00838F',
      icon: 'ferry',
      items: [
        { title: { tr: 'Uzun Boğaz turu', en: 'Full Bosphorus tour' }, body: { tr: 'Eminönü\'nden kalkar, Boğaz boyunca Anadolu Kavağı\'na kadar gider. Anadolu Kavağı\'nda inip Yoros Kalesi\'ne çıkabilir, sonraki vapurla dönebilirsin. Gidiş dönüş günün büyük kısmını alır.', en: 'Leaves from Eminönü and sails up the Bosphorus to Anadolu Kavağı. Get off to climb to Yoros Castle and catch a later ferry back. The round trip takes most of the day.' } },
        { title: { tr: 'Kısa Boğaz turu', en: 'Short Bosphorus tour' }, body: { tr: 'Yaklaşık iki saatlik kısa tur. Kalkış iskelesi ve saatleri sezona göre değişir.', en: 'A shorter tour of about two hours. Departure pier and times change by season.' } },
        { title: { tr: 'Ucuz alternatif', en: 'Budget option' }, body: { tr: 'İstanbulkart ile Eminönü-Üsküdar ya da Kabataş-Kadıköy vapuruna binmek de kısa bir Boğaz manzarası sunar.', en: 'A regular Istanbulkart ferry like Eminönü-Üsküdar or Kabataş-Kadıköy also gives a short Bosphorus view.' } },
      ],
    },
  ],
};

export const GUIDES: Partial<Record<CityId, Guide>> = { istanbul };
