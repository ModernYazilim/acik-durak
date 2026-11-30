// Ana sayfa panosundaki canlı kartlar.
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Arrival, getFerryTimetable, getLiveBuses, getRailTimes, getStopArrivals } from '@/api/transit';
import { lineColor } from '@/components/city';
import { FavIcon } from '@/components/fav-icon';
import { Icon } from '@/components/icon';
import { Brand, Card, Chevron, Eta, HERO_DIM, LineBadge, Row, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { openDirections, openItem } from '@/lib/nav';
import { askReminder, timeToday } from '@/lib/reminders';
import { Favorite, favTitle, Place, useCity, useSettings } from '@/lib/store';

type StopFav = Extract<Favorite, { kind: 'stop' }>;
type StationFav = Extract<Favorite, { kind: 'station' }>;

function useArrivals(code: string, lines?: string[]) {
  const { refreshSec } = useSettings();
  const r = useAsync(() => getStopArrivals(code), [code], { refreshMs: refreshSec * 1000 });
  const list = (r.data?.arrivals ?? []).filter((a) => !lines?.length || lines.includes(a.line));
  return { ...r, list };
}

export function remindArrival(a: Arrival, stopName: string, stopCode: string) {
  if (a.minutes === undefined) return;
  askReminder({
    what: `${a.line} otobüsü`,
    place: stopName,
    departure: new Date(Date.now() + a.minutes * 60000),
    target: { kind: 'stop', code: stopCode, name: stopName },
  });
}

/** Durak tabelası satırları: hat plakası, yön ve kalan dakika. */
function ArrivalRows({ list, stopName, stopCode }: { list: Arrival[]; stopName: string; stopCode: string }) {
  const c = useTheme();
  return (
    <View>
      {list.slice(0, 3).map((a, i) => (
        <Pressable
          key={`${a.line}-${i}`}
          onPress={() => openItem({ kind: 'stop', code: stopCode, name: stopName })}
          onLongPress={() => remindArrival(a, stopName, stopCode)}
          style={[styles.arrival, { borderTopColor: c.border }]}>
          <LineBadge code={a.line} color={lineColor(a.line)} />
          <T dim size={14} numberOfLines={1} style={{ flex: 1 }}>
            {a.route || 'Otobüs'}
          </T>
          <Eta minutes={a.minutes} live />
        </Pressable>
      ))}
    </View>
  );
}

function BoardHead({ icon, color, title, sub }: { icon: 'stop' | 'rail'; color: string; title: string; sub?: string }) {
  return (
    <View style={styles.cardHead}>
      <Icon name={icon} size={22} color={color} filled />
      <View style={{ flex: 1 }}>
        <T numberOfLines={1} size={16} style={{ fontWeight: '700' }}>
          {title}
        </T>
        {sub ? (
          <T dim size={12} numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      <Chevron />
    </View>
  );
}

function BoardNote({ text }: { text: string }) {
  return (
    <T dim size={13} style={styles.note}>
      {text}
    </T>
  );
}

export function FavStopCard({ f }: { f: StopFav }) {
  const r = useArrivals(f.code, f.lines);
  const title = favTitle(f);
  return (
    <Pressable onPress={() => openItem(f)}>
      <Card style={styles.card}>
        <BoardHead
          icon="stop"
          color={Brand.green}
          title={title}
          sub={[f.alias ? f.name : null, f.district, f.lines?.length ? f.lines.join(', ') : null].filter(Boolean).join(' · ')}
        />
        {r.list.length ? (
          <ArrivalRows list={r.list} stopName={title} stopCode={f.code} />
        ) : (
          <BoardNote text={r.loading ? 'Yükleniyor' : r.error ? 'Varış bilgisi alınamadı' : 'Şu an yaklaşan otobüs yok'} />
        )}
      </Card>
    </Pressable>
  );
}

const hhmmToMin = (t: string) => {
  const d = timeToday(t).getTime() - Date.now();
  return Math.round(d / 60000);
};

export function FavStationCard({ f }: { f: StationFav }) {
  const c = useTheme();
  const times = useAsync(() => getRailTimes(f.stationId, f.dirId), [f.stationId, f.dirId], { refreshMs: 60000 });
  const next = (times.data ?? []).filter((t) => hhmmToMin(t) >= 0).slice(0, 3);
  return (
    <Pressable onPress={() => openItem(f)}>
      <Card style={styles.card}>
        <BoardHead icon="rail" color={f.color ?? Brand.blue} title={favTitle(f)} sub={`${f.dirName} yönü`} />
        {next.length ? (
          next.map((t, i) => (
            <Pressable
              key={`${t}-${i}`}
              onPress={() => openItem(f)}
              onLongPress={() =>
                askReminder({ what: `${f.lineCode} seferi`, place: f.name, departure: timeToday(t), target: { kind: 'station', code: f.code, name: f.name } })
              }
              style={[styles.arrival, { borderTopColor: c.border }]}>
              <LineBadge code={f.lineCode} color={f.color ?? Brand.blue} />
              <T dim size={14} style={{ flex: 1 }}>
                {t} kalkışı
              </T>
              <Eta minutes={hhmmToMin(t)} />
            </Pressable>
          ))
        ) : (
          <BoardNote text={times.loading ? 'Yükleniyor' : 'Yakın zamanda sefer görünmüyor'} />
        )}
      </Card>
    </Pressable>
  );
}

export function FavLineRow({ f }: { f: Extract<Favorite, { kind: 'line' }> }) {
  const on = useCity().has.liveBuses;
  const live = useAsync(() => getLiveBuses(f.code), [f.code], { refreshMs: 60000, enabled: on });
  const n = live.data?.length;
  return (
    <Row
      onPress={() => openItem(f)}
      left={<FavIcon f={f} />}
      title={favTitle(f)}
      subtitle={n === undefined ? (f.alias ? f.name : 'Otobüs hattı') : n ? `${n} araç seferde` : 'Şu an seferde araç yok'}
      right={<Chevron />}
    />
  );
}

export function FavFerryRow({ f }: { f: Extract<Favorite, { kind: 'ferry' }> }) {
  const tables = useAsync(() => getFerryTimetable(f.code), [f.code]);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  // Sadece bugünün tarife günü (hafta içi, cumartesi, pazar) dikkate alınır
  const wd = new Date().getDay();
  const today = wd === 6 ? 'Cumartesi' : wd === 0 ? 'Pazar ve tatil' : 'Hafta içi';
  const next = (tables.data ?? [])
    .filter((t) => !t.day || t.day === today)
    .slice(0, 3)
    .map((t) => {
      const row = t.rows.find((r) => {
        const m = /(\d{1,2}):(\d{2})/.exec(r[0] ?? '');
        return m && Number(m[1]) * 60 + Number(m[2]) >= nowMin;
      });
      return row ? `${t.columns[0]?.pier ?? ''} ${/(\d{1,2}:\d{2})/.exec(row[0])?.[1]}` : null;
    })
    .filter(Boolean);
  return (
    <Row
      onPress={() => openItem(f)}
      left={<FavIcon f={f} />}
      title={favTitle(f)}
      subtitle={tables.data ? (next.length ? `Sıradaki: ${next.join(' · ')}` : 'Bugün sefer kalmadı') : 'Vapur hattı'}
      right={<Chevron />}
    />
  );
}

/** Başlık bandındaki "Eve git / İşe git" düğmesi. Adres yoksa ekleme ekranını açar. */
export function PlaceCard({ slot, place }: { slot: 'home' | 'work'; place?: Place }) {
  const icon = slot === 'home' ? 'home' : 'work';
  return (
    <Pressable
      style={({ pressed }) => [styles.place, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      onPress={() => (place ? openDirections(place, 'transit') : router.push({ pathname: '/place-picker', params: { slot } }))}>
      <Icon name={place ? icon : 'add'} size={22} color="#fff" filled />
      <View style={{ flex: 1 }}>
        <T color="#fff" size={15} style={{ fontWeight: '700' }}>
          {place ? (slot === 'home' ? 'Eve git' : 'İşe git') : slot === 'home' ? 'Ev ekle' : 'İş ekle'}
        </T>
        <T size={12} color={HERO_DIM} numberOfLines={1}>
          {place ? place.label : 'Tek dokunuşla yol tarifi'}
        </T>
      </View>
    </Pressable>
  );
}

/** Ev / iş adresine en yakın duraktaki varışlar. */
export function PlaceStopCard({ slot, place }: { slot: 'home' | 'work'; place: Place & { stopCode: string } }) {
  const r = useArrivals(place.stopCode);
  const name = place.stopName ?? place.stopCode;
  return (
    <Pressable onPress={() => openItem({ kind: 'stop', code: place.stopCode, name })}>
      <Card style={styles.card}>
        <BoardHead icon="stop" color={Brand.green} title={name} sub={`${slot === 'home' ? 'Evine' : 'İşine'} en yakın durak`} />
        {r.list.length ? (
          <ArrivalRows list={r.list} stopName={name} stopCode={place.stopCode} />
        ) : (
          <BoardNote text={r.loading ? 'Yükleniyor' : 'Şu an yaklaşan otobüs yok'} />
        )}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, padding: 0, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  arrival: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  note: { paddingHorizontal: 16, paddingBottom: 14 },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 11 },
});
