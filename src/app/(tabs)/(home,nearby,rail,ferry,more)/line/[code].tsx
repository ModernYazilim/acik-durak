import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getLineAlerts, getLineMeta, getLineNotes, getLiveBuses, getRouteShapes, getRouteStops, getRouteVariants, getTimetable } from '@/api/transit';
import { lineColor } from '@/components/city';
import { GetOffBanner, GetOffIcon } from '@/components/get-off';
import { DIR_COLORS, MapButton, MapFocus, MapLine, MapMarker, MapView } from '@/components/map-view';
import { Icon } from '@/components/icon';
import { Brand, Card, Chip, Empty, ErrorBox, favA11y, LineBadge, Loading, Row, SectionTitle, Separator, T, timeAgo } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { routeHeading } from '@/lib/approach';
import { openItem } from '@/lib/nav';
import { useCity, useRecent, useStore } from '@/lib/store';

type Tab = 'map' | 'stops' | 'times' | 'info';

export default function LineScreen() {
  // door: duraktan seçilen araç, slat/slng: o durağın konumu. Verilirse harita bütün güzergah yerine o araca açılır.
  const { code, name: paramName, door, slat, slng } = useLocalSearchParams<{ code: string; name?: string; door?: string; slat?: string; slng?: string }>();
  const c = useTheme();
  const city = useCity();
  const { isFavorite, toggleFavorite } = useStore();
  const [tab, setTab] = useState<Tab>('map');
  const [sel, setSel] = useState<string | null>(door ? `b-${door}` : null);
  const [view, setView] = useState(0);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [dir, setDir] = useState(0);
  const [day, setDay] = useState(() => {
    const d = new Date().getDay();
    return d === 0 ? 2 : d === 6 ? 1 : 0;
  });

  const meta = useAsync(() => getLineMeta(code), [code]);
  useRecent(meta.data !== undefined ? { kind: 'line', code, name: meta.data?.name ?? paramName ?? code } : null);
  const shapes = useAsync(() => getRouteShapes(code), [code]);
  const live = useAsync(() => getLiveBuses(code), [code], { refreshMs: 20000, enabled: city.has.liveBuses });
  const stops = useAsync(() => getRouteStops(code), [code]);
  const times = useAsync(() => getTimetable(code), [code], { enabled: tab === 'times' });
  const alerts = useAsync(() => getLineAlerts(code), [code]);
  const notes = useAsync(() => getLineNotes(code), [code], { enabled: tab === 'times' || tab === 'info' });
  const variants = useAsync(() => getRouteVariants(code), [code], { enabled: tab === 'info' && city.has.variants });

  const name = meta.data?.name ?? paramName ?? code;
  const fav = isFavorite({ kind: 'line', code });

  const mapLines: MapLine[] = useMemo(() => {
    const out: MapLine[] = [];
    (['G', 'D'] as const).forEach((k) => {
      shapes.data?.[k]?.lines.forEach((l) => out.push({ coords: l, color: DIR_COLORS[k], width: 5 }));
    });
    return out;
  }, [shapes.data]);
  // Güzergah yüklendikten sonra hâlâ çizgi yoksa; yüklenirken araçlara sığdırılmasın
  const noShape = !!shapes.data && mapLines.length === 0;

  const mapMarkers: MapMarker[] = useMemo(() => {
    const out: MapMarker[] = [];
    (['G', 'D'] as const).forEach((k) =>
      shapes.data?.[k]?.stops.forEach((s, i) =>
        out.push({ id: `s-${k}-${i}`, lat: s.lat, lng: s.lng, color: DIR_COLORS[k], size: 7, title: s.district ? `${s.name} (${s.district})` : s.name }),
      ),
    );
    (live.data ?? []).forEach((b) =>
      out.push({
        id: `b-${b.door}`,
        lat: b.lat,
        lng: b.lng,
        label: b.door,
        color: DIR_COLORS[b.direction],
        title: [b.door, b.heading ? t('{h} yönü', { h: b.heading }) : null, b.lastSeen ? b.lastSeen.slice(11, 16) : null].filter(Boolean).join(' · '),
        kind: 'bus',
        heading: routeHeading(shapes.data?.[b.direction], b),
        // Güzergah çizgisi yoksa (Ankara gibi) harita araçlara sığdırılır
        fit: !noShape ? false : undefined,
      }),
    );
    return out;
  }, [shapes.data, live.data, noShape]);

  const fromStop = slat && slng && Number.isFinite(+slat) && Number.isFinite(+slng) ? { lat: +slat, lng: +slng } : null;
  const selBus = sel ? live.data?.find((b) => `b-${b.door}` === sel) : undefined;
  const allStops = useMemo(() => (['G', 'D'] as const).flatMap((k) => shapes.data?.[k]?.stops ?? []), [shapes.data]);
  // Seçili araç varsa harita ona (duraktan gelindiyse durakla birlikte) yakınlaşır ve hareket ettikçe takip eder.
  // "Tüm güzergah" düğmesi bütün durakları sığdırır.
  const focus: MapFocus | null = selBus
    ? { key: `${sel}-${view}`, points: fromStop && !view ? [selBus, fromStop] : [selBus], zoom: fromStop && !view ? 17 : 16, follow: true }
    : view && allStops.length
      ? { key: `all-${view}`, points: allStops, zoom: 15 }
      : null;
  const mapButtons: MapButton[] = [
    { icon: 'overview', label: t('Tüm güzergah'), onPress: () => (setSel(null), setView((v) => v + 1)) },
  ];

  // Durak listesinde hangi durağa yakın araç olduğunu göster
  const busesNearStop = useMemo(() => {
    const m: Record<string, string[]> = {};
    (live.data ?? []).forEach((b) => {
      if (b.nearStop) (m[b.nearStop] ??= []).push(b.door);
    });
    return m;
  }, [live.data]);

  const directions = stops.data ?? [];
  const currentDir = directions[dir];
  const dirTitle = (i: number) => {
    const s = directions[i]?.stops;
    return s?.length ? t('{name} kalkışlı', { name: s[0].name }) : t('Yön {n}', { n: i + 1 });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: code,
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => toggleFavorite({ kind: 'line', code, name })} {...favA11y(!!fav)}>
              <Icon name="star" size={24} color={fav ? Brand.rail : '#fff'} filled={!!fav} />
            </Pressable>
          ),
        }}
      />
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={styles.head}>
          <LineBadge code={code} color={lineColor(code)} />
          <View style={{ flex: 1 }}>
            <T size={16} numberOfLines={2} style={{ fontWeight: '700' }}>
              {name}
            </T>
            <T dim size={12}>
              {!city.has.liveBuses
                ? t('{city} için canlı araç konumu yok', { city: city.name })
                : live.data
                  ? `${t('{n} araç seferde', { n: live.data.length })} · ${timeAgo(live.updatedAt)}`
                  : t('Canlı konum yükleniyor')}
            </T>
          </View>
        </View>

        {alerts.data?.length ? (
          // Uzun duyurular haritayı aşağı itmesin: kapalıyken ilk satırlar görünür, dokununca açılır
          <Pressable onPress={() => setAlertsOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: alertsOpen }}>
            <Card style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: c.warnBackground }}>
              <T size={13} color={c.warnText} numberOfLines={alertsOpen ? undefined : 3}>
                {alerts.data.join('\n\n')}
              </T>
              {/* Kısa tek duyuruda düğmeye gerek yok */}
              {alerts.data.length > 1 || alerts.data[0].length > 140 ? (
                <T size={12} bold color={c.warnText} style={{ marginTop: 4 }}>
                  {alertsOpen ? t('Daha az göster') : alerts.data.length > 1 ? t('{n} duyuru, tümünü göster', { n: alerts.data.length }) : t('Tümünü göster')}
                </T>
              ) : null}
            </Card>
          </Pressable>
        ) : null}

        <View style={styles.tabs}>
          {(
            [
              ['map', t('Harita')],
              ['stops', t('Duraklar')],
              ['times', t('Saatler')],
              ['info', t('Bilgi')],
            ] as [Tab, string][]
          ).map(([k, l]) => (
            <Chip key={k} label={l} active={tab === k} onPress={() => setTab(k)} />
          ))}
        </View>

        {tab === 'map' ? (
          <View style={{ flex: 1 }}>
            {shapes.loading && !shapes.data ? <Loading label={t('Güzergah yükleniyor')} /> : null}
            {shapes.error ?? live.error ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
                <ErrorBox error={shapes.error ?? live.error} onRetry={() => (shapes.reload(), live.reload())} />
              </View>
            ) : null}
            <MapView
              style={{ flex: 1 }}
              lines={mapLines}
              markers={fromStop ? [...mapMarkers, { id: 'from-stop', ...fromStop, label: 'D', color: Brand.green, top: true, fit: false }] : mapMarkers}
              // Araç bulunamazsa (sefer bitmiş olabilir) yine bütün güzergah gösterilir
              fit={shapes.data && (!noShape || live.data?.length) && (!sel || (live.data && !selBus)) ? code : false}
              focus={focus}
              selected={sel}
              controls
              buttons={mapButtons}
              onMarkerPress={(id) => (id.startsWith('b-') ? (setSel(id), setView(0)) : null)}
            />
            {/* Canlı araç verisi olmayan şehirde araç işaretlerini anlatan not gösterilmez */}
            {city.has.liveBuses ? (
              <T dim size={11} style={{ paddingHorizontal: 16, paddingTop: 8 }}>
                {selBus
                  ? [selBus.door, selBus.heading ? t('{h} yönü', { h: selBus.heading }) : null, selBus.lastSeen ? t('son konum {time}', { time: selBus.lastSeen.slice(11, 16) }) : null]
                      .filter(Boolean)
                      .join(' · ')
                  : t('Yuvarlak otobüs işaretleri canlı araçlar. Ucundaki ok gittiği yönü, rengi hangi yönden kalktığını gösterir. Araca dokununca harita onu takip eder.')}
              </T>
            ) : null}
            <View style={[styles.legend, { backgroundColor: c.background }]}>
              <Legend color={DIR_COLORS.G} label={shapes.data?.G ? t('{name} kalkışlı', { name: shapes.data.G.stops[0]?.name ?? '' }) : t('Gidiş')} />
              {shapes.data && !shapes.data.D ? null : (
                <Legend color={DIR_COLORS.D} label={shapes.data?.D ? t('{name} kalkışlı', { name: shapes.data.D.stops[0]?.name ?? '' }) : t('Dönüş')} />
              )}
            </View>
          </View>
        ) : null}

        {tab === 'stops' ? (
          <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={() => (stops.reload(), live.reload())} />}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {directions.map((_, i) => (
                <Chip key={i} label={dirTitle(i)} active={dir === i} onPress={() => setDir(i)} color={i === 0 ? Brand.red : Brand.blue} />
              ))}
            </ScrollView>
            <GetOffBanner />
            {stops.loading && !stops.data ? <Loading /> : null}
            <ErrorBox error={stops.error} onRetry={stops.reload} />
            {currentDir?.stops.map((s, i) => {
              const buses = busesNearStop[s.code];
              return (
                <View key={`${s.code}-${i}`}>
                  <Row
                    onPress={() => openItem({ kind: 'stop', code: s.code, name: s.name })}
                    left={
                      <View style={styles.timeline}>
                        <View style={[styles.line, { backgroundColor: i === 0 ? 'transparent' : c.backgroundSelected }]} />
                        <View style={[styles.dot, { backgroundColor: buses ? Brand.red : c.textSecondary }]} />
                        <View style={[styles.line, { backgroundColor: i === currentDir.stops.length - 1 ? 'transparent' : c.backgroundSelected }]} />
                      </View>
                    }
                    title={`${s.order}. ${s.name}`}
                    subtitle={[s.district, buses ? t('Yakında: {list}', { list: buses.join(', ') }) : ''].filter(Boolean).join(' · ') || t('Durak {code}', { code: s.code })}
                    // Durak koordinatı olmayan şehirde (Ankara) alarm kurulamaz, düğme gösterilmez
                    right={city.has.nearby ? <GetOffIcon stop={{ code: s.code, name: s.name }} line={code} /> : undefined}
                    style={{ paddingVertical: 6 }}
                  />
                </View>
              );
            })}
          </ScrollView>
        ) : null}

        {tab === 'times' ? (
          <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
            {times.loading && !times.data ? <Loading /> : null}
            <ErrorBox error={times.error} onRetry={times.reload} />
            {times.data ? (
              <>
                <View style={styles.chips}>
                  {(times.data[0]?.days ?? []).map((d, i) => (
                    <Chip key={d.label} label={d.label} active={day === i} onPress={() => setDay(i)} />
                  ))}
                </View>
                {times.data.length === 0 ? <Empty text={t('Planlanan sefer saati bulunamadı')} mascot="sleep" /> : null}
                {times.data.map((tt) => {
                  const d = tt.days[day];
                  return (
                    <View key={tt.title}>
                      <SectionTitle>{tt.title}</SectionTitle>
                      {!d?.times.length ? (
                        <T dim style={{ paddingHorizontal: 16 }}>
                          {t('Bu gün için sefer yok')}
                        </T>
                      ) : (
                        <View style={styles.grid}>
                          {d.times.map((x, i) => (
                            <View key={i} style={[styles.time, { backgroundColor: x.highlighted ? c.redSoft : c.backgroundElement }]}>
                              <T bold size={14} color={x.highlighted ? Brand.red : undefined}>
                                {x.time}
                              </T>
                              {x.note ? (
                                <T dim size={10}>
                                  {x.note}
                                </T>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
                <Card style={{ margin: 16, gap: 6 }}>
                  <T dim size={12}>{t('Saatler hat başından kalkış saatleridir.')}</T>
                  {(notes.data?.notes ?? []).map((n, i) => (
                    <T key={i} dim size={12}>
                      {n}
                    </T>
                  ))}
                  {city.has.variants ? <T dim size={12}>{t('Harf işaretli saatlerin güzergahı Bilgi sekmesindeki varyantlarda.')}</T> : null}
                </Card>
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {tab === 'info' ? (
          <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
            <Card style={{ margin: 16, gap: 8 }}>
              <Info label={t('Hat')} value={`${code} · ${name}`} />
              {meta.data?.lengthKm ? <Info label={t('Hat uzunluğu')} value={`${meta.data.lengthKm.toFixed(1)} km`} /> : null}
              {meta.data?.tripMinutes ? <Info label={t('Ortalama sefer süresi')} value={t('{n} dk', { n: Math.round(meta.data.tripMinutes) })} /> : null}
              {meta.data?.tariff ? <Info label={t('Tarife')} value={meta.data.tariff} /> : null}
              {(notes.data?.info ?? []).map((l) => {
                const [k, ...v] = l.split(':');
                return v.length ? <Info key={l} label={k.trim()} value={v.join(':').trim()} /> : null;
              })}
              {shapes.data?.G ? <Info label={t('Durak sayısı')} value={`${shapes.data.G.stops.length} / ${shapes.data.D?.stops.length ?? '-'}`} /> : null}
            </Card>
            {city.has.variants ? <SectionTitle>{t('Güzergah varyantları')}</SectionTitle> : null}
            {variants.loading && !variants.data ? <Loading /> : null}
            {(variants.data ?? []).map((v) => (
              <View key={v.code}>
                <Row left={<LineBadge code={v.direction === 'G' ? t('Gidiş') : t('Dönüş')} color={DIR_COLORS[v.direction]} />} title={v.name} subtitle={v.code} />
                <Separator />
              </View>
            ))}
            {city.has.variants && variants.data?.length === 0 ? <Empty text={t('Ek güzergah yok')} /> : null}
          </ScrollView>
        ) : null}
      </View>
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
      <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: color }} />
      <T size={12} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </T>
    </View>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T dim size={14}>
        {label}
      </T>
      <T bold size={14} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingBottom: 8 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8, flexWrap: 'wrap' },
  legend: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  timeline: { width: 16, alignSelf: 'stretch', alignItems: 'center' },
  line: { width: 2, flex: 1 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16 },
  time: { width: 68, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
});
