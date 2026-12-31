import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getFerryTimetable, locatePiers } from '@/api/transit';
import { PIERS } from '@/api/ferry-piers';
import { MapView, useMapScrollLock } from '@/components/map-view';
import { Icon } from '@/components/icon';
import { Brand, Card, Chip, Empty, ErrorBox, favA11y, Loading, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { askReminder, timeToday } from '@/lib/reminders';
import { useCity, useRecent, useStore } from '@/lib/store';

// Bugünün tarife günü: tablolar hafta içi, cumartesi, pazar ve tatil olarak ayrılıyor
const todayType = () => {
  const d = new Date().getDay();
  return d === 6 ? 'Cumartesi' : d === 0 ? 'Pazar ve tatil' : 'Hafta içi';
};

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

const toMin = (s: string) => {
  const m = /(\d{1,2}):(\d{2})/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export default function FerryLine() {
  const { path, name } = useLocalSearchParams<{ path: string; name?: string }>();
  const c = useTheme();
  const city = useCity();
  const tables = useAsync(() => getFerryTimetable(path), [path]);
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<string | null>(null);
  const [day, setDay] = useState<string>(todayType);
  const lock = useMapScrollLock();
  const { isFavorite, toggleFavorite } = useStore();
  const fav = isFavorite({ kind: 'ferry', code: path });
  useRecent(name ? { kind: 'ferry', code: path, name } : null);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  // Tablolar yön (ilk iskele) ve gün olarak iki ayrı seçimle gösterilir
  const all = tables.data ?? [];
  const dirs = uniq(all.map((t) => t.columns[0]?.pier ?? ''));
  const days = uniq(all.map((t) => t.day));
  const grouped = dirs.length > 0;
  const curDir = dir && dirs.includes(dir) ? dir : dirs[0];
  const curDay = days.includes(day) ? day : days[0];
  const table = grouped
    ? (all.find((t) => t.columns[0]?.pier === curDir && (!curDay || t.day === curDay)) ?? all.find((t) => t.columns[0]?.pier === curDir))
    : all[idx];
  const isToday = !grouped || !table?.day || table.day === todayType();

  // Güzergah: sefer tablosundaki iskele sırası. En az iki iskele haritada bulunursa gösterilir.
  // Bazı tablolarda tek sütun (sadece kalkış iskelesi) var; o zaman hat adından
  // ("KADIKÖY - KARAKÖY - BEŞİKTAŞ") çıkarılan güzergah kullanılır, yoksa harita tablo gelince kayboluyordu.
  const route = useMemo(() => {
    // İskele konum listesi şimdilik sadece İstanbul için var
    if (city.id !== 'istanbul') return [];
    const fromTable = locatePiers(table?.columns.map((col) => col.pier) ?? [], PIERS);
    if (fromTable.length >= 2) return fromTable;
    const fromName = (name ?? '')
      .replace(/ (HATTI|RİNG HATTI|Hattı|Ring Hattı)$/, '')
      .split(/\s*-\s*/)
      .filter(Boolean);
    return locatePiers(fromName, PIERS);
  }, [table, name, city.id]);
  const nextRow = !isToday ? undefined : table?.rows.findIndex((r) => {
    const m = toMin(r[0] ?? '');
    return m !== null && m >= nowMin;
  });

  return (
    <>
      <Stack.Screen
        options={{
          title: name ?? t('Vapur seferleri'),
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => toggleFavorite({ kind: 'ferry', code: path, name: name ?? path })} {...favA11y(!!fav)}>
              <Icon name="star" size={24} color={fav ? Brand.rail : '#fff'} filled={!!fav} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 40 }} scrollEnabled={lock.scrollEnabled}>
        {tables.loading && !tables.data ? <Loading /> : null}
        <View style={{ padding: 16 }}>
          <ErrorBox error={tables.error} onRetry={tables.reload} />
        </View>
        {route.length >= 2 ? (
          <View style={[styles.map, { borderColor: c.border }]}>
            <MapView
              style={{ flex: 1 }}
              onGesture={lock.onGesture}
              fit={route.map((p) => p.name).join('|')}
              lines={[{ coords: route.map((p) => [p.lat, p.lng] as [number, number]), color: Brand.ferry, width: 4, dashed: true }]}
              markers={route.map((p, i) => ({
                id: `${i}`,
                lat: p.lat,
                lng: p.lng,
                color: i === 0 ? Brand.ferry : Brand.navy,
                label: p.name,
                kind: 'badge' as const,
              }))}
            />
          </View>
        ) : null}
        {tables.data?.length === 0 ? <Empty text={t('Sefer tablosu bulunamadı')} /> : null}

        {grouped && dirs.length > 1 ? (
          <View style={styles.group}>
            <T dim size={12} bold>
              {t('KALKIŞ İSKELESİ')}
            </T>
            <View style={styles.chips}>
              {dirs.map((d) => (
                <Chip key={d} label={t('{pier} kalkışlı', { pier: d })} active={d === curDir} color={Brand.ferry} onPress={() => setDir(d)} />
              ))}
            </View>
          </View>
        ) : null}
        {grouped && days.length > 1 ? (
          <View style={styles.group}>
            <T dim size={12} bold>
              {t('GÜN')}
            </T>
            <View style={styles.chips}>
              {days.map((d) => (
                <Chip key={d} label={d === todayType() ? t('{day} (bugün)', { day: t(d) }) : t(d)} active={d === curDay} color={Brand.ferry} onPress={() => setDay(d)} />
              ))}
            </View>
          </View>
        ) : null}
        {!grouped && all.length > 1 ? (
          <View style={[styles.chips, { paddingHorizontal: 16, paddingBottom: 16 }]}>
            {all.map((_, i) => (
              <Chip key={i} label={t('Tarife {n}', { n: i + 1 })} active={idx === i} color={Brand.ferry} onPress={() => setIdx(i)} />
            ))}
          </View>
        ) : null}

        {table ? (
          <>
            <T dim size={12} style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              {isToday ? t('Bir sefere dokunarak hatırlatıcı kurabilirsin.') : t('Bugünün tarifesi değil, hatırlatıcı sadece bugünün seferlerine kurulabilir.')}
            </T>
            {table.notes.length ? (
              <Card style={{ marginHorizontal: 16, marginBottom: 12, gap: 2 }}>
                {table.notes.map((n, i) => (
                  <T key={i} size={12} dim={i > 0} bold={i === 0}>
                    {n}
                  </T>
                ))}
              </Card>
            ) : null}
            <ScrollView horizontal contentContainerStyle={{ paddingHorizontal: 16 }}>
              <View>
                <View style={[styles.tr, { backgroundColor: Brand.ferry, borderTopLeftRadius: 8, borderTopRightRadius: 8 }]}>
                  {table.columns.map((col, i) => (
                    <View key={i} style={styles.td}>
                      <T bold size={13} color="#fff">
                        {col.pier}
                      </T>
                      <T size={10} color="#fff">
                        {col.kind}
                      </T>
                    </View>
                  ))}
                </View>
                {table.rows.map((r, ri) => {
                  const past = nextRow !== undefined && nextRow >= 0 ? ri < nextRow : false;
                  const isNext = ri === nextRow;
                  return (
                    <Pressable accessibilityRole="button"
                      key={ri}
                      disabled={past || !isToday}
                      onPress={() => {
                        const hm = /(\d{1,2}:\d{2})/.exec(r[0] ?? '')?.[1];
                        if (hm)
                          askReminder({
                            what: t('Vapur'),
                            place: t('{pier} kalkışı', { pier: table.columns[0]?.pier ?? '' }),
                            departure: timeToday(hm),
                            target: { kind: 'ferry', code: path, name: name ?? path },
                          });
                      }}
                      style={[
                        styles.tr,
                        { backgroundColor: isNext ? c.seaSoft : ri % 2 ? c.backgroundElement : c.background, opacity: past ? 0.45 : 1 },
                      ]}>
                      {r.map((cell, ci) => (
                        <View key={ci} style={styles.td}>
                          <T size={14} bold={isNext} color={isNext ? Brand.ferry : undefined}>
                            {cell}
                          </T>
                        </View>
                      ))}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  map: { height: 220, marginHorizontal: 16, marginBottom: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  group: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tr: { flexDirection: 'row' },
  td: { width: 96, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
});
