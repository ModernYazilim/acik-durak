import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Chevron, Empty, Group, IconTile, Row, Section, T } from '@/components/ui';
import { GUIDES } from '@/constants/guide';
import { useTheme } from '@/hooks/use-theme';
import { pick, t } from '@/i18n';
import { useCity } from '@/lib/store';

export default function GuideHome() {
  const c = useTheme();
  const city = useCity();
  const guide = GUIDES[city.id];
  if (!guide) return <Empty text={t('Bu şehir için gezi rehberi henüz hazır değil')} />;

  const open = (id: string) => router.push({ pathname: '/guide/[id]', params: { id } });

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        <T dim size={14}>
          {t('Her bölgede gezilecek yerler, bunları birleştiren gezi rotaları ve toplu taşımayla nasıl gidileceği var. Süreler yaklaşıktır, sefer saatlerine uygulamadan bakabilirsin.')}
        </T>
      </View>

      <Section title={t('Bölgeler')} first>
        <Group>
          {guide.areas.map((a) => (
            <Row
              key={a.id}
              onPress={() => open(a.id)}
              left={<IconTile name="guide" color={a.color} />}
              title={pick(a.title)}
              subtitle={`${pick(a.sub)} · ${(a.routes.length === 1 ? t('1 rota') : t('{n} rota', { n: a.routes.length }))}`}
              right={<Chevron />}
            />
          ))}
        </Group>
      </Section>

      <Section title={t('Pratik bilgiler')}>
        <Group>
          {guide.info.map((i) => (
            <Row key={i.id} onPress={() => open(i.id)} left={<IconTile name={i.icon} color={i.color} />} title={pick(i.title)} subtitle={pick(i.sub)} right={<Chevron />} />
          ))}
        </Group>
      </Section>
    </ScrollView>
  );
}
