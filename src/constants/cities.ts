// Desteklenen şehirler ve her şehirde hangi verinin bulunduğu.
// Bir özellik `has` içinde false ise ilgili menü kapalı görünür ve nedenini söyler.

export type CityId = 'istanbul' | 'izmir' | 'ankara' | 'kayseri' | 'manisa' | 'mersin';

export type Feature =
  | 'rail'
  | 'ferry'
  | 'liveBuses'
  | 'nearby' // durak koordinatları: Yakınımda ve haritada duraklar
  | 'vehicleDetail' // durakta araç bazında kapı no, klima vb.
  | 'variants' // hat güzergah varyantları
  | 'railStatus' // raylı sistem aksaklık ve ekipman durumu
  | 'ferryNotices' // iptal edilen vapur seferleri
  | 'busAnnouncements'
  | 'railAnnouncements'
  | 'parking'
  | 'taxi'
  | 'traffic'
  | 'fares';

export type CityLink = { title: string; sub: string; url: string };

export type City = {
  id: CityId;
  name: string;
  /** Konum alınamadığında haritanın açıldığı yer. */
  center: { lat: number; lng: number };
  centerName: string;
  has: Record<Feature, boolean>;
  busOperator: string;
  /** Arama kutusundaki ipucu. */
  searchHint: string;
  railSubtitle: string;
  ferryOperator: string;
  parkingName: string;
  /** "Daha fazla" sekmesinin altındaki kaynak notu. */
  sources: string;
  /** Hızlı erişimde önerilen hatlar. */
  quickLines: { code: string; name: string }[];
  links: CityLink[];
  /** Durak paylaşılırken eklenen adres. */
  stopUrl?: (code: string) => string;
  faresUrl?: { title: string; url: string };
  /** Hat plakası rengi (ör. İstanbul'da metrobüs kırmızı). */
  lineColor: (code: string) => 'red' | 'blue';
};

const ALL: Record<Feature, boolean> = {
  rail: true,
  ferry: true,
  liveBuses: true,
  nearby: true,
  vehicleDetail: true,
  variants: true,
  railStatus: true,
  ferryNotices: true,
  busAnnouncements: true,
  railAnnouncements: true,
  parking: true,
  taxi: true,
  traffic: true,
  fares: true,
};

const NO_EXTRAS: Record<Feature, boolean> = {
  ...ALL,
  rail: false,
  ferry: false,
  liveBuses: false,
  vehicleDetail: false,
  variants: false,
  railStatus: false,
  ferryNotices: false,
  busAnnouncements: false,
  railAnnouncements: false,
  parking: false,
  taxi: false,
  traffic: false,
  fares: false,
};

/** Sadece otobüs verisi olan şehirlerin ortak ayarları. */
const BUS_ONLY = {
  has: NO_EXTRAS,
  searchHint: 'Hat ya da durak ara',
  railSubtitle: '',
  ferryOperator: '',
  parkingName: 'Otopark',
  lineColor: (): 'red' | 'blue' => 'blue',
};

export const CITIES: Record<CityId, City> = {
  istanbul: {
    id: 'istanbul',
    name: 'İstanbul',
    center: { lat: 41.0369, lng: 28.985 },
    centerName: 'Taksim',
    has: ALL,
    busOperator: 'İETT',
    searchHint: 'Hat ya da durak ara',
    railSubtitle: 'Metro, tramvay, füniküler ve teleferik',
    ferryOperator: 'Şehir Hatları',
    parkingName: 'İSPARK',
    sources: 'İETT, Metro İstanbul, Şehir Hatları ve İBB Açık Veri Portalı',
    quickLines: [
      { code: '34', name: 'Metrobüs (Avcılar - Zincirlikuyu)' },
      { code: '34BZ', name: 'Metrobüs (Beylikdüzü - Zincirlikuyu)' },
      { code: '500T', name: 'Tuzla Şifa Mahallesi - 4. Levent Metro' },
    ],
    links: [
      { title: 'Nasıl Giderim?', sub: 'İETT yol tarifi planlayıcı', url: 'https://nasilgiderim.iett.gov.tr/' },
      { title: 'Bulunmuş eşya', sub: 'Araçlarda unutulan eşyalar', url: 'https://www.iett.istanbul/icerik/bulunmus-esya' },
      { title: 'İstanbulkart', sub: 'Bakiye, kart işlemleri', url: 'https://www.istanbulkart.istanbul/' },
      { title: 'Çözüm Merkezi (153)', sub: 'Şikayet ve öneri', url: 'https://cozummerkezi.ibb.istanbul/' },
      { title: 'Havalimanlarına ulaşım', sub: 'İETT bilgi sayfası', url: 'https://www.iett.istanbul/icerik/havalimanlarina-ulasim' },
      { title: 'Gece hatları', sub: 'İETT bilgi sayfası', url: 'https://www.iett.istanbul/icerik/gece-hatlari' },
    ],
    stopUrl: (code) => `https://www.iett.istanbul/StationDetail?dkod=${code}`,
    faresUrl: { title: 'İETT ücret tarifesi', url: 'https://www.iett.istanbul/icerik/IETT-Toplu-Ulasim-ucret-Tarifesi' },
    lineColor: (code) => (code.startsWith('34') ? 'red' : 'blue'),
  },
  izmir: {
    id: 'izmir',
    name: 'İzmir',
    center: { lat: 38.4189, lng: 27.1287 },
    centerName: 'Konak',
    has: {
      ...ALL,
      vehicleDetail: false,
      variants: false,
      railStatus: false,
      ferryNotices: false,
      railAnnouncements: false,
      parking: false,
      traffic: false,
      fares: false,
    },
    busOperator: 'ESHOT',
    searchHint: 'Hat ya da durak ara',
    railSubtitle: 'Metro, tramvay ve İZBAN',
    ferryOperator: 'İzdeniz',
    parkingName: 'Otopark',
    sources: 'ESHOT, İzmir Metro, Tramİzmir, İZBAN, İzdeniz ve İzmir Büyükşehir Belediyesi Açık Veri Portalı',
    quickLines: [
      { code: '470', name: 'Tınaztepe - Lozan Meydanı' },
      { code: '35', name: 'Ballıkuyu - Konak' },
      { code: '5', name: 'Narlıdere - Üçkuyular İskele' },
    ],
    links: [
      { title: 'İzmirim Kart', sub: 'Bakiye, kart işlemleri ve ücretler', url: 'https://www.izmirimkart.com.tr/' },
      { title: 'Ücret tarifesi', sub: 'İzmirim Kart tarife ve ücretlendirme', url: 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme' },
      { title: 'ESHOT', sub: 'Otobüs hatları ve duyurular', url: 'https://www.eshot.gov.tr/' },
      { title: 'İZBAN', sub: 'Banliyö sefer bilgileri', url: 'https://www.izban.com.tr/' },
      { title: 'İzdeniz', sub: 'Vapur ve arabalı vapur seferleri', url: 'https://www.izdeniz.com.tr/' },
      { title: 'Hemşehri İletişim Merkezi', sub: 'Şikayet ve öneri', url: 'https://him.izmir.bel.tr/' },
    ],
    faresUrl: { title: 'İzmirim Kart ücret tarifesi', url: 'https://www.izmirimkart.com.tr/tarife-ve-ucretlendirme' },
    lineColor: () => 'blue',
  },
  ankara: {
    ...BUS_ONLY,
    id: 'ankara',
    name: 'Ankara',
    center: { lat: 39.9208, lng: 32.8541 },
    centerName: 'Kızılay',
    // EGO durak konumlarını yayınlamıyor
    has: { ...BUS_ONLY.has, liveBuses: true, nearby: false },
    busOperator: 'EGO',
    searchHint: 'Hat ya da durak numarası ara',
    sources: 'EGO Genel Müdürlüğü',
    quickLines: [
      { code: '263', name: 'Etlik - Aşağı Eğlence - Bakanlık' },
      { code: '546', name: 'Elvankent - Etimesgut - Bağlıca' },
    ],
    links: [
      { title: 'EGO', sub: 'Hareket saatleri ve duyurular', url: 'https://www.ego.gov.tr/' },
      { title: 'Ankara Büyükşehir Belediyesi', sub: 'Başkent 153, şikayet ve öneri', url: 'https://www.ankara.bel.tr/' },
    ],
  },
  kayseri: {
    ...BUS_ONLY,
    id: 'kayseri',
    name: 'Kayseri',
    center: { lat: 38.7222, lng: 35.4868 },
    centerName: 'Cumhuriyet Meydanı',
    has: { ...BUS_ONLY.has, liveBuses: true, busAnnouncements: true },
    busOperator: 'Kayseri Ulaşım',
    sources: 'Kayseri Büyükşehir Belediyesi akıllı ulaşım servisi',
    quickLines: [
      { code: '508', name: 'Şehir Merkezi - İldem Fatih Beyazşehir' },
      { code: '590', name: 'Şehir Merkezi - Toki Aşağı' },
    ],
    links: [
      { title: 'Kayseri Ulaşım', sub: 'Hatlar, tramvay ve duyurular', url: 'https://www.kayseriulasim.com/' },
      { title: 'Kayseri Büyükşehir Belediyesi', sub: 'Şikayet ve öneri', url: 'https://www.kayseri.bel.tr/' },
    ],
  },
  manisa: {
    ...BUS_ONLY,
    id: 'manisa',
    name: 'Manisa',
    center: { lat: 38.6141, lng: 27.4296 },
    centerName: 'Manisa merkez',
    has: BUS_ONLY.has,
    busOperator: 'MANULAŞ',
    sources: 'MANULAŞ (Manisa Büyükşehir Belediyesi)',
    quickLines: [
      { code: '1', name: 'Terminal - OSB' },
      { code: '2', name: 'Küçük Sanayi - Terminal' },
    ],
    links: [{ title: 'MANULAŞ', sub: 'Hatlar, kart işlemleri ve duyurular', url: 'https://www.manulas.com.tr/' }],
  },
  mersin: {
    ...BUS_ONLY,
    id: 'mersin',
    name: 'Mersin',
    center: { lat: 36.8002, lng: 34.6282 },
    centerName: 'Mersin merkez',
    has: { ...BUS_ONLY.has, liveBuses: true, busAnnouncements: true },
    busOperator: 'Mersin Ulaşım',
    sources: 'Mersin Büyükşehir Belediyesi ulaşım servisi',
    quickLines: [
      { code: '10M', name: 'Çarşı - Tece' },
      { code: '11M', name: 'Kocavilayet - Üniversite - Çarşı - Meşot' },
    ],
    links: [{ title: 'Mersin Ulaşım', sub: 'Hatlar, tarifeler ve duyurular', url: 'https://ulasim.mersin.bel.tr/' }],
  },
};

export const CITY_LIST: City[] = [CITIES.istanbul, CITIES.ankara, CITIES.izmir, CITIES.kayseri, CITIES.manisa, CITIES.mersin];

export const DEFAULT_CITY: CityId = 'istanbul';

/** Bir özellik o şehirde yokken gösterilen kısa açıklama. */
export const missingText = (city: City) => `${city.name} için bu veri yok`;
