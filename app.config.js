// Firebase ayar dosyaları depoda tutulmaz. Mağaza build'inde EAS'taki dosya
// ortam değişkenlerinden (GOOGLE_SERVICES_JSON, GOOGLE_SERVICE_INFO_PLIST) gelir.
// Yerelde proje köküne konursa onlar kullanılır. Dosyalar yoksa uygulama
// Firebase'siz derlenir ve src/lib/firebase.ts hiçbir şey yapmaz.
const fs = require('fs');

const pick = (env, file) => process.env[env] || (fs.existsSync(file) ? file : undefined);

module.exports = ({ config }) => {
  const android = pick('GOOGLE_SERVICES_JSON', './google-services.json');
  const ios = pick('GOOGLE_SERVICE_INFO_PLIST', './GoogleService-Info.plist');
  const plugins = [
    ...config.plugins,
    // Firebase iOS SDK'sı statik framework ister
    [
      'expo-build-properties',
      {
        ios: {
          useFrameworks: 'static',
          forceStaticLinking: ['RNFBApp', 'RNFBAnalytics', 'RNFBCrashlytics', 'RNFBMessaging'],
        },
      },
    ],
    './plugins/firebase-no-adid',
  ];
  if (!android || !ios) return { ...config, plugins };
  return {
    ...config,
    ios: { ...config.ios, googleServicesFile: ios },
    android: { ...config.android, googleServicesFile: android },
    plugins: [
      ...plugins,
      '@react-native-firebase/app',
      '@react-native-firebase/analytics',
      '@react-native-firebase/crashlytics',
      '@react-native-firebase/messaging',
    ],
  };
};
