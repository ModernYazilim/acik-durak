// Kilit ekranında otobüs takibi (iOS Live Activity). Uygulama açıkken varış süresi değiştikçe güncellenir,
// kapalıyken kilit ekranındaki sayaç son bilinen tahmine göre kendiliğinden geri sayar.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type ArrivalActivityType from '@/widgets/arrival-activity';
import type { ArrivalActivityProps } from '@/widgets/types';

// Native modül geç yüklenir: destek olmayan bir build'de uygulama çökmesin
const ArrivalActivity: typeof ArrivalActivityType | null = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@/widgets/arrival-activity').default;
  } catch {
    return null;
  }
})();

type Inst = NonNullable<ReturnType<typeof ArrivalActivityType.start>>;
let active: { id: string; inst: Inst; props: ArrivalActivityProps } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const canTrackOnLockScreen = Platform.OS === 'ios' && !!ArrivalActivity;

export function useTrackedId() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => active?.id ?? null,
  );
}

/** minutes: varışa kalan dakika. Başlangıç ve varış zamanı buradan hesaplanır. */
export function startTracking(id: string, minutes: number, base: Omit<ArrivalActivityProps, 'at' | 'start'>, url?: string) {
  stopTracking();
  const now = Date.now();
  const props = { ...base, start: now, at: now + minutes * 60000 };
  try {
    const inst = ArrivalActivity?.start(props, url);
    if (inst) active = { id, inst, props };
  } catch {}
  emit();
}

export function stopTracking() {
  if (active) active.inst.end('immediate').catch(() => {});
  active = null;
  emit();
}

/** Takip edilen otobüsün yeni tahmini. Varış saati bir dakikadan fazla değişmediyse dokunulmaz. */
export function updateTracking(id: string, minutes: number, status: string) {
  if (!active || active.id !== id) return;
  const next = { ...active.props, at: Date.now() + minutes * 60000, status };
  if (Math.abs(next.at - active.props.at) < 60000 && next.status === active.props.status) return;
  active.props = next;
  active.inst.update(next).catch(() => {});
  // Otobüs durağa gelip geçtiyse takip biter
  if (next.at < Date.now() - 2 * 60000) stopTracking();
}
