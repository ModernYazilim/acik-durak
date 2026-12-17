// Android'de widget'ı uygulama içinden ana ekrana ekler. Diğer platformlarda ve eski build'lerde sessizce kapalı.
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type Native = {
  isSupported(): boolean;
  installedCount(name: string): number;
  requestPin(name: string): boolean;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('WidgetPin') : null;

export const canPinWidget = () => {
  try {
    return !!native?.isSupported();
  } catch {
    return false;
  }
};

export const widgetCount = (name: string) => {
  try {
    return native?.installedCount(name) ?? 0;
  } catch {
    return 0;
  }
};

export const pinWidget = (name: string) => {
  try {
    return !!native?.requestPin(name);
  } catch {
    return false;
  }
};
