// Ana ekran widget'ı ve kilit ekranı canlı etkinliğinin (Live Activity) uygulamadan aldığı veriler.
// Widget kendi başına internete çıkamaz, veriyi uygulama gönderir.

export type WidgetRow = { line: string; route: string; color: string; at: number; min: number };

export type StopWidgetProps = {
  title: string; // durak adı ya da kısa adı
  code: string; // dokununca açılacak durak
  rows: WidgetRow[];
  updated: number; // verinin alındığı an (ms)
  empty: string; // satır yoksa gösterilecek metin
  unit?: string; // dakika kısaltması (dk, min)
  due?: string; // süresi dolan araç için yazı ("Geliyor")
  icon?: string; // otobüs ikonunun dosya adresi (Android widget'ı paket içi resme erişemez)
  updatedLabel: string; // "14:05 güncellendi" gibi
};

export type ArrivalActivityProps = {
  line: string;
  color: string;
  stop: string;
  route: string;
  at: number; // tahmini varış (ms)
  start: number; // takibin başladığı an (ms)
  status: string; // "3 durak önce" gibi
  label: string; // "Durağa" gibi
};
