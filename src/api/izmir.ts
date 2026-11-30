// İzmir Büyükşehir Belediyesi açık veri servisleri: ESHOT (otobüs), İzmir Metro, Tramİzmir, İZBAN, İzdeniz.
// Servisler anahtar istemiyor. openapi.izmir.bel.tr zaman zaman 5xx döndürdüğü için istekler birkaç kez denenir.
import { File, Paths } from 'expo-file-system';

import type { FerryLine, FerryNotice, FerryTable, Pier } from '@/api/ferry';
import type { IettAnnouncement, LineMeta, LiveBus, Park, StopLite, TaxiStand, TrafficIndex } from '@/api/ibb';
import type {
  Arrival,
  LineNotes,
  LineRef,
  RouteDirection,
  RouteShape,
  RouteVariant,
  SearchItem,
  StopArrivals,
  StopInfo,
  Timetable,
} from '@/api/iett';
import type {
  EquipmentStatus,
  RailAnnouncement,
  RailDirection,
  RailHeadway,
  RailLine,
  RailStation,
  RailStatus,
  TicketGroup,
} from '@/api/metro';
import { trLower } from '@/lib/html';
import { HttpError, request, requestJson } from '@/lib/http';

const ESHOT = 'https://acikveriwapi.izmir.bel.tr/AcikVeriEshot';
const OPEN = 'https://openapi.izmir.bel.tr/api';

type Any = Record<string, any>;

const num = (v: unknown) => (typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')));
const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (s: string) => String(s ?? '').slice(0, 5);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "ÇİĞLİ" gibi tamamı büyük harfli adları "Çiğli" yapar. */
const title = (s: string) =>
  trLower(s ?? '')
    .split(' ')
    .map((w) => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1) : w))
    .join(' ');

/** ESHOT servisi: yanıt ya { Data } zarfında ya da OData sorgularında { value } içinde gelir. */
async function eshot<T = Any[]>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const r = await requestJson<Any>(`${ESHOT}/${path}`, { query, timeoutMs: 30000 });
  return (r?.Data ?? r?.value ?? []) as T;
}

async function open<T>(path: string): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      return await requestJson<T>(`${OPEN}/${path}`, { timeoutMs: 20000 });
    } catch (e) {
      last = e;
      if (e instanceof HttpError && e.status < 500) break;
      await wait(700 * (i + 1));
    }
  }
  throw last;
}

/** Başarısız olan istek bir sonraki çağrıda yeniden denensin diye sözü önbellekten düşürür. */
function once<T>(fn: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    p ??= fn().catch((e) => {
      p = null;
      throw e;
    });
    return p;
  };
}

function keyed<T>(fn: (k: string) => Promise<T>): (k: string) => Promise<T> {
  const m = new Map<string, Promise<T>>();
  return (k) => {
    let p = m.get(k);
    if (!p) {
      p = fn(k).catch((e) => {
        m.delete(k);
        throw e;
      });
      m.set(k, p);
    }
    return p;
  };
}

// ---------- Otobüs: hatlar ve duraklar ----------

type IzLine = { no: string; name: string; from: string; to: string; route: string; tariff: string };

const lines = once(async (): Promise<IzLine[]> => {
  const raw = await eshot('Hatlar/HatlariGetir', { $select: 'HatNo,HatAdi,HatBaslangic,HatBitis,GuzergahAciklama,TarifeBilgisi' });
  return raw.map((l) => ({
    no: String(l.HatNo),
    name: String(l.HatAdi ?? '').trim(),
    from: String(l.HatBaslangic ?? '').trim(),
    to: String(l.HatBitis ?? '').trim(),
    route: String(l.GuzergahAciklama ?? '').trim(),
    tariff: String(l.TarifeBilgisi ?? '').trim(),
  }));
});

const lineOf = async (no: string) => (await lines().catch(() => [] as IzLine[])).find((l) => l.no === no);

const STOP_CACHE = 'izmir-stops-v1.json';
const STOP_TTL = 7 * 24 * 3600 * 1000;
let stopsMem: StopLite[] | null = null;

export async function getAllStops(force = false): Promise<StopLite[]> {
  if (stopsMem && !force) return stopsMem;
  const file = new File(Paths.cache, STOP_CACHE);
  if (!force && file.exists) {
    try {
      const cached = JSON.parse(await file.text()) as { at: number; stops: StopLite[] };
      if (Date.now() - cached.at < STOP_TTL && cached.stops.length) {
        stopsMem = cached.stops;
        return stopsMem;
      }
    } catch {}
  }
  const raw = await eshot('Duraklar/DuraklariGetir', { $select: 'DurakKodu,DurakAdi,X_Koordinati,y_koordinati,IlceAdi' });
  const stops: StopLite[] = [];
  for (const r of raw) {
    const la = num(r.X_Koordinati);
    const lo = num(r.y_koordinati);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || !la || !lo) continue;
    stops.push({ c: String(Math.round(num(r.DurakKodu))), n: String(r.DurakAdi ?? '').trim(), d: title(r.IlceAdi ?? ''), y: '', la, lo });
  }
  stopsMem = stops;
  try {
    if (file.exists) file.delete();
    file.create();
    await file.write(JSON.stringify({ at: Date.now(), stops }));
  } catch {}
  return stops;
}

/** Sunucuda arama ucu yok; hat ve durak listeleri telefonda süzülür. */
export async function search(key: string): Promise<SearchItem[]> {
  const q = trLower(key.trim());
  if (!q) return [];
  // Durak listesi ilk seferde iner (1,5 MB). Gecikirse hatlar bekletilmez, duraklar sonraki aramada gelir.
  const stopsSoon = Promise.race([getAllStops(), wait(2500).then(() => stopsMem ?? ([] as StopLite[]))]);
  const [ls, ss] = await Promise.allSettled([lines(), stopsSoon]);
  if (ls.status === 'rejected' && ss.status === 'rejected') throw ls.reason;
  const out: SearchItem[] = [];
  // Sayıyla başlayan aramada hatlar, kelimeyle aramada duraklar öne çıkar
  const byNumber = /^\d/.test(q);
  if (ls.status === 'fulfilled') {
    ls.value
      .filter((l) => trLower(l.no).startsWith(q) || trLower(l.name).includes(q))
      .sort((a, b) => Number(trLower(b.no) === q) - Number(trLower(a.no) === q) || a.no.localeCompare(b.no, 'tr', { numeric: true }))
      .slice(0, byNumber ? 15 : 4)
      .forEach((l) => out.push({ kind: 'line', code: l.no, name: l.name }));
  }
  if (ss.status === 'fulfilled') {
    ss.value
      .filter((s) => s.c.startsWith(q) || trLower(s.n).includes(q))
      .sort((a, b) => Number(trLower(b.n).startsWith(q)) - Number(trLower(a.n).startsWith(q)))
      .slice(0, 40)
      .forEach((s) => out.push({ kind: 'stop', code: s.c, name: s.d ? `${s.n} (${s.d})` : s.n }));
  }
  return out;
}

export async function getStopInfo(code: string): Promise<StopInfo> {
  const hit = stopsMem?.find((s) => s.c === code);
  if (hit) return { code, name: hit.n, district: hit.d, lat: hit.la, lng: hit.lo };
  const raw = await eshot('Duraklar/DuraklariGetir', { $filter: `DurakKodu eq ${Number(code)}` });
  const r = raw[0];
  if (!r) return { code, name: code, district: '' };
  const lat = num(r.X_Koordinati);
  const lng = num(r.y_koordinati);
  return {
    code,
    name: String(r.DurakAdi ?? code).trim(),
    district: title(r.IlceAdi ?? ''),
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
  };
}

export async function getStopArrivals(code: string): Promise<StopArrivals> {
  const r = await requestJson<Any>(`${ESHOT}/Araclar/DuragaYaklasanOtobusler`, { query: { durakKodu: code } });
  const list: Any[] = r?.Data?.data ?? [];
  const now = Date.now();
  const arrivals: Arrival[] = list
    .map((b) => {
      const sec = Number(b.durationToTarget);
      const minutes = Number.isFinite(sec) ? Math.max(0, Math.round(sec / 60)) : undefined;
      const at = minutes === undefined ? undefined : new Date(now + sec * 1000);
      const extra = [b.disabled ? 'Engelli erişimi' : '', b.bicycle ? 'Bisiklet aparatı' : '', b.airConditioner ? 'Klima' : '', b.electric ? 'Elektrikli' : '']
        .filter(Boolean)
        .join(' · ');
      return {
        line: String(b.lineCode ?? ''),
        route: String(b.lineName ?? '').trim(),
        time: at ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : undefined,
        minutes,
        notStarted: false,
        extra: extra || undefined,
        raw: '',
      };
    })
    .filter((a) => a.line)
    .sort((a, b) => (a.minutes ?? 999) - (b.minutes ?? 999));
  return { arrivals, notes: [], announcements: [] };
}

export async function getLinesAtStop(code: string): Promise<LineRef[]> {
  const raw = await eshot('Hatlar/DuraktanGecenHatlar', { durakKodu: code });
  return (raw ?? [])
    .map((l) => ({ code: String(l.HatNo), name: String(l.Adi ?? '').trim() }))
    .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
}

type LineStop = { code: string; name: string; order: number; dir: number; lat: number; lng: number };

const lineStops = keyed(async (line: string): Promise<LineStop[]> => {
  const raw = await eshot('Hatlar/HatDuraklariniGetir', { hatNo: line });
  return (raw ?? []).map((s) => ({
    code: String(Math.round(num(s.DurakKodu))),
    name: String(s.DurakAdi ?? '').trim(),
    order: Math.round(num(s.SiraNo)),
    dir: Math.round(num(s.Yon)),
    lat: num(s.X_Koordinati),
    lng: num(s.Y_Koordinati),
  }));
});

const byDir = (stops: LineStop[], dir: number) => stops.filter((s) => s.dir === dir).sort((a, b) => a.order - b.order);

export async function getRouteStops(line: string): Promise<RouteDirection[]> {
  const stops = await lineStops(line);
  return [1, 2]
    .map((d) => byDir(stops, d))
    .filter((list) => list.length)
    .map((list) => ({
      title: `${list[0].name} - ${list[list.length - 1].name}`,
      stops: list.map((s) => ({ order: s.order, code: s.code, name: s.name, district: '' })),
    }));
}

/** Çizim verisi JSON metni olarak gelir: { markers: { marker: [{ lat, lng }] } } */
function parseDrawing(text: unknown): [number, number][] {
  if (typeof text !== 'string' || !text) return [];
  try {
    const m = JSON.parse(text)?.markers?.marker;
    const arr: Any[] = Array.isArray(m) ? m : m ? [m] : [];
    return arr.map((p) => [num(p.lat), num(p.lng)] as [number, number]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  } catch {
    return [];
  }
}

export async function getRouteShapes(line: string): Promise<{ G: RouteShape | null; D: RouteShape | null }> {
  const [draw, stops] = await Promise.all([eshot('Hatlar/HatCizimXml', { hatNo: line }).catch(() => [] as Any[]), lineStops(line)]);
  const d = draw?.[0] ?? {};
  const shape = (dir: number, text: unknown, color: string): RouteShape | null => {
    const list = byDir(stops, dir).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
    const path = parseDrawing(text);
    if (!list.length && path.length < 2) return null;
    return {
      color,
      lines: path.length > 1 ? [path] : list.length > 1 ? [list.map((s) => [s.lat, s.lng] as [number, number])] : [],
      stops: list.map((s) => ({ name: s.name, district: `Durak ${s.code}`, lat: s.lat, lng: s.lng })),
    };
  };
  return { G: shape(1, d.GuzergahGidisXml, '#E3141E'), D: shape(2, d.GuzergahDonusXml, '#0B5CAD') };
}

const ddmmyyyy = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;

/** Bugünden başlayarak istenen haftanın gününe (0 pazar) denk gelen ilk tarih. */
function nextDay(match: (day: number) => boolean) {
  const d = new Date();
  for (let i = 0; i < 7 && !match(d.getDay()); i++) d.setDate(d.getDate() + 1);
  return d;
}

export async function getTimetable(line: string): Promise<Timetable> {
  const days = [
    { label: 'Hafta içi', date: nextDay((d) => d >= 1 && d <= 5) },
    { label: 'Cumartesi', date: nextDay((d) => d === 6) },
    { label: 'Pazar', date: nextDay((d) => d === 0) },
  ];
  const info = await lineOf(line);
  const dirs = [
    { yon: 1, title: info?.from ? `${info.from} kalkışlı` : 'Gidiş' },
    { yon: 2, title: info?.to ? `${info.to} kalkışlı` : 'Dönüş' },
  ];
  const tables = await Promise.all(
    dirs.map(async (dir) => ({
      title: dir.title,
      days: await Promise.all(
        days.map(async (day) => {
          const raw = await eshot('Seferler/HareketSaatleriniGetir', { hatNo: line, yon: dir.yon, tarih: ddmmyyyy(day.date) }).catch(() => [] as Any[]);
          const times = (raw ?? [])
            .map((t) => ({ time: hhmm(t.Saat), note: t.Bisikletli ? 'bisiklet' : undefined, highlighted: false }))
            .filter((t) => /^\d{2}:\d{2}$/.test(t.time))
            .sort((a, b) => a.time.localeCompare(b.time));
          return { label: day.label, times };
        }),
      ),
    })),
  );
  return tables.filter((t) => t.days.some((d) => d.times.length));
}

type IzAnnouncement = { lines: string[]; title: string; text: string; from: string; to: string };

async function lineAnnouncements(line: string): Promise<IzAnnouncement[]> {
  const raw = await eshot('Hatlar/HatDuyurulariniGetir', { hatNo: line }).catch(() => [] as Any[]);
  return (raw ?? [])
    .map((a) => ({
      lines: String(a.Hatlar ?? '')
        .split(/[^0-9A-Za-z]+/)
        .filter(Boolean),
      title: String(a.Adi ?? '').trim(),
      text: String(a.Aciklama ?? '').trim(),
      from: String(a.BaslangicTarihi ?? ''),
      to: String(a.BitisTarihi ?? ''),
      general: Number(a.Genel) === 1,
    }))
    // Servis hat numarasını metin içinde aradığı için 44'ün duyurusu 446'da da geliyor
    .filter((a) => a.general || a.lines.includes(line));
}

export async function getLineAlerts(line: string): Promise<string[]> {
  return (await lineAnnouncements(line)).map((a) => [a.title, a.text].filter(Boolean).join('\n')).filter(Boolean);
}

export async function getLineNotes(line: string): Promise<LineNotes> {
  const info = await lineOf(line);
  return {
    notes: [],
    info: [info?.route ? `Güzergah: ${info.route}` : '', info?.from && info.to ? `Başlangıç ve bitiş: ${info.from} - ${info.to}` : ''].filter(Boolean),
  };
}

export async function getRouteVariants(_line: string): Promise<RouteVariant[]> {
  return [];
}

export async function getLineMeta(line: string): Promise<LineMeta | null> {
  const l = await lineOf(line);
  return l ? { code: l.no, name: l.name, tariff: l.tariff || undefined } : null;
}

export async function getLiveBuses(line: string): Promise<LiveBus[]> {
  const [raw, info] = await Promise.all([eshot('Araclar/AraclarinKonumlariniGetir', { hatNo: line }), lineOf(line)]);
  return (raw ?? [])
    .filter((b) => String(b.HatNo ?? line) === line)
    .map((b) => {
      const back = Number(b.Yon) === 2;
      return {
        door: String(b.PlakaNo ?? ''),
        lat: num(b.Enlem),
        lng: num(b.Boylam),
        line,
        routeCode: '',
        direction: back ? ('D' as const) : ('G' as const),
        heading: title((back ? info?.from : info?.to) ?? (back ? 'Dönüş' : 'Gidiş')),
        lastSeen: String(b.Tarih ?? ''),
      };
    })
    .filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng) && b.lat !== 0);
}

/** Güncel hat duyuruları. Açık veri portalındaki günlük dosyadan okunur. */
export async function getBusAnnouncements(): Promise<IettAnnouncement[]> {
  const csv = await request('https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hat-duyurulari.csv', { timeoutMs: 30000 });
  const names = Object.fromEntries((await lines().catch(() => [] as IzLine[])).map((l) => [l.no, l.name]));
  const out: IettAnnouncement[] = [];
  const re = /^([0-9A-Za-z]+);([\s\S]*?);(\d{4}-\d{2}-\d{2}) [\d:]+;(\d{4}-\d{2}-\d{2}) [\d:]+\s*$/gm;
  let m: RegExpExecArray | null;
  const tr = (d: string) => d.split('-').reverse().join('.');
  while ((m = re.exec(csv))) {
    out.push({ line: m[1], lineName: names[m[1]] ?? '', type: 'Duyuru', time: `${tr(m[3])} - ${tr(m[4])}`, message: m[2].replace(/\s+/g, ' ').trim() });
  }
  return out;
}

// ---------- Raylı sistemler ----------

type Def = { id: number; code: string; name: string; color: string; group: string; schedule: 'times' | 'headway'; hats?: [number, number]; dirs?: [string, string] };

const RAIL: Def[] = [
  { id: 1, code: 'M1', name: 'Evka 3 - Kaymakamlık', color: '#D52B1E', group: 'Metro', schedule: 'headway', dirs: ['Evka 3 - Kaymakamlık', 'Kaymakamlık - Evka 3'] },
  { id: 2, code: 'T1', name: 'Konak Tramvayı (Fahrettin Altay - Halkapınar)', color: '#00A19A', group: 'Tramvay', schedule: 'headway', hats: [1, 2], dirs: ['Fahrettin Altay - Halkapınar', 'Halkapınar - Fahrettin Altay'] },
  { id: 3, code: 'T2', name: 'Karşıyaka Tramvayı (Alaybey - Flamingo)', color: '#00A19A', group: 'Tramvay', schedule: 'headway', hats: [3, 4], dirs: ['Alaybey - Flamingo', 'Flamingo - Alaybey'] },
  { id: 4, code: 'T3', name: 'Çiğli Tramvayı', color: '#00A19A', group: 'Tramvay', schedule: 'headway', hats: [5, 6], dirs: ['İç hat (Mavi)', 'Dış hat (Kırmızı)'] },
  { id: 5, code: 'TR', name: 'Karşıyaka Ring (Ataşehir - Mavişehir)', color: '#F28C00', group: 'Tramvay', schedule: 'headway', hats: [7, 8], dirs: ['Ataşehir - Mavişehir', 'Mavişehir - Ataşehir'] },
  { id: 6, code: 'İZBAN', name: 'Aliağa - Cumaovası - Selçuk banliyö hattı', color: '#0B5CAD', group: 'Banliyö', schedule: 'times', dirs: ['Selçuk - Aliağa', 'Aliağa - Selçuk'] },
];
const IZBAN = 6;
const def = (lineId: number) => RAIL.find((l) => l.id === lineId);

// İstasyon ve yön kimlikleri hatlar arasında çakışmasın diye hat numarasıyla birleştirilir
const sid = (lineId: number, raw: number) => lineId * 1000 + raw;
const did = (lineId: number, i: number) => lineId * 10 + i;

export async function getRailLines(): Promise<RailLine[]> {
  return RAIL.map((l, i) => ({ id: l.id, code: l.code, name: l.name, color: l.color, first: '', last: '', info: '', order: i, group: l.group, schedule: l.schedule }));
}

const station = (l: Def, raw: number, name: string, order: number, lat: unknown, lng: unknown): RailStation => ({
  id: sid(l.id, raw),
  name: name.replace(/\s*\((Kara|Deniz)\)\s*$/i, '').trim(),
  lineId: l.id,
  line: l.code,
  order,
  lat: Number.isFinite(num(lat)) ? num(lat) : undefined,
  lng: Number.isFinite(num(lng)) ? num(lng) : undefined,
  escalators: 0,
  lifts: 0,
  wc: false,
  babyRoom: false,
  masjid: false,
});

type IzbanStation = { id: number; name: string; order: number; lat: number; lng: number };

/** İZBAN istasyonları kuzeyden (Aliağa) güneye sıralı. Sıra değeri güneye doğru azalır. */
const izbanStations = once(async (): Promise<IzbanStation[]> => {
  const raw = await open<Any[]>('izban/istasyonlar');
  return raw
    .map((s) => ({ id: Number(s.IstasyonId), name: String(s.IstasyonAdi), order: Number(s.IstasyonSirasi), lat: num(s.Enlem), lng: num(s.Boylam) }))
    .sort((a, b) => b.order - a.order);
});

const stationsOf = keyed(async (key: string): Promise<RailStation[]> => {
  const l = def(Number(key));
  if (!l) return [];
  if (l.id === IZBAN) return (await izbanStations()).map((s, i) => station(l, s.id, s.name, i + 1, s.lat, s.lng));
  if (l.hats) {
    const raw = await open<Any[]>(`tramvay/istasyonlar/${l.hats[0]}`);
    return raw.map((s, i) => station(l, Number(s.IstasyonId), String(s.Adi), i + 1, s.Enlem, s.Boylam));
  }
  const raw = await open<Any[]>('metro/istasyonlar');
  return raw
    .filter((s) => s.AktifMi !== false)
    .sort((a, b) => Number(a.Sira) - Number(b.Sira))
    .map((s) => station(l, Number(s.IstasyonId), String(s.Adi), Number(s.Sira), s.Enlem, s.Boylam));
});

export const getRailStations = (lineId: number) => stationsOf(String(lineId));

export async function getAllRailStations(): Promise<RailStation[]> {
  const all = await Promise.allSettled(RAIL.map((l) => getRailStations(l.id)));
  const ok = all.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!ok.length) {
    const failed = all.find((r) => r.status === 'rejected');
    if (failed?.status === 'rejected') throw failed.reason;
  }
  return ok;
}

export async function getRailDirections(lineId: number): Promise<RailDirection[]> {
  return (def(lineId)?.dirs ?? []).map((name, i) => ({ id: did(lineId, i), name }));
}

const ALIAGA = 1;
const CUMAOVASI = 32;
const TEPEKOY = 45;
const SELCUK = 48;

/**
 * Kalkış saatleri sadece İZBAN'da var. Servis iki istasyon arasındaki seferleri verdiği için
 * seçili yönde hattın en çok seferi olan durağı hedef alınır (güneye Cumaovası, kuzeye Aliağa).
 */
export async function getRailTimes(stationId: number, dirId: number): Promise<string[]> {
  const lineId = Math.floor(stationId / 1000);
  if (lineId !== IZBAN) return [];
  const from = stationId % 1000;
  const south = dirId % 10 === 1;
  const stations = await izbanStations();
  const pos = (id: number) => stations.findIndex((s) => s.id === id);
  const at = pos(from);
  const targets = south ? [CUMAOVASI, TEPEKOY, SELCUK].filter((t) => pos(t) > at) : [ALIAGA, CUMAOVASI].filter((t) => pos(t) < at);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (const to of targets) {
    const raw = await open<Any[]>(`izban/sefersaatleri/${from}/${to}`).catch(() => [] as Any[]);
    const times = [...new Set((raw ?? []).map((t) => hhmm(t.HareketSaati)).filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
    if (!times.length) continue;
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    return times.filter((t) => mins(t) >= nowMin);
  }
  return [];
}

const DAY_LABEL: Record<number, string> = { 1: 'Hafta içi', 2: 'Cumartesi', 3: 'Pazar' };

const headwaysOf = keyed(async (key: string): Promise<RailHeadway[]> => {
  const l = def(Number(key));
  if (!l || l.schedule !== 'headway') return [];
  let raw: Any[] = [];
  if (l.hats) {
    for (const h of l.hats) {
      raw = await open<Any[]>(`tramvay/seferler/${h}`);
      if (raw?.length) break;
    }
  } else raw = await open<Any[]>('metro/sefersaatleri');
  return [1, 2, 3]
    .map((t) => ({
      day: DAY_LABEL[t],
      bands: (raw ?? [])
        .filter((r) => Number(r.TarifeId) === t)
        .sort((a, b) => Number(a.Sira) - Number(b.Sira))
        .map((r) => ({ from: hhmm(r.BaslangicSaati), to: hhmm(r.BitisSaati), every: Number(r.Aralik) })),
    }))
    .filter((d) => d.bands.length);
});

export const getRailHeadways = (lineId: number) => headwaysOf(String(lineId));

export async function getTravelTimes(_stationId: number, _dirId: number): Promise<{ id: number; name: string; order: number; minutes: number }[]> {
  return [];
}

export async function getRailStatuses(): Promise<RailStatus[]> {
  return [];
}

export async function getEquipmentStatus(): Promise<EquipmentStatus[]> {
  return [];
}

export async function getRailAnnouncements(): Promise<RailAnnouncement[]> {
  return [];
}

export async function getTicketPrices(): Promise<TicketGroup[]> {
  return [];
}

// ---------- Vapur (İzdeniz) ----------

type IzPier = Pier & { id: number; car: boolean };

const piers = once(async (): Promise<IzPier[]> => {
  const raw = await open<Any[]>('izdeniz/iskeleler');
  return raw
    .filter((p) => p.AktifMi !== false)
    .map((p) => ({ id: Number(p.IskeleId), name: String(p.Adi), lat: num(p.Enlem), lng: num(p.Boylam), car: !!p.ArabaliVapurIskelesiMi }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
});

export async function getPiers(): Promise<Pier[]> {
  return (await piers()).map(({ name, lat, lng }) => ({ name, lat, lng }));
}

/** Tarife iskele bazında geldiği için her iskele bir satır olarak listelenir. path: "pier:<id>" */
export async function getFerryLines(): Promise<FerryLine[]> {
  return (await piers()).map((p) => ({ group: 'İskeleden kalkışlar', name: `${p.name} iskelesi`, path: `pier:${p.id}` }));
}

export async function getFerryTimetable(path: string): Promise<FerryTable[]> {
  const id = Number(path.split(':')[1]);
  const pier = (await piers()).find((p) => p.id === id);
  const today = new Date().getDay(); // 0 pazar
  // Servisin gün numarası: 1 pazartesi ... 7 pazar
  const days = [
    { day: 'Hafta içi', gun: today >= 1 && today <= 5 ? today : 1 },
    { day: 'Cumartesi', gun: 6 },
    { day: 'Pazar ve tatil', gun: 7 },
  ];
  const tables = await Promise.all(
    days.map(async ({ day, gun }) => {
      const r = await open<Any>(`izdeniz/iskelesefersaatleri/${id}/${gun}`);
      const trips: Any[] = r?.seferler ?? [];
      const noted = trips.some((t) => t.IptalMi || String(t.Aciklama ?? '').trim());
      const rows = trips
        .map((t) => {
          const dest = ((t.VarisYerleri ?? []) as Any[]).map((v) => String(v.iskeleAdi)).join(' - ') + (t.arabaliVapurSeferi ? ' (arabalı)' : '');
          const note = t.IptalMi ? `İptal${t.IptalAciklama ? `: ${String(t.IptalAciklama).trim()}` : ''}` : String(t.Aciklama ?? '').trim();
          return noted ? [hhmm(t.KalkisSaati), dest, note] : [hhmm(t.KalkisSaati), dest];
        })
        .sort((a, b) => a[0].localeCompare(b[0]));
      const columns = [
        { pier: pier?.name ?? 'Kalkış', kind: 'Kalkış' },
        { pier: 'Varış', kind: 'İskele' },
        ...(noted ? [{ pier: 'Not', kind: '' }] : []),
      ];
      return { day, notes: [], columns, rows };
    }),
  );
  return tables.filter((t) => t.rows.length);
}

export async function getFerryCancellations(): Promise<FerryNotice | null> {
  return null;
}

// ---------- Diğer ----------

export async function getTaxiStands(): Promise<TaxiStand[]> {
  const csv = await request('https://openfiles.izmir.bel.tr/100104/docs/izbb-taksi-durak-bilgileri.csv', { timeoutMs: 30000 });
  const rows = csv.replace(/^﻿/, '').split(/\r?\n/);
  const head = rows[0].split(';');
  const col = (n: string) => head.indexOf(n);
  const [iName, iLat, iLng, iDist] = [col('ADI'), col('ENLEM'), col('BOYLAM'), col('ILCE')];
  return rows
    .slice(1)
    .map((r) => r.split(';'))
    .map((c) => ({ name: (c[iName] ?? '').trim() || 'Taksi durağı', district: title(c[iDist] ?? ''), lat: num(c[iLat]), lng: num(c[iLng]) }))
    .filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng));
}

export async function getParks(): Promise<Park[]> {
  return [];
}

export async function getParkDetail(_id: number): Promise<{ address?: string; tariff?: string; monthlyFee?: number; updated?: string } | null> {
  return null;
}

export async function getTrafficIndex(): Promise<TrafficIndex | null> {
  return null;
}

export async function getTrafficHistory(): Promise<{ time: string; value: number }[]> {
  return [];
}
