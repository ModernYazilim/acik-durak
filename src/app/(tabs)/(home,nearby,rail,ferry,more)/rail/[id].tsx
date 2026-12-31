import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getRailDirections, getRailHeadways, getRailLines, getRailStations, getRailStatuses, getRailTimes, getTravelTimes, RailStation } from '@/api/transit';
import { MapView, useMapScrollLock } from '@/components/map-view';
import { Icon } from '@/components/icon';
import { Brand, Button, Card, Chip, Empty, ErrorBox, favA11y, LineBadge, Loading, SectionTitle, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { askReminder, timeToday } from '@/lib/reminders';
import { useCity, useRecent, useStore } from '@/lib/store';

function minutesUntil(hhmm: string) {
  const now = new Date();
  const [h, m] = hhmm.split(':').map(Number);
  let diff = h * 60 + m - (now.getHours() * 60 + now.getMinutes());
  if (diff < -120) diff += 24 * 60;
  return diff;
}

export default function RailLineScreen() {
  const { id, name: paramName, station: paramStation, dir: paramDir } = useLocalSearchParams<{ id: string; name?: string; station?: string; dir?: string }>();
  const lineId = Number(id);
  const c = useTheme();
  const city = useCity();
  const { isFavorite, toggleFavorite } = useStore();

  const line = useAsync(async () => (await getRailLines()).find((l) => l.id === lineId), [lineId]);
  const stations = useAsync(() => getRailStations(lineId), [lineId]);
  const directions = useAsync(() => getRailDirections(lineId), [lineId]);
  const status = useAsync(async () => (await getRailStatuses()).filter((s) => s.lineId === lineId && s.active), [lineId], { enabled: city.has.railStatus });

  const [pickedDir, setDirId] = useState<number | null>(paramDir ? Number(paramDir) : null);
  const [pickedStation, setStationId] = useState<number | null>(paramStation ? Number(paramStation) : null);
  const [showInfo, setShowInfo] = useState(false);
  const lock = useMapScrollLock();
  const stationId = pickedStation ?? stations.data?.[0]?.id ?? null;
  // Varsayılan yön: seçili istasyonun varış noktası olmadığı yön
  const stName = stations.data?.find((s) => s.id === stationId)?.name.toLocaleLowerCase('tr-TR') ?? '';
  const autoDir =
    directions.data?.find((d) => !d.name.toLocaleLowerCase('tr-TR').split(' - ').pop()?.startsWith(stName.split('-')[0])) ??
    directions.data?.[0];
  const dirId = pickedDir ?? autoDir?.id ?? null;

  const code = line.data?.code ?? paramName ?? '';
  const color = line.data?.color ?? Brand.blue;
  useRecent(line.data ? { kind: 'rail', code: String(lineId), name: `${line.data.code} ${line.data.name}`, color: line.data.color } : null);

  // Bazı hatlarda kalkış saati yok, gün içindeki sefer sıklığı yayınlanıyor
  const headway = line.data?.schedule === 'headway';
  const timed = !!line.data && !headway;
  const times = useAsync(
    () => getRailTimes(stationId!, dirId!),
    [stationId, dirId],
    { enabled: timed && stationId !== null && dirId !== null, refreshMs: 60000 },
  );
  const travel = useAsync(() => getTravelTimes(stationId!, dirId!), [stationId, dirId], {
    enabled: timed && stationId !== null && dirId !== null,
  });
  const headways = useAsync(() => getRailHeadways(lineId), [lineId], { enabled: headway });
  const [pickedDay, setDay] = useState<string | null>(null);
  const wd = new Date().getDay();
  const today = wd === 6 ? 'Cumartesi' : wd === 0 ? 'Pazar' : 'Hafta içi';
  const dayTable = headways.data?.find((h) => h.day === (pickedDay ?? today)) ?? headways.data?.[0];
  const nowHm = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
  // Gece yarısını geçen dilimlerde bitiş saati başlangıçtan küçüktür
  const inBand = (b: { from: string; to: string }) => (b.from <= b.to ? nowHm >= b.from && nowHm < b.to : nowHm >= b.from || nowHm < b.to);

  const station = stations.data?.find((s) => s.id === stationId);
  const travelById = useMemo(() => Object.fromEntries((travel.data ?? []).map((x) => [x.id, x.minutes])), [travel.data]);

  const dir = directions.data?.find((d) => d.id === dirId);
  const stationKey = `${lineId}:${stationId}:${dirId}`;
  const stationFav = isFavorite({ kind: 'station', code: stationKey });

  const coords = (stations.data ?? []).filter((s): s is RailStation & { lat: number; lng: number } => !!s.lat && !!s.lng);
  const fav = isFavorite({ kind: 'rail', code: String(lineId) });

  return (
    <>
      <Stack.Screen
        options={{
          title: code || t('Raylı sistem'),
          headerRight: () => (
            <Pressable
              hitSlop={10}
              {...favA11y(!!fav)}
              onPress={() => toggleFavorite({ kind: 'rail', code: String(lineId), name: `${code} ${line.data?.name ?? ''}`.trim(), color })}>
              <Icon name="star" size={24} color={fav ? Brand.rail : '#fff'} filled={!!fav} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 40 }} scrollEnabled={lock.scrollEnabled}>
        {coords.length ? (
          <MapView
            style={{ height: 220 }}
            onGesture={lock.onGesture}
            fit
            lines={[{ coords: coords.map((s) => [s.lat, s.lng]), color, width: 5 }]}
            markers={coords.map((s) => ({
              id: String(s.id),
              lat: s.lat,
              lng: s.lng,
              color: s.id === stationId ? Brand.red : color,
              size: s.id === stationId ? 16 : 10,
              title: s.name,
            }))}
            onMarkerPress={(sid) => setStationId(Number(sid))}
          />
        ) : null}

        <View style={styles.head}>
          <LineBadge code={code} color={color} />
          <View style={{ flex: 1 }}>
            <T bold size={16}>
              {line.data?.name ?? ''}
            </T>
            {line.data?.first ? (
              <T dim size={12}>
                {t('İşletme saatleri {from} - {to}', { from: line.data.first, to: line.data.last })}
              </T>
            ) : null}
          </View>
        </View>

        {status.data?.map((s, i) => (
          <Card key={i} style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: c.warnBackground }}>
            <T size={13} color={c.warnText}>
              {s.text}
            </T>
          </Card>
        ))}

        {headway ? (
          <>
            <SectionTitle>{t('Sefer sıklığı')}</SectionTitle>
            {headways.loading && !headways.data ? <Loading /> : null}
            <View style={{ paddingHorizontal: 16 }}>
              <ErrorBox error={headways.error} onRetry={headways.reload} />
            </View>
            {headways.data?.length === 0 ? <Empty text={t('Sefer sıklığı bilgisi yok')} /> : null}
            {headways.data && headways.data.length > 1 ? (
              <View style={[styles.chips, { paddingBottom: 10 }]}>
                {headways.data.map((h) => (
                  <Chip key={h.day} label={h.day === today ? t('{day} (bugün)', { day: t(h.day) }) : t(h.day)} active={h.day === dayTable?.day} color={color} onPress={() => setDay(h.day)} />
                ))}
              </View>
            ) : null}
            {dayTable ? (
              <Card style={{ marginHorizontal: 16, padding: 0, overflow: 'hidden' }}>
                {dayTable.bands.map((b, i) => {
                  const now = dayTable.day === today && inBand(b);
                  return (
                    <View key={i} style={[styles.band, { borderTopColor: c.border, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, backgroundColor: now ? c.backgroundSelected : undefined }]}>
                      <T size={15} style={{ flex: 1, fontWeight: now ? '700' : '400' }}>
                        {b.from} - {b.to}
                        {now ? `  · ${t('şimdi')}` : ''}
                      </T>
                      <T display bold size={20} color={now ? color : undefined}>
                        {t('{n} dk', { n: String(b.every).replace('.', ',') })}
                      </T>
                      <T dim size={12}>
                        {t('arayla')}
                      </T>
                    </View>
                  );
                })}
              </Card>
            ) : null}
            <T dim size={12} style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              {t('Bu hat için kalkış saati yayınlanmıyor, gün içindeki sefer aralığı gösteriliyor.')}
            </T>
          </>
        ) : null}

        {timed ? (
          <>
            <SectionTitle>{t('Yön')}</SectionTitle>
            <View style={styles.chips}>
              {(directions.data ?? []).map((d) => (
                <Chip key={d.id} label={d.name} active={dirId === d.id} color={color} onPress={() => setDirId(d.id)} />
              ))}
            </View>
            <SectionTitle>{station ? t('{station} kalkış saatleri', { station: station.name }) : t('Kalkış saatleri')}</SectionTitle>
          </>
        ) : null}
        {timed && station && dir ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
            <Button
              title={stationFav ? t('Bu istasyon ve yön favorilerinde') : t('Bu istasyon ve yönü favorilere ekle')}
              color={stationFav ? c.neutral : color}
              onPress={() =>
                toggleFavorite({
                  kind: 'station',
                  code: stationKey,
                  name: station.name,
                  lineId,
                  lineCode: code,
                  color,
                  stationId: station.id,
                  dirId: dir.id,
                  dirName: dir.name,
                })
              }
            />
            <T dim size={12} style={{ marginTop: 6 }}>
              {t('Saate dokunarak hatırlatıcı kurabilirsin.')}
            </T>
          </View>
        ) : null}
        <View style={{ paddingHorizontal: 16 }}>
          <ErrorBox error={times.error} onRetry={times.reload} />
        </View>
        {timed && times.loading && !times.data ? <Loading /> : null}
        {times.data && times.data.length === 0 ? <Empty text={t('Bu saatten sonra sefer görünmüyor')} mascot="sleep" /> : null}
        {times.data?.length ? (
          <View style={styles.grid}>
            {times.data.slice(0, 16).map((tm, i) => {
              const m = minutesUntil(tm);
              return (
                <Pressable accessibilityRole="button"
                  key={`${tm}-${i}`}
                  onPress={() =>
                    station &&
                    askReminder({
                      what: t('{code} seferi', { code }),
                      place: `${station.name}${dir ? `, ${t('{dir} yönü', { dir: dir.name })}` : ''}`,
                      departure: timeToday(tm),
                      target: { kind: 'station', code: stationKey, name: station.name },
                    })
                  }
                  style={[styles.time, { backgroundColor: i === 0 ? color : c.backgroundElement }]}>
                  <T bold size={15} color={i === 0 ? '#fff' : undefined}>
                    {tm}
                  </T>
                  <T size={11} color={i === 0 ? '#fff' : c.textSecondary}>
                    {m <= 0 ? t('şimdi') : t('{n} dk', { n: m })}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <SectionTitle>{t('İstasyonlar')}</SectionTitle>
        {stations.loading && !stations.data ? <Loading /> : null}
        <ErrorBox error={stations.error} onRetry={stations.reload} />
        {(stations.data ?? []).map((s, i, arr) => {
          const active = s.id === stationId;
          const tt = travelById[s.id];
          return (
            <Pressable accessibilityRole="button" key={s.id} onPress={() => setStationId(s.id)} style={[styles.station, active && { backgroundColor: c.backgroundSelected }]}>
              <View style={styles.timeline}>
                <View style={[styles.tl, { backgroundColor: i === 0 ? 'transparent' : color }]} />
                <View style={[styles.dot, { borderColor: color, backgroundColor: active ? color : c.background }]} />
                <View style={[styles.tl, { backgroundColor: i === arr.length - 1 ? 'transparent' : color }]} />
              </View>
              <View style={{ flex: 1, paddingVertical: 10 }}>
                <T bold={active}>{s.name}</T>
                <T dim size={12}>
                  {[
                    s.lifts ? t('{n} asansör', { n: s.lifts }) : '',
                    s.escalators ? t('{n} yürüyen merdiven', { n: s.escalators }) : '',
                    s.wc ? 'WC' : '',
                    s.babyRoom ? t('Bebek odası') : '',
                    s.masjid ? t('Mescit') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </View>
              {tt !== undefined && tt > 0 ? (
                <T dim size={12} style={{ paddingRight: 16 }}>
                  {t('+{n} dk', { n: tt })}
                </T>
              ) : null}
            </Pressable>
          );
        })}
        {travel.data?.length ? (
          <T dim size={12} style={{ paddingHorizontal: 16, paddingTop: 6 }}>
            {t('+dk değerleri seçili istasyondan seçili yönde tahmini yolculuk süresidir.')}
          </T>
        ) : null}

        {line.data?.info ? (
          <>
            <SectionTitle
              right={
                <Pressable accessibilityRole="button" onPress={() => setShowInfo(!showInfo)}>
                  <T size={13} color={c.link}>
                    {showInfo ? t('Gizle') : t('Göster')}
                  </T>
                </Pressable>
              }>
              {t('Hat hakkında')}
            </SectionTitle>
            {showInfo ? (
              <Card style={{ marginHorizontal: 16 }}>
                <T size={13}>{line.data.info}</T>
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16 },
  band: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 16, paddingVertical: 12 },
  time: { width: 72, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  station: { flexDirection: 'row', alignItems: 'stretch', gap: 12, paddingLeft: 16 },
  timeline: { width: 16, alignItems: 'center' },
  tl: { width: 3, flex: 1 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
});
