// Mersin: Büyükşehir Belediyesi ulaşım sitesinin servisi (otobüs). Tek uç, form ile sorgulanır.
import { BLUE, clockAfter, hhmm, isTime, keyed, localSearch, NONE, num, once, RED, shapeFromStops, Source, stopCache, title } from '@/api/common';
import type { Arrival } from '@/api/iett';
import { stripTags } from '@/lib/html';
import { request } from '@/lib/http';
import { t as tl } from '@/i18n';

const URL = 'https://ulasim.mersin.bel.tr/ajax/bilgi.php';

type Row = Record<string, string>;

/** Yanıtta her alan { "0": değer } sarmalıdır; kayıt yoksa gövde "0" gelir. */
async function ask(form: Record<string, string>): Promise<Row[]> {
  const text = (await request(URL, { method: 'POST', form, timeoutMs: 30000 })).trim();
  if (!text.startsWith('[')) return [];
  return (JSON.parse(text) as Record<string, Record<string, unknown>>[]).map((r) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v?.['0'] ?? '').trim()])),
  );
}

type Line = { code: string; name: string; dirs: string[] };

const lines = once(async (): Promise<Line[]> => {
  const by = new Map<string, Line>();
  for (const r of await ask({ tipi: 'hatbilgisi', aranan: 'TUM' })) {
    const l = by.get(r.hat_no) ?? { code: r.hat_no, name: r.hat_adi, dirs: [] };
    if (r.hat_yon === 'G') l.name = r.hat_adi;
    l.dirs.push(r.hat_yon);
    by.set(r.hat_no, l);
  }
  return [...by.values()];
});

const dirsOf = async (line: string) => {
  const d = (await lines().catch(() => [] as Line[])).find((l) => l.code === line)?.dirs ?? ['G', 'D'];
  return ['G', 'D'].filter((x) => d.includes(x));
};

const stops = stopCache('mersin-stops-v1.json', async () =>
  (await ask({ tipi: 'durakbilgisi' }))
    .map((s) => ({ c: s.durak_no, n: title(s.durak_adi), d: '', y: '', la: num(s.enlem), lo: num(s.boylam) }))
    .filter((s) => Number.isFinite(s.la) && Number.isFinite(s.lo)),
);

type LineStop = { code: string; name: string; lat: number; lng: number };

const lineStops = keyed(async (key: string): Promise<LineStop[]> =>
  (await ask({ tipi: 'hatdurak', hatno: key })).map((s) => ({ code: s.durak_no, name: title(s.durak_adi), lat: num(s.enlem), lng: num(s.boylam) })),
);

const atStop = (code: string) => ask({ tipi: 'durakhatbilgisi', durak_no: code });

const DAYS: [string, RegExp][] = [
  ['Hafta içi', /hafta/i],
  ['Cumartesi', /cumartesi/i],
  ['Pazar', /pazar/i],
];

const mersin: Source = {
  ...NONE,
  search: (key) => localSearch(key, lines, stops),
  getAllStops: (force = false) => stops.get(force),

  async getStopInfo(code) {
    const s = (await stops.get()).find((x) => x.c === code);
    return s ? { code, name: s.n, district: '', lat: s.la, lng: s.lo } : { code, name: code, district: '' };
  },

  async getStopArrivals(code) {
    const arrivals: Arrival[] = (await atStop(code))
      .filter((r) => r.arac_varmi === 'VAR')
      .map((r) => {
        const minutes = parseInt(r.dakika, 10);
        return { line: r.hat_no, route: r.hat_adi, minutes, time: clockAfter(minutes * 60), notStarted: false, raw: '' };
      })
      .filter((a) => Number.isFinite(a.minutes))
      .sort((a, b) => a.minutes - b.minutes);
    return { arrivals, notes: [], announcements: [] };
  },

  async getLinesAtStop(code) {
    const seen = new Set<string>();
    return (await atStop(code))
      .filter((r) => r.hat_no && !seen.has(r.hat_no) && seen.add(r.hat_no))
      .map((r) => ({ code: r.hat_no, name: r.hat_adi }))
      .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
  },

  async getRouteStops(line) {
    const out = await Promise.all(
      (await dirsOf(line)).map(async (d) => {
        const list = await lineStops(`${line}-${d}`);
        return { title: list.length ? `${list[0].name} - ${list[list.length - 1].name}` : '', stops: list.map((s, i) => ({ order: i + 1, code: s.code, name: s.name, district: '' })) };
      }),
    );
    return out.filter((d) => d.stops.length);
  },

  async getRouteShapes(line) {
    const dirs = await dirsOf(line);
    const shape = async (d: string, color: string) => {
      if (!dirs.includes(d)) return null;
      const [list, path] = await Promise.all([lineStops(`${line}-${d}`), ask({ tipi: 'hatguzergah', hatno: `${line}-${d}` }).catch(() => [] as Row[])]);
      return shapeFromStops(list, color, path.map((p) => [num(p.enlem), num(p.boylam)] as [number, number]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])));
    };
    const [G, D] = await Promise.all([shape('G', RED), shape('D', BLUE)]);
    return { G, D };
  },

  async getTimetable(line) {
    const tables = await Promise.all(
      (await dirsOf(line)).map(async (d) => {
        const [rows, list] = await Promise.all([ask({ tipi: 'tarifeler', hat_no: `${line}-${d}` }), lineStops(`${line}-${d}`).catch(() => [] as LineStop[])]);
        return {
          title: list[0] ? tl('{name} kalkışlı', { name: list[0].name }) : d === 'G' ? tl('Gidiş') : tl('Dönüş'),
          days: DAYS.map(([label, re]) => ({
            label: tl(label),
            times: rows
              .filter((r) => re.test(r.tarife_gun))
              .map((r) => ({ time: hhmm(r.saat), note: r.aciklama || undefined, highlighted: false }))
              .filter((t) => isTime(t.time))
              .sort((a, b) => a.time.localeCompare(b.time)),
          })),
        };
      }),
    );
    return tables.filter((t) => t.days.some((d) => d.times.length));
  },

  async getLiveBuses(line) {
    const out = await Promise.all(
      (await dirsOf(line)).map(async (d) => {
        const [rows, list] = await Promise.all([ask({ tipi: 'hattakiaraclar', hatno: `${line}-${d}` }), lineStops(`${line}-${d}`).catch(() => [] as LineStop[])]);
        return rows.map((b) => ({
          door: b.plaka,
          lat: num(b.enlem),
          lng: num(b.boylam),
          line,
          routeCode: '',
          direction: d as 'G' | 'D',
          heading: list.length ? list[list.length - 1].name : d === 'G' ? tl('Gidiş') : tl('Dönüş'),
          lastSeen: b.sefer_saat ? `${' '.repeat(11)}${b.sefer_saat} seferi` : '',
        }));
      }),
    );
    return out.flat().filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng));
  },

  async getLineMeta(line) {
    const l = (await lines()).find((x) => x.code === line);
    return l ? { code: l.code, name: l.name } : null;
  },

  async getBusAnnouncements() {
    return (await ask({ tipi: 'aus_duyurular' })).map((a) => ({ line: '', lineName: a.baslik, type: 'Duyuru', time: a.tarih ?? '', message: stripTags(a.icerik ?? '') }));
  },
};

export default mersin;
