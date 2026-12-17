import { BarlowSemiCondensed_600SemiBold, BarlowSemiCondensed_700Bold, useFonts } from '@expo-google-fonts/barlow-semi-condensed';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '@/components/ui';
import { UpdateGate } from '@/components/update-gate';
import { Colors, Display } from '@/constants/theme';
import { t } from '@/i18n';
import { listenForeground, logScreen, setDiagnostics, setUserProp, syncTopics } from '@/lib/firebase';
import '@/lib/reminders';
import { restoreGetOff } from '@/lib/get-off';
import { openItem } from '@/lib/nav';
import { trackOpenAndMaybeAsk } from '@/lib/rating';
import { actions, FavKey, useStore } from '@/lib/store';
import { registerWidgetTask, syncWidget } from '@/lib/widgets';

SplashScreen.preventAutoHideAsync();

// Başlık çubuğu ve ekran zemini uygulama paletiyle aynı olsun
const navTheme = (dark: boolean) => {
  const base = dark ? DarkTheme : DefaultTheme;
  const c = Colors[dark ? 'dark' : 'light'];
  return {
    ...base,
    colors: { ...base.colors, primary: Brand.red, background: c.background, card: c.background, text: c.text, border: c.backgroundSelected },
  };
};

export default function RootLayout() {
  // React Compiler sabit argümanlı t() çağrılarını önbelleğe alıyor. Bu bileşen dil değişince
  // baştan kurulmadığı için başlıklar eski dilde kalmasın diye derleyici burada kapalı.
  'use no memo';
  const scheme = useColorScheme();
  const store = useStore();
  const [fontsLoaded, fontError] = useFonts({ BarlowSemiCondensed_600SemiBold, BarlowSemiCondensed_700Bold });
  // Yazı tipi yüklenemezse sistem yazı tipiyle devam edilir
  const ready = store.ready && (fontsLoaded || !!fontError);
  const hero = Colors[scheme === 'dark' ? 'dark' : 'light'].hero;
  // Android'de içerik telefonun gezinme tuşlarının altına taşmasın: sekmeler dışındaki bütün sayfalar alttaki sistem çubuğunun üstünde biter
  const bottom = useSafeAreaInsets().bottom;
  const bg = Colors[scheme === 'dark' ? 'dark' : 'light'].background;

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
    trackOpenAndMaybeAsk();
  }, [ready]);

  // Ekran adı rota şablonundan alınır (stop/[code]), her durak ayrı sayfa gibi sayılmasın
  const segments = useSegments() as string[];
  const screen = segments.filter((s) => !s.startsWith('(')).join('/') || 'home';
  const { diagnostics, news, theme } = store.settings;
  useEffect(() => {
    if (!ready) return;
    setDiagnostics(diagnostics);
    setUserProp('city', store.cityId);
    setUserProp('theme', theme);
  }, [ready, diagnostics, store.cityId, theme]);
  useEffect(() => {
    if (ready && diagnostics) logScreen(screen);
  }, [ready, diagnostics, screen]);

  // Duyuru bildirimleri: kurulum bittikten sonra izin bir kez sorulur
  useEffect(() => {
    if (!ready || !store.onboarded) return;
    syncTopics(news, store.cityId);
    if (!news) return;
    listenForeground();
    Notifications.getPermissionsAsync()
      .then((p) => (p.status === 'undetermined' ? Notifications.requestPermissionsAsync() : null))
      .catch(() => {});
  }, [ready, store.onboarded, news, store.cityId]);

  // Ana ekran widget'ı: açılışta, uygulamaya her dönüşte, açıkken dakikada bir ve favoriler değişince güncellenir
  const firstStop = store.favorites.find((f) => f.kind === 'stop')?.code;
  useEffect(() => {
    if (!ready) return;
    registerWidgetTask();
    restoreGetOff();
    syncWidget();
    const timer = setInterval(syncWidget, 60000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && syncWidget());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, firstStop, store.cityId]);

  // Hatırlatıcı bildirimine dokununca ilgili sayfayı aç
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const req = r.notification.request;
      actions.removeReminder(req.identifier);
      const t = req.content.data?.target as (FavKey & { name: string }) | undefined;
      if (t?.kind && t.code) setTimeout(() => openItem(t), 300);
    });
    const recv = Notifications.addNotificationReceivedListener((n) => actions.removeReminder(n.request.identifier));
    const timer = setInterval(actions.pruneReminders, 30000);
    return () => {
      sub.remove();
      recv.remove();
      clearInterval(timer);
    };
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ThemeProvider value={navTheme(scheme === 'dark')}>
      <StatusBar style="light" />
      <UpdateGate>
        {/* Şehir değişince bütün ekranlar yeni şehrin verisiyle baştan kurulur */}
        <Stack
          key={store.onboarded ? `${store.cityId}-${store.settings.language}` : `onboarding-${store.settings.language}`}
          // Başlıklar fonksiyonla verilir ki dil değişince açık ekranlarda da güncellensin
          screenOptions={() => ({
            headerBackTitle: t('Geri'),
            headerStyle: { backgroundColor: hero },
            headerTintColor: '#fff',
            headerTitleStyle: { fontFamily: Display.bold, fontSize: 21 },
            headerShadowVisible: false,
            contentStyle: { paddingBottom: bottom, backgroundColor: bg },
          })}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { paddingBottom: 0, backgroundColor: bg } }} />
          <Stack.Screen name="stop/[code]" options={() => ({ title: t('Durak') })} />
          <Stack.Screen name="line/[code]" options={() => ({ title: t('Hat') })} />
          <Stack.Screen name="rail/[id]" options={() => ({ title: t('Raylı sistem') })} />
          <Stack.Screen name="ferry/line" options={() => ({ title: t('Vapur seferleri') })} />
          <Stack.Screen name="parking" options={() => ({ title: t('Otoparklar') })} />
          <Stack.Screen name="announcements" options={() => ({ title: t('Duyurular') })} />
          <Stack.Screen name="fares" options={() => ({ title: t('Ücret tarifesi') })} />
          <Stack.Screen name="traffic" options={() => ({ title: t('Trafik durumu') })} />
          <Stack.Screen name="profile" options={() => ({ title: t('Profil ve ayarlar') })} />
          <Stack.Screen name="city" options={() => ({ title: t('Şehir seç') })} />
          <Stack.Screen name="favorites" options={() => ({ title: t('Favorilerim') })} />
          <Stack.Screen name="favorite-edit" options={() => ({ title: t('Favoriyi düzenle'), presentation: 'modal' })} />
          <Stack.Screen name="reminders" options={() => ({ title: t('Hatırlatıcılar') })} />
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, contentStyle: { paddingBottom: 0, backgroundColor: bg } }} />
          <Stack.Screen name="place-picker" options={() => ({ title: t('Konum seç') })} />
          <Stack.Screen name="guide/index" options={() => ({ title: t('Gezi rehberi') })} />
          <Stack.Screen name="guide/[id]" options={() => ({ title: t('Gezi rehberi') })} />
          <Stack.Screen name="restore" options={() => ({ title: t('Yedekten geri yükle'), presentation: 'modal' })} />
        </Stack>
      </UpdateGate>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}
