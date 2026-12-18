// Canlı araçların bir durağa göre konumu: durağa doğru mu geliyor, kaç durak uzakta.
// Araç konumu ve güzergahın sıralı durakları karşılaştırılır. Aracın kendi "yakın durak" bilgisi olmayan
// şehirlerde de çalışsın diye koordinatla en yakın güzergah durağı bulunur.
import type { LiveBus, RouteShape } from '@/api/transit';
import { distanceM } from '@/api/transit';
import { t } from '@/i18n';

type Shapes = { G: RouteShape | null; D: RouteShape | null };
type Point = { lat: number; lng: number };

export type BusPosition = { bus: LiveBus; dir: 'G' | 'D'; stopsAway: number; approaching: boolean; busIdx: number; stopIdx: number };

// Durak güzergahta bu mesafeden uzaksa o yön bu duraktan geçmiyor sayılır
const STOP_MATCH_M = 250;
// Araç güzergah duraklarının hiçbirine bu kadar yakın değilse güzergah dışında (garaj, sapma) sayılır
const BUS_MATCH_M = 800;

function nearestIndex(stops: Point[], p: Point, maxM: number) {
  let best = -1;
  let bestD = Infinity;
  stops.forEach((s, i) => {
    const d = distanceM(s, p);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return bestD <= maxM ? best : -1;
}

/** Aracın durağa göre konumu. Güzergah bilinmiyorsa ya da araç güzergahta değilse null. */
export function busPosition(bus: LiveBus, shapes: Shapes | undefined, stop: Point): BusPosition | null {
  if (!shapes) return null;
  const order: ('G' | 'D')[] = bus.direction === 'D' ? ['D', 'G'] : ['G', 'D'];
  for (const dir of order) {
    const stops = shapes[dir]?.stops;
    if (!stops?.length) continue;
    const stopIdx = nearestIndex(stops, stop, STOP_MATCH_M);
    if (stopIdx < 0) continue;
    const busIdx = nearestIndex(stops, bus, BUS_MATCH_M);
    if (busIdx < 0) continue;
    return { bus, dir, stopsAway: stopIdx - busIdx, approaching: busIdx <= stopIdx, busIdx, stopIdx };
  }
  return null;
}

/**
 * Aracın durağa kadar gideceği yol: güzergah çizgisinin araca en yakın noktasından durağa en yakın noktasına kadarki kısmı.
 * Araç durağı geçmişse ya da çizgi yoksa null.
 */
export function pathToStop(shape: RouteShape | null | undefined, bus: Point, stop: Point): [number, number][] | null {
  const pts = (shape?.lines ?? []).flat();
  if (pts.length < 2) return null;
  const near = (p: Point) => {
    let best = 0;
    let bestD = Infinity;
    pts.forEach(([lat, lng], i) => {
      const d = (lat - p.lat) ** 2 + (lng - p.lng) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const a = near(bus);
  const b = near(stop);
  if (a >= b) return null;
  return [[bus.lat, bus.lng], ...pts.slice(a + 1, b + 1), [stop.lat, stop.lng]];
}

// Araç güzergah çizgisine bu mesafeden uzaksa yönü çizgiden çıkarılmaz (garaj, sapma)
const ROUTE_MATCH_M = 120;
// Yön, aracın önündeki bu kadarlık yoldan alınır: kavşaktaki kısa kırılmalar oku oynatmasın
const LOOK_AHEAD_M = 40;

const rad = (d: number) => (d * Math.PI) / 180;
function bearing(a: Point, b: Point) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Aracın güzergaha göre gittiği yön (derece, kuzey 0). Araç kendi yönünün güzergah çizgisine oturtulur,
 * önündeki kısa yolun yönü alınır. Çizgi ters sırada kaydedilmişse güzergah duraklarının sırasıyla düzeltilir.
 * Araç güzergahta değilse undefined.
 */
export function routeHeading(shape: RouteShape | null | undefined, bus: Point): number | undefined {
  if (!shape) return undefined;
  // Araca en yakın çizgi parçası: düzlemde izdüşüm, kısa mesafelerde yeterince doğru
  let best: { line: [number, number][]; i: number; t: number; d: number } | null = null;
  const kx = Math.cos(rad(bus.lat));
  for (const line of shape.lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [aLat, aLng] = line[i];
      const [bLat, bLng] = line[i + 1];
      const dx = (bLng - aLng) * kx;
      const dy = bLat - aLat;
      const len2 = dx * dx + dy * dy;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, (((bus.lng - aLng) * kx) * dx + (bus.lat - aLat) * dy) / len2));
      const d = distanceM(bus, { lat: aLat + dy * t, lng: aLng + (bLng - aLng) * t });
      if (!best || d < best.d) best = { line, i, t, d };
    }
  }
  if (!best || best.d > ROUTE_MATCH_M) return undefined;

  // İzdüşüm noktasından çizgi boyunca LOOK_AHEAD_M ileri gidilir
  const { line, i, t } = best;
  const from = { lat: line[i][0] + (line[i + 1][0] - line[i][0]) * t, lng: line[i][1] + (line[i + 1][1] - line[i][1]) * t };
  let to = { lat: line[i + 1][0], lng: line[i + 1][1] };
  let walked = distanceM(from, to);
  for (let j = i + 2; j < line.length && walked < LOOK_AHEAD_M; j++) {
    const next = { lat: line[j][0], lng: line[j][1] };
    walked += distanceM(to, next);
    to = next;
  }
  let h = bearing(from, to);

  // Çizginin yönünü sıralı duraklarla doğrula: çizginin başı sonraki bir durağa, sonu önceki bir durağa
  // yakınsa çizgi ters kaydedilmiştir, ok çevrilir
  const stops = shape.stops;
  if (stops.length >= 2) {
    const first = nearestIndex(stops, { lat: line[0][0], lng: line[0][1] }, Infinity);
    const last = nearestIndex(stops, { lat: line[line.length - 1][0], lng: line[line.length - 1][1] }, Infinity);
    if (first > last) h = (h + 180) % 360;
  }
  return h;
}

/** "3 durak önce", "Durakta" gibi kısa metin. */
export function stopsAwayText(n: number) {
  if (n <= 0) return t('Durakta');
  if (n === 1) return t('Bir önceki durakta');
  return t('{n} durak önce', { n });
}
