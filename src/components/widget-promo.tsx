// Ana ekran widget'ını kullanıcıya tanıtan parçalar: widget'ın canlı önizlemesi ve ana sayfadaki öneri kartı.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { getStopArrivals } from '@/api/transit';
import { lineColor } from '@/components/city';
import { Icon } from '@/components/icon';
import { Brand, Card, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { t } from '@/i18n';
import { useStore } from '@/lib/store';
import { widgetTarget } from '@/lib/widgets';

import { widgetCount } from '../../modules/widget-pin';

export const WIDGET_NAME = 'StopWidget';
const TIP_KEY = 'widget.tip.hidden';

type PreviewRow = { line: string; route: string; min: number; color: string };

// Henüz durak seçilmemişse widget'ın neye benzediğini göstermek için örnek satırlar
const SAMPLE: PreviewRow[] = [
  { line: '500T', route: 'TUZLA - CEVİZLİBAĞ', min: 2, color: lineColor('500T') },
  { line: '15F', route: 'BEYKOZ - KADIKÖY', min: 6, color: lineColor('15F') },
  { line: '34AS', route: 'AVCILAR - SÖĞÜTLÜÇEŞME', min: 11, color: lineColor('34AS') },
];

/** Widget'ın uygulama içindeki kopyası: ana ekranda neyin görüneceğini gerçek verilerle gösterir. */
export function WidgetPreview() {
  useStore(); // favoriler değişince önizleme de değişsin
  const tg = widgetTarget();
  const res = useAsync(() => getStopArrivals(tg!.code), [tg?.code], { enabled: !!tg, refreshMs: 60000 });
  const live: PreviewRow[] | undefined = res.data?.arrivals
    .filter((a) => a.minutes !== undefined && !a.notStarted && (!tg?.lines?.length || tg.lines.includes(a.line)))
    .slice(0, 3)
    .map((a) => ({ line: a.line, route: a.route, min: a.minutes!, color: lineColor(a.line) }));
  const rows = tg ? (live ?? []) : SAMPLE;

  return (
    <View style={styles.widget} accessibilityLabel={t('Widget önizlemesi')}>
      <View style={styles.head}>
        <View style={styles.logo}>
          <Icon name="bus" size={18} color="#fff" filled />
        </View>
        <View style={{ flex: 1 }}>
          <T bold size={15} color="#fff" numberOfLines={1}>
            {tg ? tg.title.toLocaleUpperCase('tr') : t('ÖRNEK DURAK')}
          </T>
          <T size={11} color="#8C96B0">
            {tg ? t('Canlı önizleme') : t('Favori durağın burada görünür')}
          </T>
        </View>
      </View>
      {rows.length ? (
        rows.map((r, i) => (
          <View key={`${r.line}-${i}`} style={[styles.row, { backgroundColor: i === 0 ? '#1F2D55' : '#18254A' }]}>
            <View style={[styles.pill, { backgroundColor: r.color }]}>
              <T bold size={13} color="#fff" numberOfLines={1}>
                {r.line}
              </T>
            </View>
            <T size={12} color="#C9D0E2" numberOfLines={1} style={{ flex: 1 }}>
              {r.route}
            </T>
            {r.min <= 0 ? (
              <T bold size={13} color="#FFC83D">
                {t('Geliyor')}
              </T>
            ) : (
              <T bold size={20} color={i === 0 ? '#FFC83D' : '#fff'}>
                {r.min}
                <T size={11} color={i === 0 ? '#FFC83D' : '#C9D0E2'}>
                  {' '}
                  {t('dk')}
                </T>
              </T>
            )}
          </View>
        ))
      ) : (
        <View style={[styles.row, { backgroundColor: '#18254A', justifyContent: 'center' }]}>
          <T size={12} color="#C9D0E2">
            {res.loading ? t('Yükleniyor') : t('Şu an yaklaşan otobüs yok')}
          </T>
        </View>
      )}
    </View>
  );
}

/** Widget zaten ekliyse (yalnızca Android'de bilinir) ya da kullanıcı kartı kapattıysa öneri gösterilmez. */
export function useWidgetTip() {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    AsyncStorage.getItem(TIP_KEY)
      .then((v) => setHidden(v === '1' || widgetCount(WIDGET_NAME) > 0))
      .catch(() => {});
  }, []);
  const hide = () => {
    setHidden(true);
    AsyncStorage.setItem(TIP_KEY, '1').catch(() => {});
  };
  return { hidden, hide };
}

/** Ana sayfadaki öneri kartı: favori durak eklemiş kullanıcıya widget'ı hatırlatır. */
export function WidgetTipCard() {
  const { hidden, hide } = useWidgetTip();
  if (hidden) return null;
  return (
    <Pressable onPress={() => router.push('/widget')} accessibilityRole="button" style={{ marginHorizontal: 16, marginTop: 16 }}>
      <Card style={styles.tip}>
        <View style={styles.tipIcon}>
          <Icon name="widget" size={24} color="#fff" filled />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T style={{ fontWeight: '700' }}>{t('Durağını ana ekrana koy')}</T>
          <T dim size={13}>
            {t('Uygulamayı açmadan otobüsün kaç dakikada geleceğini gör. Nasıl ekleneceğini göster.')}
          </T>
        </View>
        <Pressable accessibilityRole="button" onPress={hide} hitSlop={12} accessibilityLabel={t('Kapat')} style={{ alignSelf: 'flex-start' }}>
          <Icon name="close" size={18} color="#8C96B0" />
        </Pressable>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  widget: { backgroundColor: Brand.navy, borderRadius: 24, padding: 12, gap: 5, width: '100%', maxWidth: 340, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  logo: { width: 30, height: 30, borderRadius: 9, backgroundColor: Brand.red, alignItems: 'center', justifyContent: 'center' },
  row: { height: 38, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 7, paddingRight: 12 },
  pill: { width: 54, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  tipIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: Brand.navy, alignItems: 'center', justifyContent: 'center' },
});
