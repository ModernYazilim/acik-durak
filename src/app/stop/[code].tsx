import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, ScrollViewInstance, Share, StyleSheet, View } from 'react-native';

import { distanceM } from '@/api/ibb';
import { getLinesAtStop, getLiveBuses, getRouteShapes, getStopArrivals, getStopInfo, LiveBus, RouteShape } from '@/api/transit';
import { lineColor } from '@/components/city';
import { DIR_COLORS, MapFocus, MapMarker, MapView, useMapScrollLock } from '@/components/map-view';
import { BusPosition, busPosition, stopsAwayText } from '@/lib/approach';
import { Icon } from '@/components/icon';
import { Brand, Button, Card, Chevron, Chip, Empty, ErrorBox, Eta, Group, LineBadge, Loading, Row, SectionTitle, T, timeAgo } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { remindArrival } from '@/components/home-cards';
import { openDirections, openItem } from '@/lib/nav';
import { Favorite, useCity, useStore } from '@/lib/store';

type Shapes = { G: RouteShape | null; D: RouteShape | null };

export default function StopScreen() {
  const { code, name: paramName } = useLocalSearchParams<{ code: string; name?: string }>();
  const c = useTheme();
  const city = useCity();
  const { toggleFavorite, addRecent, getFavorite, settings } = useStore();
  const [filter, setFilter] = useState<string | null>(null);
  // Listeden ya da haritadan seçilen araç: harita ona ve durağa yakınlaşır
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState(0); // "Durak" düğmesiyle odak yenilensin diye
  const [tap, setTap] = useState(0); // aynı araca tekrar dokununca da odak yenilensin diye
  const lock = useMapScrollLock();
  const scroll = useRef<ScrollViewInstance>(null);

  const info = useAsync(async () => {
    const i = await getStopInfo(code);
    addRecent({ kind: 'stop', code, name: i.name, district: i.district });
    return i;
  }, [code]);
  const arrivals = useAsync(() => getStopArrivals(code), [code], { refreshMs: settings.refreshSec * 1000 });
  const lines = useAsync(() => getLinesAtStop(code), [code]);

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
      // Harita durağa ve en yakın birkaç araca sığdırılır, uzaktakiler için uzaklaştırılmaz
      fit: i < FIT_BUSES && (!stopPos || distanceM(stopPos, b) < FIT_RADIUS_M),
    }));
    if (stopPos) out.push({ id: code, ...stopPos, label: 'D', color: Brand.green, title: name, top: true });
    return out;
  }, [buses, stopPos, code, name]);
  const fitBuses = mapMarkers.filter((m) => m.kind === 'bus' && m.fit).length;
  const selected = sel ? buses.find((x) => busId(x.bus) === sel) : undefined;
  // Seçili araç hareket ettikçe harita onu takip eder, kullanıcı haritayı elle oynatınca bırakır
  const focus: MapFocus | null = selected && stopPos
    ? { key: `${sel}-${tap}`, points: [selected.bus, stopPos], zoom: 17, follow: true }
    : view && stopPos
      ? { key: `stop-${view}`, points: [stopPos, ...mapMarkers.filter((m) => m.kind === 'bus' && m.fit)], zoom: 16 }
      : null;
  const select = (id: string) => {
    setSel(id);
    setTap((n) => n + 1);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const showStop = () => {
    setSel(null);
    setView((v) => v + 1);
  };

  const routeNames = useMemo(() => Object.fromEntries((lines.data ?? []).map((l) => [l.code, l.name])), [lines.data]);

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
              <Pressable hitSlop={10} onPress={share}>
                <Icon name="share" size={22} color="#fff" />
              </Pressable>
              <Pressable hitSlop={10} onPress={() => toggleFavorite({ kind: 'stop', code, name, district: info.data?.district })}>
                <Icon name="star" size={24} color={fav ? Brand.rail : '#fff'} filled={!!fav} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView
        ref={scroll}
        scrollEnabled={lock.scrollEnabled}
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => (arrivals.reload(), info.reload())} />}>
        {mapMarkers.length ? (
          <MapView
            style={{ height: buses.length ? 300 : 200 }}
            center={stopPos ? [stopPos.lat, stopPos.lng] : undefined}
            zoom={16}
            // Araç sayısı değişince yeniden sığdırılmaz, kullanıcının yakınlaştırdığı yer korunur
            fit={fitBuses ? `${code}-${filter ?? ''}` : undefined}
            markers={mapMarkers}
            selected={sel}
            focus={focus}
            controls
            onGesture={lock.onGesture}
            locateWith={stopPos ? [stopPos] : undefined}
            buttons={stopPos ? [{ icon: 'stop', label: t('Durağı göster'), onPress: showStop }] : undefined}
            onMarkerPress={(id) => (id.startsWith('b-') ? select(id) : showStop())}
          />
        ) : null}
        {selected ? (
          <View style={[styles.selBar, { backgroundColor: c.surface, borderColor: c.border }]}>
            <LineBadge code={selected.bus.line} color={DIR_COLORS[selected.pos?.dir ?? selected.bus.direction]} />
            <View style={{ flex: 1 }}>
              <T bold size={14} numberOfLines={1}>
                {selected.pos ? stopsAwayText(selected.pos.stopsAway) : selected.bus.heading}
              </T>
              <T dim size={12} numberOfLines={1}>
                {[selected.bus.door, selected.bus.heading ? t('{h} yönü', { h: selected.bus.heading }) : null, selected.bus.lastSeen ? selected.bus.lastSeen.slice(11, 16) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
            </View>
            <Pressable
              hitSlop={8}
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
            <Pressable hitSlop={10} onPress={showStop} accessibilityLabel={t('Kapat')}>
              <Icon name="close" size={18} color={c.neutral} />
            </Pressable>
          </View>
        ) : null}
        {city.has.liveBuses && live.data ? (
          <T dim size={12} style={{ paddingHorizontal: 16, paddingTop: 8 }}>
            {buses.length
              ? `${t('Durağa gelen {n} otobüs haritada', { n: buses.length })} · ${timeAgo(live.updatedAt)}`
              : t('Durağa doğru gelen, canlı konumu görünen otobüs yok')}
          </T>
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

        {fav ? (
          <Pressable onPress={() => router.push({ pathname: '/favorite-edit', params: { kind: 'stop', code } })}>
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
        {arrivals.data && list.length === 0 ? <Empty text={t('Şu an yaklaşan otobüs görünmüyor')} /> : null}

        <Group>
          {list.map((a, i) => {
            // Aynı hattın kaçıncı varışı olduğu, o sıradaki en yakın araçla eşleşir
            const nth = list.slice(0, i).filter((x) => x.line === a.line && !x.notStarted).length;
            const match = a.notStarted ? undefined : byLine[a.line]?.[nth];
            const away = match?.pos.stopsAway;
            const id = match ? busId(match.bus) : null;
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
                  <Pressable hitSlop={8} onPress={() => remindArrival(a, name, code)}>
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
      </ScrollView>

    </>
  );
}

const busId = (b: LiveBus) => `b-${b.line}-${b.door}`;

// Haritada sadece durağa yakın araçlar gösterilir, hattın öbür ucundakiler kalabalık yapmasın
const LIVE_RADIUS_M = 6000;
const LIVE_LINE_LIMIT = 8;
// Harita sığdırılırken durakla birlikte hesaba katılan en yakın araç sayısı ve en uzak mesafe
const FIT_BUSES = 3;
const FIT_RADIUS_M = 2500;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  note: { marginHorizontal: 16, marginBottom: 8, gap: 6 },
  selBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 10, padding: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
});
