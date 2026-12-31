import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Brand, Card, IconTile, T } from '@/components/ui';
import { t } from '@/i18n';
import { useStore } from '@/lib/store';

export function PlaceButton({ slot, label }: { slot: 'home' | 'work'; label: string }) {
  const { profile } = useStore();
  const place = profile?.[slot];
  return (
    <Pressable onPress={() => router.push({ pathname: '/place-picker', params: { slot } })} accessibilityRole="button">
      <Card style={styles.card}>
        <IconTile name={slot === 'home' ? 'home' : 'work'} color={Brand.navy} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>{label}</T>
          <T dim size={13} numberOfLines={1}>
            {place ? (place.stopName ? `${place.label} · ${t('{stop} durağı', { stop: place.stopName })}` : place.label) : t('Eklemek için dokun')}
          </T>
        </View>
        <Icon name={place ? 'check' : 'add'} size={22} color={place ? Brand.green : Brand.blue} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
