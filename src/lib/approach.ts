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

/** "3 durak önce", "Durakta" gibi kısa metin. */
export function stopsAwayText(n: number) {
  if (n <= 0) return t('Durakta');
  if (n === 1) return t('Bir önceki durakta');
  return t('{n} durak önce', { n });
}
