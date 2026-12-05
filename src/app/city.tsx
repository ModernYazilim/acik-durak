import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { CityList } from '@/components/city';
import { T } from '@/components/ui';
import { CityId } from '@/constants/cities';
import { useTheme } from '@/hooks/use-theme';
import { actions, useStore } from '@/lib/store';

export default function CityScreen() {
  const c = useTheme();
  const { cityId } = useStore();

  const pick = (id: CityId) => {
    if (id === cityId) return router.back();
    actions.setCity(id);
    // Açık ekranlar eski şehrin verisini gösterdiği için ana sayfaya dönülür
    router.dismissAll();
    router.replace('/');
  };

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <T dim size={14}>
        Favorilerin, son baktıkların, ev ve iş adresin her şehir için ayrı tutulur. Şehir değiştirince silinmez, geri döndüğünde yerinde olur.
      </T>
      <CityList value={cityId} onPick={pick} />
      <T dim size={12}>
        Yeni şehirler, belediyesi veriyi herkese açık yayınladıkça eklenir.
      </T>
    </ScrollView>
  );
}
