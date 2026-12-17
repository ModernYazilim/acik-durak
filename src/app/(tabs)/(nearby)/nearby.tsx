import BottomSheet, { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import * as Location from 'expo-location';
import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { distanceM, getAllRailStations, getAllStops, getParks, getPiers, getRailLines, getTaxiStands, nearestStops, RailStation } from '@/api/transit';
import { Unavailable } from '@/components/city';
import { MapMarker, MapView } from '@/components/map-view';
import { Icon } from '@/components/icon';
import { Brand, Button, Chip, ErrorBox, Hero, Loading, Row, Separator, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { openItem } from '@/lib/nav';
import { useCity, useSettings } from '@/lib/store';

type Layer = 'stops' | 'rail' | 'ferry' | 'park' | 'taxi';
const LAYERS: { key: Layer; label: string; color: string }[] = [
  { key: 'stops', label: 'Duraklar', color: Brand.green },
  { key: 'rail', label: 'Raylı', color: Brand.blue },
  { key: 'ferry', label: 'İskele', color: Brand.ferry },
  { key: 'park', label: 'Otopark', color: '#6A1B9A' },
  { key: 'taxi', label: 'Taksi', color: '#F9A825' },
];

/** Konum servisi bazen hiç cevap vermiyor; belirtilen sürede gelmezse null döner. */
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

type Place = { id: string; layer: Layer; name: string; sub: string; lat: number; lng: number; dist: number; onPress?: () => void };

export default function Nearby() {
  const c = useTheme();
  const city = useCity();
  const { radius: RADIUS, accessibleOnly } = useSettings();
  const [user, setUser] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(city.center);
  const [mapCenter, setMapCenter] = useState(city.center);
  // Seçili şehirde verisi olmayan katmanlar gösterilmez
  const shown = LAYERS.filter((l) => l.key === 'stops' || city.has[l.key === 'park' ? 'parking' : l.key]).map((l) =>
    l.key === 'park' ? { ...l, label: t(city.parkingName) } : { ...l, label: t(l.label) },
  );
  const [perm, setPerm] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [layers, setLayers] = useState<Set<Layer>>(new Set(['stops', 'rail', 'ferry']));

  // Haritayı konuma her seferinde ortalamak için (konum aynı kalsa bile "Konumum" çalışsın)
  const [focus, setFocus] = useState(0);
  const [locating, setLocating] = useState(false);
  const [noFix, setNoFix] = useState(false);
  const [boxH, setBoxH] = useState(0);
  const [snap, setSnap] = useState(1);
  // Haritanın panelin üstünde kalan kısmı: merkez ve düğmeler buna göre
  const inset = boxH ? (snap === 0 ? PEEK : snap === 1 ? Math.round(boxH * 0.5) : 0) : 0;

  const goTo = (p: { lat: number; lng: number }) => {
    setNoFix(false);
    setUser(p);
    setCenter(p);
    setMapCenter(p);
    setFocus((n) => n + 1);
  };

  // fromButton: kullanıcı "Konumum"a bastı. İzin kalıcı reddedildiyse telefon ayarlarını açarız.
  const locate = async (ask: boolean, fromButton = false) => {
    setLocating(true);
    try {
      let { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted' && ask && canAskAgain) ({ status } = await Location.requestForegroundPermissionsAsync());
      if (status !== 'granted') {
        setPerm('denied');
        if (fromButton && !canAskAgain) Linking.openSettings();
        return;
      }
      setPerm('granted');
      // Önce son bilinen konum (anında gelir), sonra güncel konum
      const last = await within(Location.getLastKnownPositionAsync({ maxAge: 10 * 60000 }), 3000);
      if (last) goTo({ lat: last.coords.latitude, lng: last.coords.longitude });
      // Güncel konum bazen hiç gelmeyebiliyor (kapalı alan, GPS kapalı); sonsuza kadar beklemeyelim
      const pos = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 12000);
      const fix = pos ?? (last ? null : await within(Location.getLastKnownPositionAsync({ maxAge: 24 * 3600000 }), 3000));
      if (fix) goTo({ lat: fix.coords.latitude, lng: fix.coords.longitude });
      else if (!last) setNoFix(true);
    } catch {
      // İzin var ama konum alınamadı (örneğin telefonun konum ayarı kapalı)
      setNoFix(true);
    } finally {
      setLocating(false);
    }
  };

  // Sekmeler uygulama açılışında birlikte yüklendiği için konum, sekme ilk kez açıldığında istenir.
  // İzin hiç sorulmadıysa burada sorulur; reddedildiyse tekrar sorulmaz ve şehir merkezi gösterilir.
  const located = useRef(false);
  const active = usePathname() === '/nearby';
  useEffect(() => {
    if (!active || located.current || !city.has.nearby) return;
    const t = setTimeout(() => {
      located.current = true;
      locate(true);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);


  const stops = useAsync(() => getAllStops(), [], { enabled: layers.has('stops') && city.has.nearby });
  const rail = useAsync(async () => {
    const [st, lines] = await Promise.all([getAllRailStations(), getRailLines()]);
    const color = Object.fromEntries(lines.map((l) => [l.code, l.color]));
    return st.map((s) => ({ ...s, color: color[s.line] ?? Brand.blue }));
  }, [], { enabled: layers.has('rail') && city.has.rail });
  const piers = useAsync(() => getPiers(), [], { enabled: layers.has('ferry') && city.has.ferry });
  const parks = useAsync(() => getParks(), [], { enabled: layers.has('park') && city.has.parking, refreshMs: 120000 });
  const taxis = useAsync(() => getTaxiStands(), [], { enabled: layers.has('taxi') && city.has.taxi });

  const places: Place[] = useMemo(() => {
    const out: Place[] = [];
    const near = <T extends { lat: number; lng: number }>(arr: T[]) =>
      arr
        .map((x) => ({ x, dist: distanceM(center, x) }))
        .filter((p) => p.dist <= RADIUS * 1.5);
    if (layers.has('stops') && stops.data) {
      nearestStops(accessibleOnly ? stops.data.filter((x) => x.a) : stops.data, center, 40, RADIUS).forEach((s) =>
        out.push({
          id: `s${s.c}`,
          layer: 'stops',
          name: s.n,
          sub: [s.y ? t('{dir} yönü', { dir: s.y }) : '', s.d, s.a ? t('Engelli uygun') : ''].filter(Boolean).join(' · '),
          lat: s.la,
          lng: s.lo,
          dist: s.dist,
          onPress: () => openItem({ kind: 'stop', code: s.c, name: s.n }),
        }),
      );
    }
    if (layers.has('rail') && rail.data) {
      near(rail.data.filter((s) => s.lat && s.lng) as (RailStation & { lat: number; lng: number; color: string })[]).forEach(({ x, dist }) =>
        out.push({
          id: `r${x.id}`,
          layer: 'rail',
          name: `${x.line} ${x.name}`,
          sub: [x.lifts ? t('{n} asansör', { n: x.lifts }) : '', x.escalators ? t('{n} yürüyen merdiven', { n: x.escalators }) : ''].filter(Boolean).join(' · '),
          lat: x.lat,
          lng: x.lng,
          dist,
          onPress: () => router.push({ pathname: '/rail/[id]', params: { id: String(x.lineId), name: x.line, station: String(x.id) } }),
        }),
      );
    }
    if (layers.has('ferry') && piers.data) {
      near(piers.data).forEach(({ x, dist }) =>
        out.push({ id: `f${x.name}`, layer: 'ferry', name: t('{name} iskelesi', { name: x.name }), sub: city.ferryOperator, lat: x.lat, lng: x.lng, dist, onPress: () => router.push('/ferry') }),
      );
    }
    if (layers.has('park') && parks.data) {
      near(parks.data).forEach(({ x, dist }) =>
        out.push({
          id: `p${x.id}`,
          layer: 'park',
          name: x.name,
          sub: `${t('{n}/{cap} boş', { n: x.empty, cap: x.capacity })} · ${x.type} · ${x.hours}`,
          lat: x.lat,
          lng: x.lng,
          dist,
          onPress: () => router.push({ pathname: '/parking', params: { id: String(x.id) } }),
        }),
      );
    }
    if (layers.has('taxi') && taxis.data) {
      near(taxis.data).forEach(({ x, dist }) =>
        out.push({ id: `t${x.name}${x.lat}`, layer: 'taxi', name: x.name, sub: t('Taksi durağı'), lat: x.lat, lng: x.lng, dist }),
      );
    }
    return out.sort((a, b) => a.dist - b.dist);
  }, [center, layers, stops.data, rail.data, piers.data, parks.data, taxis.data, RADIUS, accessibleOnly, city.ferryOperator]);

  const markers: MapMarker[] = useMemo(
    () =>
      places.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        color: LAYERS.find((l) => l.key === p.layer)!.color,
        size: p.layer === 'stops' ? 10 : 13,
        title: `${p.name}\n${p.sub}`,
        ...(p.layer === 'park' ? { label: 'P', kind: 'badge' as const } : {}),
        ...(p.layer === 'rail' ? { label: p.name.split(' ')[0], kind: 'badge' as const } : {}),
      })),
    [places],
  );

  const toggle = (k: Layer) =>
    setLayers((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const loadingAny = stops.loading || rail.loading || piers.loading || parks.loading || taxis.loading;
  const moved = distanceM(mapCenter, center) > 300;

  if (!city.has.nearby)
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Hero title={t('Yakınımda')} subtitle={city.name} />
        <Unavailable what={t('durak konumu')} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero title={t('Yakınımda')} subtitle={shown.length > 1 ? t('Çevrendeki durak, istasyon ve iskeleler') : t('Çevrendeki duraklar')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0, flexShrink: 0 }}>
        {shown.map((l) => (
          <Chip key={l.key} label={l.label} active={layers.has(l.key)} color={l.color} onPress={() => toggle(l.key)} />
        ))}
      </ScrollView>

      {/* Harita kalan alanın tamamında, liste alttan çekilen panelde */}
      <View style={{ flex: 1 }} onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}>
        <MapView
          style={StyleSheet.absoluteFill}
          insetBottom={inset}
          center={[center.lat, center.lng]}
          centerKey={focus}
          zoom={16}
          markers={markers}
          user={user}
          onMarkerPress={(id) => places.find((p) => p.id === id)?.onPress?.()}
          onMoveEnd={(m) => setMapCenter({ lat: m.lat, lng: m.lng })}
        />
        <View style={[styles.mapButtons, { bottom: 12 + inset }]}>
          {moved ? <Button title={t('Bu bölgede ara')} onPress={() => setCenter(mapCenter)} color={Brand.blue} /> : null}
          <Pressable
            onPress={() => locate(true, true)}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel={locating ? t('Konum alınıyor') : t('Konumuma git')}
            style={[styles.fab, { backgroundColor: c.surface, opacity: locating ? 0.6 : 1 }]}>
            <Icon name="locate" size={24} color={Brand.blue} filled />
          </Pressable>
        </View>
        {boxH ? (
          <BottomSheet
            index={1}
            snapPoints={[PEEK, '50%', '100%']}
            onChange={(i) => i >= 0 && setSnap(i)}
            enableDynamicSizing={false}
            backgroundStyle={{ backgroundColor: c.background }}
            handleIndicatorStyle={{ backgroundColor: c.neutral }}>
      {perm === 'denied' ? (
        <T dim size={13} style={{ padding: 12 }}>
          {t('Konum izni olmadığı için {place} çevresi gösteriliyor. Konum düğmesiyle izin verebilir ya da haritayı kaydırıp "Bu bölgede ara" ile istediğin yere bakabilirsin.', { place: city.centerName })}
        </T>
      ) : null}
      {perm !== 'denied' && noFix ? (
        <T dim size={13} style={{ padding: 12 }}>
          {t('Konumun şu an alınamadı, {place} çevresi gösteriliyor. Telefonun konum ayarı açık mı, kontrol edip konum düğmesine tekrar bas.', { place: city.centerName })}
        </T>
      ) : null}
      {stops.error ? (
        <View style={{ padding: 12 }}>
          <ErrorBox error={stops.error} onRetry={stops.reload} />
        </View>
      ) : null}

      <BottomSheetFlatList
        data={places}
        keyExtractor={(p) => p.id}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={loadingAny && places.length === 0 ? <Loading label={t('İlk açılışta durak listesi indiriliyor')} /> : undefined}
        ListEmptyComponent={!loadingAny ? <T dim style={{ padding: 24, textAlign: 'center' }}>{t('Bu çevrede seçili türde yer yok')}</T> : undefined}
        renderItem={({ item }) => (
          <Row
            onPress={item.onPress}
            left={<View style={[styles.dot, { backgroundColor: LAYERS.find((l) => l.key === item.layer)!.color }]} />}
            title={item.name}
            subtitle={item.sub}
            right={
              <T display size={17}>
                {item.dist < 1000 ? `${Math.round(item.dist)} m` : `${(item.dist / 1000).toFixed(1)} km`}
              </T>
            }
          />
        )}
      />
          </BottomSheet>
        ) : null}
      </View>
    </View>
  );
}

// Panel en aşağıdayken görünen yükseklik
const PEEK = 120;

const styles = StyleSheet.create({
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  mapButtons: { position: 'absolute', right: 12, bottom: 12, gap: 8, alignItems: 'flex-end' },
  fab: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
