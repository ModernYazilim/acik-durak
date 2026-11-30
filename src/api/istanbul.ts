// İstanbul veri kaynakları tek yüzeyde: İETT, İBB açık servisleri, Metro İstanbul, Şehir Hatları.
import { FerryNotice, getFerryCancellations as ferryCancellations } from '@/api/ferry';
import { getIettAnnouncements, getTrafficIndex as trafficIndex, TrafficIndex } from '@/api/ibb';
import { getRouteShape, RouteShape } from '@/api/iett';
import type { RailHeadway } from '@/api/metro';

export { getFerryLines, getFerryTimetable, getPiers } from '@/api/ferry';
export { getAllStops, getLineMeta, getLiveBuses, getParkDetail, getParks, getTaxiStands, getTrafficHistory } from '@/api/ibb';
export {
  getLineAlerts,
  getLineNotes,
  getLinesAtStop,
  getRouteStops,
  getRouteVariants,
  getStopArrivals,
  getStopInfo,
  getTimetable,
  search,
} from '@/api/iett';
export {
  getAllRailStations,
  getEquipmentStatus,
  getRailAnnouncements,
  getRailDirections,
  getRailLines,
  getRailStations,
  getRailStatuses,
  getRailTimes,
  getTicketPrices,
  getTravelTimes,
} from '@/api/metro';

export const getBusAnnouncements = getIettAnnouncements;

/** Ana güzergahın gidiş ve dönüş çizgileri. */
export async function getRouteShapes(line: string): Promise<{ G: RouteShape | null; D: RouteShape | null }> {
  const [G, D] = await Promise.all([getRouteShape(`${line}_G_D0`), getRouteShape(`${line}_D_D0`)]);
  return { G, D };
}

/** Metro İstanbul kalkış saatlerini verdiği için sefer sıklığı tablosu kullanılmıyor. */
export async function getRailHeadways(_lineId: number): Promise<RailHeadway[]> {
  return [];
}

export const getFerryCancellations = (): Promise<FerryNotice | null> => ferryCancellations();
export const getTrafficIndex = (): Promise<TrafficIndex | null> => trafficIndex();
