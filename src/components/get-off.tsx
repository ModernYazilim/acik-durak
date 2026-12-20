// "İneceğim durak" alarmının düğmesi ve açıkken gösterilen şerit
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { getStopInfo } from '@/api/transit';
import { Icon } from '@/components/icon';
import { Brand, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { startGetOff, stopGetOff, useGetOff } from '@/lib/get-off';

type Stop = { code: string; name: string; lat?: number; lng?: number };

const WARNED = 'getoff.warned';

/**
 * Alarm telefonun konumuna ve kurumun verdiği durak konumuna göre çalar. İkisi de hatalı ya da gecikmeli olabilir,
 * bu yüzden ilk kurulumda kullanıcıya bir kez söylenir ve onay alınır.
 */
async function confirmFirstUse(): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(WARNED)) return true;
  } catch {}
  const ok = await new Promise<boolean>((resolve) =>
    Alert.alert(
      t('Alarm yardımcıdır, kesin değildir'),
      t(
        'Alarm telefonunun konumuna ve belediyenin ya da ulaşım kurumunun paylaştığı durak konumuna göre çalar. Bu bilgiler canlı ve kesin olmayabilir: durak konumu hatalı olabilir, telefon konumu arka planda gecikebilir. Alarm geç çalabilir, durağı geçtikten sonra çalabilir ya da hiç çalmayabilir. Sadece alarma güvenme, yolculuk boyunca durakları da takip et.',
      ),
      [
        { text: t('Vazgeç'), style: 'cancel', onPress: () => resolve(false) },
        { text: t('Anladım, kur'), onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
  if (ok) AsyncStorage.setItem(WARNED, '1').catch(() => {});
  return ok;
}

function useToggle(stop: Stop, line?: string) {
  const active = useGetOff();
  const [busy, setBusy] = useState(false);
  const on = active?.code === stop.code;
  const toggle = async () => {
    if (busy) return;
    if (on) return stopGetOff();
    if (!(await confirmFirstUse())) return;
    setBusy(true);
    try {
      let { lat, lng } = stop;
      if (lat === undefined || lng === undefined) {
        const info = await getStopInfo(stop.code).catch(() => null);
        lat = info?.lat;
        lng = info?.lng;
      }
      if (lat === undefined || lng === undefined) {
        Alert.alert(t('Alarm kurulamadı'), t('Bu durağın konumu bulunamadı.'));
        return;
      }
      await startGetOff({ code: stop.code, name: stop.name, lat, lng, line });
    } finally {
      setBusy(false);
    }
  };
  return { on, busy, toggle };
}

/** Durak listelerindeki küçük zil düğmesi */
export function GetOffIcon({ stop, line }: { stop: Stop; line?: string }) {
  const c = useTheme();
  const { on, busy, toggle } = useToggle(stop, line);
  return (
    <Pressable
      onPress={toggle}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={on ? t('İneceğim durak alarmını kapat') : t('Bu durakta ineceğim, yaklaşınca uyar')}
      style={({ pressed }) => [styles.icon, { backgroundColor: on ? Brand.red : c.backgroundElement, opacity: pressed ? 0.6 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={on ? '#fff' : c.text} /> : <Icon name="alarm" size={17} color={on ? '#fff' : c.textSecondary} />}
    </Pressable>
  );
}

/** Durak sayfasındaki geniş düğme */
export function GetOffButton({ stop, line }: { stop: Stop; line?: string }) {
  const c = useTheme();
  const { on, busy, toggle } = useToggle(stop, line);
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: on ? Brand.red : c.backgroundElement, opacity: pressed ? 0.7 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={on ? '#fff' : c.text} /> : <Icon name="alarm" size={17} color={on ? '#fff' : Brand.red} />}
      <T bold size={14} color={on ? '#fff' : c.text}>
        {on ? t('Alarmı kapat') : t('Burada ineceğim, haber ver')}
      </T>
    </Pressable>
  );
}

/** Alarm açıkken: hangi durak, ne kadar kaldı, kapat */
export function GetOffBanner() {
  const tg = useGetOff();
  if (!tg) return null;
  const dist = tg.dist === undefined ? null : tg.dist >= 1000 ? `${(tg.dist / 1000).toFixed(1)} km` : `${Math.round(tg.dist / 10) * 10} m`;
  return (
    <View style={styles.banner}>
      <Icon name="alarm" size={18} color="#fff" />
      <View style={{ flex: 1 }}>
        <T bold size={14} color="#fff" numberOfLines={1}>
          {t('İneceğin durak: {stop}', { stop: tg.name })}
        </T>
        <T size={12} color="#ffffffcc" numberOfLines={1}>
          {dist ? t('{dist} kaldı, yaklaşınca telefon çalacak', { dist }) : t('Yaklaşınca telefon çalacak')}
        </T>
        <T size={11} color="#ffffffb3" numberOfLines={2}>
          {t('Tahminidir, geç çalabilir. Durakları da takip et.')}
        </T>
      </View>
      <Pressable onPress={stopGetOff} hitSlop={8} accessibilityRole="button" style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}>
        <T bold size={13} color={Brand.red}>
          {t('Kapat')}
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 40, borderRadius: 20, alignSelf: 'flex-start' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Brand.red, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginHorizontal: 16, marginVertical: 8 },
  close: { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
});
