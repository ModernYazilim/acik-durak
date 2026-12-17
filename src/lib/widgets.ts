// Ana ekran widget'ını güncel tutar: uygulama açıkken dakikada bir, kapalıyken arka plan göreviyle (~15 dk).
// Widget ilk favori durağı gösterir. Favori durak yoksa ev ya da iş adresine bağlı durak kullanılır.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { getStopArrivals } from '@/api/transit';
import { lineColor } from '@/components/city';
import { DEFAULT_CITY } from '@/constants/cities';
import { t } from '@/i18n';
import { favTitle, getState, storeReady } from '@/lib/store';
import type StopWidgetType from '@/widgets/stop-widget';
import type { StopWidgetProps } from '@/widgets/types';

// Native modüller geç yüklenir: widget desteği olmayan bir build'de uygulama açılışta çökmesin
function load<T>(f: () => T): T | null {
  try {
    return f();
  } catch {
    return null;
  }
}
/* eslint-disable @typescript-eslint/no-require-imports */
const StopWidget = Platform.OS === 'web' ? null : load(() => require('@/widgets/stop-widget').default as typeof StopWidgetType);
const BackgroundTask = Platform.OS === 'web' ? null : load(() => require('expo-background-task') as typeof import('expo-background-task'));
const TaskManager = Platform.OS === 'web' ? null : load(() => require('expo-task-manager') as typeof import('expo-task-manager'));
const widgetsDir = Platform.OS === 'android' ? load(() => (require('expo-widgets') as typeof import('expo-widgets')).widgetsDirectory) : null;
const BUS_ICON = require('../../assets/images/widget-bus.png');
/* eslint-enable @typescript-eslint/no-require-imports */

const TASK = 'widget-refresh';

// Android widget'ı paket içindeki resimlere erişemez: otobüs ikonu bir kez widget klasörüne kopyalanır
let iconUri: string | undefined;
async function busIcon() {
  if (iconUri || !widgetsDir) return iconUri;
  try {
    const dest = new File(`file://${widgetsDir.replace(/^file:\/*/, '/')}`, 'bus.png');
    if (!dest.exists) {
      const a = await Asset.fromModule(BUS_ICON).downloadAsync();
      if (!a.localUri) return undefined;
      new File(a.localUri).copy(dest);
    }
    iconUri = dest.uri;
  } catch {}
  return iconUri;
}

/** Widget'ta görünen durak: seçili şehirdeki ilk favori durak, yoksa ev ya da iş durağı. */
export function widgetTarget(): { code: string; title: string; lines?: string[] } | null {
  const s = getState();
  const city = s.city ?? DEFAULT_CITY;
  const fav = s.favorites.find((f) => f.kind === 'stop' && (f.city ?? DEFAULT_CITY) === city);
  if (fav && fav.kind === 'stop') return { code: fav.code, title: favTitle(fav), lines: fav.lines };
  const places = s.profile?.places?.[city];
  const p = places?.home?.stopCode ? places.home : places?.work?.stopCode ? places.work : undefined;
  return p?.stopCode ? { code: p.stopCode, title: p.stopName ?? p.label } : null;
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export async function syncWidget() {
  if (!StopWidget) return;
  try {
    await storeReady();
    const tg = widgetTarget();
    const now = Date.now();
    if (!tg) {
      StopWidget.updateSnapshot({ title: t('Açık Durak'), icon: await busIcon(), code: '', rows: [], updated: now, empty: t('Bir durağı favorilere ekle, burada yaklaşan otobüsler görünsün'), updatedLabel: '' });
      return;
    }
    const res = await getStopArrivals(tg.code);
    const rows = res.arrivals
      .filter((a) => a.minutes !== undefined && !a.notStarted && (!tg.lines?.length || tg.lines.includes(a.line)))
      .slice(0, 6)
      .map((a) => ({ line: a.line, route: a.route, color: lineColor(a.line), at: now + a.minutes! * 60000, min: a.minutes! }));
    const props: StopWidgetProps = {
      title: tg.title,
      code: tg.code,
      rows,
      updated: now,
      empty: t('Şu an yaklaşan otobüs yok'),
      unit: t('dk'),
      due: t('Geliyor'),
      icon: await busIcon(),
      updatedLabel: t('{time} güncellendi', { time: hhmm(new Date(now)) }),
    };
    if (Platform.OS === 'ios') {
      // Geçen otobüsler zamanı gelince listeden düşsün diye her varıştan sonra yeni bir giriş
      const entries = [{ date: new Date(now), props }];
      for (const r of rows) {
        const at = r.at + 60000;
        entries.push({ date: new Date(at), props: { ...props, rows: rows.filter((x) => x.at >= at) } });
      }
      StopWidget.updateTimeline(entries);
    } else StopWidget.updateSnapshot(props);
  } catch {}
}

if (TaskManager && BackgroundTask)
  load(() =>
    TaskManager.defineTask(TASK, async () => {
      await syncWidget();
      return BackgroundTask.BackgroundTaskResult.Success;
    }),
  );

/** Arka planda periyodik güncellemeyi bir kez kaydeder. */
export async function registerWidgetTask() {
  if (!TaskManager || !BackgroundTask || !StopWidget) return;
  try {
    if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  } catch {}
}
