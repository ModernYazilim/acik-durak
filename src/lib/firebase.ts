// Firebase: anonim kullanım istatistiği, çökme raporu ve duyuru bildirimleri.
// Firebase ayar dosyası olmayan build'lerde (Expo Go, fork'lar) native modül yoktur
// ya da yapılandırılmamıştır. Bu durumda buradaki her çağrı sessizce hiçbir şey yapmaz.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { CITIES, type CityId } from '@/constants/cities';

type FB = {
  analytics: typeof import('@react-native-firebase/analytics');
  crashlytics: typeof import('@react-native-firebase/crashlytics');
  messaging: typeof import('@react-native-firebase/messaging');
};

let fb: FB | null | undefined;

// Expo Go ve Firebase'siz build'lerde modül yüklenemez, bu yüzden require ile geç yüklenir
/* eslint-disable @typescript-eslint/no-require-imports */
function load(): FB | null {
  if (fb !== undefined) return fb;
  try {
    const { getApp } = require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    getApp(); // Yapılandırma yoksa hata verir
    fb = {
      analytics: require('@react-native-firebase/analytics'),
      crashlytics: require('@react-native-firebase/crashlytics'),
      messaging: require('@react-native-firebase/messaging'),
    };
  } catch {
    fb = null;
  }
  return fb;
}
/* eslint-enable @typescript-eslint/no-require-imports */

const safe = (fn: (f: FB) => unknown) => {
  const f = load();
  if (!f) return;
  try {
    const r = fn(f);
    if (r instanceof Promise) r.catch(() => {});
  } catch {}
};

/** Anonim kullanım istatistiği ve çökme raporunu açar ya da kapatır. */
export function setDiagnostics(enabled: boolean) {
  safe((f) => f.analytics.setAnalyticsCollectionEnabled(f.analytics.getAnalytics(), enabled));
  safe((f) => f.crashlytics.setCrashlyticsCollectionEnabled(f.crashlytics.getCrashlytics(), enabled));
}

export function logScreen(path: string) {
  safe((f) => f.analytics.logScreenView(f.analytics.getAnalytics(), { screen_name: path, screen_class: path }));
}

/**
 * Duyuru bildirimleri konu (topic) ile gider, cihaz kaydı tutulmaz:
 * "all" herkese, "city-<şehir>" o şehri seçenlere. Kapalıysa hepsinden çıkılır.
 */
export function syncTopics(enabled: boolean, city: CityId) {
  safe(async (f) => {
    const m = f.messaging.getMessaging();
    const topics = ['all', ...Object.keys(CITIES).map((c) => `city-${c}`)];
    const want = enabled ? ['all', `city-${city}`] : [];
    for (const t of topics) {
      if (want.includes(t)) await f.messaging.subscribeToTopic(m, t);
      else await f.messaging.unsubscribeFromTopic(m, t);
    }
  });
}

const CHANNEL = 'news';
let listening = false;

/** Android'de uygulama açıkken gelen duyuru sistem tarafından gösterilmez, burada yerel bildirim olarak gösterilir. */
export function listenForeground() {
  if (listening || Platform.OS !== 'android') return;
  safe((f) => {
    listening = true;
    Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Duyurular', importance: 4 }).catch(() => {});
    f.messaging.onMessage(f.messaging.getMessaging(), async (msg) => {
      const n = msg.notification;
      if (!n?.title && !n?.body) return;
      await Notifications.scheduleNotificationAsync({
        content: { title: n.title ?? 'Açık Durak', body: n.body ?? '', data: msg.data ?? {} },
        trigger: { channelId: CHANNEL },
      });
    });
  });
}
