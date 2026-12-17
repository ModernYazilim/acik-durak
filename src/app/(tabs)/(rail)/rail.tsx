import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getEquipmentStatus, getRailLines, getRailStatuses } from '@/api/transit';
import { Unavailable } from '@/components/city';
import { Icon } from '@/components/icon';
import { Brand, Card, Chevron, ErrorBox, Group, Hero, LineBadge, Loading, Row, Section, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useCity } from '@/lib/store';

const GROUP = (code: string) =>
  code.startsWith('M') ? 'Metro' : code.startsWith('T') && !code.startsWith('TF') ? 'Tramvay' : code.startsWith('F') ? 'Füniküler' : 'Teleferik';

export default function RailHome() {
  const c = useTheme();
  const city = useCity();
  const on = city.has.rail;
  const lines = useAsync(() => getRailLines(), [], { enabled: on });
  const statuses = useAsync(() => getRailStatuses(), [], { refreshMs: 120000, enabled: on && city.has.railStatus });
  const equip = useAsync(() => getEquipmentStatus(), [], { enabled: on && city.has.railStatus });

  const groupOf = (l: { code: string; group?: string }) => l.group ?? GROUP(l.code);
  const groups = [...new Set((lines.data ?? []).map(groupOf))].map((g) => ({
    g,
    items: (lines.data ?? []).filter((l) => groupOf(l) === g),
  }));
  const disrupted = new Set((statuses.data ?? []).filter((s) => s.active).map((s) => s.lineId));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero title={t('Raylı sistemler')} subtitle={on ? city.railSubtitle : city.name} />
      {on ? null : <Unavailable what="raylı sistem" />}
      <ScrollView
        style={on ? undefined : { display: 'none' }}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => (lines.reload(), statuses.reload(), equip.reload())} />}>
        {(statuses.data ?? [])
          .filter((s) => s.active)
          .map((s, i) => (
            <View key={s.lineId} style={[styles.alert, { backgroundColor: c.warnBackground, marginTop: i === 0 ? 16 : 8 }]}>
              <Icon name="warning" size={20} color={c.warnText} filled />
              <View style={{ flex: 1, gap: 2 }}>
                <T display bold size={16} color={c.warnText}>
                  {s.line}
                </T>
                <T size={13} color={c.warnText}>
                  {s.text}
                </T>
              </View>
            </View>
          ))}

        {equip.data?.length ? (
          <View style={styles.stats}>
            {equip.data.map((e) => (
              <Card key={e.name} style={styles.stat}>
                <T dim size={12}>
                  {e.name}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
                  <T display bold size={26}>
                    {e.active}
                  </T>
                  <T dim size={13}>
                    {t('çalışıyor')}
                  </T>
                </View>
                {e.inactive ? (
                  <T size={12} color={Brand.red} style={{ fontWeight: '600' }}>
                    {t('{n} arızalı', { n: e.inactive })}
                  </T>
                ) : null}
              </Card>
            ))}
          </View>
        ) : null}

        {lines.error ? (
          <View style={{ padding: 16 }}>
            <ErrorBox error={lines.error} onRetry={lines.reload} />
          </View>
        ) : null}
        {lines.loading && !lines.data ? <Loading /> : null}

        {groups
          .filter((g) => g.items.length)
          .map(({ g, items }) => (
            <Section key={g} title={t(g)}>
              <Group>
                {items.map((l) => (
                  <Row
                    key={l.id}
                    onPress={() => router.push({ pathname: '/rail/[id]', params: { id: String(l.id), name: l.code } })}
                    left={<LineBadge code={l.code} color={l.color} />}
                    title={l.name}
                    subtitle={[l.first && l.last ? `${l.first} - ${l.last}` : '', disrupted.has(l.id) ? t('Aksaklık var') : ''].filter(Boolean).join(' · ')}
                    right={disrupted.has(l.id) ? <Icon name="warning" size={20} color={Brand.orange} filled /> : <Chevron />}
                  />
                ))}
              </Group>
            </Section>
          ))}

        {city.id === 'istanbul' ? (
          <Section title="Marmaray">
            <Card style={{ marginHorizontal: 16, gap: 4 }}>
              <T style={{ fontWeight: '600' }}>{t('Halkalı - Gebze banliyö hattı')}</T>
              <T dim size={13}>
                {t('TCDD Taşımacılık işletiyor, herkese açık bir canlı veri servisi yok. Sefer aralığı Halkalı - Gebze arasında yaklaşık 15 dk, Zeytinburnu - Maltepe arasında yaklaşık 8 dk. Bu değerler resmi kaynaktan değil, değişebilir.')}
              </T>
            </Card>
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: 'row', gap: 12, marginHorizontal: 16, borderRadius: 14, padding: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingTop: 16 },
  stat: { flexGrow: 1, minWidth: '45%', paddingVertical: 12, gap: 1 },
});
