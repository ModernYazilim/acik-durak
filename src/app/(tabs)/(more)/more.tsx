import { Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { getTrafficIndex } from '@/api/transit';
import { Icon, IconName } from '@/components/icon';
import { Avatar, Brand, Card, Chevron, Group, Hero, IconTile, Row, Section, T, trafficColor } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { City, Feature } from '@/constants/cities';
import { GUIDES } from '@/constants/guide';
import { useCity, useStore } from '@/lib/store';

type MenuLink = { title: string; sub: string; href: Href; icon: IconName; color: string; needs?: Feature };

// needs: bu veri seçili şehirde yoksa satır kapalı görünür
const links = (city: City): MenuLink[] => [
  ...(GUIDES[city.id]
    ? [{ title: t('Gezi rehberi'), sub: t('Popüler yerler, gezi rotaları ve toplu taşımayla nasıl gidileceği'), href: '/guide' as Href, icon: 'guide' as IconName, color: '#B23A2E' }]
    : []),
  { title: t('Favorilerim'), sub: t('Sırala, yeniden adlandır, durakta görünecek hatları seç'), href: '/favorites', icon: 'star', color: Brand.orange },
  ...(Platform.OS === 'web'
    ? []
    : [{ title: t("Ana ekran widget'ı"), sub: t('Favori durağını ana ekrana koy, otobüsleri uygulamayı açmadan gör'), href: '/widget' as Href, icon: 'widget' as IconName, color: Brand.navy }]),
  { title: t('Hatırlatıcılar'), sub: t('Kurulu sefer hatırlatıcıları'), href: '/reminders', icon: 'alarm', color: Brand.red },
  { title: t('Duyurular'), sub: t('{op} güzergah değişiklikleri ve sefer duyuruları', { op: city.busOperator }), href: '/announcements', icon: 'megaphone', color: Brand.blue, needs: 'busAnnouncements' },
  { title: city.id === 'istanbul' ? t('İSPARK otoparkları') : t('Otoparklar'), sub: t('Anlık boş yer sayısı, ücret ve çalışma saatleri'), href: '/parking', icon: 'parking', color: '#6A1B9A', needs: 'parking' },
  { title: t('Trafik durumu'), sub: t('{city} trafik indeksi ve son 24 saat', { city: city.name }), href: '/traffic', icon: 'traffic', color: Brand.green, needs: 'traffic' },
  { title: t('Ücret tarifesi'), sub: t('Kart ve elektronik bilet ücretleri'), href: '/fares', icon: 'fares', color: Brand.ferry, needs: 'fares' },
];

const ABOUT = [
  { title: 'Gizlilik politikası', url: 'https://apps.modernisler.com/acik-durak/gizlilik' },
  { title: 'Kullanım koşulları', url: 'https://apps.modernisler.com/acik-durak/kullanim-kosullari' },
  { title: 'Kaynak kod', url: 'https://github.com/ModernYazilim/acik-durak' },
];

export default function More() {
  const c = useTheme();
  const city = useCity();
  const { profile, favorites, reminders } = useStore();
  const traffic = useAsync(() => getTrafficIndex(), [], { refreshMs: 300000, enabled: city.has.traffic });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero title={t('Daha fazla')} />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Group style={{ marginTop: 16 }}>
          <Row
            onPress={() => router.push('/profile')}
            left={<Avatar name={profile?.name} color={profile?.color} />}
            title={profile?.name || t('Profilim')}
            subtitle={`${city.name} · ${t('{f} favori, {r} hatırlatıcı, ayarlar', { f: favorites.length, r: reminders.length })}`}
            right={<Chevron />}
          />
        </Group>

        {traffic.data ? (
          <Card style={styles.traffic}>
            {(
              [
                [city.name, traffic.data.city],
                [t('Avrupa'), traffic.data.avrupa],
                [t('Anadolu'), traffic.data.anadolu],
              ] as [string, number][]
            ).map(([l, v]) => (
              <View key={l} style={{ alignItems: 'center' }}>
                <T display bold size={30} color={trafficColor(v)}>
                  %{v}
                </T>
                <T dim size={12}>
                  {t('{area} trafik', { area: l })}
                </T>
              </View>
            ))}
          </Card>
        ) : null}

        <Group style={{ marginTop: 16 }}>
          {links(city).map((l) => {
            const off = !!l.needs && !city.has[l.needs];
            return off ? (
              <Row
                key={l.title}
                style={{ opacity: 0.5 }}
                left={<IconTile name={l.icon} color={c.neutral} />}
                title={l.title}
                subtitle={t('{city} için bu veri yok', { city: city.name })}
              />
            ) : (
              <Row key={l.title} onPress={() => router.push(l.href)} left={<IconTile name={l.icon} color={l.color} />} title={l.title} subtitle={l.sub} right={<Chevron />} />
            );
          })}
        </Group>

        <Section title={t('Faydalı bağlantılar')}>
          <Group>
            {city.links.map((l) => (
              <Row key={l.title} onPress={() => WebBrowser.openBrowserAsync(l.url)} title={t(l.title)} subtitle={t(l.sub)} right={<Icon name="open" size={18} color={c.neutral} />} />
            ))}
          </Group>
        </Section>

        <Section title={t('Hakkında')}>
          <Group>
            {ABOUT.map((l) => (
              <Row key={l.title} onPress={() => WebBrowser.openBrowserAsync(l.url)} title={t(l.title)} right={<Icon name="open" size={18} color={c.neutral} />} />
            ))}
          </Group>
        </Section>

        <T dim size={11} style={{ padding: 20 }}>
          {t('Veri kaynakları: {sources}. Veriler anlık alınır. Varış süreleri tahminidir, trafiğe göre değişebilir. Harita © OpenStreetMap katkıcıları.', { sources: t(city.sources) })}
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  traffic: { marginHorizontal: 16, marginTop: 16, flexDirection: 'row', justifyContent: 'space-around' },
});
