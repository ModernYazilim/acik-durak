// Ankara: EGO'nun mobil servisi (canlı varış, araç konumu) ve ego.gov.tr hareket saatleri sayfası.
// Durak koordinatı veren bir servis olmadığı için Ankara'da harita üzerinde durak ve yakındaki duraklar yok.
import { clockAfter, isTime, keyed, NONE, num, once, Source, title } from '@/api/common';
import type { Arrival, SearchItem } from '@/api/iett';
import { decodeEntities, stripTags, trLower } from '@/lib/html';
import { request, requestJson } from '@/lib/http';
import { t as tl } from '@/i18n';

const LIVE = 'https://egocptsrvand.ego.gov.tr/mblSrv14/service.asp';
const PAGE = 'https://www.ego.gov.tr/HareketSaatleri';

type Row = Record<string, any>;

async function live(params: Record<string, string>): Promise<Row[]> {
  const r = await requestJson<{ table?: Row[] }>(LIVE, { query: { VER: '3.1.0', LAN: 'tr', ...params }, headers: { 'X-Requested-With': '' } });
  return r.table ?? [];
}

const page = keyed((line: string) => request(PAGE, { method: 'POST', form: { hat_no1: line, hat_no2: 0, hat_no3: 0 }, timeoutMs: 30000, headers: { 'X-Requested-With': '' } }));

/** Hat listesi hareket saatleri sayfasındaki seçim kutusundan okunur: "(263 ) - ETLİK-..." */
const lines = once(async () => {
  // Seçim kutusu sadece bir hattın sayfasında dolu geliyor
  const html = await page('101');
  const box = /id="hat_liste_otobus"[\s\S]*?<\/select>/.exec(html)?.[0] ?? /<select[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
  const out: { code: string; name: string }[] = [];
  for (const m of box.matchAll(/<option[^>]*value="([^"]+)"[^>]*>([^<]*)/g)) {
    if (m[1] === '0') continue;
    out.push({ code: m[1].trim(), name: decodeEntities(m[2]).replace(/^\s*\([^)]*\)\s*-\s*/, '').trim() });
  }
  return out;
});

// Durak adını veren bir servis yok; hat sayfalarında görülen adlar burada tutulur
const stopNames = new Map<string, string>();

type LineStop = { order: number; code: string; name: string; address: string };

function parseStops(html: string): LineStop[] {
  const table = /route-table[\s\S]*?<\/table>/.exec(html)?.[0] ?? '';
  const out: LineStop[] = [];
  for (const tr of table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const td = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => stripTags(x[1]));
    if (td.length < 3 || !/^\d+$/.test(td[1])) continue;
    const s = { order: parseInt(td[0], 10) || out.length + 1, code: td[1], name: title(td[2]), address: td[3] ?? '' };
    stopNames.set(s.code, s.name);
    out.push(s);
  }
  return out;
}

const kv = (html: string, key: string) => {
  const m = new RegExp(`<td class="key">${key}</td>\\s*<td class="sep">:</td>\\s*<td>([\\s\\S]*?)</td>`).exec(html);
  return m ? stripTags(m[1]) : '';
};

const isLive = (r: Row) => r.arac_no && r.arac_no !== '-' && Number.isFinite(num(r.lat));

const ankara: Source = {
  ...NONE,

  /** Durak listesi olmadığı için durak sadece numarasıyla aranabilir. */
  async search(key) {
    const q = trLower(key.trim());
    if (!q) return [];
    const out: SearchItem[] = (await lines())
      .filter((l) => trLower(l.code).startsWith(q) || trLower(l.name).includes(q))
      .sort((a, b) => Number(trLower(b.code) === q) - Number(trLower(a.code) === q) || a.code.localeCompare(b.code, 'tr', { numeric: true }))
      .slice(0, 25)
      .map((l) => ({ kind: 'line', code: l.code, name: l.name }));
    if (/^\d{5}$/.test(q)) out.unshift({ kind: 'stop', code: q, name: stopNames.get(q) ?? tl('{code} numaralı durak', { code: q }) });
    return out;
  },

  async getStopInfo(code) {
    return { code, name: stopNames.get(code) ?? tl('{code} numaralı durak', { code }), district: '' };
  },

  async getStopArrivals(code) {
    const rows = await live({ FNC: 'Otobusler', DURAK: code });
    const arrivals: Arrival[] = rows
      .filter((r) => r.hat_no && !/geçti/i.test(String(r.sure ?? '')))
      .map((r) => {
        const sec = num(r.saniye);
        if (isLive(r) && Number.isFinite(sec)) {
          const extra = [String(r.detay ?? '').replace(/[‚,]\s*/g, ', '), r.plaka_no].filter(Boolean).join(' · ');
          return { line: String(r.hat_no), route: String(r.hat_ad ?? ''), minutes: Math.max(0, Math.round(sec / 60)), time: clockAfter(sec), notStarted: false, extra: extra || undefined, raw: '' };
        }
        // Araç yoksa servis ilk duraktan sonraki kalkış saatini yazar
        const t = /(\d{1,2}:\d{2})/.exec(String(r.sure ?? ''))?.[1];
        return { line: String(r.hat_no), route: String(r.hat_ad ?? ''), notStarted: false, extra: t ? tl('Yolda araç yok, ilk duraktan {time} kalkışlı', { time: t }) : tl('Yolda araç yok'), raw: String(r.sure ?? '') };
      })
      .sort((a, b) => (a.minutes ?? 9999) - (b.minutes ?? 9999));
    return { arrivals, notes: [], announcements: [] };
  },

  async getLinesAtStop(code) {
    const seen = new Set<string>();
    return (await live({ FNC: 'Otobusler', DURAK: code }))
      .filter((r) => r.hat_no && !seen.has(String(r.hat_no)) && seen.add(String(r.hat_no)))
      .map((r) => ({ code: String(r.hat_no), name: String(r.hat_ad ?? '') }))
      .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
  },

  async getRouteStops(line) {
    const list = parseStops(await page(line));
    if (!list.length) return [];
    return [{ title: tl('Güzergah'), stops: list.map((s) => ({ order: s.order, code: s.code, name: s.name, district: s.address })) }];
  },

  async getTimetable(line) {
    const html = await page(line);
    const table = /<table class="hs-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? '';
    const labels = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => stripTags(m[1]));
    const cells = [...table.matchAll(/<td class="hs-times">([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const days = labels.map((label, i) => ({
      label,
      times: (cells[i] ?? '')
        .split(/<br\s*\/?>/)
        .map((x) => stripTags(x))
        .map((x) => /^(\d{2}:\d{2})\s*(.*)$/.exec(x))
        .filter((m): m is RegExpExecArray => !!m && isTime(m[1]))
        .map((m) => {
          const note = m[2].replace(/^-$/, '').trim();
          return { time: m[1], note: note ? '*' : undefined, highlighted: !!note };
        }),
    }));
    return days.some((d) => d.times.length) ? [{ title: tl('İlk duraktan kalkış'), days }] : [];
  },

  async getLineNotes(line) {
    const html = await page(line);
    const cells = [...(/<table class="hs-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? '').matchAll(/<td class="hs-times">([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    // Yıldızlı saatlerin açıklamaları (ör. "06:20 20813 nolu duraktan başlar")
    const marked = new Set<string>();
    cells.forEach((c) =>
      c.split(/<br\s*\/?>/).forEach((x) => {
        const m = /^(\d{2}:\d{2})\s+(.+)$/.exec(stripTags(x));
        if (m && m[2].trim() !== '-') marked.add(`* ${m[1]}: ${m[2].trim()}`);
      }),
    );
    const note = stripTags(/<p class="hs-note">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '');
    return {
      notes: [...marked, note].filter(Boolean),
      info: [
        ['Kalkış yeri', kv(html, 'Kalkış Yeri')],
        ['Varış yeri', kv(html, 'Varış Yeri')],
        ['Mesafe', kv(html, 'Mesafesi')],
        ['Süre', kv(html, 'Süresi')],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `${tl(k)}: ${v}`),
    };
  },

  async getLiveBuses(line) {
    return (await live({ FNC: 'Otobus', HAT: line })).filter(isLive).map((r) => ({
      door: String(r.plaka_no ?? r.arac_no),
      lat: num(r.lat),
      lng: num(r.lng),
      line,
      routeCode: '',
      direction: 'G' as const,
      heading: stopNames.get(String(r.durak_no)) ?? 'Seferde',
      lastSeen: String(r.konum_tarihi ?? ''),
      nearStop: r.durak_no ? String(r.durak_no) : undefined,
    }));
  },

  async getLineMeta(line) {
    const l = (await lines()).find((x) => x.code === line);
    return l ? { code: l.code, name: l.name } : null;
  },
};

export default ankara;
