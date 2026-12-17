// Ana ekran widget'ı: ne gösterdiği, Android'de tek dokunuşla ekleme, iki platform için adım adım tarif.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Icon, IconName } from '@/components/icon';
import { Brand, Button, Card, Chevron, Group, Row, Section, T } from '@/components/ui';
import { WIDGET_NAME, WidgetPreview } from '@/components/widget-promo';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { syncWidget } from '@/lib/widgets';

import { canPinWidget, pinWidget, widgetCount } from '../../../../modules/widget-pin';

type Step = { icon: IconName; text: string };

const iosSteps = (): Step[] => [
  { icon: 'touch', text: t('Ana ekranda boş bir yere basılı tut, simgeler sallanmaya başlasın.') },
  { icon: 'add', text: t('Sol üstteki Düzenle\'ye, ardından Widget ekle\'ye dokun.') },
  { icon: 'search', text: t('Arama kutusuna "Açık Durak" yaz ve listeden seç.') },
  { icon: 'widget', text: t('Küçük ya da orta boyutu seç, Widget ekle\'ye dokun. Yerini sürükleyerek değiştirebilirsin.') },
];

const androidSteps = (): Step[] => [
  { icon: 'touch', text: t('Ana ekranda boş bir yere basılı tut.') },
  { icon: 'widget', text: t('Açılan menüde Widget\'lar\'a dokun.') },
  { icon: 'search', text: t('Listede Açık Durak\'ı bul. Arama kutusu varsa "Açık Durak" yazabilirsin.') },
  { icon: 'drag', text: t('Widget\'ı basılı tutup ana ekranda istediğin yere bırak. Kenarlarından çekerek boyutunu değiştirebilirsin.') },
];

export default function WidgetGuide() {
  const c = useTheme();
  const canPin = canPinWidget();
  const [count, setCount] = useState(() => widgetCount(WIDGET_NAME));

  // Ekleme onayı başlatıcıda verilir: uygulamaya dönünce widget sayısı yeniden okunur
  useFocusEffect(
    useCallback(() => {
      setCount(widgetCount(WIDGET_NAME));
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') setCount(widgetCount(WIDGET_NAME));
      });
      return () => sub.remove();
    }, []),
  );

  const add = () => {
    syncWidget();
    pinWidget(WIDGET_NAME);
  };

  const steps = Platform.OS === 'ios' ? iosSteps() : androidSteps();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={[styles.stage, { backgroundColor: c.hero }]}>
        <WidgetPreview />
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 6 }}>
        <T display bold size={22}>
          {t('Durağın ana ekranında')}
        </T>
        <T dim size={15}>
          {t('Favori durağına yaklaşan otobüsleri uygulamayı açmadan gör. Widget\'a dokununca durak sayfası açılır.')}
        </T>
      </View>

      {count > 0 ? (
        <Card style={styles.done}>
          <Icon name="check" size={22} color={Brand.green} />
          <T style={{ flex: 1, fontWeight: '600' }}>{t('Widget ana ekranında, her şey hazır.')}</T>
        </Card>
      ) : canPin ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 8 }}>
          <Button title={t('Ana ekrana ekle')} onPress={add} />
          <T dim size={12} style={{ textAlign: 'center' }}>
            {t('Telefon onay isteyecek. Ekle\'ye dokunman yeterli.')}
          </T>
        </View>
      ) : null}

      <Section title={canPin && count === 0 ? t('Ya da elle ekle') : t('Nasıl eklenir')}>
        <Group>
          {steps.map((s, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.num, { backgroundColor: Brand.navy }]}>
                <T bold size={14} color="#fff">
                  {i + 1}
                </T>
              </View>
              <T style={{ flex: 1 }} size={15}>
                {s.text}
              </T>
              <Icon name={s.icon} size={22} color={c.neutral} />
            </View>
          ))}
        </Group>
        {Platform.OS === 'android' ? (
          <T dim size={12} style={{ paddingHorizontal: 20, paddingTop: 8 }}>
            {t('Menü adları telefon markasına göre biraz farklı olabilir. Samsung\'da Widget\'lar seçeneği ekranın altında çıkar.')}
          </T>
        ) : null}
      </Section>

      <Section title={t('Widget hangi durağı gösterir?')}>
        <Group>
          <Row
            onPress={() => router.push('/favorites')}
            left={<Icon name="star" size={24} color={Brand.orange} filled />}
            title={t('Favorilerindeki ilk durak')}
            subtitle={t('Başka bir durak görmek için Favorilerim\'de sırayı değiştir. Favori durağın yoksa ev ya da iş durağın kullanılır.')}
            right={<Chevron />}
          />
          <Row
            left={<Icon name="refresh" size={24} color={Brand.blue} />}
            title={t('Ne sıklıkla güncellenir?')}
            subtitle={t('Uygulama açıkken dakikada bir, kapalıyken telefonun izin verdiği aralıklarla (yaklaşık 15 dakikada bir).')}
          />
        </Group>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stage: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 28 },
  done: { marginHorizontal: 16, marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
