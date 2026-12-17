// Tek ikon seti: iOS'ta SF Symbols, Android ve web'de Material Symbols.
import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { StyleProp, ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Names = ComponentProps<typeof SymbolView>['name'];
type Sf = Extract<Names, string>;
type Md = NonNullable<Extract<Names, object>['android']>;

// [SF Symbols, SF Symbols dolu, Material Symbols]
const ICONS = {
  search: ['magnifyingglass', 'magnifyingglass', 'search'],
  close: ['xmark', 'xmark', 'close'],
  chevron: ['chevron.right', 'chevron.right', 'chevron_right'],
  open: ['arrow.up.right', 'arrow.up.right', 'open_in_new'],
  star: ['star', 'star.fill', 'star'],
  bell: ['bell', 'bell.fill', 'notifications'],
  alarm: ['alarm', 'alarm.fill', 'alarm'],
  share: ['square.and.arrow.up', 'square.and.arrow.up.fill', 'ios_share'],
  bus: ['bus', 'bus.fill', 'directions_bus'],
  stop: ['mappin.circle', 'mappin.circle.fill', 'location_on'],
  rail: ['tram', 'tram.fill', 'subway'],
  ferry: ['ferry', 'ferry.fill', 'directions_boat'],
  home: ['house', 'house.fill', 'home'],
  work: ['briefcase', 'briefcase.fill', 'work'],
  live: ['dot.radiowaves.left.and.right', 'dot.radiowaves.left.and.right', 'sensors'],
  parking: ['parkingsign', 'parkingsign', 'local_parking'],
  traffic: ['car', 'car.fill', 'traffic'],
  fares: ['creditcard', 'creditcard.fill', 'payments'],
  megaphone: ['megaphone', 'megaphone.fill', 'campaign'],
  warning: ['exclamationmark.triangle', 'exclamationmark.triangle.fill', 'warning'],
  info: ['info.circle', 'info.circle.fill', 'info'],
  refresh: ['arrow.clockwise', 'arrow.clockwise', 'refresh'],
  locate: ['location', 'location.fill', 'my_location'],
  directions: ['arrow.triangle.turn.up.right.diamond', 'arrow.triangle.turn.up.right.diamond.fill', 'directions'],
  check: ['checkmark', 'checkmark', 'check'],
  add: ['plus', 'plus', 'add'],
  taxi: ['car', 'car.fill', 'local_taxi'],
  route: ['map', 'map.fill', 'travel_explore'],
  card: ['creditcard', 'creditcard.fill', 'credit_card'],
  support: ['headphones', 'headphones', 'support_agent'],
  flight: ['airplane', 'airplane', 'flight'],
  night: ['moon', 'moon.fill', 'nightlight'],
  lost: ['shippingbox', 'shippingbox.fill', 'inventory_2'],
  code: ['chevron.left.forwardslash.chevron.right', 'chevron.left.forwardslash.chevron.right', 'code'],
  policy: ['lock.shield', 'lock.shield.fill', 'policy'],
  doc: ['doc.text', 'doc.text.fill', 'description'],
  clock: ['clock', 'clock.fill', 'schedule'],
  walk: ['figure.walk', 'figure.walk', 'directions_walk'],
  cable: ['cablecar', 'cablecar.fill', 'gondola_lift'],
  language: ['globe', 'globe', 'language'],
  guide: ['map', 'map.fill', 'tour'],
  overview: ['arrow.up.left.and.arrow.down.right', 'arrow.up.left.and.arrow.down.right', 'zoom_out_map'],
  heading: ['location.north', 'location.north.fill', 'navigation'],
  widget: ['square.grid.2x2', 'square.grid.2x2.fill', 'widgets'],
  touch: ['hand.tap', 'hand.tap.fill', 'touch_app'],
  drag: ['hand.draw', 'hand.draw.fill', 'pan_tool'],
} as const satisfies Record<string, readonly [Sf, Sf, Md]>;

export type IconName = keyof typeof ICONS;

const FILLED = { name: 'MaterialSymbols_400Regular_Filled', font: MaterialSymbols_400Regular_Filled };

export function Icon({
  name,
  size = 22,
  color,
  filled,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const [sf, sfFill, md] = ICONS[name];
  return (
    <SymbolView
      name={{ ios: filled ? sfFill : sf, android: md, web: md }}
      size={size}
      tintColor={color ?? c.textSecondary}
      weight={filled ? { ios: 'regular', android: FILLED } : undefined}
      style={style}
    />
  );
}
