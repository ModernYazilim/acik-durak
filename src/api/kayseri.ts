// Kayseri: Büyükşehir Belediyesi akıllı ulaşım servisi (otobüs). Anahtar istemiyor.
import { BLUE, clockAfter, isTime, keyed, localSearch, NONE, once, RED, shapeFromStops, Source, stopCache, title } from '@/api/common';
import type { Arrival } from '@/api/iett';
import { requestJson } from '@/lib/http';
import { t as tl } from '@/i18n';

const BASE = 'https://ausapi.kayseri.bel.tr:18880/api';

type Any = Record<string, any>;
const get = <T = Any>(path: string, query?: Record<string, string | number>) => requestJson<T>(`${BASE}/${path}`, { query, timeoutMs: 25000 });

const lines = once(async () =>
  (await get<Any[]>('kaktus/Lines')).map((l) => ({ code: String(l.KaktusHatKod), name: String(l.KaktusHatAdi ?? '').trim() })),
);

const stops = stopCache('kayseri-stops-v1.json', async () =>
  (await get<Any[]>('kaktus/Stops'))
    .map((s) => ({ c: String(s.KaktusDurakId), n: title(String(s.KaktusDurakAd ?? '')), d: '', y: '', la: Number(s.Lat), lo: Number(s.Long) }))
    .filter((s) => Number.isFinite(s.la) && Number.isFinite(s.lo) && s.la !== 0),
);

/** Saat tablosu yanıtı hattın iç kimliğini de taşır; durak listesi o kimlikle sorulur. key: "kod|yön" */
const schedule = keyed(async (key: string): Promise<Any | null> => {
  const [LineCode, Direction] = key.split('|');
  return get('kaktus/TimeTable', { LineCode, Direction }).catch(() => null);
});

type LineStop = { code: string; name: string; lat: number; lng: number };

const lineStops = keyed(async (key: string): Promise<LineStop[]> => {
  const id = (await schedule(key))?.line?.id;
  if (!id) return [];
  const r = await get<Any>('kaktus/LineAllStops', { LineId: id });
  const first = key.endsWith('|1');
  const list: Any[] = (first ? r.DEPARTURE : r.ARRIVAL)?.length ? (first ? r.DEPARTURE : r.ARRIVAL) : ((first ? r.ARRIVAL : r.DEPARTURE) ?? []);
  return list.map((s) => ({ code: String(s.code), name: title(String(s.name ?? '')), lat: Number(s.latitude), lng: Number(s.longitude) }));
});

const DIRS = ['1', '2'];
const same = (a: LineStop[], b: LineStop[]) => a.length === b.length && a.every((s, i) => s.code === b[i].code);

/** Ring hatlarda iki yön aynı listeyi döndürür; tekrarı gösterilmez. */
async function directions(line: string) {
  const [a, b] = await Promise.all(DIRS.map((d) => lineStops(`${line}|${d}`).catch(() => [] as LineStop[])));
  return [a, b].filter((l, i) => l.length && !(i === 1 && same(a, b)));
}

const kayseri: Source = {
  ...NONE,
  search: (key) => localSearch(key, lines, stops),
  getAllStops: (force = false) => stops.get(force),

  async getStopInfo(code) {
    const s = (await stops.get()).find((x) => x.c === code);
    return s ? { code, name: s.n, district: '', lat: s.la, lng: s.lo } : { code, name: code, district: '' };
  },

  async getStopArrivals(code) {
    const r = await get('kaktus/SmartStop', { StopId: code });
    const arrivals: Arrival[] = ((r.vehicles ?? []) as Any[])
      .map((v) => {
        const minutes = Number(v.timeToStop);
        const live = v.dataType === 'LIVE';
        return {
          line: String(v.lineCode ?? ''),
          route: String(v.lineName ?? '').trim(),
          minutes: Number.isFinite(minutes) ? minutes : undefined,
          time: Number.isFinite(minutes) ? clockAfter(minutes * 60) : undefined,
          notStarted: false,
          extra: [live ? '' : tl('Planlanan sefer'), live && v.remainStopNumber ? tl('{n} durak kaldı', { n: v.remainStopNumber }) : '', v.plate].filter(Boolean).join(' · ') || undefined,
          raw: '',
        };
      })
      .filter((a) => a.line)
      .sort((a, b) => (a.minutes ?? 999) - (b.minutes ?? 999));
    return { arrivals, notes: [], announcements: [] };
  },

  async getLinesAtStop(code) {
    const seen = new Set<string>();
    return (await get<Any[]>('kaktus/StopLines', { StopId: code }))
      .filter((l) => !seen.has(String(l.code)) && seen.add(String(l.code)))
      .map((l) => ({ code: String(l.code), name: String(l.name ?? '').trim() }))
      .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
  },

  async getRouteStops(line) {
    return (await directions(line)).map((list) => ({
      title: `${list[0].name} - ${list[list.length - 1].name}`,
      stops: list.map((s, i) => ({ order: i + 1, code: s.code, name: s.name, district: '' })),
    }));
  },

  async getRouteShapes(line) {
    const [g, d] = await directions(line);
    return { G: g ? shapeFromStops(g, RED) : null, D: d ? shapeFromStops(d, BLUE) : null };
  },

  async getTimetable(line) {
    const tables = await Promise.all(
      DIRS.map(async (d) => {
        const [s, list] = await Promise.all([schedule(`${line}|${d}`), lineStops(`${line}|${d}`).catch(() => [] as LineStop[])]);
        const t = s?.lineSchedules ?? {};
        const day = (label: string, v: unknown) => ({
          label,
          times: (Array.isArray(v) ? v : []).map(String).filter(isTime).map((time) => ({ time, highlighted: false })),
        });
        return { title: list[0] ? tl('{name} kalkışlı', { name: list[0].name }) : d === '1' ? tl('Gidiş') : tl('Dönüş'), days: [day(tl('Hafta içi'), t.WORKDAY), day(tl('Cumartesi'), t.SATURDAY), day(tl('Pazar'), t.SUNDAY)] };
      }),
    );
    return tables.filter((t) => t.days.some((d) => d.times.length));
  },

  async getLiveBuses(line) {
    const out = await Promise.all(
      DIRS.map(async (d) => {
        const r = await get('kaktus/VehiclesInLine', { LineCode: line, Direction: d }).catch(() => ({}) as Any);
        return ((r.vehicles ?? []) as Any[]).map((x) => ({
          door: String(x.vehicle?.plate ?? x.vehicle?.koseNo ?? ''),
          lat: Number(x.vehicle?.location?.latitude),
          lng: Number(x.vehicle?.location?.longitude),
          line,
          routeCode: '',
          direction: d === '2' ? ('D' as const) : ('G' as const),
          heading: title(String(x.nextStop?.name ?? '')),
          lastSeen: String(x.gmtDateTime ?? '').replace('T', ' '),
          nearStop: x.inStop?.code ? String(x.inStop.code) : undefined,
        }));
      }),
    );
    const seen = new Set<string>();
    return out.flat().filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng) && !seen.has(b.door) && seen.add(b.door));
  },

  async getLineMeta(line) {
    const l = (await lines()).find((x) => x.code === line);
    return l ? { code: l.code, name: l.name } : null;
  },

  async getBusAnnouncements() {
    return (await get<Any[]>('Duyurular')).map((a) => ({
      line: '',
      lineName: tl('Kayseri ulaşım duyurusu'),
      type: 'Duyuru',
      time: String(a.yayinTarihi ?? '').slice(0, 10).split('-').reverse().join('.'),
      message: String(a.metin ?? '').trim(),
    }));
  },
};

export default kayseri;
