import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CityList } from '@/components/city';
import { PlaceButton } from '@/components/place-button';
import { IconName } from '@/components/icon';
import { Avatar, Brand, Button, Card, Chip, IconTile, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { getLang, LANGS, t } from '@/i18n';
import { actions, PROFILE_COLORS, useStore } from '@/lib/store';

const FEATURES: [IconName, string, string, string][] = [
  ['star', Brand.orange, 'Favori durak ve hatların', 'Ana sayfada canlı varış süreleriyle'],
  ['home', Brand.blue, 'Ev ve iş adresin', 'Tek dokunuşla toplu taşımayla yol tarifi'],
  ['alarm', Brand.red, 'Hatırlatıcılar', 'Otobüs, metro ya da vapur gelmeden bildirim'],
  ['refresh', Brand.green, 'Yedekleme', 'Telefon değiştirince verilerini taşı'],
];

export default function Onboarding() {
  const c = useTheme();
  const { profile, city } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? '');
  const [color, setColor] = useState(profile?.color ?? PROFILE_COLORS[0]);

  const saveName = () => {
    actions.updateProfile({ name: name.trim(), color, createdAt: profile?.createdAt ?? Date.now() });
    setStep(3);
  };

  const finish = () => {
    actions.completeOnboarding({ createdAt: Date.now(), ...profile, name: name.trim(), color });
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="auto" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <View style={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i <= step ? Brand.red : c.backgroundSelected }]} />
            ))}
          </View>

          {step === 0 ? (
            <>
              {/* Telefonun dili otomatik seçilir; turist ya da yabancı kullanıcı ilk ekranda değiştirebilsin */}
              <View style={styles.langs}>
                {LANGS.map((l) => (
                  <Chip key={l.id} label={l.native} active={getLang() === l.id} onPress={() => actions.updateSettings({ language: l.id })} color={Brand.red} />
                ))}
              </View>
              <T display bold size={34}>
                {t("Açık Durak'a hoş geldin")}
              </T>
              <T dim size={15}>
                {t('Otobüs, metro, tramvay ve vapur bilgilerini tek yerde topladık. Birkaç adımda profilini oluşturalım.')}
              </T>
              <View style={{ gap: 10, marginTop: 8 }}>
                {FEATURES.map(([icon, tint, title, sub]) => (
                  <Card key={title} style={styles.feature}>
                    <IconTile name={icon} color={tint} />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '600' }}>{t(title)}</T>
                      <T dim size={13}>
                        {t(sub)}
                      </T>
                    </View>
                  </Card>
                ))}
              </View>
              <T dim size={12}>
                {t('Profilin sadece bu telefonda saklanır, hiçbir yere gönderilmez. Şifre ya da e-posta gerekmez.')}
              </T>
              <Button title={t('Başlayalım')} onPress={() => setStep(1)} />
              <Pressable accessibilityRole="button" onPress={() => router.push('/restore')} style={styles.link}>
                <T color={c.link}>{t('Yedeğim var, geri yükle')}</T>
              </Pressable>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <T bold size={26}>
                {t('Hangi şehirdesin?')}
              </T>
              <T dim size={15}>
                {t('Hatlar, duraklar ve sefer saatleri seçtiğin şehre göre gelir. Sonradan profilinden değiştirebilirsin.')}
              </T>
              <CityList value={city} onPick={(id) => actions.setCity(id)} />
              <Button title={t('Devam')} onPress={() => city && setStep(2)} style={{ opacity: city ? 1 : 0.4 }} />
              <Pressable accessibilityRole="button" onPress={() => setStep(0)} style={styles.link}>
                <T dim>{t('Geri')}</T>
              </Pressable>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <T bold size={26}>
                {t('Sana nasıl hitap edelim?')}
              </T>
              <View style={{ alignItems: 'center', marginVertical: 8 }}>
                <Avatar name={name || '?'} color={color} size={84} />
              </View>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('Adın')}
                placeholderTextColor={c.textSecondary}
                autoFocus
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={saveName}
                style={[styles.input, { color: c.text, backgroundColor: c.backgroundElement }]}
              />
              <T dim size={13}>
                {t('Profil rengi')}
              </T>
              <View style={styles.colors}>
                {PROFILE_COLORS.map((col) => (
                  <Pressable accessibilityRole="button"
                    key={col}
                    onPress={() => setColor(col)}
                    style={[styles.swatch, { backgroundColor: col, borderColor: col === color ? c.text : 'transparent' }]}
                  />
                ))}
              </View>
              <Button title={t('Devam')} onPress={saveName} />
              <Pressable accessibilityRole="button" onPress={() => setStep(1)} style={styles.link}>
                <T dim>{t('Geri')}</T>
              </Pressable>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <T bold size={26}>
                {name.trim() ? t('Merhaba {name}, sık gittiğin yerler?', { name: name.trim().split(' ')[0] }) : t('Sık gittiğin yerler?')}
              </T>
              <T dim size={15}>
                {t('Ev ve iş adresini eklersen ana sayfada en yakın durağın canlı varış süreleri ve tek dokunuşla yol tarifi görünür. İstersen sonra da ekleyebilirsin.')}
              </T>
              <PlaceButton slot="home" label={t('Ev')} />
              <PlaceButton slot="work" label={t('İş / Okul')} />
              <Button title={t('Bitir')} onPress={finish} style={{ marginTop: 8 }} />
              <Pressable accessibilityRole="button" onPress={finish} style={styles.link}>
                <T dim>{t('Şimdilik atla')}</T>
              </Pressable>
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 24, gap: 14, flexGrow: 1, justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  dot: { height: 4, flex: 1, borderRadius: 2 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  link: { alignSelf: 'center', padding: 8 },
  langs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  input: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18 },
  colors: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 3 },
});
