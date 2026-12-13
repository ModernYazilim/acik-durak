// Canlı araçların bir durağa göre konumu: durağa doğru mu geliyor, kaç durak uzakta.
// Araç konumu ve güzergahın sıralı durakları karşılaştırılır. Aracın kendi "yakın durak" bilgisi olmayan
// şehirlerde de çalışsın diye koordinatla en yakın güzergah durağı bulunur.
import type { LiveBus, RouteShape } from '@/api/transit';
import { distanceM } from '@/api/transit';
import { t } from '@/i18n';

type Shapes = { G: RouteShape | null; D: RouteShape | null };
type Point = { lat: number; lng: number };

export type BusPosition = { bus: LiveBus; dir: 'G' | 'D'; stopsAway: number; approaching: boolean };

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
    return { bus, dir, stopsAway: stopIdx - busIdx, approaching: busIdx <= stopIdx };
  }
  return null;
}

/** "3 durak önce", "Durakta" gibi kısa metin. */
export function stopsAwayText(n: number) {
  if (n <= 0) return t('Durakta');
  if (n === 1) return t('Bir önceki durakta');
  return t('{n} durak önce', { n });
}
