import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Steps } from '@/components/guide-step';
import { Icon } from '@/components/icon';
import { MapView, useMapScrollLock } from '@/components/map-view';
import { Brand, Card, Empty, Section, T } from '@/components/ui';
import { GuideArea, GuideInfo, GUIDES } from '@/constants/guide';
import { useTheme } from '@/hooks/use-theme';
import { pick, t } from '@/i18n';
import { openDirections } from '@/lib/nav';
import { useCity } from '@/lib/store';

export default function GuideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const city = useCity();
  const guide = GUIDES[city.id];
  const area = guide?.areas.find((a) => a.id === id);
  const info = guide?.info.find((i) => i.id === id);
  const title = area ? pick(area.title) : info ? pick(info.title) : t('Gezi rehberi');
  return (
    <>
      <Stack.Screen options={{ title }} />
      {area ? <Area area={area} /> : info ? <Info info={info} /> : <Empty text={t('Sayfa bulunamadı')} />}
    </>
  );
}

function Area({ area }: { area: GuideArea }) {
  const c = useTheme();
  const lock = useMapScrollLock();
  const num = (pid: string) => area.places.findIndex((p) => p.id === pid) + 1;
  const markers = area.places.map((p, i) => ({ id: p.id, lat: p.lat, lng: p.lng, kind: 'badge' as const, label: String(i + 1), color: area.color, title: pick(p.name) }));

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 40 }} scrollEnabled={lock.scrollEnabled}>
      <MapView markers={markers} fit={area.id} style={styles.map} controls onGesture={lock.onGesture} />

      <Section title={t('Gezilecek yerler')} first>
        <View style={{ gap: 10, paddingHorizontal: 16 }}>
          {area.places.map((p, i) => (
            <Card key={p.id} style={styles.place}>
              <View style={[styles.num, { backgroundColor: area.color }]}>
                <T bold size={13} color="#fff">
                  {i + 1}
                </T>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <T bold>{pick(p.name)}</T>
                <T dim size={13}>
                  {pick(p.desc)}
                </T>
                {p.time ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="clock" size={13} color={c.textSecondary} />
                    <T dim size={12}>
                      {t('Ziyaret süresi: {d}', { d: pick(p.time) })}
                    </T>
                  </View>
                ) : null}
              </View>
              <Pressable
                hitSlop={8}
                onPress={() => openDirections({ lat: p.lat, lng: p.lng, label: pick(p.name) }, 'transit')}
                accessibilityRole="button"
                accessibilityLabel={t('{name} için yol tarifi', { name: pick(p.name) })}
                style={styles.go}>
                <Icon name="directions" size={22} color={Brand.blue} filled />
                <T size={11} color={Brand.blue} style={{ fontWeight: '600' }}>
                  {t('Yol tarifi')}
                </T>
              </Pressable>
            </Card>
          ))}
        </View>
      </Section>

      <Section title={t('Nasıl gidilir')} hint={t('Şehrin bilinen noktalarından toplu taşımayla')}>
        <View style={{ gap: 10, paddingHorizontal: 16 }}>
          {area.getThere.map((trip, i) => (
            <Card key={i} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <T bold style={{ flex: 1 }}>
                  {pick(trip.from)}
                </T>
                {trip.minutes ? (
                  <T dim size={13}>
                    {t('yaklaşık {n} dk', { n: trip.minutes })}
                  </T>
                ) : null}
              </View>
              <Steps steps={trip.steps} />
            </Card>
          ))}
        </View>
      </Section>

      <Section title={t('Gezi rotaları')} hint={t('Yerleri birleştiren, sırayla gezilecek öneriler')}>
        <View style={{ gap: 10, paddingHorizontal: 16 }}>
          {area.routes.map((r) => (
            <Card key={r.id} style={{ gap: 12 }}>
              <View style={{ gap: 4 }}>
                <T bold size={16}>
                  {pick(r.title)}
                </T>
                <T dim size={13}>
                  {pick(r.duration)}
                </T>
                <View style={styles.chain}>
                  {r.places.map((pid, i) => {
                    const p = area.places.find((x) => x.id === pid);
                    if (!p) return null;
                    return (
                      <View key={pid} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {i > 0 ? <Icon name="chevron" size={14} color={c.neutral} /> : null}
                        <View style={[styles.mini, { backgroundColor: area.color }]}>
                          <T bold size={11} color="#fff">
                            {num(pid)}
                          </T>
                        </View>
                        <T size={13} style={{ fontWeight: '600' }}>
                          {pick(p.name)}
                        </T>
                      </View>
                    );
                  })}
                </View>
              </View>
              <Steps steps={r.steps} />
            </Card>
          ))}
        </View>
      </Section>

      {area.tips?.length ? (
        <Section title={t('İpuçları')}>
          <View style={{ gap: 8, paddingHorizontal: 16 }}>
            {area.tips.map((tip, i) => (
              <View key={i} style={[styles.tip, { backgroundColor: c.warnBackground }]}>
                <Icon name="info" size={18} color={c.warnText} filled />
                <T size={13} color={c.warnText} style={{ flex: 1 }}>
                  {pick(tip)}
                </T>
              </View>
            ))}
          </View>
        </Section>
      ) : null}
    </ScrollView>
  );
}

function Info({ info }: { info: GuideInfo }) {
  const c = useTheme();
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
      {info.items.map((it, i) => (
        <Card key={i} style={{ gap: 10 }}>
          <T bold size={16}>
            {pick(it.title)}
          </T>
          <T dim size={14}>
            {pick(it.body)}
          </T>
          {it.steps ? <Steps steps={it.steps} /> : null}
        </Card>
      ))}
      {info.id === 'istanbulkart' ? (
        <Pressable onPress={() => router.push('/fares')} style={[styles.tip, { backgroundColor: c.surface }]} accessibilityRole="button">
          <Icon name="fares" size={20} color={Brand.ferry} filled />
          <T size={14} style={{ flex: 1, fontWeight: '600' }}>
            {t('Güncel ücret tarifesi')}
          </T>
          <Icon name="chevron" size={18} color={c.neutral} />
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  map: { height: 240 },
  place: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  mini: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 },
  go: { alignItems: 'center', gap: 2, paddingLeft: 4 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderRadius: 12, padding: 12 },
});
