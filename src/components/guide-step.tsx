// Gezi rehberindeki yolculuk adımı: ulaşım türü simgesi, hat plakası ve açıklama.
import { Pressable, StyleSheet, View } from 'react-native';

import { lineColor } from '@/components/city';
import { Icon, IconName } from '@/components/icon';
import { Brand, LineBadge, T } from '@/components/ui';
import type { Mode, Step } from '@/constants/guide';
import { useTheme } from '@/hooks/use-theme';
import { pick, t } from '@/i18n';
import { openItem } from '@/lib/nav';

const MODES: Record<Mode, { icon: IconName; color: string; label: string }> = {
  walk: { icon: 'walk', color: '#5A6275', label: 'Yürüyüş' },
  tram: { icon: 'rail', color: Brand.blue, label: 'Tramvay' },
  metro: { icon: 'rail', color: Brand.blue, label: 'Metro' },
  funicular: { icon: 'rail', color: Brand.blue, label: 'Füniküler' },
  marmaray: { icon: 'rail', color: Brand.blue, label: 'Marmaray' },
  cable: { icon: 'cable', color: Brand.blue, label: 'Teleferik' },
  ferry: { icon: 'ferry', color: Brand.ferry, label: 'Vapur' },
  bus: { icon: 'bus', color: Brand.red, label: 'Otobüs' },
};

export function StepRow({ step, last }: { step: Step; last?: boolean }) {
  const c = useTheme();
  const m = MODES[step.mode];
  const bus = step.mode === 'bus' && step.line;
  const body = (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: m.color }]}>
          <Icon name={m.icon} size={15} color="#fff" filled />
        </View>
        {last ? null : <View style={[styles.line, { backgroundColor: c.border }]} />}
      </View>
      <View style={{ flex: 1, gap: 4, paddingBottom: last ? 0 : 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T dim size={12} style={{ fontWeight: '600' }}>
            {t(m.label)}
          </T>
          {step.line ? <LineBadge code={step.line} color={bus ? lineColor(step.line) : m.color} style={{ paddingVertical: 1 }} /> : null}
          {bus ? (
            <T size={12} color={c.link} style={{ fontWeight: '600' }}>
              {t('Hattı gör')}
            </T>
          ) : null}
        </View>
        <T size={14}>{pick(step.text)}</T>
      </View>
    </View>
  );
  if (!bus) return body;
  return (
    <Pressable onPress={() => openItem({ kind: 'line', code: step.line!, name: step.line! })} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

export function Steps({ steps }: { steps: Step[] }) {
  return (
    <View>
      {steps.map((s, i) => (
        <StepRow key={i} step={s} last={i === steps.length - 1} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 28 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, marginVertical: 2 },
});
