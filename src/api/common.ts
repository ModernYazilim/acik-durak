// Şehir veri kaynaklarının ortak parçaları: önbellek, telefonda arama, verisi olmayan bölümler.
import { File, Paths } from 'expo-file-system';

import type { FerryLine, FerryNotice, FerryTable, Pier } from '@/api/ferry';
import type { IettAnnouncement, LineMeta, LiveBus, Park, StopLite, TaxiStand, TrafficIndex } from '@/api/ibb';
import type { LineNotes, LineRef, RouteDirection, RouteShape, RouteVariant, SearchItem, StopArrivals, StopInfo, Timetable } from '@/api/iett';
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
import { trLower, trUpper } from '@/lib/html';

export type Any = Record<string, any>;

export const num = (v: unknown) => (typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')));
export const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (s: unknown) => String(s ?? '').trim().slice(0, 5);
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const isTime = (t: string) => /^\d{2}:\d{2}$/.test(t);

/** Şu andan `sec` saniye sonrasının saati (SS:DD). */
export function clockAfter(sec: number) {
  const d = new Date(Date.now() + sec * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "ÇİĞLİ" gibi tamamı büyük harfli adları "Çiğli" yapar. */
export const title = (s: string) =>
  trLower(s ?? '')
    .split(' ')
    .map((w) => (w ? trUpper(w[0]) + w.slice(1) : w))
    .join(' ');

/** Sonucu saklar. Başarısız olan istek bir sonraki çağrıda yeniden denenir. */
export function once<T>(fn: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    p ??= fn().catch((e) => {
      p = null;
      throw e;
    });
    return p;
  };
}

export function keyed<T>(fn: (k: string) => Promise<T>): (k: string) => Promise<T> {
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

const STOP_TTL = 7 * 24 * 3600 * 1000;

/** Tüm durak listesi: bellekte ve bir hafta boyunca dosyada tutulur. */
export function stopCache(name: string, load: () => Promise<StopLite[]>) {
  let mem: StopLite[] | null = null;
  // Aynı anda birkaç ekran isterse liste bir kez yüklenir
  let pending: Promise<StopLite[]> | null = null;
  const get = (force = false): Promise<StopLite[]> => {
    if (mem && !force) return Promise.resolve(mem);
    if (!pending) pending = fill(force).finally(() => (pending = null));
    return pending;
  };
  const fill = async (force: boolean): Promise<StopLite[]> => {
    const file = new File(Paths.cache, name);
    if (!force && file.exists) {
      try {
        const cached = JSON.parse(await file.text()) as { at: number; stops: StopLite[] };
        if (Date.now() - cached.at < STOP_TTL && cached.stops.length) {
          mem = cached.stops;
          return mem;
        }
      } catch {}
    }
    const stops = await load();
    mem = stops;
    try {
      if (file.exists) file.delete();
      file.create();
      await file.write(JSON.stringify({ at: Date.now(), stops }));
    } catch {}
    return stops;
  };
  return { get, peek: () => mem };
}

/**
 * Sunucuda arama ucu olmayan şehirlerde hat ve durak listeleri telefonda süzülür.
 * Durak listesi ilk seferde iner; gecikirse hatlar bekletilmez, duraklar sonraki aramada gelir.
 */
export async function localSearch(
  key: string,
  lines: () => Promise<{ code: string; name: string }[]>,
  stops: { get: () => Promise<StopLite[]>; peek: () => StopLite[] | null },
): Promise<SearchItem[]> {
  const q = trLower(key.trim());
  if (!q) return [];
  // Sayıyla başlayan aramada hatlar, kelimeyle aramada duraklar öne çıkar
  const byNumber = /^\d/.test(q);
  const out: SearchItem[] = [];
  const ls = await lines().then(
    (value) => ({ ok: true as const, value }),
    (error) => ({ ok: false as const, error }),
  );
  if (ls.ok) {
    ls.value
      .filter((l) => trLower(l.code).startsWith(q) || trLower(l.name).includes(q))
      .sort((a, b) => Number(trLower(b.code) === q) - Number(trLower(a.code) === q) || a.code.localeCompare(b.code, 'tr', { numeric: true }))
      .slice(0, byNumber ? 15 : 4)
      .forEach((l) => out.push({ kind: 'line', code: l.code, name: l.name }));
  }
  // Gösterecek hat varsa durak listesi kısa süre beklenir, yoksa inmesi beklenir
  const all = await (out.length ? Promise.race([stops.get(), wait(2500).then(() => stops.peek() ?? [])]) : stops.get()).catch((e) => {
    if (!ls.ok) throw ls.error;
    if (!out.length) throw e;
    return [] as StopLite[];
  });
  all
    .filter((s) => s.c.startsWith(q) || trLower(s.n).includes(q))
    .sort((a, b) => Number(trLower(b.n).startsWith(q)) - Number(trLower(a.n).startsWith(q)))
    .slice(0, 40)
    .forEach((s) => out.push({ kind: 'stop', code: s.c, name: s.d ? `${s.n} (${s.d})` : s.n }));
  return out;
}

/** Çizim verisi yoksa güzergah duraklar birleştirilerek çizilir. */
export function shapeFromStops(stops: { name: string; code?: string; lat: number; lng: number }[], color: string, path?: [number, number][]): RouteShape | null {
  const list = stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && s.lat !== 0);
  const line = path && path.length > 1 ? path : list.map((s) => [s.lat, s.lng] as [number, number]);
  if (!list.length && line.length < 2) return null;
  return {
    color,
    lines: line.length > 1 ? [line] : [],
    stops: list.map((s) => ({ name: s.name, district: s.code ? `Durak ${s.code}` : '', lat: s.lat, lng: s.lng })),
  };
}

export const RED = '#E3141E';
export const BLUE = '#0B5CAD';

/** Bir şehirde verisi olmayan bölümler. Şehir modülleri bunun üstüne kendi fonksiyonlarını koyar. */
export const NONE = {
  getLineAlerts: async (_line: string): Promise<string[]> => [],
  getLineNotes: async (_line: string): Promise<LineNotes> => ({ notes: [], info: [] }),
  getRouteVariants: async (_line: string): Promise<RouteVariant[]> => [],
  getLineMeta: async (_line: string): Promise<LineMeta | null> => null,
  getLiveBuses: async (_line: string): Promise<LiveBus[]> => [],
  getRouteStops: async (_line: string): Promise<RouteDirection[]> => [],
  getRouteShapes: async (_line: string): Promise<{ G: RouteShape | null; D: RouteShape | null }> => ({ G: null, D: null }),
  getTimetable: async (_line: string): Promise<Timetable> => [],
  getAllStops: async (_force?: boolean): Promise<StopLite[]> => [],
  getBusAnnouncements: async (): Promise<IettAnnouncement[]> => [],

  getRailLines: async (): Promise<RailLine[]> => [],
  getRailStations: async (_lineId: number): Promise<RailStation[]> => [],
  getAllRailStations: async (): Promise<RailStation[]> => [],
  getRailDirections: async (_lineId: number): Promise<RailDirection[]> => [],
  getRailTimes: async (_stationId: number, _dirId: number): Promise<string[]> => [],
  getRailHeadways: async (_lineId: number): Promise<RailHeadway[]> => [],
  getTravelTimes: async (_stationId: number, _dirId: number): Promise<{ id: number; name: string; order: number; minutes: number }[]> => [],
  getRailStatuses: async (): Promise<RailStatus[]> => [],
  getEquipmentStatus: async (): Promise<EquipmentStatus[]> => [],
  getRailAnnouncements: async (): Promise<RailAnnouncement[]> => [],
  getTicketPrices: async (): Promise<TicketGroup[]> => [],

  getFerryLines: async (): Promise<FerryLine[]> => [],
  getFerryTimetable: async (_path: string): Promise<FerryTable[]> => [],
  getFerryCancellations: async (): Promise<FerryNotice | null> => null,
  getPiers: async (): Promise<Pier[]> => [],

  getParks: async (): Promise<Park[]> => [],
  getParkDetail: async (_id: number): Promise<{ address?: string; tariff?: string; monthlyFee?: number; updated?: string } | null> => null,
  getTaxiStands: async (): Promise<TaxiStand[]> => [],
  getTrafficIndex: async (): Promise<TrafficIndex | null> => null,
  getTrafficHistory: async (): Promise<{ time: string; value: number }[]> => [],
};

/** Her şehir modülünün sunduğu yüzey. */
export type Source = typeof NONE & {
  search: (key: string) => Promise<SearchItem[]>;
  getStopInfo: (code: string) => Promise<StopInfo>;
  getStopArrivals: (code: string) => Promise<StopArrivals>;
  getLinesAtStop: (code: string) => Promise<LineRef[]>;
};
