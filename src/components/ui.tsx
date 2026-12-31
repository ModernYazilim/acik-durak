import { Children, Fragment, ReactNode, useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/icon';
import { Mascot, MascotPose } from '@/components/mascot';
import { Display } from '@/constants/theme';
import { locale, t } from '@/i18n';
import { useTheme } from '@/hooks/use-theme';

// Simgedeki renkler: kırmızı otobüs, sarı raylı sistem, mavi deniz, lacivert zemin
export const Brand = {
  red: '#E3141E',
  blue: '#0B5CAD',
  green: '#1E8E3E',
  orange: '#E58A00',
  ferry: '#0F7DB8',
  rail: '#F5B700',
  navy: '#101C3A',
};

// Lacivert başlık bandı üzerindeki ikincil metin
export const HERO_DIM = 'rgba(255,255,255,0.68)';

/** display: başlık, plaka ve rakamlarda kullanılan tabela yazı tipi. */
export function T({
  style,
  dim,
  bold,
  display,
  size,
  color,
  ...p
}: TextProps & { dim?: boolean; bold?: boolean; display?: boolean; size?: number; color?: string }) {
  const c = useTheme();
  return (
    <Text
      {...p}
      style={[
        { color: color ?? (dim ? c.textSecondary : c.text), fontSize: size ?? 15 },
        display ? { fontFamily: bold ? Display.bold : Display.semi } : bold && { fontWeight: '700' },
        style,
      ]}
    />
  );
}

export function Card({ style, ...p }: ViewProps) {
  const c = useTheme();
  return <View {...p} style={[styles.card, { backgroundColor: c.surface }, style]} />;
}

/** Sekme ekranlarının üstündeki lacivert başlık bandı. Durum çubuğunun altına kadar uzanır. */
export function Hero({ title, subtitle, right, children }: { title?: string; subtitle?: string; right?: ReactNode; children?: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { backgroundColor: c.hero, paddingTop: insets.top + 12 }]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T display bold size={30} color="#fff" accessibilityRole="header">
              {title}
            </T>
            {subtitle ? (
              <T size={13} color={HERO_DIM}>
                {subtitle}
              </T>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Ekrandaki ayrı bir bölüm: başlık, isteğe bağlı açıklama ve içerik. */
export function Section({
  title,
  right,
  hint,
  children,
  first,
}: {
  title: string;
  right?: ReactNode;
  hint?: string;
  children?: ReactNode;
  first?: boolean;
}) {
  return (
    <View style={{ marginTop: first ? 18 : 28 }}>
      <View style={styles.sectionHead}>
        <T display bold size={21} style={{ flex: 1 }} accessibilityRole="header">
          {title}
        </T>
        {right}
      </View>
      {hint ? (
        <T dim size={13} style={styles.sectionHint}>
          {hint}
        </T>
      ) : null}
      <View style={{ marginTop: 10 }}>{children}</View>
    </View>
  );
}

/** Satırları tek bir beyaz yüzeyde, aralarında ince çizgiyle toplar. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <View style={[styles.group, { backgroundColor: c.surface }, style]}>
      {items.map((child, i) => (
        <Fragment key={i}>
          {i > 0 ? <Separator /> : null}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

export function Row({
  onPress,
  left,
  title,
  subtitle,
  right,
  style,
}: {
  onPress?: PressableProps['onPress'];
  left?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.backgroundSelected : 'transparent' }, style]}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof title === 'string' ? (
          <T numberOfLines={2} style={{ fontWeight: '600' }}>
            {title}
          </T>
        ) : (
          title
        )}
        {subtitle ? typeof subtitle === 'string' ? <T dim size={13} numberOfLines={2}>{subtitle}</T> : subtitle : null}
      </View>
      {right}
    </Pressable>
  );
}

/** Favori yıldızı butonlarının ekran okuyucu etiketi. */
export const favA11y = (on: boolean) => ({
  accessibilityRole: 'button' as const,
  accessibilityLabel: on ? t('Favorilerden çıkar') : t('Favorilere ekle'),
  accessibilityState: { selected: on },
});

/** Satır sonundaki "devamı var" oku. */
export function Chevron() {
  const c = useTheme();
  return <Icon name="chevron" size={20} color={c.neutral} />;
}

/** Hat plakası: otobüs tabelasındaki gibi dolu renk üzerine iri hat kodu. */
export function LineBadge({ code, color = Brand.blue, style }: { code: string; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.badge, { backgroundColor: color }, style]} accessible accessibilityLabel={t('{code} hattı', { code })}>
      <Text style={styles.badgeText} numberOfLines={1}>
        {code}
      </Text>
    </View>
  );
}

/** Dolu renkli ikon kutusu: liste satırlarının solunda. */
export function IconTile({ name, color = Brand.blue, size = 40 }: { name: IconName; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.55} color="#fff" filled />
    </View>
  );
}

/** Araç 1 dakika ve altındayken içeriği hafifçe nabız gibi büyütüp küçültür. Hareketi azalt açıksa durur. */
export function Pulse({ active, children }: { active: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (!active || reduce) {
      cancelAnimation(s);
      s.value = withTiming(1, { duration: 150 });
      return;
    }
    const ease = Easing.inOut(Easing.quad);
    s.value = withRepeat(
      withSequence(withTiming(1.12, { duration: 450, easing: ease }), withTiming(1, { duration: 450, easing: ease }), withTiming(1, { duration: 500 })),
      -1,
    );
    return () => cancelAnimation(s);
  }, [active, reduce, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Kalan dakika: iri tabela rakamı. 3 dakika ve altı kırmızı, 1 dakika ve altı nabız atar. */
export function Eta({ minutes, size = 26, live }: { minutes?: number; size?: number; live?: boolean }) {
  const c = useTheme();
  const soon = minutes !== undefined && minutes <= 3;
  const now = minutes !== undefined && minutes <= 0;
  return (
    <View
      style={styles.eta}
      accessible
      accessibilityLabel={minutes === undefined ? t('Varış süresi yok') : now ? t('şimdi geliyor') : t('{n} dakika', { n: minutes })}>
      {live && minutes !== undefined ? <Icon name="live" size={13} color={Brand.green} style={{ alignSelf: 'flex-start', marginTop: 2 }} /> : null}
      <Pulse active={minutes !== undefined && minutes <= 1}>
        <T display bold size={now ? size * 0.7 : size} color={soon ? Brand.red : c.text}>
          {minutes === undefined ? '-' : now ? t('şimdi') : minutes}
        </T>
      </Pulse>
      {minutes !== undefined && !now ? (
        <T size={12} color={soon ? Brand.red : c.textSecondary}>
          {t('dk')}
        </T>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      {typeof children === 'string' ? (
        <T display bold size={19} style={{ flex: 1 }} accessibilityRole="header">
          {children}
        </T>
      ) : (
        children
      )}
      {right}
    </View>
  );
}

/** Seçilebilir etiket. Seçiliyken dolu renk ve onay işareti, değilken beyaz. */
export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress?: () => void; color?: string }) {
  const c = useTheme();
  const tint = color ?? Brand.blue;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.chip,
        active ? { backgroundColor: tint, borderColor: tint } : { backgroundColor: c.surface, borderColor: c.border },
        pressed && { opacity: 0.75 },
      ]}>
      {active ? <Icon name="check" size={15} color="#fff" /> : null}
      <Text style={{ color: active ? '#fff' : c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Button({ title, onPress, color = Brand.red, style, textStyle, disabled }: { title: string; onPress?: () => void; color?: string; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.button, { backgroundColor: color, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      <Text style={[{ color: '#fff', fontWeight: '700', fontSize: 15 }, textStyle]}>{title}</Text>
    </Pressable>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator />
      {label ? <T dim size={13}>{label}</T> : null}
    </View>
  );
}

export function ErrorBox({ error, onRetry }: { error?: Error; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <Card style={{ gap: 12, flexDirection: 'row', alignItems: 'center' }}>
      <Mascot pose="error" size={72} />
      <View style={{ flex: 1, gap: 8, alignItems: 'flex-start' }}>
        <T bold>{t('Veri alınamadı')}</T>
        <T dim size={13}>{error.message}</T>
        {onRetry ? <Button title={t('Tekrar dene')} onPress={onRetry} color={Brand.blue} /> : null}
      </View>
    </Card>
  );
}

export function Empty({ text, mascot }: { text: string; mascot?: MascotPose }) {
  return (
    <View style={styles.center}>
      {mascot ? <Mascot pose={mascot} /> : null}
      <T dim style={{ textAlign: 'center' }}>{text}</T>
    </View>
  );
}

export function Separator() {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 16 }} />;
}

export function Avatar({ name, color, size = 44 }: { name?: string; color?: string; size?: number }) {
  const initials =
    (name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toLocaleUpperCase(locale()))
      .join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? Brand.red, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontFamily: Display.bold, fontSize: size * 0.42 }}>{initials}</Text>
    </View>
  );
}

export function ToggleRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  return <Row title={<T>{title}</T>} subtitle={subtitle} right={<Switch value={value} onValueChange={onChange} accessibilityLabel={title} trackColor={{ true: Brand.red }} thumbColor="#fff" />} />;
}

/** Birkaç seçenekten birini seçtiren satır. */
export function ChoiceRow<V extends string | number>({
  title,
  subtitle,
  value,
  options,
  onChange,
}: {
  title: string;
  subtitle?: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
      <View style={{ gap: 2 }}>
        <T>{title}</T>
        {subtitle ? <T dim size={13}>{subtitle}</T> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Chip key={String(o.value)} label={o.label} active={o.value === value} onPress={() => onChange(o.value)} color={Brand.red} />
        ))}
      </View>
    </View>
  );
}

export function minutesColor(m?: number) {
  if (m === undefined) return Brand.blue;
  if (m <= 3) return Brand.red;
  if (m <= 10) return Brand.orange;
  return Brand.green;
}

export function trafficColor(v: number) {
  if (v < 30) return Brand.green;
  if (v < 55) return Brand.orange;
  return Brand.red;
}

export function timeAgo(d?: Date) {
  if (!d) return '';
  return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16 },
  hero: { paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  group: { marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  sectionHint: { paddingHorizontal: 20, paddingTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13 },
  badge: { minWidth: 50, paddingHorizontal: 8, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontFamily: Display.bold, fontSize: 17, letterSpacing: 0.3 },
  eta: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 3, minWidth: 58 },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1 },
  button: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  center: { padding: 32, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
