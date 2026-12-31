// Uygulamanın tüm kullanıcı verisi (profil, favoriler, ayarlar, hatırlatıcılar).
// Şimdilik sadece cihazda (AsyncStorage) tutuluyor. İleride bir hesap servisine
// bağlanırsa senkronizasyon bu dosyadan yapılır, ekranlar değişmez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Appearance } from 'react-native';

import { CITIES, City, CityId, DEFAULT_CITY } from '@/constants/cities';
import { LangSetting, setLang, t } from '@/i18n';
import { setUserProp, track } from '@/lib/firebase';

export type Place = { label: string; lat: number; lng: number; stopCode?: string; stopName?: string };

export type Places = { home?: Place; work?: Place };

// home ve work alanları seçili şehrin adresleridir; saklanan hali `places` altında şehir bazındadır.
export type Profile = { name: string; color: string; createdAt: number; home?: Place; work?: Place; places?: Partial<Record<CityId, Places>> };

// city: kaydın ait olduğu şehir. Eski kayıtlarda yoktur, İstanbul sayılır.
type InCity = { city?: CityId };

export type Favorite = InCity &
  (
    | { kind: 'stop'; code: string; name: string; district?: string; alias?: string; lines?: string[] }
    | { kind: 'line'; code: string; name: string; alias?: string }
    | { kind: 'rail'; code: string; name: string; color?: string; alias?: string }
    // code: `${lineId}:${stationId}:${dirId}`
    | { kind: 'station'; code: string; name: string; alias?: string; lineId: number; lineCode: string; color?: string; stationId: number; dirId: number; dirName: string }
    // code: vapur hattının anahtarı (İstanbul'da Şehir Hatları sayfa yolu)
    | { kind: 'ferry'; code: string; name: string; alias?: string }
  );

export type FavKind = Favorite['kind'];
export type FavKey = { kind: FavKind; code: string; city?: CityId };

export type Settings = {
  theme: 'system' | 'light' | 'dark';
  refreshSec: number;
  radius: number;
  accessibleOnly: boolean;
  remindBefore: number;
  showRecents: boolean;
  liveOnHome: boolean;
  /** Anonim kullanım istatistiği ve çökme raporu */
  diagnostics: boolean;
  /** Duyuru bildirimleri */
  news: boolean;
  /** Uygulama dili. system: telefonun dili */
  language: LangSetting;
};

export type Reminder = { id: string; title: string; body: string; at: number; target?: FavKey & { name: string } };

type State = {
  ready: boolean;
  onboarded: boolean;
  city: CityId | null;
  profile: Profile | null;
  favorites: Favorite[];
  recents: Favorite[];
  settings: Settings;
  reminders: Reminder[];
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  refreshSec: 30,
  radius: 1000,
  accessibleOnly: false,
  remindBefore: 5,
  showRecents: true,
  liveOnHome: true,
  diagnostics: true,
  news: true,
  language: 'system',
};

export const PROFILE_COLORS = ['#E3141E', '#0B5CAD', '#1E8E3E', '#E58A00', '#0F7DB8', '#6A1B9A', '#455A64'];

const KEY = 'acik-durak:v2';
const PREV_KEY = 'istanbul-ulasim:v2';
const OLD_KEY = 'otobus:v1';

let state: State = {
  ready: false,
  onboarded: false,
  city: null,
  profile: null,
  favorites: [],
  recents: [],
  settings: DEFAULT_SETTINGS,
  reminders: [],
};
const listeners = new Set<() => void>();

function persist() {
  const { ready: _r, ...rest } = state;
  AsyncStorage.setItem(KEY, JSON.stringify(rest)).catch(() => {});
}

function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
  persist();
}

function applyTheme(t: Settings['theme']) {
  try {
    Appearance.setColorScheme(t === 'system' ? 'auto' : t);
  } catch {}
}

let loading: Promise<void> | null = null;
function load() {
  loading ??= (async () => {
    try {
      const raw = (await AsyncStorage.getItem(KEY)) ?? (await AsyncStorage.getItem(PREV_KEY));
      if (raw) {
        const saved = JSON.parse(raw) as Partial<State>;
        state = { ...state, ...saved, settings: { ...DEFAULT_SETTINGS, ...saved.settings } };
        // Şehir seçimi gelmeden önceki kurulumlar İstanbul kullanıcısıdır
        if (state.onboarded && !state.city) state = { ...state, city: DEFAULT_CITY };
        state = { ...state, profile: migratePlaces(state.profile) };
      } else {
        // v1'den taşıma: eski favoriler ve son bakılanlar korunur
        const old = await AsyncStorage.getItem(OLD_KEY);
        if (old) {
          const o = JSON.parse(old) as { favorites?: Favorite[]; recents?: Favorite[] };
          state = { ...state, favorites: o.favorites ?? [], recents: o.recents ?? [], city: DEFAULT_CITY };
        }
      }
    } catch {}
    state = { ...state, ready: true, reminders: state.reminders.filter((r) => r.at > Date.now()) };
    applyTheme(state.settings.theme);
    setLang(state.settings.language);
    listeners.forEach((l) => l());
  })();
  return loading;
}
load();

/** Kayıtlı veriler yüklenince biten söz (ekran dışından, ör. arka plan görevinden okumak için). */
export const storeReady = () => load();

/** Eski sürümde profilin kökünde duran ev/iş adresini İstanbul'un adresi olarak taşır. */
function migratePlaces(p: Profile | null): Profile | null {
  if (!p || (!p.home && !p.work)) return p;
  const { home, work, ...rest } = p;
  return { ...rest, places: { ...rest.places, istanbul: { home, work, ...rest.places?.istanbul } } };
}

/** Ekranlara verilen profildeki home/work seçili şehrin görünümüdür, saklanmaz. */
function stored(p: Profile): Profile {
  const { home: _h, work: _w, ...rest } = p;
  return rest;
}

const cityOf = (f: { city?: CityId }) => f.city ?? DEFAULT_CITY;
const current = () => state.city ?? DEFAULT_CITY;
const here = <T extends FavKey>(f: T): T => (f.city ? f : { ...f, city: current() });
const same = (a: FavKey, b: FavKey) => a.kind === b.kind && a.code === b.code && cityOf(a) === cityOf(b);
export const favId = (f: FavKey) => `${f.kind}:${f.code}`;
export const favTitle = (f: Favorite) => f.alias || f.name;

// --- Aksiyonlar (ekranlardan doğrudan çağrılabilir) ---

export const actions = {
  completeOnboarding(profile: Profile) {
    set((s) => ({ profile: stored(profile), onboarded: true, city: s.city ?? DEFAULT_CITY }));
    track('onboarding_complete', { city: current() });
  },
  updateProfile(patch: Partial<Profile>) {
    set((s) => ({ profile: stored({ ...(s.profile ?? { name: '', color: PROFILE_COLORS[0], createdAt: Date.now() }), ...patch }) }));
  },
  setCity(city: CityId) {
    if (!CITIES[city]) return;
    if (state.onboarded && state.city !== city) track('city_change', { from: current(), to: city });
    set({ city });
    setUserProp('city', city);
  },
  setPlace(slot: 'home' | 'work', place: Place | undefined) {
    const city = current();
    const places = state.profile?.places ?? {};
    track(place ? 'place_set' : 'place_clear', { slot });
    actions.updateProfile({ places: { ...places, [city]: { ...places[city], [slot]: place } } });
  },
  toggleFavorite(fav: Favorite) {
    const f = here(fav);
    const had = state.favorites.some((x) => same(x, f));
    track(had ? 'favorite_remove' : 'favorite_add', { kind: f.kind });
    // Ekran okuyucu kullanan, yıldızın değiştiğini göremez; sonucu sesli söyle
    AccessibilityInfo.announceForAccessibility(had ? t('{name} favorilerden çıkarıldı', { name: f.name }) : t('{name} favorilere eklendi', { name: f.name }));
    set((s) => ({
      favorites: s.favorites.some((x) => same(x, f)) ? s.favorites.filter((x) => !same(x, f)) : [...s.favorites, f],
    }));
  },
  updateFavorite(k: FavKey, patch: Partial<Favorite>) {
    const key = here(k);
    set((s) => ({ favorites: s.favorites.map((x) => (same(x, key) ? ({ ...x, ...patch } as Favorite) : x)) }));
  },
  removeFavorite(k: FavKey) {
    const key = here(k);
    track('favorite_remove', { kind: key.kind });
    set((s) => ({ favorites: s.favorites.filter((x) => !same(x, key)) }));
  },
  /** Favoriyi kendi şehrinin listesinde bir yukarı ya da aşağı taşır. */
  moveFavorite(k: FavKey, delta: number) {
    const key = here(k);
    set((s) => {
      const list = [...s.favorites];
      const mine = list.map((x, i) => ({ x, i })).filter(({ x }) => cityOf(x) === cityOf(key));
      const at = mine.findIndex(({ x }) => same(x, key));
      const to = at + delta;
      if (at < 0 || to < 0 || to >= mine.length) return {};
      const i = mine[at].i;
      const j = mine[to].i;
      [list[i], list[j]] = [list[j], list[i]];
      return { favorites: list };
    });
  },
  addRecent(fav: Favorite) {
    const f = here(fav);
    set((s) => {
      // Her şehrin son bakılanları ayrı sayılır
      const mine = [f, ...s.recents.filter((x) => cityOf(x) === cityOf(f) && !same(x, f))].slice(0, 12);
      return { recents: [...mine, ...s.recents.filter((x) => cityOf(x) !== cityOf(f))] };
    });
  },
  clearRecents() {
    set((s) => ({ recents: s.recents.filter((x) => cityOf(x) !== current()) }));
  },
  updateSettings(patch: Partial<Settings>) {
    // Dil, ekranlar yeniden çizilmeden önce değişmeli
    if (patch.language) setLang(patch.language);
    set((s) => ({ settings: { ...s.settings, ...patch } }));
    if (patch.theme) applyTheme(patch.theme);
    if (patch.theme) setUserProp('theme', patch.theme);
    for (const [k, v] of Object.entries(patch)) if (k !== 'diagnostics') track('setting_change', { name: k, value: String(v) });
  },
  addReminder(r: Reminder) {
    track('reminder_add', { kind: r.target?.kind ?? 'other' });
    set((s) => ({ reminders: [...s.reminders.filter((x) => x.at > Date.now()), r].sort((a, b) => a.at - b.at) }));
  },
  /** Zamanı geçmiş hatırlatıcıları listeden atar. */
  pruneReminders() {
    const now = Date.now();
    if (state.reminders.some((r) => r.at <= now)) set((s) => ({ reminders: s.reminders.filter((r) => r.at > now) }));
  },
  removeReminder(id: string) {
    set((s) => ({ reminders: s.reminders.filter((x) => x.id !== id) }));
  },
  resetAll() {
    AsyncStorage.multiRemove([OLD_KEY, PREV_KEY]).catch(() => {});
    set({ onboarded: false, city: null, profile: null, favorites: [], recents: [], settings: DEFAULT_SETTINGS, reminders: [] });
    applyTheme('system');
    setLang('system');
  },
};

export function getState() {
  return state;
}

export function useStore() {
  useEffect(() => {
    load();
  }, []);
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  // Ekranlar sadece seçili şehrin kayıtlarını görür
  const cityId = snap.city ?? DEFAULT_CITY;
  const favorites = snap.favorites.filter((x) => cityOf(x) === cityId);
  const recents = snap.recents.filter((x) => cityOf(x) === cityId);
  const profile = snap.profile ? { ...snap.profile, home: snap.profile.places?.[cityId]?.home, work: snap.profile.places?.[cityId]?.work } : null;
  const isFavorite = (f: FavKey) => favorites.some((x) => same(x, here(f)));
  const getFavorite = (f: FavKey) => favorites.find((x) => same(x, here(f)));
  return { ...snap, favorites, recents, profile, cityId, ...actions, isFavorite, getFavorite };
}

/**
 * Ekranı son bakılanlara ekler. Sadece ekran öndeyken ve açıldığı şehir hâlâ seçiliyken eklenir:
 * şehir değişince arkada yeniden kurulan eski ekranlar yeni şehrin listesine yanlış adla girmesin.
 */
export function useRecent(fav: Favorite | null) {
  const focused = useIsFocused();
  const [city] = useState(current);
  const key = fav ? `${favId(fav)}|${fav.name}` : '';
  useEffect(() => {
    if (fav && focused && current() === city) actions.addRecent(fav);
    // fav her çizimde yeni nesne, değişimi key ile izlenir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, focused, city]);
}

/** Seçili şehir. Henüz seçilmediyse varsayılan şehir döner. */
export function useCity(): City {
  return CITIES[useStore().cityId];
}

export function getCity(): City {
  return CITIES[current()];
}

export function useSettings() {
  return useStore().settings;
}

// --- Yedekleme ---

const BACKUP_APP = 'acik-durak';
const BACKUP_APPS = [BACKUP_APP, 'istanbul-ulasim'];

export function exportBackup() {
  return JSON.stringify({
    app: BACKUP_APP,
    v: 2,
    at: new Date().toISOString(),
    city: state.city,
    profile: state.profile,
    favorites: state.favorites,
    settings: state.settings,
  });
}

/** Yedek metnini içe alır. Profil ve ayarlar değiştirilir, favoriler birleştirilir. */
export function importBackup(text: string): { ok: true; favorites: number } | { ok: false; error: string } {
  let data: any;
  try {
    const start = text.indexOf('{');
    data = JSON.parse(text.slice(start, text.lastIndexOf('}') + 1));
  } catch {
    return { ok: false, error: t('Yedek metni okunamadı. Metnin tamamını kopyaladığından emin ol.') };
  }
  if (!BACKUP_APPS.includes(data?.app) || !Array.isArray(data.favorites)) {
    return { ok: false, error: t('Bu metin Açık Durak yedeği değil.') };
  }
  const favs = (data.favorites as Favorite[]).filter((f) => f && typeof f.code === 'string' && typeof f.name === 'string');
  set((s) => ({
    onboarded: true,
    city: CITIES[data.city as CityId] ? (data.city as CityId) : (s.city ?? DEFAULT_CITY),
    profile: migratePlaces(data.profile ?? s.profile ?? { name: '', color: PROFILE_COLORS[0], createdAt: Date.now() }),
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
    favorites: [...s.favorites, ...favs.filter((f) => !s.favorites.some((x) => same(x, f)))],
  }));
  applyTheme(state.settings.theme);
  setLang(state.settings.language);
  return { ok: true, favorites: favs.length };
}
