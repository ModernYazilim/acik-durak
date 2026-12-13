import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';

import { CaptchaRequired, DurakDetail, findStopKey, getPassingDetail } from '@/api/durak';
import { distanceM } from '@/api/ibb';
import { getLinesAtStop, getLiveBuses, getRouteShapes, getStopArrivals, getStopInfo, LiveBus, RouteShape } from '@/api/transit';
import { lineColor } from '@/components/city';
import { CaptchaSheet } from '@/components/captcha-sheet';
import { DIR_COLORS, MapMarker, MapView } from '@/components/map-view';
import { BusPosition, busPosition, stopsAwayText } from '@/lib/approach';
import { Icon } from '@/components/icon';
import { Brand, Button, Card, Chevron, Chip, Empty, ErrorBox, Eta, Group, LineBadge, Loading, minutesColor, Row, SectionTitle, Separator, T, timeAgo } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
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

  const info = useAsync(async () => {
    const i = await getStopInfo(code);
    addRecent({ kind: 'stop', code, name: i.name, district: i.district });
    return i;
  }, [code]);
  const arrivals = useAsync(() => getStopArrivals(code), [code], { refreshMs: settings.refreshSec * 1000 });
  const lines = useAsync(() => getLinesAtStop(code), [code]);

  // durak.iett.gov.tr araç detayları
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [stopKey, setStopKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<DurakDetail | null>(null);
  const [detailErr, setDetailErr] = useState<string | null>(null);

  const startDetail = async () => {
    setDetailErr(null);
    try {
      const key = stopKey ?? (await findStopKey(code));
      if (!key) throw new Error('Durak İETT durak servisinde bulunamadı');
      setStopKey(key);
      try {
        setDetail(await getPassingDetail(key));
      } catch (e) {
        if (e instanceof CaptchaRequired) setCaptchaOpen(true);
        else throw e;
      }
    } catch (e) {
      setDetailErr(e instanceof Error ? e.message : 'Hata');
    }
  };

  const afterCaptcha = async () => {
    setCaptchaOpen(false);
    if (!stopKey) return;
    try {
      setDetail(await getPassingDetail(stopKey));
    } catch (e) {
      setDetailErr(e instanceof Error ? e.message : 'Hata');
    }
  };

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
  const awayByLine = useMemo(() => {
    const m: Record<string, number[]> = {};
    buses.forEach(({ bus, pos }) => {
      if (pos) (m[bus.line] ??= []).push(pos.stopsAway);
    });
    return m;
  }, [buses]);
  const mapMarkers = useMemo(() => {
    const out: MapMarker[] = buses.map(({ bus: b, pos }, i) => ({
      id: `b-${b.line}-${b.door}`,
      lat: b.lat,
      lng: b.lng,
      label: b.line,
      color: DIR_COLORS[pos?.dir ?? b.direction],
      title: [`${b.line} · ${b.door}`, pos ? stopsAwayText(pos.stopsAway) : null, b.heading ? `${b.heading} yönü` : null, b.lastSeen ? b.lastSeen.slice(11, 16) : null]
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

  const routeNames = useMemo(() => Object.fromEntries((lines.data ?? []).map((l) => [l.code, l.name])), [lines.data]);

  const fav = getFavorite({ kind: 'stop', code }) as Extract<Favorite, { kind: 'stop' }> | undefined;

  const share = () =>
    Share.share({ message: [`${name} durağı (${code}), ${city.name}`, city.stopUrl?.(code)].filter(Boolean).join('\n') });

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
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => (arrivals.reload(), info.reload())} />}>
        {mapMarkers.length ? (
          <MapView
            style={{ height: buses.length ? 240 : 180 }}
            center={stopPos ? [stopPos.lat, stopPos.lng] : undefined}
            zoom={16}
            fit={fitBuses ? `${code}-${filter ?? ''}-${fitBuses}` : undefined}
            markers={mapMarkers}
          />
        ) : null}
        {city.has.liveBuses && live.data ? (
          <T dim size={12} style={{ paddingHorizontal: 16, paddingTop: 8 }}>
            {buses.length
              ? `Durağa gelen ${buses.length} otobüs haritada · ${timeAgo(live.updatedAt)}`
              : 'Durağa doğru gelen, canlı konumu görünen otobüs yok'}
          </T>
        ) : null}

        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <T display bold size={26}>
              {name}
            </T>
            <T dim size={13}>
              {[info.data?.district, `Durak kodu ${code}`].filter(Boolean).join(' · ')}
            </T>
          </View>
          {info.data?.lat && info.data.lng ? (
            <Button title="Yol tarifi" onPress={() => openDirections({ lat: info.data!.lat!, lng: info.data!.lng!, label: name })} color={Brand.blue} />
          ) : null}
        </View>

        {fav ? (
          <Pressable onPress={() => router.push({ pathname: '/favorite-edit', params: { kind: 'stop', code } })}>
            <T size={13} color={c.link} style={{ paddingHorizontal: 16 }}>
              {fav.alias ? `Favorilerinde "${fav.alias}" olarak kayıtlı · ` : 'Favorilerinde · '}
              {fav.lines?.length ? `${fav.lines.join(', ')} hatları seçili · ` : ''}düzenle
            </T>
          </Pressable>
        ) : null}

        <SectionTitle right={<T dim size={12}>{arrivals.loading ? 'Yenileniyor' : `Güncelleme ${timeAgo(arrivals.updatedAt)}`}</T>}>
          Yaklaşan otobüsler
        </SectionTitle>

        {lineCodes.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Tümü" active={!filter} onPress={() => setFilter(null)} />
            {lineCodes.map((l) => (
              <Chip key={l} label={l} active={filter === l} onPress={() => setFilter(filter === l ? null : l)} />
            ))}
          </ScrollView>
        ) : null}

        <View style={{ paddingHorizontal: 16 }}>
          <ErrorBox error={arrivals.error} onRetry={arrivals.reload} />
        </View>
        {!arrivals.data && arrivals.loading ? <Loading /> : null}
        {arrivals.data && list.length === 0 ? <Empty text="Şu an yaklaşan otobüs görünmüyor" /> : null}

        <Group>
          {list.map((a, i) => {
            // Aynı hattın kaçıncı varışı olduğu, o sıradaki en yakın araçla eşleşir
            const nth = list.slice(0, i).filter((x) => x.line === a.line && !x.notStarted).length;
            const away = a.notStarted ? undefined : awayByLine[a.line]?.[nth];
            return (
            <Row
              key={`${a.line}-${i}`}
              onPress={() => openItem({ kind: 'line', code: a.line, name: routeNames[a.line] ?? a.route })}
              left={<LineBadge code={a.line} color={lineColor(a.line)} />}
              title={a.route || routeNames[a.line] || a.line}
              subtitle={[
                away !== undefined ? stopsAwayText(away) : null,
                a.time ? `Tahmini varış ${a.time}` : null,
                a.notStarted ? 'Henüz sefere başlamadı / sinyal yok' : null,
                a.extra,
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

        <View style={{ padding: 16, gap: 8 }}>
          {detail || !city.has.vehicleDetail ? null : (
            <Button title="Araç detaylarını göster (kapı no, klima, wifi)" onPress={startDetail} color={c.backgroundElement} textStyle={{ color: c.link }} />
          )}
          {detailErr ? <T size={13} color={Brand.red}>{detailErr}</T> : null}
        </View>

        {detail ? (
          <>
            <SectionTitle right={<Pressable onPress={startDetail}><T size={13} color={c.link}>Yenile</T></Pressable>}>Araç detayları</SectionTitle>
            {detail.vehicles.length === 0 ? <Empty text="Araç bilgisi yok" /> : null}
            {detail.vehicles.map((v, i) => (
              <View key={`${v.door}-${i}`}>
                <Row
                  left={<LineBadge code={v.lineCode} />}
                  title={v.route}
                  subtitle={
                    <View style={styles.features}>
                      <T dim size={12}>Kapı {v.door}</T>
                      {v.air ? <Feature label="Klima" /> : null}
                      {v.wifi ? <Feature label="Wi-Fi" /> : null}
                      {v.usb ? <Feature label="USB" /> : null}
                      {v.bicycle ? <Feature label="Bisiklet" /> : null}
                      {v.accessible ? <Feature label="Engelli erişimi" /> : null}
                    </View>
                  }
                  right={
                    <T bold size={18} color={minutesColor(v.minutes)}>
                      {v.minutes} dk
                    </T>
                  }
                />
                <Separator />
              </View>
            ))}
          </>
        ) : null}

        {arrivals.data?.announcements.length ? (
          <>
            <SectionTitle>Duyurular</SectionTitle>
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

        <SectionTitle>Bu duraktan geçen hatlar</SectionTitle>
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

      <CaptchaSheet visible={captchaOpen} stopKey={stopKey} onClose={() => setCaptchaOpen(false)} onSuccess={afterCaptcha} />
    </>
  );
}

// Haritada sadece durağa yakın araçlar gösterilir, hattın öbür ucundakiler kalabalık yapmasın
const LIVE_RADIUS_M = 6000;
const LIVE_LINE_LIMIT = 8;
// Harita sığdırılırken durakla birlikte hesaba katılan en yakın araç sayısı ve en uzak mesafe
const FIT_BUSES = 3;
const FIT_RADIUS_M = 2500;

function Feature({ label }: { label: string }) {
  const c = useTheme();
  return (
    <View style={{ backgroundColor: c.backgroundSelected, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
      <T size={11}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  note: { marginHorizontal: 16, marginBottom: 8, gap: 6 },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 2 },
});
