import { router, Stack, useLocalSearchParams } from 'expo-router';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { distanceM } from '@/api/ibb';
import { getLinesAtStop, getLiveBuses, getRouteShapes, getStopArrivals, getStopInfo, LiveBus, RouteShape } from '@/api/transit';
import { lineColor } from '@/components/city';
import { DIR_COLORS, MapFocus, MapLine, MapMarker, MapView } from '@/components/map-view';
import { BusPosition, busPosition, pathToStop, routeHeading, stopsAwayText } from '@/lib/approach';
import { GetOffButton } from '@/components/get-off';
import { Icon } from '@/components/icon';
import { Brand, Button, Card, Chevron, Chip, Empty, ErrorBox, favA11y, Eta, Group, LineBadge, Loading, Row, SectionTitle, T, timeAgo } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { remindArrival } from '@/components/home-cards';
import { canTrackOnLockScreen, startTracking, stopTracking, updateTracking, useTrackedId } from '@/lib/live-activity';
import { openDirections, openItem } from '@/lib/nav';
import { noteValueMoment } from '@/lib/rating';
import { Favorite, useCity, useRecent, useStore } from '@/lib/store';

type Shapes = { G: RouteShape | null; D: RouteShape | null };

export default function StopScreen() {
  const { code, name: paramName } = useLocalSearchParams<{ code: string; name?: string }>();
  const c = useTheme();
  const city = useCity();
  const { toggleFavorite, getFavorite, settings } = useStore();
  const [filter, setFilter] = useState<string | null>(null);
  // Listeden ya da haritadan seçilen araç: harita ona ve durağa yakınlaşır
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState(0); // "Durak" düğmesiyle odak yenilensin diye
  const [tap, setTap] = useState(0); // aynı araca tekrar dokununca da odak yenilensin diye
  // Harita ekranın tamamında, bilgiler alttan çekilen panelde. Panelin yüksekliği haritanın görünen alanını belirler.
  const sheet = useRef<BottomSheet>(null);
  const [boxH, setBoxH] = useState(0);
  const [snap, setSnap] = useState(1);

  const info = useAsync(() => getStopInfo(code), [code]);
  useRecent(info.data ? { kind: 'stop', code, name: info.data.name, district: info.data.district } : null);
  const arrivals = useAsync(() => getStopArrivals(code), [code], { refreshMs: settings.refreshSec * 1000 });
  const lines = useAsync(() => getLinesAtStop(code), [code]);
  // Varış süreleri ilk kez geldiğinde puanlama için "fayda anı" sayılır, ekran başına bir kez
  const hasArrivals = (arrivals.data?.arrivals.length ?? 0) > 0;
  const counted = useRef(false);
  useEffect(() => {
    if (!hasArrivals || counted.current) return;
    counted.current = true;
    noteValueMoment();
  }, [hasArrivals]);

  const name = info.data?.name ?? paramName ?? code;
  const lineCodes = useMemo(() => [...new Set((arrivals.data?.arrivals ?? []).map((a) => a.line))], [arrivals.data]);
  const list = (arrivals.data?.arrivals ?? []).filter((a) => !filter || a.line === filter);
  // Duraktaki yaklaşan hatların canlı araçları haritada gösterilir
  const liveLines = lineCodes.slice(0, LIVE_LINE_LIMIT);
  const live = useAsync(
    async () => {
      const res = await Promise.allSettled(liveLines.map((l) => getLiveBuses(l)));
      return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    },
    [liveLines.join(',')],
    { refreshMs: 20000, enabled: city.has.liveBuses && liveLines.length > 0 },
  );
  // Araçların durağa gelip gelmediğini anlamak için hatların güzergah durakları, bir kez yüklenir
  const routeShapes = useAsync(
    async () => {
      const res = await Promise.allSettled(liveLines.map((l) => getRouteShapes(l)));
      return Object.fromEntries(liveLines.flatMap((l, i) => (res[i].status === 'fulfilled' ? [[l, (res[i] as PromiseFulfilledResult<Shapes>).value]] : [])));
    },
    [liveLines.join(',')],
    { enabled: city.has.liveBuses && liveLines.length > 0 },
  );
  const lat = info.data?.lat;
  const lng = info.data?.lng;
  const stopPos = useMemo(() => (lat && lng ? { lat, lng } : null), [lat, lng]);
  // Güzergahı bilinen araçlardan sadece durağa doğru gelenler, bilinmeyenlerden durağa yakın olanlar gösterilir
  const buses = useMemo(() => {
    const out: { bus: LiveBus; pos: BusPosition | null }[] = [];
    (live.data ?? []).forEach((b) => {
      if (!Number.isFinite(b.lat) || !Number.isFinite(b.lng) || (filter && b.line !== filter)) return;
      const pos = stopPos ? busPosition(b, routeShapes.data?.[b.line], stopPos) : null;
      if (pos ? !pos.approaching : stopPos && distanceM(stopPos, b) > LIVE_RADIUS_M) return;
      out.push({ bus: b, pos });
    });
    return out.sort((a, b) => (a.pos?.stopsAway ?? 99) - (b.pos?.stopsAway ?? 99));
  }, [live.data, routeShapes.data, filter, stopPos]);
  // Her hattın durağa en yakın araçları, listedeki varış sırasıyla eşleştirilir
  const byLine = useMemo(() => {
    const m: Record<string, { bus: LiveBus; pos: BusPosition }[]> = {};
    buses.forEach(({ bus, pos }) => {
      if (pos) (m[bus.line] ??= []).push({ bus, pos });
    });
    return m;
  }, [buses]);
  const mapMarkers = useMemo(() => {
    const out: MapMarker[] = buses.map(({ bus: b, pos }, i) => ({
      id: busId(b),
      lat: b.lat,
      lng: b.lng,
      label: b.line,
      color: DIR_COLORS[pos?.dir ?? b.direction],
      title: [`${b.line} · ${b.door}`, pos ? stopsAwayText(pos.stopsAway) : null, b.heading ? t('{h} yönü', { h: b.heading }) : null, b.lastSeen ? b.lastSeen.slice(11, 16) : null]
        .filter(Boolean)
        .join(' · '),
      kind: 'bus',
      heading: routeHeading(routeShapes.data?.[b.line]?.[pos?.dir ?? b.direction], b),
      // Harita durağa ve en yakın birkaç araca sığdırılır, uzaktakiler için uzaklaştırılmaz
      fit: i < FIT_BUSES && (!stopPos || distanceM(stopPos, b) < FIT_RADIUS_M),
    }));
    if (stopPos) out.push({ id: code, ...stopPos, label: 'D', color: Brand.green, title: name, top: true });
    return out;
  }, [buses, stopPos, code, name, routeShapes.data]);
  const fitBuses = mapMarkers.filter((m) => m.kind === 'bus' && m.fit).length;
  const selected = sel ? buses.find((x) => busId(x.bus) === sel) : undefined;
  // Seçili aracın durağa kadar gideceği yol ve aradaki duraklar haritada vurgulanır
  const selShape = selected?.pos ? routeShapes.data?.[selected.bus.line]?.[selected.pos.dir] : undefined;
  const selPath = selected?.pos && stopPos ? pathToStop(selShape, selected.bus, stopPos) : null;
  const selColor = selected ? DIR_COLORS[selected.pos?.dir ?? selected.bus.direction] : undefined;
  const mapLines: MapLine[] = selPath && selColor ? [{ coords: selPath, color: selColor, width: 6 }] : [];
  const pathStops: MapMarker[] =
    selected?.pos && selShape && selColor
      ? selShape.stops.slice(selected.pos.busIdx + 1, selected.pos.stopIdx).map((x, i) => ({ id: `ps-${i}`, lat: x.lat, lng: x.lng, size: 9, color: selColor, title: x.name, fit: false }))
      : [];
  // Seçili araç hareket ettikçe harita onu takip eder, kullanıcı haritayı elle oynatınca bırakır
  const focus: MapFocus | null = selected && stopPos
    ? { key: `${sel}-${tap}`, points: [selected.bus, stopPos], zoom: 17, follow: true }
    : view && stopPos
      ? { key: `stop-${view}`, points: [stopPos, ...mapMarkers.filter((m) => m.kind === 'bus' && m.fit)], zoom: 16 }
      : null;
  const select = (id: string) => {
    setSel(id);
    setTap((n) => n + 1);
    sheet.current?.snapToIndex(0);
  };
  const showStop = () => {
    setSel(null);
    setView((v) => v + 1);
    if (snap > 1) sheet.current?.snapToIndex(1);
  };
  const snapPoints = [SHEET_PEEK, '50%', '92%'];
  // Harita, panelin kapattığı alanın üstünde kalan kısma göre ortalanır
  const inset = boxH ? (snap === 0 ? SHEET_PEEK : Math.round(boxH * 0.5)) : 0;

  // Varış satırları ve her satırın eşleştiği canlı araç (aynı hattın kaçıncı varışıysa o sıradaki en yakın araç)
  const rows = list.map((a, i) => {
    const nth = list.slice(0, i).filter((x) => x.line === a.line && !x.notStarted).length;
    const match = a.notStarted ? undefined : byLine[a.line]?.[nth];
    return { a, match, id: match ? busId(match.bus) : null };
  });
  const selRow = sel ? rows.find((r) => r.id === sel) : undefined;

  const routeNames = useMemo(() => Object.fromEntries((lines.data ?? []).map((l) => [l.code, l.name])), [lines.data]);

  // Kilit ekranında takip edilen otobüs (iOS): yeni tahmin geldikçe sayaç güncellenir
  const tracked = useTrackedId();
  const trackedRow = tracked ? rows.find((r) => r.id === tracked) : undefined;
  const trackedMin = trackedRow?.a.minutes;
  const trackedAway = trackedRow?.match?.pos.stopsAway;
  useEffect(() => {
    if (tracked && trackedMin !== undefined)
      updateTracking(tracked, trackedMin, trackedAway !== undefined ? stopsAwayText(trackedAway) : '');
  }, [tracked, trackedMin, trackedAway]);
  const toggleTrack = () => {
    if (!selected || !selRow || selRow.a.minutes === undefined) return;
    if (tracked === sel) return stopTracking();
    startTracking(
      sel!,
      selRow.a.minutes,
      {
        line: selected.bus.line,
        color: DIR_COLORS[selected.pos?.dir ?? selected.bus.direction],
        stop: name,
        route: selRow.a.route || routeNames[selected.bus.line] || '',
        status: selected.pos ? stopsAwayText(selected.pos.stopsAway) : '',
        label: t('Durak:'),
      },
      `acikdurak://stop/${code}`,
    );
  };

  const fav = getFavorite({ kind: 'stop', code }) as Extract<Favorite, { kind: 'stop' }> | undefined;

  const share = () =>
    Share.share({ message: [t('{name} durağı ({code}), {city}', { name, code, city: city.name }), city.stopUrl?.(code)].filter(Boolean).join('\n') });

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
              <Pressable hitSlop={10} onPress={share} accessibilityRole="button" accessibilityLabel={t('Paylaş')}>
                <Icon name="share" size={22} color="#fff" />
              </Pressable>
              <Pressable hitSlop={10} onPress={() => toggleFavorite({ kind: 'stop', code, name, district: info.data?.district })} {...favA11y(!!fav)}>
                <Icon name="star" size={24} color={fav ? Brand.rail : '#fff'} filled={!!fav} />
              </Pressable>
            </View>
          ),
        }}
      />
      <View style={{ flex: 1, backgroundColor: c.background }} onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}>
        <MapView
          style={StyleSheet.absoluteFill}
          center={stopPos ? [stopPos.lat, stopPos.lng] : undefined}
          zoom={16}
          // Araç sayısı değişince yeniden sığdırılmaz, kullanıcının yakınlaştırdığı yer korunur
          fit={fitBuses ? `${code}-${filter ?? ''}` : undefined}
          markers={pathStops.length ? [...pathStops, ...mapMarkers] : mapMarkers}
          lines={mapLines}
          selected={sel}
          focus={focus}
          controls
          insetBottom={inset}
          locateWith={stopPos ? [stopPos] : undefined}
          buttons={stopPos ? [{ icon: 'stop', label: t('Durağı göster'), onPress: showStop }] : undefined}
          onMarkerPress={(id) => (id.startsWith('b-') ? select(id) : showStop())}
        />
        {boxH ? (
          <BottomSheet
            ref={sheet}
            index={1}
            snapPoints={snapPoints}
            onChange={(i) => i >= 0 && setSnap(i)}
            enableDynamicSizing={false}
            backgroundStyle={{ backgroundColor: c.background }}
            handleIndicatorStyle={{ backgroundColor: c.neutral }}>
            <BottomSheetScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {selected ? (
          <View style={[styles.selCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <LineBadge code={selected.bus.line} color={DIR_COLORS[selected.pos?.dir ?? selected.bus.direction]} />
            <View style={{ flex: 1 }}>
              <T bold size={15} numberOfLines={1}>
                {selected.pos ? stopsAwayText(selected.pos.stopsAway) : selected.bus.heading}
              </T>
              <T dim size={12} numberOfLines={1}>
                {[selected.bus.door, selected.bus.heading ? t('{h} yönü', { h: selected.bus.heading }) : null, selected.bus.lastSeen ? t('son konum {time}', { time: selected.bus.lastSeen.slice(11, 16) }) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
              <Pressable accessibilityRole="button"
                hitSlop={8}
                style={{ alignSelf: 'flex-start', marginTop: 4 }}
                onPress={() =>
                  router.push({
                    pathname: '/line/[code]',
                    params: { code: selected.bus.line, name: routeNames[selected.bus.line] ?? '', door: selected.bus.door, slat: String(stopPos?.lat ?? ''), slng: String(stopPos?.lng ?? '') },
                  })
                }>
                <T size={13} color={c.link} style={{ fontWeight: '600' }}>
                  {t('Hattı gör')}
                </T>
              </Pressable>
              {canTrackOnLockScreen && selRow?.a.minutes !== undefined ? (
                <Pressable accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={toggleTrack}>
                  <T size={13} color={c.link} style={{ fontWeight: '600' }}>
                    {tracked === sel ? t('Kilit ekranı takibini bırak') : t('Kilit ekranında takip et')}
                  </T>
                </Pressable>
              ) : null}
            </View>
            {selRow?.a.minutes !== undefined ? <Eta minutes={selRow.a.minutes} size={30} live /> : null}
            <Pressable accessibilityRole="button" hitSlop={10} onPress={showStop} accessibilityLabel={t('Kapat')} style={{ alignSelf: 'flex-start' }}>
              <Icon name="close" size={18} color={c.neutral} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <T display bold size={26}>
              {name}
            </T>
            <T dim size={13}>
              {[info.data?.district, t('Durak kodu {code}', { code })].filter(Boolean).join(' · ')}
            </T>
          </View>
          {info.data?.lat && info.data.lng ? (
            <Button title={t('Yol tarifi')} onPress={() => openDirections({ lat: info.data!.lat!, lng: info.data!.lng!, label: name })} color={Brand.blue} />
          ) : null}
        </View>
        {info.data?.lat && info.data.lng ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <GetOffButton stop={{ code, name, lat: info.data.lat, lng: info.data.lng }} />
          </View>
        ) : null}

        {city.has.liveBuses && live.data ? (
          <T dim size={12} style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
            {buses.length
              ? `${t('Durağa gelen {n} otobüs haritada', { n: buses.length })} · ${timeAgo(live.updatedAt)}`
              : t('Durağa doğru gelen, canlı konumu görünen otobüs yok')}
          </T>
        ) : null}

        {fav ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/favorite-edit', params: { kind: 'stop', code } })}>
            <T size={13} color={c.link} style={{ paddingHorizontal: 16 }}>
              {fav.alias ? `${t('Favorilerinde "{alias}" olarak kayıtlı', { alias: fav.alias })} · ` : `${t('Favorilerinde')} · `}
              {fav.lines?.length ? `${t('{lines} hatları seçili', { lines: fav.lines.join(', ') })} · ` : ''}
              {t('düzenle')}
            </T>
          </Pressable>
        ) : null}

        <SectionTitle right={<T dim size={12}>{arrivals.loading ? t('Yenileniyor') : t('Güncelleme {ago}', { ago: timeAgo(arrivals.updatedAt) })}</T>}>
          {t('Yaklaşan otobüsler')}
        </SectionTitle>

        {lineCodes.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={t('Tümü')} active={!filter} onPress={() => setFilter(null)} />
            {lineCodes.map((l) => (
              <Chip key={l} label={l} active={filter === l} onPress={() => setFilter(filter === l ? null : l)} />
            ))}
          </ScrollView>
        ) : null}

        <View style={{ paddingHorizontal: 16 }}>
          <ErrorBox error={arrivals.error} onRetry={arrivals.reload} />
        </View>
        {!arrivals.data && arrivals.loading ? <Loading /> : null}
        {arrivals.data && list.length === 0 ? <Empty text={t('Şu an yaklaşan otobüs görünmüyor')} mascot="waiting" /> : null}

        <Group>
          {rows.map(({ a, match, id }, i) => {
            const away = match?.pos.stopsAway;
            return (
            <Row
              key={`${a.line}-${i}`}
              // Canlı konumu bilinen otobüse dokununca harita o araca odaklanır, yoksa hat sayfası açılır
              onPress={() => (id ? select(id) : openItem({ kind: 'line', code: a.line, name: routeNames[a.line] ?? a.route }))}
              style={id && id === sel ? { backgroundColor: c.backgroundSelected } : undefined}
              left={<LineBadge code={a.line} color={lineColor(a.line)} />}
              title={a.route || routeNames[a.line] || a.line}
              subtitle={[
                away !== undefined ? stopsAwayText(away) : null,
                a.time ? t('Tahmini varış {time}', { time: a.time }) : null,
                a.notStarted ? t('Henüz sefere başlamadı / sinyal yok') : null,
                a.extra,
                id ? t('Haritada gör') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {a.minutes !== undefined && a.minutes > 1 ? (
                  <Pressable hitSlop={8} onPress={() => remindArrival(a, name, code)} accessibilityRole="button" accessibilityLabel={t('{line} için hatırlatıcı kur', { line: a.line })}>
                    <Icon name="bell" size={22} color={c.neutral} />
                  </Pressable>
                ) : null}
                <Eta minutes={a.minutes} size={30} live />
                </View>
              }
            />
            );
          })}
        </Group>

        {arrivals.data?.announcements.length ? (
          <>
            <SectionTitle>{t('Duyurular')}</SectionTitle>
            {arrivals.data.announcements.map((a, i) => (
              <Card key={i} style={styles.note}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                  <LineBadge code={a.line} color={Brand.orange} />
                  <T size={14} style={{ flex: 1 }}>
                    {a.text}
                  </T>
                </View>
              </Card>
            ))}
          </>
        ) : null}

        <SectionTitle>{t('Bu duraktan geçen hatlar')}</SectionTitle>
        {lines.loading && !lines.data ? <Loading /> : null}
        <Group>
          {(lines.data ?? []).map((l) => (
            <Row
              key={l.code}
              onPress={() => openItem({ kind: 'line', code: l.code, name: l.name })}
              left={<LineBadge code={l.code} color={lineColor(l.code)} />}
              title={l.name}
              right={<Chevron />}
            />
          ))}
        </Group>

        {arrivals.data?.notes.length ? (
          <Card style={[styles.note, { marginTop: 16 }]}>
            {arrivals.data.notes.map((n, i) => (
              <T key={i} dim size={12}>
                {n}
              </T>
            ))}
          </Card>
        ) : null}
            </BottomSheetScrollView>
          </BottomSheet>
        ) : null}
      </View>
    </>
  );
}

const busId = (b: LiveBus) => `b-${b.line}-${b.door}`;

// Haritada sadece durağa yakın araçlar gösterilir, hattın öbür ucundakiler kalabalık yapmasın
const LIVE_RADIUS_M = 6000;
const LIVE_LINE_LIMIT = 8;
// Panel en aşağıdayken görünen yükseklik: seçili araç kartı ya da durak adı sığar
const SHEET_PEEK = 170;
// Harita sığdırılırken durakla birlikte hesaba katılan en yakın araç sayısı ve en uzak mesafe
const FIT_BUSES = 3;
const FIT_RADIUS_M = 2500;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  note: { marginHorizontal: 16, marginBottom: 8, gap: 6 },
  selCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 4, marginBottom: 4, padding: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
});
