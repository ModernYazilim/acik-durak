import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { getAllStops, search, SearchItem } from '@/api/transit';
import { lineColor } from '@/components/city';
import { FavIcon, favSubtitle } from '@/components/fav-icon';
import { FavFerryRow, FavLineRow, FavStationCard, FavStopCard, NearestStopCard, PlaceCard, PlaceStopCard } from '@/components/home-cards';
import { Icon } from '@/components/icon';
import { WidgetTipCard } from '@/components/widget-promo';
import { Avatar, Brand, Card, Chevron, Empty, ErrorBox, favA11y, Group, Hero, IconTile, LineBadge, Loading, Row, Section, Separator, T } from '@/components/ui';
import { useAsync } from '@/hooks/use-async';
import { GUIDES } from '@/constants/guide';
import { useTheme } from '@/hooks/use-theme';
import { locale, t } from '@/i18n';
import { track } from '@/lib/firebase';
import { openItem } from '@/lib/nav';
import { Favorite, favTitle, useCity, useStore } from '@/lib/store';

const LIVE_LIMIT = 6; // ana sayfada canlı kart sayısı (fazlası düz satır olur)

export default function Home() {
  const c = useTheme();
  const city = useCity();
  const { profile, favorites, recents, reminders, settings, clearRecents, isFavorite, toggleFavorite } = useStore();
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  // İstanbul dışında arama telefondaki durak listesinde yapılır; ilk arama beklemesin diye liste baştan indirilir
  useEffect(() => {
    if (city.id !== 'istanbul' && city.has.nearby) getAllStops().catch(() => {});
  }, [city]);

  const searching = q.trim().length >= 2;
  const res = useAsync(() => search(term), [term], { enabled: term.length >= 2 });
  const results: SearchItem[] | null = searching ? (res.data ?? null) : null;
  const loading = searching && (res.loading || term !== q.trim());

  // Aranan metin gönderilmez, sadece sonucun boş çıktığı ya da hata verdiği sayılır
  const resCount = res.data?.length;
  useEffect(() => {
    if (term.length < 2) return;
    if (res.error) track('search_error');
    else if (resCount === 0) track('search_empty');
  }, [term, resCount, res.error]);

  const activeReminders = reminders;
  const home = profile?.home;
  const work = profile?.work;
  const favStops = new Set(favorites.filter((f) => f.kind === 'stop').map((f) => f.code));

  const liveIds = new Set(
    settings.liveOnHome
      ? favorites
          .filter((f) => f.kind === 'stop' || f.kind === 'station')
          .slice(0, LIVE_LIMIT)
          .map((f) => `${f.kind}-${f.code}`)
      : [],
  );
  // Canlı kartlar kendi kartında, diğer favoriler tek bir grup içinde listelenir
  const isLiveCard = (f: Favorite) => (f.kind === 'stop' || f.kind === 'station') && liveIds.has(`${f.kind}-${f.code}`);
  const liveFavs = favorites.filter(isLiveCard);
  const otherFavs = favorites.filter((f) => !isLiveCard(f));
  const renderFav = (f: Favorite) => {
    const key = `${f.kind}-${f.code}-${refreshKey}`;
    const live = liveIds.has(`${f.kind}-${f.code}`);
    if (f.kind === 'stop' && live) return <FavStopCard key={key} f={f} />;
    if (f.kind === 'station' && live) return <FavStationCard key={key} f={f} />;
    if (f.kind === 'line' && settings.liveOnHome) return <FavLineRow key={key} f={f} />;
    if (f.kind === 'ferry') return <FavFerryRow key={key} f={f} />;
    return <Row key={key} onPress={() => openItem(f)} left={<FavIcon f={f} />} title={favTitle(f)} subtitle={favSubtitle(f)} right={<Chevron />} />;
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Hero>
        <View style={styles.titleRow}>
          <T display bold size={24} color="#fff" style={{ flex: 1, letterSpacing: 0.5 }} accessibilityRole="header">
            AÇIK DURAK
          </T>
          <Pressable onPress={() => router.push('/city')} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('Şehir: {city}. Değiştir', { city: city.name })} style={styles.city}>
            <T size={14} color="#fff" style={{ fontWeight: '600' }}>
              {city.name}
            </T>
            <Icon name="chevron" size={16} color="#fff" />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} hitSlop={8} accessibilityLabel={t('Profil ve ayarlar')}>
            <Avatar name={profile?.name} color={profile?.color} size={36} />
          </Pressable>
        </View>
        <View style={styles.search}>
          <Icon name="search" size={22} color="#5A6275" />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t(city.searchHint)}
            placeholderTextColor="#7A8194"
            style={styles.input}
            autoCorrect={false}
            autoCapitalize="characters"
            returnKeyType="search"
          />
          {q ? (
            <Pressable accessibilityRole="button" onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('Aramayı temizle')}>
              <Icon name="close" size={20} color="#5A6275" />
            </Pressable>
          ) : null}
        </View>
        {searching ? null : (
          <View style={styles.places}>
            <PlaceCard slot="home" place={home} />
            <PlaceCard slot="work" place={work} />
          </View>
        )}
      </Hero>

      {searching ? (
        <FlatList
          data={results ?? []}
          keyExtractor={(i) => `${i.kind}-${i.code}`}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={
            <>
              {loading && !results ? <Loading /> : null}
              {res.error ? (
                <View style={{ padding: 16 }}>
                  <ErrorBox error={res.error} />
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={!loading && !res.error ? <Empty text={t('Sonuç bulunamadı')} mascot="search" /> : undefined}
          renderItem={({ item, index }) => {
            const fav = isFavorite(item);
            return (
              <Row
                onPress={() => {
                  track('search_select', { kind: item.kind, position: index + 1 });
                  openItem(item);
                }}
                left={<FavIcon f={item} />}
                title={item.name}
                subtitle={item.kind === 'stop' ? t('Durak kodu {code}', { code: item.code }) : t('Otobüs hattı')}
                right={
                  <Pressable hitSlop={10} onPress={() => toggleFavorite(item)} {...favA11y(fav)}>
                    <Icon name="star" size={24} color={fav ? Brand.orange : c.neutral} filled={fav} />
                  </Pressable>
                }
              />
            );
          }}
        />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => setRefreshKey((k) => k + 1)} />}>
          {settings.liveOnHome && home?.stopCode && !favStops.has(home.stopCode) ? (
            <View style={{ marginTop: 16 }}>
              <PlaceStopCard key={`h${refreshKey}`} slot="home" place={{ ...home, stopCode: home.stopCode }} />
            </View>
          ) : null}
          {settings.liveOnHome && work?.stopCode && work.stopCode !== home?.stopCode && !favStops.has(work.stopCode) ? (
            <PlaceStopCard key={`w${refreshKey}`} slot="work" place={{ ...work, stopCode: work.stopCode }} />
          ) : null}

          {settings.liveOnHome && city.has.nearby ? (
            <NearestStopCard
              key={`n${refreshKey}`}
              skip={new Set([...liveFavs.filter((f) => f.kind === 'stop').map((f) => f.code), home?.stopCode, work?.stopCode].filter((x): x is string => !!x))}
            />
          ) : null}

          {activeReminders.length ? (
            <Pressable onPress={() => router.push('/reminders')} accessibilityRole="button" style={[styles.reminder, { backgroundColor: c.warnBackground }]}>
              <Icon name="alarm" size={20} color={c.warnText} filled />
              <T color={c.warnText} size={14} style={{ flex: 1, fontWeight: '600' }}>
                {t('{n} hatırlatıcı kurulu, sıradaki {time}', {
                  n: activeReminders.length,
                  time: new Date(activeReminders[0].at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
                })}
              </T>
              <Icon name="chevron" size={20} color={c.warnText} />
            </Pressable>
          ) : null}

          <Section
            title={t('Favorilerim')}
            first
            right={
              favorites.length ? (
                <Pressable accessibilityRole="button" onPress={() => router.push('/favorites')} hitSlop={8}>
                  <T size={14} color={c.link} style={{ fontWeight: '600' }}>
                    {t('Düzenle')}
                  </T>
                </Pressable>
              ) : undefined
            }>
            {favorites.length === 0 ? (
              <Card style={{ marginHorizontal: 16, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Icon name="star" size={30} color={Brand.orange} filled />
                <View style={{ flex: 1, gap: 4 }}>
                  <T style={{ fontWeight: '600' }}>{t('Henüz favorin yok')}</T>
                  <T dim size={13}>
                    {t('Durak, hat, istasyon ya da vapur sayfasındaki yıldıza dokun. Favori durakların burada canlı varış süreleriyle görünür.')}
                  </T>
                </View>
              </Card>
            ) : (
              <>
                {liveFavs.map(renderFav)}
                <Group>{otherFavs.map(renderFav)}</Group>
              </>
            )}
          </Section>

          {favStops.size > 0 && Platform.OS !== 'web' ? <WidgetTipCard /> : null}

          {settings.showRecents && recents.length > 0 ? (
            <Section
              title={t('Son bakılanlar')}
              right={
                <Pressable accessibilityRole="button" onPress={clearRecents} hitSlop={8}>
                  <T size={14} color={c.link} style={{ fontWeight: '600' }}>
                    {t('Temizle')}
                  </T>
                </Pressable>
              }>
              <Group>
                {recents.slice(0, 6).map((f) => (
                  <Row key={`r-${f.kind}-${f.code}`} onPress={() => openItem(f)} left={<FavIcon f={f} />} title={f.name} subtitle={favSubtitle(f)} right={<Chevron />} />
                ))}
              </Group>
            </Section>
          ) : null}

          <Section title={t('Sık kullanılan hatlar')}>
            <Group>
              {city.quickLines.map((l) => (
                <Row
                  key={l.code}
                  onPress={() => openItem({ kind: 'line', code: l.code, name: l.name })}
                  left={<LineBadge code={l.code} color={lineColor(l.code)} />}
                  title={t(l.name)}
                  subtitle={city.has.liveBuses ? t('Canlı konum ve sefer saatleri') : t('Güzergah ve sefer saatleri')}
                  right={<Chevron />}
                />
              ))}
            </Group>
          </Section>

          {GUIDES[city.id] ? (
            <Group style={{ marginTop: 28 }}>
              <Row
                onPress={() => router.push('/guide')}
                left={<IconTile name="guide" color="#B23A2E" />}
                title={t('Gezi rehberi')}
                subtitle={t('Popüler yerler, gezi rotaları ve toplu taşımayla nasıl gidileceği')}
                right={<Chevron />}
              />
            </Group>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingLeft: 12, paddingRight: 6, paddingVertical: 6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 14, backgroundColor: '#fff' },
  input: { flex: 1, paddingVertical: 13, fontSize: 16, color: '#141A2B' },
  places: { flexDirection: 'row', gap: 10 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 16, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
});
