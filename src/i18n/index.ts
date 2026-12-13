// Uygulama metinlerinin çevirisi. Kaynak dil Türkçe: metin koda Türkçe yazılır ve t() ile sarılır,
// diğer dillerde aynı Türkçe metin sözlükte anahtar olarak aranır. Sözlükte yoksa Türkçesi görünür.
// Değişken içeren metinlerde {ad} yer tutucusu kullanılır: t('{n} durak önce', { n: 3 }).
import { getLocales } from 'expo-localization';

import en from './en';

export type Lang = 'tr' | 'en';
export type LangSetting = 'system' | Lang;

export const LANGS: { id: Lang; name: string; native: string }[] = [
  { id: 'tr', name: 'Turkish', native: 'Türkçe' },
  { id: 'en', name: 'English', native: 'English' },
];

const DICTS: Record<Exclude<Lang, 'tr'>, Record<string, string>> = { en };
const LOCALES: Record<Lang, string> = { tr: 'tr-TR', en: 'en-GB' };

/** Telefonun dili destekleniyorsa o, değilse İngilizce. Türkçe telefonda Türkçe. */
export function systemLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode;
    if (code === 'tr') return 'tr';
    if (code && LANGS.some((l) => l.id === code)) return code as Lang;
    return 'en';
  } catch {
    return 'tr';
  }
}

let lang: Lang = 'tr';

export function setLang(s: LangSetting) {
  lang = s === 'system' ? systemLang() : s;
}

export function getLang() {
  return lang;
}

/** Tarih ve saat biçimlendirmede kullanılacak yerel ayar (tr-TR, en-GB). */
export function locale() {
  return LOCALES[lang];
}

function fill(s: string, params?: Record<string, string | number | undefined>) {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}

export function t(tr: string, params?: Record<string, string | number | undefined>) {
  const s = lang === 'tr' ? tr : (DICTS[lang][tr] ?? tr);
  return fill(s, params);
}

/** Veri içinde iki dilli yazılmış metinden geçerli dildekini seçer. */
export type Text = { tr: string; en?: string };
export function pick(x: Text) {
  return lang === 'tr' ? x.tr : (x[lang] ?? x.tr);
}
