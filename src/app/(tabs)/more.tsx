import { Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, StyleSheet, View } from 'react-native';

import { getTrafficIndex } from '@/api/ibb';
import { Icon, IconName } from '@/components/icon';
import { Avatar, Brand, Card, Chevron, Group, Hero, IconTile, Row, Section, T, trafficColor } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

const LINKS: { title: string; sub: string; href: Href; icon: IconName; color: string }[] = [
  { title: 'Favorilerim', sub: 'Sırala, yeniden adlandır, durakta görünecek hatları seç', href: '/favorites', icon: 'star', color: Brand.orange },
  { title: 'Hatırlatıcılar', sub: 'Kurulu sefer hatırlatıcıları', href: '/reminders', icon: 'alarm', color: Brand.red },
  { title: 'Duyurular', sub: 'İETT sefer iptalleri, güzergah değişiklikleri ve raylı sistem duyuruları', href: '/announcements', icon: 'megaphone', color: Brand.blue },
  { title: 'İSPARK otoparkları', sub: 'Anlık boş yer sayısı, ücret ve çalışma saatleri', href: '/parking', icon: 'parking', color: '#6A1B9A' },
  { title: 'Trafik durumu', sub: 'İstanbul trafik indeksi ve son 24 saat', href: '/traffic', icon: 'traffic', color: Brand.green },
  { title: 'Ücret tarifesi', sub: 'İstanbulkart ve elektronik bilet ücretleri', href: '/fares', icon: 'fares', color: Brand.ferry },
];

const EXTERNAL = [
  { title: 'Nasıl Giderim?', sub: 'İETT yol tarifi planlayıcı', url: 'https://nasilgiderim.iett.gov.tr/' },
  { title: 'Bulunmuş eşya', sub: 'Araçlarda unutulan eşyalar', url: 'https://www.iett.istanbul/icerik/bulunmus-esya' },
  { title: 'İstanbulkart', sub: 'Bakiye, kart işlemleri', url: 'https://www.istanbulkart.istanbul/' },
  { title: 'Çözüm Merkezi (153)', sub: 'Şikayet ve öneri', url: 'https://cozummerkezi.ibb.istanbul/' },
  { title: 'Havalimanlarına ulaşım', sub: 'İETT bilgi sayfası', url: 'https://www.iett.istanbul/icerik/havalimanlarina-ulasim' },
  { title: 'Gece hatları', sub: 'İETT bilgi sayfası', url: 'https://www.iett.istanbul/icerik/gece-hatlari' },
];

const ABOUT = [
  { title: 'Gizlilik politikası', url: 'https://apps.modernisler.com/acik-durak/gizlilik' },
  { title: 'Kullanım koşulları', url: 'https://apps.modernisler.com/acik-durak/kullanim-kosullari' },
  { title: 'Kaynak kod', url: 'https://github.com/ModernYazilim/acik-durak' },
];

export default function More() {
  const c = useTheme();
  const { profile, favorites, reminders } = useStore();
  const traffic = useAsync(() => getTrafficIndex(), [], { refreshMs: 300000 });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero title="Daha fazla" />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Group style={{ marginTop: 16 }}>
          <Row
            onPress={() => router.push('/profile')}
            left={<Avatar name={profile?.name} color={profile?.color} />}
            title={profile?.name || 'Profilim'}
            subtitle={`${favorites.length} favori, ${reminders.length} hatırlatıcı, ayarlar ve yedekleme`}
            right={<Chevron />}
          />
        </Group>

        {traffic.data ? (
          <Card style={styles.traffic}>
            {(
              [
                ['İstanbul', traffic.data.city],
                ['Avrupa', traffic.data.avrupa],
                ['Anadolu', traffic.data.anadolu],
              ] as [string, number][]
            ).map(([l, v]) => (
              <View key={l} style={{ alignItems: 'center' }}>
                <T display bold size={30} color={trafficColor(v)}>
                  %{v}
                </T>
                <T dim size={12}>
                  {l} trafik
                </T>
              </View>
            ))}
          </Card>
        ) : null}

        <Group style={{ marginTop: 16 }}>
          {LINKS.map((l) => (
            <Row key={l.title} onPress={() => router.push(l.href)} left={<IconTile name={l.icon} color={l.color} />} title={l.title} subtitle={l.sub} right={<Chevron />} />
          ))}
        </Group>

        <Section title="Faydalı bağlantılar">
          <Group>
            {EXTERNAL.map((l) => (
              <Row key={l.title} onPress={() => WebBrowser.openBrowserAsync(l.url)} title={l.title} subtitle={l.sub} right={<Icon name="open" size={18} color={c.neutral} />} />
            ))}
          </Group>
        </Section>

        <Section title="Hakkında">
          <Group>
            {ABOUT.map((l) => (
              <Row key={l.title} onPress={() => WebBrowser.openBrowserAsync(l.url)} title={l.title} right={<Icon name="open" size={18} color={c.neutral} />} />
            ))}
          </Group>
        </Section>

        <T dim size={11} style={{ padding: 20 }}>
          Veriler İETT, Metro İstanbul, Şehir Hatları ve İBB Açık Veri Portalı&apos;ndan anlık alınır. Varış süreleri tahminidir, trafiğe göre değişebilir. Harita © OpenStreetMap katkıcıları.
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  traffic: { marginHorizontal: 16, marginTop: 16, flexDirection: 'row', justifyContent: 'space-around' },
});
