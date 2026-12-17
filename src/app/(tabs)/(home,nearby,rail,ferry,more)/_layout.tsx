// Her sekmenin kendi sayfa yığını: durak, hat gibi sayfalar açıldığı sekmenin içinde açılır, alttaki menü görünür kalır.
// Klasör adındaki liste (home,nearby,...) bu yerleşimi ve buradaki sayfaları her sekmeye ayrı ayrı kopyalar.
import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';

import { Colors, Display } from '@/constants/theme';
import { t } from '@/i18n';

// Bir sayfaya doğrudan (link ya da bildirimle) gelindiğinde geri tuşu o sekmenin ana sayfasına döner
export const unstable_settings = {
  home: { anchor: 'index' },
  nearby: { anchor: 'nearby' },
  rail: { anchor: 'rail' },
  ferry: { anchor: 'ferry' },
  more: { anchor: 'more' },
};

const ROOTS = ['index', 'nearby', 'rail', 'ferry', 'more'];

export default function TabStack() {
  // Başlıklar dil değişince güncellensin diye derleyici önbelleği kapalı (kök yerleşimle aynı sebep)
  'use no memo';
  const scheme = useColorScheme();
  const c = Colors[scheme === 'dark' ? 'dark' : 'light'];
  return (
    <Stack
      screenOptions={({ route }) => ({
        // Sekme ana sayfaları kendi başlıklarını çiziyor
        headerShown: !ROOTS.includes(route.name),
        headerBackTitle: t('Geri'),
        headerStyle: { backgroundColor: c.hero },
        headerTintColor: '#fff',
        headerTitleStyle: { fontFamily: Display.bold, fontSize: 21 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
      })}>
      <Stack.Screen name="stop/[code]" options={() => ({ title: t('Durak') })} />
      <Stack.Screen name="line/[code]" options={() => ({ title: t('Hat') })} />
      <Stack.Screen name="rail/[id]" options={() => ({ title: t('Raylı sistem') })} />
      <Stack.Screen name="ferry/line" options={() => ({ title: t('Vapur seferleri') })} />
      <Stack.Screen name="parking" options={() => ({ title: t('Otoparklar') })} />
      <Stack.Screen name="announcements" options={() => ({ title: t('Duyurular') })} />
      <Stack.Screen name="fares" options={() => ({ title: t('Ücret tarifesi') })} />
      <Stack.Screen name="traffic" options={() => ({ title: t('Trafik durumu') })} />
      <Stack.Screen name="profile" options={() => ({ title: t('Profil ve ayarlar') })} />
      <Stack.Screen name="favorites" options={() => ({ title: t('Favorilerim') })} />
      <Stack.Screen name="reminders" options={() => ({ title: t('Hatırlatıcılar') })} />
      <Stack.Screen name="widget" options={() => ({ title: t("Ana ekran widget'ı") })} />
      <Stack.Screen name="guide/index" options={() => ({ title: t('Gezi rehberi') })} />
      <Stack.Screen name="guide/[id]" options={() => ({ title: t('Gezi rehberi') })} />
    </Stack>
  );
}
