import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';

import { PlaceButton } from '@/components/place-button';
import { Avatar, Brand, Chevron, ChoiceRow, Row, SectionTitle, Separator, T, ToggleRow } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { LANGS, LangSetting, locale, t } from '@/i18n';
import { openStorePage } from '@/lib/rating';
import { actions, exportBackup, PROFILE_COLORS, useCity, useStore } from '@/lib/store';

export default function ProfileScreen() {
  const c = useTheme();
  const city = useCity();
  const { profile, favorites, reminders, settings, updateSettings } = useStore();
  const [name, setName] = useState(profile?.name ?? '');

  const since = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const backup = async () => {
    const text = exportBackup();
    await Clipboard.setStringAsync(text);
    Alert.alert(t('Yedek kopyalandı'), t('Yedek metni panoya kopyalandı. Kendine mesaj ya da not olarak kaydedebilirsin.'), [
      { text: t('Tamam') },
      { text: t('Paylaş'), onPress: () => Share.share({ message: text, title: t('Açık Durak yedeği') }) },
    ]);
  };

  const reset = () =>
    Alert.alert(t('Tüm veriler silinsin mi?'), t('Profil, favoriler, ayarlar ve hatırlatıcılar bu telefondan silinir. Geri alınamaz.'), [
      { text: t('Vazgeç'), style: 'cancel' },
      {
        text: t('Sil'),
        style: 'destructive',
        onPress: () => {
          actions.resetAll();
          router.dismissAll();
          router.replace('/onboarding');
        },
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Avatar name={name || profile?.name} color={profile?.color} size={72} />
        <View style={{ flex: 1, gap: 4 }}>
          <TextInput
            value={name}
            onChangeText={setName}
            onEndEditing={() => actions.updateProfile({ name: name.trim() })}
            placeholder={t('Adın')}
            placeholderTextColor={c.textSecondary}
            style={[styles.name, { color: c.text, borderColor: c.backgroundSelected }]}
          />
          <T dim size={12}>
            {since ? `${t('{date} tarihinden beri', { date: since })} · ` : ''}
            {t('Bu telefonda kayıtlı')}
          </T>
        </View>
      </View>
      <View style={styles.colors}>
        {PROFILE_COLORS.map((col) => (
          <Pressable accessibilityRole="button"
            key={col}
            onPress={() => actions.updateProfile({ color: col })}
            style={[styles.swatch, { backgroundColor: col, borderColor: col === profile?.color ? c.text : 'transparent' }]}
          />
        ))}
      </View>

      <SectionTitle>{t('Şehir')}</SectionTitle>
      <Row
        onPress={() => router.push('/city')}
        title={city.name}
        subtitle={t('Hatlar, duraklar ve favoriler seçtiğin şehre göre gelir')}
        right={<Chevron />}
      />

      <SectionTitle>{t('Yerlerim ({city})', { city: city.name })}</SectionTitle>
      <View style={{ paddingHorizontal: 16, gap: 8 }}>
        <PlaceButton slot="home" label={t('Ev')} />
        <PlaceButton slot="work" label={t('İş / Okul')} />
      </View>

      <SectionTitle>{t('Kişisel')}</SectionTitle>
      <Row onPress={() => router.push('/favorites')} title={t('Favorilerim')} subtitle={t('{n} kayıt · sırala, yeniden adlandır, sil', { n: favorites.length })} right={<Chevron />} />
      <Separator />
      <Row
        onPress={() => router.push('/reminders')}
        title={t('Hatırlatıcılar')}
        subtitle={reminders.length ? t('{n} aktif hatırlatıcı', { n: reminders.length }) : t('Aktif hatırlatıcı yok')}
        right={<Chevron />}
      />

      {/* Dili bilmeyen biri de bulabilsin diye başlık iki dilde */}
      <SectionTitle>Dil · Language</SectionTitle>
      <ChoiceRow
        title={t('Uygulama dili')}
        value={settings.language}
        options={[{ value: 'system' as LangSetting, label: t('Telefonun dili') }, ...LANGS.map((l) => ({ value: l.id as LangSetting, label: l.native }))]}
        onChange={(language) => updateSettings({ language })}
      />

      <SectionTitle>{t('Görünüm')}</SectionTitle>
      <ChoiceRow
        title={t('Tema')}
        value={settings.theme}
        options={[
          { value: 'system', label: t('Sistem') },
          { value: 'light', label: t('Açık') },
          { value: 'dark', label: t('Koyu') },
        ]}
        onChange={(theme) => updateSettings({ theme })}
      />
      <Separator />
      <ToggleRow
        title={t('Ana sayfada canlı süreler')}
        subtitle={t('Favori duraklarının ve istasyonlarının varış süreleri ana sayfada görünür')}
        value={settings.liveOnHome}
        onChange={(liveOnHome) => updateSettings({ liveOnHome })}
      />
      <Separator />
      <ToggleRow
        title={t('Son bakılanları göster')}
        value={settings.showRecents}
        onChange={(showRecents) => {
          updateSettings({ showRecents });
          if (!showRecents) actions.clearRecents();
        }}
      />

      <SectionTitle>{t('Veri ve bildirim')}</SectionTitle>
      <ChoiceRow
        title={t('Varış sürelerini yenile')}
        subtitle={t('Sık yenileme daha fazla mobil veri harcar')}
        value={settings.refreshSec}
        options={[
          { value: 15, label: t('{n} sn', { n: 15 }) },
          { value: 30, label: t('{n} sn', { n: 30 }) },
          { value: 60, label: t('{n} dk', { n: 1 }) },
        ]}
        onChange={(refreshSec) => updateSettings({ refreshSec })}
      />
      <Separator />
      <ChoiceRow
        title={t('Hatırlatma süresi')}
        subtitle={t('Araç gelmeden kaç dakika önce bildirim gelsin')}
        value={settings.remindBefore}
        options={[3, 5, 10, 15].map((m) => ({ value: m, label: t('{n} dk', { n: m }) }))}
        onChange={(remindBefore) => updateSettings({ remindBefore })}
      />
      <Separator />
      <ChoiceRow
        title={t('Yakınımda arama mesafesi')}
        value={settings.radius}
        options={[500, 1000, 2000].map((m) => ({ value: m, label: m < 1000 ? `${m} m` : `${m / 1000} km` }))}
        onChange={(radius) => updateSettings({ radius })}
      />
      <Separator />
      <ToggleRow
        title={t('Sadece engelli erişimine uygun duraklar')}
        subtitle={t('Yakınımda ekranında uygun olmayan duraklar gizlenir')}
        value={settings.accessibleOnly}
        onChange={(accessibleOnly) => updateSettings({ accessibleOnly })}
      />
      <Separator />
      <ToggleRow
        title={t('Duyuru bildirimleri')}
        subtitle={t('Önemli ulaşım duyuruları ve uygulama haberleri')}
        value={settings.news}
        onChange={(news) => updateSettings({ news })}
      />
      <Separator />
      <ToggleRow
        title={t('Kullanım ve hata raporu gönder')}
        subtitle={t('Hangi ekranların kullanıldığı ve çökmeler anonim olarak bize gelir, uygulamayı düzeltmemize yardım eder')}
        value={settings.diagnostics}
        onChange={(diagnostics) => updateSettings({ diagnostics })}
      />

      <SectionTitle>{t('Yedekleme')}</SectionTitle>
      <T dim size={13} style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
        {t('Hesap sunucusu olmadığı için verilerin sadece bu telefonda duruyor. Telefon değiştirirken yedeği al, yeni telefonda geri yükle.')}
      </T>
      <Row onPress={backup} title={<T color={c.link}>{t('Yedeği kopyala / paylaş')}</T>} />
      <Separator />
      <Row onPress={() => router.push('/restore')} title={<T color={c.link}>{t('Yedekten geri yükle')}</T>} />

      <SectionTitle>Açık Durak</SectionTitle>
      <Row onPress={openStorePage} title={<T color={c.link}>{t('Uygulamayı puanla')}</T>} subtitle={t('Beğendiysen mağazada puan vermen daha çok kişiye ulaşmamıza yardım eder')} />

      <SectionTitle>{t('Hesap')}</SectionTitle>
      <Row onPress={reset} title={<T color={Brand.red}>{t('Tüm verileri sil ve çıkış yap')}</T>} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  name: { fontSize: 22, fontWeight: '700', borderBottomWidth: 1, paddingVertical: 4 },
  colors: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 3 },
});
