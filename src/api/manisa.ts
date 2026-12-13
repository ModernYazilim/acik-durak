// Manisa: MANULAŞ web sitesinin herkese açık servisi (otobüs). Anahtar istemiyor.
import { BLUE, clockAfter, isTime, keyed, localSearch, NONE, once, shapeFromStops, Source, stopCache } from '@/api/common';
import type { Arrival } from '@/api/iett';
import { requestJson } from '@/lib/http';
import { t as tl } from '@/i18n';

const BASE = 'https://www.manulas.com.tr/api/public';

type Any = Record<string, any>;
type Route = { no: string; name: string; routeId: string };

const routes = once(async (): Promise<Route[]> =>
  (await requestJson<Any[]>(`${BASE}/routes`)).map((r) => ({ no: String(r.no), name: String(r.name ?? '').trim(), routeId: String(r.routeId) })),
);

/** Hat ekranı hat numarasıyla açılır, servis ise routeId ister. */
const routeOf = async (no: string) => (await routes()).find((r) => r.no === no);

const detail = keyed(async (no: string): Promise<Any | null> => {
  const r = await routeOf(no);
  return r ? requestJson<Any>(`${BASE}/routes/${r.routeId}`) : null;
});

const stops = stopCache('manisa-stops-v1.json', async () =>
  (await requestJson<Any[]>(`${BASE}/stops`, { timeoutMs: 30000 })).map((s) => ({ c: String(s.id), n: String(s.name ?? '').trim(), d: '', y: '', la: Number(s.lat), lo: Number(s.lng) })),
);

const manisa: Source = {
  ...NONE,
  search: (key) => localSearch(key, async () => (await routes()).map((r) => ({ code: r.no, name: r.name })), stops),
  getAllStops: (force = false) => stops.get(force),

  async getStopInfo(code) {
    const s = await requestJson<Any>(`${BASE}/stops/${code}`);
    return { code, name: String(s.name ?? code), district: '', lat: Number(s.lat) || undefined, lng: Number(s.lng) || undefined };
  },

  async getStopArrivals(code) {
    const r = await requestJson<Any>(`${BASE}/stops/${code}/arrivals`);
    const arrivals: Arrival[] = ((r.arrivals ?? []) as Any[]).map((a) => {
      const minutes = Number.isFinite(Number(a.minutes)) ? Number(a.minutes) : undefined;
      return {
        line: String(a.line ?? ''),
        route: String(a.dest ?? '').trim(),
        minutes,
        time: minutes === undefined ? undefined : clockAfter(minutes * 60),
        notStarted: false,
        extra: [a.stopsRemaining ? tl('{n} durak kaldı', { n: a.stopsRemaining }) : '', a.plate].filter(Boolean).join(' · ') || undefined,
        raw: '',
      };
    });
    return { arrivals: arrivals.sort((a, b) => (a.minutes ?? 999) - (b.minutes ?? 999)), notes: [], announcements: [] };
  },

  async getLinesAtStop(code) {
    const s = await requestJson<Any>(`${BASE}/stops/${code}`);
    return ((s.lines ?? []) as Any[]).map((l) => ({ code: String(l.no), name: String(l.name ?? '').trim() }));
  },

  async getRouteStops(line) {
    const d = await detail(line);
    const list = ((d?.stops ?? []) as Any[]).sort((a, b) => Number(a.sequence) - Number(b.sequence));
    if (!list.length) return [];
    return [{ title: String(d?.name ?? ''), stops: list.map((s) => ({ order: Number(s.sequence), code: String(s.id), name: String(s.name), district: '' })) }];
  },

  async getRouteShapes(line) {
    const d = await detail(line);
    const list = ((d?.stops ?? []) as Any[]).map((s) => ({ name: String(s.name), code: String(s.id), lat: Number(s.lat), lng: Number(s.lng) }));
    const path = ((d?.coords ?? []) as number[][]).map((p) => [Number(p[0]), Number(p[1])] as [number, number]);
    return { G: shapeFromStops(list, d?.color ? `#${d.color}` : BLUE, path), D: null };
  },

  async getTimetable(line) {
    const d = await detail(line);
    const t = d?.times ?? {};
    const day = (label: string, list: unknown) => ({
      label,
      times: (Array.isArray(list) ? list : []).map(String).filter(isTime).map((time) => ({ time, highlighted: false })),
    });
    const days = [day(tl('Hafta içi'), t.weekday), day(tl('Cumartesi'), t.saturday), day(tl('Pazar'), t.sunday)];
    return days.some((x) => x.times.length) ? [{ title: tl('Kalkış saatleri'), days }] : [];
  },

  async getLineMeta(line) {
    const r = await routeOf(line);
    return r ? { code: r.no, name: r.name } : null;
  },
};

export default manisa;
