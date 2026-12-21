import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const poses = {
  hello: require('@/assets/images/mascot/hello.webp'),
  waiting: require('@/assets/images/mascot/waiting.webp'),
  cheer: require('@/assets/images/mascot/cheer.webp'),
  sleep: require('@/assets/images/mascot/sleep.webp'),
  error: require('@/assets/images/mascot/error.webp'),
  search: require('@/assets/images/mascot/search.webp'),
};

export type MascotPose = keyof typeof poses;

const ease = Easing.inOut(Easing.sin);

/** Her poz kendine göre hareket eder: el sallar, bekler, zıplar, uyur, şaşırır, arar. */
function start(pose: MascotPose, t: SharedValue<number>, pop: SharedValue<number>) {
  pop.value = 0.6;
  pop.value = withSpring(1, { damping: 9, stiffness: 160 });
  const loop = (ms: number) => withRepeat(withTiming(1, { duration: ms, easing: ease }), -1, true);
  t.value = 0;
  switch (pose) {
    case 'cheer':
      t.value = withRepeat(withSequence(withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 500 })), -1);
      break;
    case 'error':
      t.value = withRepeat(withSequence(withTiming(1, { duration: 90 }), withTiming(-1, { duration: 140 }), withTiming(0.6, { duration: 120 }), withTiming(0, { duration: 100 }), withDelay(1800, withTiming(0, { duration: 1 }))), -1);
      break;
    case 'sleep':
      t.value = loop(1800);
      break;
    case 'search':
      t.value = loop(1100);
      break;
    case 'waiting':
      t.value = loop(900);
      break;
    default:
      t.value = loop(700);
  }
}

/** Uygulamanın otobüs maskotu. Boş ve hata durumlarında gösterilir, hareketi azalt ayarında durur. */
export function Mascot({ pose, size = 120 }: { pose: MascotPose; size?: number }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    start(pose, t, pop);
    return () => {
      cancelAnimation(t);
      cancelAnimation(pop);
    };
  }, [pose, reduce, t, pop]);

  const body = useAnimatedStyle(() => {
    const v = t.value;
    const s = pop.value;
    switch (pose) {
      case 'cheer':
        return { transform: [{ translateY: -size * 0.12 * v }, { scaleX: s * (1 + 0.04 * v) }, { scaleY: s * (1 - 0.03 * v) }] };
      case 'error':
        return { transform: [{ translateX: size * 0.04 * v }, { rotate: `${3 * v}deg` }, { scale: s }] };
      case 'sleep':
        return { transform: [{ translateY: size * 0.015 * v }, { scaleY: s * (1 + 0.025 * v) }, { scaleX: s }] };
      case 'search':
        return { transform: [{ translateX: size * 0.05 * (v * 2 - 1) }, { rotate: `${2.5 * (v * 2 - 1)}deg` }, { scale: s }] };
      case 'waiting':
        return { transform: [{ rotate: `${2 * (v * 2 - 1)}deg` }, { translateY: -size * 0.01 * v }, { scale: s }] };
      default:
        return { transform: [{ translateY: -size * 0.04 * v }, { rotate: `${-2 + 3 * v}deg` }, { scale: s }] };
    }
  });

  // Gölge zıplarken küçülür, otobüs yere basıyormuş gibi durur
  const shadow = useAnimatedStyle(() => {
    const up = pose === 'cheer' ? t.value : pose === 'hello' ? t.value * 0.3 : 0;
    return { opacity: 0.18 - 0.08 * up, transform: [{ scaleX: 1 - 0.25 * up }] };
  });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }} accessible={false}>
      <Animated.View style={[{ position: 'absolute', bottom: size * 0.11, width: size * 0.6, height: size * 0.05, borderRadius: size, backgroundColor: '#000' }, shadow]} />
      <Animated.Image source={poses[pose]} style={[{ width: size, height: size }, body]} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}
