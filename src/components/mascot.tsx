import { Image } from 'react-native';

const poses = {
  hello: require('@/assets/images/mascot/hello.webp'),
  waiting: require('@/assets/images/mascot/waiting.webp'),
  cheer: require('@/assets/images/mascot/cheer.webp'),
  sleep: require('@/assets/images/mascot/sleep.webp'),
  error: require('@/assets/images/mascot/error.webp'),
  search: require('@/assets/images/mascot/search.webp'),
};

export type MascotPose = keyof typeof poses;

/** Uygulamanın otobüs maskotu. Boş ve hata durumlarında gösterilir. */
export function Mascot({ pose, size = 120 }: { pose: MascotPose; size?: number }) {
  return <Image source={poses[pose]} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors accessible={false} />;
}
