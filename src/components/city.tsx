// Şehre bağlı küçük parçalar: şehir listesi, "bu şehirde yok" bildirimi, hat rengi.
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Brand, Card, T } from '@/components/ui';
import { CITY_LIST, CityId, Feature } from '@/constants/cities';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { getCity, useCity } from '@/lib/store';

/** Hat plakasının rengi; şehrin kendi kuralına göre (İstanbul'da metrobüs kırmızı). */
export const lineColor = (code: string) => (getCity().lineColor(code) === 'red' ? Brand.red : Brand.blue);

const SUMMARY: [Feature, string][] = [
  ['liveBuses', 'canlı araç konumu'],
  ['rail', 'raylı sistem'],
  ['ferry', 'vapur'],
  ['parking', 'otopark'],
  ['traffic', 'trafik'],
];

/** Şehir seçim listesi. Her satırda o şehirde hangi verinin olduğu yazar. */
export function CityList({ value, onPick }: { value: CityId | null; onPick: (id: CityId) => void }) {
  const c = useTheme();
  return (
    <View style={{ gap: 10 }}>
      {CITY_LIST.map((city) => {
        const active = city.id === value;
        const has = SUMMARY.filter(([f]) => city.has[f]).map(([, label]) => t(label));
        return (
          <Pressable key={city.id} onPress={() => onPick(city.id)} accessibilityRole="radio" accessibilityState={{ selected: active }}>
            <Card style={[styles.city, { borderColor: active ? Brand.blue : 'transparent' }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <T display bold size={22}>
                  {city.name}
                </T>
                <T dim size={13}>
                  {[t('Otobüs varış süreleri'), ...has].join(', ')}
                </T>
              </View>
              <Icon name="check" size={24} color={active ? Brand.blue : c.backgroundSelected} filled />
            </Card>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Seçili şehirde olmayan bir bölüm için açıklama. */
export function Unavailable({ what }: { what: string }) {
  const city = useCity();
  const c = useTheme();
  return (
    <View style={styles.missing}>
      <Icon name="info" size={34} color={c.neutral} />
      <T size={16} style={{ fontWeight: '700', textAlign: 'center' }}>
        {t('{city} için {what} verisi yok', { city: city.name, what: t(what) })}
      </T>
      <T dim size={14} style={{ textAlign: 'center' }}>
        {t('Bu şehrin açık veri servislerinde bu bilgi yayınlanmıyor. Yayınlanırsa buraya eklenecek. Şehrini profilinden değiştirebilirsin.')}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  city: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2 },
  missing: { alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingTop: 56 },
});
