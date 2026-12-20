// Telefondaki harita: MapLibre (native). Altlık harita OpenFreeMap'ten gelir, API anahtarı gerekmez.
// Web'de map-view.web.tsx (Leaflet) kullanılır; ikisi aynı props'u alır.
import { Camera, CameraRef, GeoJSONSource, Layer, Map, Marker, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, NativeSyntheticEvent, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { Icon } from '@/components/icon';
import { controlStyles, MAP_BG, MapFab, MapFocus, MapMarker, MapProps } from '@/components/map-common';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { LatLng, myPosition } from '@/lib/location';
import { getCity } from '@/lib/store';

export * from '@/components/map-common';

const STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };
const TILE = 512;
// Ekranlar zoom değerlerini Leaflet ölçeğinde (256 piksellik karo) verir. MapLibre'de aynı görüntü bir seviye aşağıdadır.
const Z = 1;
const now = () => Date.now();

const finite = (p: LatLng | null | undefined): p is LatLng => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const latOf = (y: number) => ((Math.atan(Math.exp(y)) - Math.PI / 4) * 360) / Math.PI;

const rad = (d: number) => (d * Math.PI) / 180;
const distM = (a: LatLng, b: LatLng) => {
  const x = rad(b.lng - a.lng) * Math.cos(rad((a.lat + b.lat) / 2));
  return Math.hypot(x, rad(b.lat - a.lat)) * 6371000;
};
const bearingOf = (a: LatLng, b: LatLng) => {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

type Shown = LatLng & { b?: number };
const GLIDE_MS = 1500;

/**
 * Araçlar yeni konumlarına zıplamak yerine kayarak gider. Hareket yönü de son iki konumdan çıkarılır.
 * Çok uzağa sıçrayan (veri hatası ya da yeni sefer) araç doğrudan yerine konur.
 */
function useGlide(markers: MapMarker[] | undefined) {
  const [shown, setShown] = useState<Record<string, Shown>>({});
  const cur = useRef<Record<string, Shown>>({});
  const key = (markers ?? []).filter((m) => m.kind === 'bus').map((m) => `${m.id}:${m.lat},${m.lng}`).join('|');
  useEffect(() => {
    const prev = cur.current;
    const next: Record<string, Shown> = {};
    const from: Record<string, Shown> = {};
    for (const m of markers ?? []) {
      if (m.kind !== 'bus') continue;
      const p = prev[m.id];
      const d = p ? distM(p, m) : Infinity;
      const b = m.heading ?? (p && d > 15 && d < 3000 ? bearingOf(p, m) : p?.b);
      next[m.id] = { lat: m.lat, lng: m.lng, b };
      if (p && d > 1 && d < 3000) from[m.id] = p;
    }
    const ids = Object.keys(from);
    const start = now();
    let raf = 0;
    const step = () => {
      const k = ids.length ? Math.min(1, (now() - start) / GLIDE_MS) : 1;
      const e = 1 - (1 - k) ** 3;
      const out = { ...next };
      for (const id of ids) out[id] = { lat: from[id].lat + (next[id].lat - from[id].lat) * e, lng: from[id].lng + (next[id].lng - from[id].lng) * e, b: next[id].b };
      cur.current = out;
      setShown(out);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return shown;
}

/** Noktaları verilen boyuttaki ekrana sığdıran merkez ve zoom. maxZoom'dan fazla yakınlaşmaz. */
function frame(p: LatLng[], w: number, h: number, pad: number, maxZoom: number) {
  let s = 90, n = -90, west = 180, east = -180;
  for (const x of p) {
    s = Math.min(s, x.lat);
    n = Math.max(n, x.lat);
    west = Math.min(west, x.lng);
    east = Math.max(east, x.lng);
  }
  const center = { lat: latOf((mercY(s) + mercY(n)) / 2), lng: (west + east) / 2 };
  const fx = (east - west) / 360;
  const fy = (mercY(n) - mercY(s)) / (2 * Math.PI);
  const aw = Math.max(w - 2 * pad, 40);
  const ah = Math.max(h - 2 * pad, 40);
  const zx = fx > 0 ? Math.log2(aw / (TILE * fx)) : maxZoom;
  const zy = fy > 0 ? Math.log2(ah / (TILE * fy)) : maxZoom;
  return { center, zoom: Math.max(2, Math.min(zx, zy, maxZoom)) };
}

export function MapView({
  markers,
  lines,
  center,
  centerKey,
  zoom,
  fit,
  user,
  focus,
  selected,
  buttons,
  controls,
  locateWith,
  insetBottom = 0,
  onMarkerPress,
  onMoveEnd,
  onGesture,
  style,
}: MapProps) {
  const dark = useColorScheme() === 'dark';
  const c = useTheme();
  const cam = useRef<CameraRef>(null);
  const size = useRef({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  // Haritanın en son neye göre konumlandığı. free: kullanıcı haritayı eliyle oynattı, takip durur.
  const st = useRef({ fit: null as string | null, ck: null as string | null, fk: null as string | null, fp: '', free: false, shown: false, zoom: 11, focus: null as MapFocus | null, pressAt: 0 });
  // "Konumum" ile alınan konum, dışarıdan gelen user yoksa haritada gösterilir
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [popup, setPopup] = useState<string | null>(null);
  const glide = useGlide(markers);

  const move = (pts: LatLng[], maxZoom: number, pad: number, animate: boolean) => {
    const p = pts.filter(finite);
    if (!p.length || !cam.current) return;
    const { w, h } = size.current;
    const f = p.length === 1 ? { center: p[0], zoom: maxZoom - Z } : frame(p, w, h - insetBottom, pad, maxZoom - Z);
    const opts = { center: [f.center.lng, f.center.lat] as [number, number], zoom: f.zoom, padding: { top: 0, left: 0, right: 0, bottom: insetBottom } };
    if (animate) cam.current.easeTo({ ...opts, duration: 600 });
    else cam.current.jumpTo(opts);
  };
  const focusOn = (f: MapFocus, animate: boolean) => move(f.points, f.zoom ?? (f.points.length > 1 ? 17 : 16), 60, animate);

  const fitPoints: LatLng[] = [
    ...(markers ?? []).filter((m) => m.fit !== false),
    ...(lines ?? []).flatMap((l) => l.coords.map(([lat, lng]) => ({ lat, lng }))),
  ];

  // Odak, sığdırma ve merkez: web sürümündeki setData ile aynı kurallar
  useEffect(() => {
    if (!ready) return;
    const s = st.current;
    const fitKey = fit === true ? 'auto' : fit || null;
    const ck = center ? JSON.stringify([center, zoom, centerKey]) : null;
    if (focus) {
      s.fit = fitKey;
      s.focus = focus;
      const fp = JSON.stringify(focus.points);
      if (focus.key !== s.fk) {
        s.fk = focus.key;
        s.free = false;
        focusOn(focus, s.shown);
      } else if (focus.follow && !s.free && fp !== s.fp) focusOn(focus, true);
      s.fp = fp;
    } else {
      s.fk = null;
      s.focus = null;
      if (fitKey && fitPoints.length && fitKey !== s.fit) {
        s.fit = fitKey;
        move(fitPoints, 16, 30, s.shown);
      } else if (center && ck !== s.ck) move([{ lat: center[0], lng: center[1] }], zoom ?? s.zoom + Z, 0, s.shown);
    }
    if (ck) s.ck = ck;
    s.shown = true;
  });

  const locate = async () => {
    setLocating(true);
    const p = user ?? (await myPosition());
    setLocating(false);
    if (!p) return;
    if (!user) setMe(p);
    st.current.free = true;
    move([p, ...(locateWith ?? [])], 16, 60, true);
  };

  const pressMarker = (m: MapMarker) => {
    st.current.pressAt = now();
    // Seçili işarete tekrar dokunulursa yeniden ona odaklanılır
    if (m.id === selected && st.current.focus) {
      st.current.free = false;
      focusOn(st.current.focus, true);
    }
    setPopup((p) => (m.title && p !== m.id ? m.id : null));
    onMarkerPress?.(m.id);
  };

  const onRegionWillChange = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    if (e.nativeEvent.userInteraction) st.current.free = true;
  };
  const onRegionDidChange = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const [lng, lat] = e.nativeEvent.center;
    st.current.zoom = e.nativeEvent.zoom;
    onMoveEnd?.({ lat, lng, zoom: e.nativeEvent.zoom + Z });
  };
  const onLayout = (e: LayoutChangeEvent) => {
    size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
  };

  const rank = (m: MapMarker) => (m.id === selected ? 3 : m.top ? 2 : m.kind === 'bus' ? 1 : 0);
  const sorted = [...(markers ?? [])].sort((a, b) => rank(a) - rank(b));
  const me2 = user ?? me;
  const pop = popup ? markers?.find((m) => m.id === popup) : undefined;
  // Sığdırılacak bir şey gelene kadar harita seçili şehrin merkezinde açılır
  const start = center ? { lat: center[0], lng: center[1] } : getCity().center;

  return (
    <View
      style={[styles.wrap, { backgroundColor: dark ? MAP_BG.dark : MAP_BG.light }, style]}
      onLayout={onLayout}
      onTouchStart={onGesture ? () => onGesture(true) : undefined}
      onTouchEnd={onGesture ? (e) => e.nativeEvent.touches.length || onGesture(false) : undefined}
      onTouchCancel={onGesture ? () => onGesture(false) : undefined}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={dark ? STYLE.dark : STYLE.light}
        logo={false}
        compass={false}
        touchRotate={false}
        touchPitch={false}
        attributionPosition={{ bottom: 4, left: 4 }}
        // Kaydırılan bir sayfanın içindeyken kesilme ve üst üste binme sorunu olmasın diye
        androidView={onGesture ? 'texture' : 'surface'}
        onDidFinishLoadingMap={() => setReady(true)}
        onRegionWillChange={onRegionWillChange}
        onRegionDidChange={onRegionDidChange}
        onPress={() => now() - st.current.pressAt > 400 && setPopup(null)}>
        <Camera ref={cam} initialViewState={{ center: [start.lng, start.lat], zoom: (center ? (zoom ?? 15) : 11) - Z }} />
        {(lines ?? []).map((l, i) => (
          <GeoJSONSource
            key={`l${i}`}
            id={`line-${i}`}
            data={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.coords.map(([lat, lng]) => [lng, lat]) } }}>
            <Layer
              id={`line-${i}-l`}
              type="line"
              layout={{ 'line-join': 'round', 'line-cap': l.dashed ? 'butt' : 'round' }}
              paint={{ 'line-color': l.color, 'line-width': l.width ?? 5, 'line-opacity': 0.85, ...(l.dashed ? { 'line-dasharray': [1.5, 1.5] } : {}) }}
            />
          </GeoJSONSource>
        ))}
        {sorted.map((m) => {
          const g = glide[m.id];
          return (
            <Marker key={m.id} id={m.id} lngLat={g ? [g.lng, g.lat] : [m.lng, m.lat]} anchor="center" onPress={() => pressMarker(m)}>
              <MarkerBody m={m} selected={m.id === selected} bearing={g?.b} />
            </Marker>
          );
        })}
        {pop?.title ? (
          <Marker key={`pop-${pop.id}`} id={`pop-${pop.id}`} lngLat={[pop.lng, pop.lat]} anchor="bottom" offset={[0, -14]}>
            <View style={[styles.popup, { backgroundColor: c.surface }]}>
              <Text style={[styles.popupText, { color: c.text }]} numberOfLines={2}>
                {pop.title}
              </Text>
            </View>
          </Marker>
        ) : null}
        {finite(me2) ? (
          <Marker id="me" lngLat={[me2.lng, me2.lat]} anchor="center">
            <View style={styles.me} />
          </Marker>
        ) : null}
      </Map>
      {controls || buttons?.length ? (
        <View style={[controlStyles.controls, { bottom: 26 + insetBottom }]} pointerEvents="box-none">
          {controls ? (
            <MapFab label={t('Konumum')} onPress={locate} bg={c.surface}>
              {locating ? <ActivityIndicator size="small" color="#1a73e8" /> : <Icon name="locate" size={20} color="#1a73e8" filled />}
            </MapFab>
          ) : null}
          {(buttons ?? []).map((b) => (
            <MapFab key={b.label} label={b.label} onPress={b.onPress} bg={c.surface}>
              <Icon name={b.icon} size={20} color={c.text} filled />
            </MapFab>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function MarkerBody({ m, selected, bearing }: { m: MapMarker; selected: boolean; bearing?: number }) {
  const color = m.color ?? '#E3141E';
  const fx = [m.faded && styles.faded, selected && styles.selected];
  if (m.kind === 'bus') {
    const tag = (hidden: boolean) =>
      m.label ? (
        <View style={[styles.busTag, { borderColor: color }, hidden && styles.hidden]}>
          <Text style={[styles.busText, { color }]}>{m.label}</Text>
        </View>
      ) : null;
    return (
      // Etiketin görünmez kopyası sol tarafta: rozetin merkezi aracın konumunda kalsın diye
      <View style={[styles.busRow, ...fx]}>
        {tag(true)}
        <View style={styles.puck}>
          {/* Gidiş yönü biliniyorsa rozetin kenarında o yöne dönük burun */}
          {bearing !== undefined ? (
            <View style={[styles.nose, { transform: [{ rotate: `${Math.round(bearing)}deg` }] }]}>
              <View style={styles.noseOutline} />
              <View style={[styles.noseFill, { borderBottomColor: color }]} />
            </View>
          ) : null}
          <View style={[styles.puckCircle, { backgroundColor: color }]}>
            <Icon name="bus" size={14} color="#fff" filled />
          </View>
        </View>
        {tag(false)}
      </View>
    );
  }
  if (m.kind === 'badge' || m.label) {
    return (
      <View style={[styles.badge, { backgroundColor: color }, ...fx]}>
        <Text style={styles.badgeText}>{m.label ?? ''}</Text>
      </View>
    );
  }
  const s = m.size ?? 12;
  return <View style={[styles.dot, { width: s, height: s, borderRadius: s / 2, backgroundColor: color }, ...fx]} />;
}

const PUCK = 46;
const shadow = { shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 3 };

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  busRow: { flexDirection: 'row', alignItems: 'center' },
  puck: { width: PUCK, height: PUCK, alignItems: 'center', justifyContent: 'center' },
  puckCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  // Burun, rozetle aynı boyutta dönen bir katmanın üst kenarında durur
  nose: { position: 'absolute', top: 0, left: 0, width: PUCK, height: PUCK, alignItems: 'center' },
  noseOutline: { position: 'absolute', top: 0, width: 0, height: 0, borderLeftWidth: 9.5, borderRightWidth: 9.5, borderBottomWidth: 15, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#fff' },
  noseFill: { position: 'absolute', top: 3.5, width: 0, height: 0, borderLeftWidth: 6.5, borderRightWidth: 6.5, borderBottomWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  busTag: { backgroundColor: '#fff', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 7, borderWidth: 1.5, marginHorizontal: -3, ...shadow },
  busText: { fontSize: 11, fontWeight: '800' },
  hidden: { opacity: 0 },
  badge: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, borderWidth: 1.5, borderColor: '#fff', ...shadow },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  dot: { borderWidth: 1.5, borderColor: '#fff', ...shadow },
  faded: { opacity: 0.45 },
  selected: { transform: [{ scale: 1.35 }], shadowOpacity: 0.55, shadowRadius: 6, elevation: 8 },
  me: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#1a73e8', borderWidth: 3, borderColor: '#fff', ...shadow },
  popup: { maxWidth: 220, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, ...shadow },
  popupText: { fontSize: 13 },
});
