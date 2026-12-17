// "İneceğim durak" alarmı: kullanıcı bir durak seçer, konum arka planda izlenir,
// durağa yaklaşınca (yaklaşık bir durak önce) telefon çalar ve titrer, takip kendiliğinden kapanır.
// Konum telefondan dışarı gönderilmez. Uygulama kapalıyken de çalışsın diye hedef diske yazılır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { useSyncExternalStore } from 'react';
import { Alert, Linking, Platform } from 'react-native';

import { distanceM } from '@/api/transit';
import { t } from '@/i18n';

export type GetOffTarget = { code: string; name: string; lat: number; lng: number; line?: string; started: number; dist?: number };

const TASK = 'get-off-alarm';
const KEY = 'getoff.target';
const CHANNEL = 'get-off';
const NEAR_M = 450; // İstanbul'da duraklar arası ortalama 300-500 m: bu mesafe kabaca bir durak önce demek
const MAX_MS = 3 * 3600_000; // unutulan takip pili bitirmesin

let current: GetOffTarget | null = null;
let loaded = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

async function save(v: GetOffTarget | null) {
  current = v;
  emit();
  try {
    if (v) await AsyncStorage.setItem(KEY, JSON.stringify(v));
    else await AsyncStorage.removeItem(KEY);
  } catch {}
}

async function load() {
  if (loaded) return current;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    current = raw ? (JSON.parse(raw) as GetOffTarget) : null;
  } catch {}
  emit();
  return current;
}

export function useGetOff() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      load();
      return () => subs.delete(f);
    },
    () => current,
  );
}

async function channel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('İneceğim durak alarmı'),
      importance: 6, // AndroidImportance.HIGH
      vibrationPattern: [0, 600, 250, 600, 250, 600],
      enableVibrate: true,
      sound: 'default',
      lightColor: '#E3141E',
    });
  } catch {}
}

async function finish() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch {}
  await save(null);
}

async function arrive(tg: GetOffTarget) {
  await channel();
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('İnmeye hazırlan'),
        body: t('{stop} durağına yaklaşıyorsun', { stop: tg.name }),
        sound: true,
        priority: 'max',
        vibrate: [0, 600, 250, 600, 250, 600],
        data: { target: { kind: 'stop', code: tg.code, name: tg.name } },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
  } catch {}
  await finish();
}

// Konum güncellemeleri uygulama kapalıyken de buraya gelir
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const tg = await load();
  if (!tg) return finish();
  if (Date.now() - tg.started > MAX_MS) return finish();
  const pos = data.locations[data.locations.length - 1].coords;
  const dist = distanceM({ lat: pos.latitude, lng: pos.longitude }, tg);
  if (dist <= NEAR_M + Math.min(pos.accuracy ?? 0, 150)) return arrive(tg);
  current = { ...tg, dist };
  emit();
});

async function askPermissions(): Promise<boolean> {
  let fg = await Location.getForegroundPermissionsAsync();
  if (!fg.granted && fg.canAskAgain) fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) {
    settingsAlert();
    return false;
  }
  const bg = await Location.getBackgroundPermissionsAsync();
  if (bg.granted) return true;
  // Google Play ve Apple, arka plan konum izni istenmeden önce neden gerektiğinin açıkça söylenmesini istiyor
  const ok = await new Promise<boolean>((resolve) =>
    Alert.alert(
      t('Arka planda konum'),
      t('Açık Durak, ineceğin durağa yaklaştığını haber verebilmek için uygulama kapalıyken ya da ekran kilitliyken de konumunu kullanır. Konum yalnızca bu alarm açıkken kullanılır, durağa varınca takip kapanır ve konumun telefondan dışarı gönderilmez.'),
      [
        { text: t('Vazgeç'), style: 'cancel', onPress: () => resolve(false) },
        { text: t('Devam'), onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
  if (!ok) return false;
  const req = await Location.requestBackgroundPermissionsAsync();
  if (!req.granted) settingsAlert();
  return req.granted;
}

function settingsAlert() {
  Alert.alert(t('Konum izni gerekli'), t('Alarm için ayarlardan konum iznini "Her zaman izin ver" olarak değiştirmelisin.'), [
    { text: t('Vazgeç'), style: 'cancel' },
    { text: t('Ayarları aç'), onPress: () => Linking.openSettings() },
  ]);
}

/** Alarmı kurar. Önceki alarm varsa yerini alır. */
export async function startGetOff(stop: { code: string; name: string; lat: number; lng: number; line?: string }) {
  try {
    if (!(await askPermissions())) return false;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) await Notifications.requestPermissionsAsync();
    await channel();
    await save({ ...stop, started: Date.now() });
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 40,
      timeInterval: 10000,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.OtherNavigation,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: t('İneceğin durak takip ediliyor'),
        notificationBody: t('{stop} durağına yaklaşınca haber vereceğiz', { stop: stop.name }),
        notificationColor: '#E3141E',
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch (e) {
    if (__DEV__) console.warn('[get-off]', e);
    await save(null);
    Alert.alert(t('Alarm kurulamadı'), t('Konum servisi başlatılamadı. Konumun açık olduğundan emin olup tekrar dene.'));
    return false;
  }
}

export const stopGetOff = finish;

/** Uygulama açılışında: kayıtlı hedef varken takip durmuşsa (telefon yeniden başladı gibi) temizler. */
export async function restoreGetOff() {
  const tg = await load();
  if (!tg) return;
  try {
    if (Date.now() - tg.started > MAX_MS || !(await Location.hasStartedLocationUpdatesAsync(TASK))) await save(null);
  } catch {}
}
