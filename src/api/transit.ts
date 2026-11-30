// Ekranların kullandığı tek veri yüzeyi. Çağrılar seçili şehrin veri kaynağına yönlenir.
// Yeni şehir eklemek için aynı fonksiyonları sunan bir modül yazıp SOURCES'a eklemek yeterli.
import type { Source } from '@/api/common';
import ankara from '@/api/ankara';
import * as istanbul from '@/api/istanbul';
import * as izmir from '@/api/izmir';
import kayseri from '@/api/kayseri';
import manisa from '@/api/manisa';
import mersin from '@/api/mersin';
import type { CityId } from '@/constants/cities';
import { getCity } from '@/lib/store';

const SOURCES: Record<CityId, Source> = { istanbul, izmir, ankara, kayseri, manisa, mersin };

const via =
  <K extends keyof Source>(name: K): Source[K] =>
  ((...args: any[]) => (SOURCES[getCity().id][name] as any)(...args)) as Source[K];

// Otobüs
export const search = via('search');
export const getStopInfo = via('getStopInfo');
export const getStopArrivals = via('getStopArrivals');
export const getLinesAtStop = via('getLinesAtStop');
export const getRouteStops = via('getRouteStops');
export const getRouteShapes = via('getRouteShapes');
export const getTimetable = via('getTimetable');
export const getLineAlerts = via('getLineAlerts');
export const getLineNotes = via('getLineNotes');
export const getRouteVariants = via('getRouteVariants');
export const getLineMeta = via('getLineMeta');
export const getLiveBuses = via('getLiveBuses');
export const getAllStops = via('getAllStops');
export const getBusAnnouncements = via('getBusAnnouncements');

// Raylı sistemler
export const getRailLines = via('getRailLines');
export const getRailStations = via('getRailStations');
export const getAllRailStations = via('getAllRailStations');
export const getRailDirections = via('getRailDirections');
export const getRailTimes = via('getRailTimes');
export const getRailHeadways = via('getRailHeadways');
export const getTravelTimes = via('getTravelTimes');
export const getRailStatuses = via('getRailStatuses');
export const getEquipmentStatus = via('getEquipmentStatus');
export const getRailAnnouncements = via('getRailAnnouncements');
export const getTicketPrices = via('getTicketPrices');

// Vapur
export const getFerryLines = via('getFerryLines');
export const getFerryTimetable = via('getFerryTimetable');
export const getFerryCancellations = via('getFerryCancellations');
export const getPiers = via('getPiers');

// Diğer
export const getParks = via('getParks');
export const getParkDetail = via('getParkDetail');
export const getTaxiStands = via('getTaxiStands');
export const getTrafficIndex = via('getTrafficIndex');
export const getTrafficHistory = via('getTrafficHistory');

// Şehirden bağımsız yardımcılar ve tipler
export { locatePiers } from '@/api/ferry';
export type { FerryLine, FerryNotice, FerryTable, Pier } from '@/api/ferry';
export { distanceM, nearestStops } from '@/api/ibb';
export type { IettAnnouncement as BusAnnouncement, LineMeta, LiveBus, Park, StopLite, TaxiStand, TrafficIndex } from '@/api/ibb';
export type { Arrival, LineRef, RouteDirection, RouteShape, SearchItem, StopArrivals, StopInfo, Timetable } from '@/api/iett';
export type { RailDirection, RailHeadway, RailLine, RailStation } from '@/api/metro';
