// Zorunlu güncelleme: Google Play'de daha yeni sürüm varsa tam ekran (immediate) güncelleme başlatılır.
// Kullanıcı Play penceresini kapatırsa uygulama kullanılamaz, bu ekran güncellemeye yönlendirir.
// Expo Go ve iOS'ta (henüz mağazada değil) devre dışı.
import { requireOptionalNativeModule } from 'expo';
import { ReactNode, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Brand, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { openStorePage } from '@/lib/rating';

type Updates = typeof import('expo-in-app-updates');

// Yerel modül Expo Go'da yok, sadece gerçek build'de yüklenir
async function loadUpdates(): Promise<Updates | null> {
  if (Platform.OS !== 'android' || !requireOptionalNativeModule('ExpoInAppUpdates')) return null;
  try {
    return await import('expo-in-app-updates');
  } catch {
    return null;
  }
}

/** Güncelleme varsa Play'in tam ekran güncellemesini başlatır. Dönen değer: uygulama kilitlenmeli mi. */
async function checkUpdate(): Promise<boolean> {
  const mod = await loadUpdates();
  if (!mod) return false;
  try {
    const info = await mod.checkForUpdate();
    if (!info.updateAvailable) return false;
    if (info.immediateAllowed || info.updateInProgress) await mod.startUpdate(true);
    return true;
  } catch {
    // Play'e ulaşılamazsa uygulamayı kilitleme
    return false;
  }
}

export function UpdateGate({ children }: { children: ReactNode }) {
  // Dil değişince bu bileşen baştan kurulmuyor, t() sonuçları önbelleğe alınmasın
  'use no memo';
  const c = useTheme();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let alive = true;
    const run = () => checkUpdate().then((b) => alive && setBlocked(b));
    run();
    // Kullanıcı Play penceresinden geri dönerse tekrar kontrol et
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') run();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  if (!blocked) return <>{children}</>;

  return (
    <View style={[styles.wrap, { backgroundColor: c.background }]}>
      <T bold size={24} style={{ textAlign: 'center' }}>
        {t('Güncelleme gerekli')}
      </T>
      <T dim style={{ textAlign: 'center' }}>
        {t("Açık Durak'ın yeni sürümü yayında. Devam etmek için uygulamayı güncellemen gerekiyor.")}
      </T>
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          const mod = await loadUpdates();
          const started = mod ? await mod.startUpdate(true).catch(() => false) : false;
          if (!started) openStorePage();
        }}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.8 : 1 }]}>
        <T bold color="#fff">
          {t('Şimdi güncelle')}
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  button: { backgroundColor: Brand.red, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, marginTop: 8 },
});
