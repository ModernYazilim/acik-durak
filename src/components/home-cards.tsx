// Ana sayfa panosundaki canlı kartlar.
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Arrival, getAllStops, getFerryTimetable, getLiveBuses, getRailTimes, getStopArrivals, nearestStops } from '@/api/transit';
import { lineColor } from '@/components/city';
import { FavIcon } from '@/components/fav-icon';
import { Icon } from '@/components/icon';
import { Brand, Card, Chevron, Eta, HERO_DIM, LineBadge, Pulse, Row, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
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
    what: t('{line} otobüsü', { line: a.line }),
    place: stopName,
    departure: new Date(Date.now() + a.minutes * 60000),
    target: { kind: 'stop', code: stopCode, name: stopName },
  });
}

/** Durak tabelası satırları: hat plakası, yön ve kalan dakika. */
// Her hat bir satır, sıradaki iki varış büyük kutularda: bir bakışta "kaç dakika kaldı" okunur
function ArrivalRows({ list, stopName, stopCode }: { list: Arrival[]; stopName: string; stopCode: string }) {
  const c = useTheme();
  const groups: { line: string; route: string; items: Arrival[] }[] = [];
  for (const a of list) {
    const g = groups.find((x) => x.line === a.line);
    if (g) g.items.push(a);
    else groups.push({ line: a.line, route: a.route, items: [a] });
  }
  return (
    <View>
      {groups.slice(0, 3).map((g) => (
        <Pressable accessibilityRole="button"
          key={g.line}
          onPress={() => openItem({ kind: 'stop', code: stopCode, name: stopName })}
          onLongPress={() => remindArrival(g.items[0], stopName, stopCode)}
          style={[styles.arrival, { borderTopColor: c.border }]}>
          <LineBadge code={g.line} color={lineColor(g.line)} />
          <T dim size={14} numberOfLines={2} style={{ flex: 1 }}>
            {g.route || t('Otobüs')}
          </T>
          {g.items.slice(0, 2).map((a, i) => (
            <TimeBox key={i} minutes={a.minutes} color={lineColor(g.line)} first={i === 0} />
          ))}
        </Pressable>
      ))}
    </View>
  );
}

function TimeBox({ minutes, color, first }: { minutes?: number; color: string; first: boolean }) {
  const c = useTheme();
  const now = minutes !== undefined && minutes <= 0;
  const fg = first ? '#fff' : c.text;
  return (
    <View style={[styles.box, first ? { backgroundColor: color } : { borderColor: c.border, borderWidth: 1 }]}>
      <Pulse active={minutes !== undefined && minutes <= 1}>
        <T display bold size={now ? 15 : 22} color={fg}>
          {minutes === undefined ? '-' : now ? t('şimdi') : minutes}
        </T>
      </Pulse>
      {minutes !== undefined && !now ? (
        <T size={10} color={fg} style={{ marginTop: -3 }}>
          {t('dk')}
        </T>
      ) : null}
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
    <Pressable accessibilityRole="button" onPress={() => openItem(f)}>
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
          <BoardNote text={r.loading ? t('Yükleniyor') : r.error ? t('Varış bilgisi alınamadı') : t('Şu an yaklaşan otobüs yok')} />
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
    <Pressable accessibilityRole="button" onPress={() => openItem(f)}>
      <Card style={styles.card}>
        <BoardHead icon="rail" color={f.color ?? Brand.blue} title={favTitle(f)} sub={t('{dir} yönü', { dir: f.dirName })} />
        {next.length ? (
          next.map((time, i) => (
            <Pressable accessibilityRole="button"
              key={`${time}-${i}`}
              onPress={() => openItem(f)}
              onLongPress={() =>
                askReminder({ what: t('{line} seferi', { line: f.lineCode }), place: f.name, departure: timeToday(time), target: { kind: 'station', code: f.code, name: f.name } })
              }
              style={[styles.arrival, { borderTopColor: c.border }]}>
              <LineBadge code={f.lineCode} color={f.color ?? Brand.blue} />
              <T dim size={14} style={{ flex: 1 }}>
                {t('{time} kalkışı', { time })}
              </T>
              <Eta minutes={hhmmToMin(time)} />
            </Pressable>
          ))
        ) : (
          <BoardNote text={times.loading ? t('Yükleniyor') : t('Yakın zamanda sefer görünmüyor')} />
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
      subtitle={n === undefined ? (f.alias ? f.name : t('Otobüs hattı')) : n ? t('{n} araç seferde', { n }) : t('Şu an seferde araç yok')}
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
      subtitle={tables.data ? (next.length ? t('Sıradaki: {list}', { list: next.join(' · ') }) : t('Bugün sefer kalmadı')) : t('Vapur hattı')}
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
          {place ? (slot === 'home' ? t('Eve git') : t('İşe git')) : slot === 'home' ? t('Ev ekle') : t('İş ekle')}
        </T>
        <T size={12} color={HERO_DIM} numberOfLines={1}>
          {place ? place.label : t('Tek dokunuşla yol tarifi')}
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
    <Pressable accessibilityRole="button" onPress={() => openItem({ kind: 'stop', code: place.stopCode, name })}>
      <Card style={styles.card}>
        <BoardHead icon="stop" color={Brand.green} title={name} sub={slot === 'home' ? t('Evine en yakın durak') : t('İşine en yakın durak')} />
        {r.list.length ? (
          <ArrivalRows list={r.list} stopName={name} stopCode={place.stopCode} />
        ) : (
          <BoardNote text={r.loading ? t('Yükleniyor') : t('Şu an yaklaşan otobüs yok')} />
        )}
      </Card>
    </Pressable>
  );
}

/** Konum servisi bazen hiç cevap vermiyor; belirtilen sürede gelmezse null döner. */
const within = <V,>(p: Promise<V>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

type Near = { code: string; name: string; dist: number };

/**
 * Ana sayfada kullanıcıya en yakın durak. Konum izni ana sayfada kendiliğinden sorulmaz:
 * izin yoksa kısa bir davet kartı çıkar, dokununca sorulur. skip: zaten gösterilen durak kodları.
 */
export function NearestStopCard({ skip }: { skip: Set<string> }) {
  const c = useTheme();
  const [perm, setPerm] = useState<'unknown' | 'granted' | 'ask' | 'denied'>('unknown');
  const [near, setNear] = useState<Near | null>(null);

  const find = async () => {
    const last = await within(Location.getLastKnownPositionAsync({ maxAge: 10 * 60000 }), 3000);
    const pos = last ?? (await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10000));
    if (!pos) return;
    const stops = await getAllStops();
    const s = nearestStops(stops, { lat: pos.coords.latitude, lng: pos.coords.longitude }, 1, 800)[0];
    if (s) setNear({ code: s.c, name: s.n, dist: Math.round(s.dist) });
  };

  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.status === 'granted') {
          setPerm('granted');
          return find();
        }
        setPerm(p.canAskAgain ? 'ask' : 'denied');
      })
      .catch(() => setPerm('denied'));
  }, []);

  const ask = async () => {
    const p = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (p?.status === 'granted') {
      setPerm('granted');
      find().catch(() => {});
    } else setPerm('denied');
  };

  if (perm === 'ask') {
    return (
      <Pressable onPress={ask} accessibilityRole="button">
        <Card style={[styles.card, styles.cardHead, { marginTop: 16 }]}>
          <Icon name="locate" size={22} color={Brand.green} filled />
          <T size={14} style={{ flex: 1 }}>
            {t('Konumunu açarsan en yakın durağı burada canlı gösteririz')}
          </T>
          <T size={14} color={c.link} style={{ fontWeight: '600' }}>
            {t('Konumu aç')}
          </T>
        </Card>
      </Pressable>
    );
  }
  if (!near || skip.has(near.code)) return null;
  return <NearStopBoard near={near} />;
}

function NearStopBoard({ near }: { near: Near }) {
  const r = useArrivals(near.code);
  return (
    <Pressable accessibilityRole="button" onPress={() => openItem({ kind: 'stop', code: near.code, name: near.name })}>
      <Card style={styles.card}>
        <BoardHead icon="stop" color={Brand.green} title={near.name} sub={`${t('Sana en yakın durak')} · ${t('{m} m uzakta', { m: near.dist })}`} />
        {r.list.length ? (
          <ArrivalRows list={r.list} stopName={near.name} stopCode={near.code} />
        ) : (
          <BoardNote text={r.loading ? t('Yükleniyor') : t('Şu an yaklaşan otobüs yok')} />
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
  box: { minWidth: 50, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 11 },
});
