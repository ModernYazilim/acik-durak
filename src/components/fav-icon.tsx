import { StyleSheet, View } from 'react-native';

import { lineColor } from '@/components/city';
import { Icon } from '@/components/icon';
import { Brand, LineBadge } from '@/components/ui';
import { t } from '@/i18n';
import type { Favorite, FavKind } from '@/lib/store';

type Item = { kind: FavKind; code: string; name: string } | Favorite;

export function FavIcon({ f }: { f: Item }) {
  if (f.kind === 'line') return <LineBadge code={f.code} color={lineColor(f.code)} />;
  if (f.kind === 'rail') return <LineBadge code={f.name.split(' ')[0]} color={('color' in f && f.color) || Brand.blue} />;
  if (f.kind === 'station') return <LineBadge code={'lineCode' in f ? f.lineCode : 'M'} color={('color' in f && f.color) || Brand.blue} />;
  const ferry = f.kind === 'ferry';
  return (
    <View style={[styles.icon, { backgroundColor: ferry ? Brand.ferry : Brand.green }]}>
      <Icon name={ferry ? 'ferry' : 'stop'} size={19} color="#fff" filled />
    </View>
  );
}

export function favSubtitle(f: Favorite) {
  switch (f.kind) {
    case 'stop':
      return [f.alias ? f.name : null, f.district, t('Durak {code}', { code: f.code }), f.lines?.length ? t('{lines} hatları', { lines: f.lines.join(', ') }) : null]
        .filter(Boolean)
        .join(' · ');
    case 'line':
      return f.alias ? `${f.code} · ${f.name}` : t('Otobüs hattı');
    case 'rail':
      return t('Raylı sistem hattı');
    case 'station':
      return `${f.lineCode} · ${t('{dir} yönü', { dir: f.dirName })}`;
    case 'ferry':
      return t('Vapur hattı');
  }
}

const styles = StyleSheet.create({
  icon: { width: 50, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
});
