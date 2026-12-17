// Haritanın telefondaki (MapLibre) ve web'deki (Leaflet) sürümlerinin ortak tipleri ve parçaları
import { useState } from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';

import type { IconName } from '@/components/icon';
import type { LatLng } from '@/lib/location';

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  color?: string;
  label?: string; // marker üzerinde kısa yazı (hat kodu vb.)
  title?: string; // dokununca gösterilen açıklama
  size?: number;
  kind?: 'dot' | 'pin' | 'badge' | 'bus';
  top?: boolean; // öbür işaretlerin üstünde çizilir
  faded?: boolean; // soluk çizilir (durağı geçmiş araç gibi)
  fit?: boolean; // false ise haritayı sığdırırken hesaba katılmaz
  heading?: number; // araç yönü (derece, kuzey 0). Varsa işarette ok çizilir
};

// Gidiş ve dönüş renkleri: güzergah çizgisi, durak noktaları ve canlı araçlar aynı rengi kullanır
export const DIR_COLORS = { G: '#E3141E', D: '#0B5CAD' } as const;

export type MapLine = { coords: [number, number][]; color: string; width?: number; dashed?: boolean };

export type MapFocus = { key: string; points: LatLng[]; zoom?: number; follow?: boolean };
export type MapButton = { icon: IconName; label: string; onPress: () => void };

export type MapProps = {
  markers?: MapMarker[];
  lines?: MapLine[];
  center?: [number, number];
  centerKey?: number; // değişince harita center'a tekrar ortalanır (merkez aynı olsa bile)
  zoom?: number;
  fit?: boolean | string; // içerik geldiğinde bir kez sığdır; string verilirse değeri değişince tekrar sığdırır
  user?: { lat: number; lng: number } | null;
  // key değişince harita bu noktalara yakınlaşır (tek nokta ise zoom seviyesine). Varken fit uygulanmaz.
  // follow açıksa noktalar değiştikçe takip eder, kullanıcı haritaya dokununca takip durur.
  focus?: MapFocus | null;
  selected?: string | null; // öne çıkarılan işaret
  // Sağ alttaki düğmeler. controls açıksa en üstte "Konumum" da olur.
  buttons?: MapButton[];
  controls?: boolean;
  locateWith?: LatLng[]; // "Konumum" basılınca kullanıcıyla birlikte ekrana sığdırılacak noktalar (durak gibi)
  // Düğmelerin alttan uzaklığı (haritanın altını bir panel kaplıyorsa)
  insetBottom?: number;
  onMarkerPress?: (id: string) => void;
  onMoveEnd?: (c: { lat: number; lng: number; zoom: number }) => void;
  // Harita kaydırılan bir sayfanın içindeyse: parmak haritadayken sayfa kaymasın diye true, kalkınca false
  onGesture?: (active: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

// Harita yüklenirken beyaz parlama olmasın diye zemin temaya uygun
export const MAP_BG = { dark: '#0F1524', light: '#EEF0F4' };

/** Haritayı içeren ScrollView'a verilir: parmak haritadayken sayfa kaymaz, iki parmak hareketi haritaya gider. */
export function useMapScrollLock() {
  const [scrollEnabled, setScrollEnabled] = useState(true);
  return { scrollEnabled, onGesture: (active: boolean) => setScrollEnabled(!active) };
}

export function MapFab({ label, onPress, bg, children }: { label: string; onPress: () => void; bg: string; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={({ pressed }) => [controlStyles.fab, { backgroundColor: bg, opacity: pressed ? 0.7 : 1 }]}>
      {children}
    </Pressable>
  );
}

export const controlStyles = StyleSheet.create({
  controls: { position: 'absolute', right: 10, bottom: 26, gap: 8 },
  fab: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
