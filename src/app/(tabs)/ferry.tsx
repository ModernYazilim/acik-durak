import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getFerryCancellations, getFerryLines } from '@/api/transit';
import { Unavailable } from '@/components/city';
import { Icon } from '@/components/icon';
import { Brand, Chevron, ErrorBox, Group, Hero, Loading, Row, Section, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useCity } from '@/lib/store';

export default function FerryHome() {
  const c = useTheme();
  const city = useCity();
  const on = city.has.ferry;
  const lines = useAsync(() => getFerryLines(), [], { enabled: on });
  const cancel = useAsync(() => getFerryCancellations(), [], { refreshMs: 300000, enabled: on && city.has.ferryNotices });

  const groups = [...new Set((lines.data ?? []).map((l) => l.group))];
  const noCancel = !!cancel.data?.text.includes('bulunmamaktadır');

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero title={t('Vapur')} subtitle={on ? t('{operator} sefer tarifeleri', { operator: city.ferryOperator }) : city.name} />
      {on ? null : <Unavailable what="vapur" />}
      <ScrollView
        style={on ? undefined : { display: 'none' }}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => (lines.reload(), cancel.reload())} />}>
        {cancel.data ? (
          <View style={[styles.notice, { backgroundColor: noCancel ? c.surface : c.warnBackground }]}>
            <Icon name={noCancel ? 'check' : 'warning'} size={22} color={noCancel ? Brand.green : c.warnText} filled />
            <View style={{ flex: 1, gap: 3 }}>
              <T size={14} color={noCancel ? undefined : c.warnText} style={{ fontWeight: '700' }}>
                {t('İptal seferler')}{cancel.data.date ? `, ${cancel.data.date}` : ''}
              </T>
              <T size={13} color={noCancel ? c.textSecondary : c.warnText}>
                {cancel.data.text || t('Bilgi alınamadı')}
              </T>
              {cancel.data.others.length ? (
                <T dim size={12} style={{ marginTop: 4 }}>
                  {t('Son duyurular: {list}', { list: cancel.data.others.slice(0, 4).join(' · ') })}
                </T>
              ) : null}
            </View>
          </View>
        ) : null}

        {lines.error ? (
          <View style={{ padding: 16 }}>
            <ErrorBox error={lines.error} onRetry={lines.reload} />
          </View>
        ) : null}
        {lines.loading && !lines.data ? <Loading /> : null}

        {groups.map((g) => (
          <Section key={g} title={g}>
            <Group>
              {(lines.data ?? [])
                .filter((l) => l.group === g)
                .map((l) => (
                  <Row
                    key={l.path}
                    onPress={() => router.push({ pathname: '/ferry/line', params: { path: l.path, name: l.name } })}
                    left={<Icon name="ferry" size={22} color={Brand.ferry} filled />}
                    title={l.name}
                    right={<Chevron />}
                  />
                ))}
            </Group>
          </Section>
        ))}

        <T dim size={12} style={{ padding: 20 }}>
          {city.id === 'istanbul' ? t('Turyol, Dentur ve İDO seferleri için herkese açık güncel bir veri servisi bulunamadı.') : t('Bir iskeleye dokununca o iskeleden kalkan seferler açılır.')}{' '}
          {t('İskeleleri Yakınımda sekmesinde haritada görebilirsin.')}
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', gap: 12, margin: 16, marginBottom: 0, borderRadius: 16, padding: 14 },
});
