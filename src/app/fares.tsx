import * as WebBrowser from 'expo-web-browser';
import { ScrollView, View } from 'react-native';

import { getTicketPrices } from '@/api/transit';
import { Brand, Button, Card, ErrorBox, Loading, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { useCity } from '@/lib/store';

export default function Fares() {
  const c = useTheme();
  const city = useCity();
  const prices = useAsync(() => getTicketPrices(), []);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      {prices.loading && !prices.data ? <Loading /> : null}
      <ErrorBox error={prices.error} onRetry={prices.reload} />
      {(prices.data ?? []).map((g) => (
        <Card key={g.type} style={{ gap: 8 }}>
          <T bold>{g.type}</T>
          {g.prices.map((p) => (
            <View key={p.name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T dim size={14}>
                {p.name}
              </T>
              <T bold size={14}>
                {p.price}
              </T>
            </View>
          ))}
        </Card>
      ))}
      {city.id === 'istanbul' ? (
        <T dim size={12}>
          {t('Ücretler Metro İstanbul servisinden geliyor. Otobüs ve metrobüs mesafe bazlı ücretleri, aktarma indirimleri için İETT ücret tarifesine bakabilirsin.')}
        </T>
      ) : null}
      {city.faresUrl ? <Button title={city.faresUrl.title} color={Brand.blue} onPress={() => WebBrowser.openBrowserAsync(city.faresUrl!.url)} /> : null}
    </ScrollView>
  );
}
