// Firebase Messaging kendi manifest'inde varsayılan bildirim rengini beyaz olarak tanımlıyor,
// expo-notifications da aynı ayarı uygulamanın rengiyle yazıyor. İkisi çakışınca Android derlemesi
// "Manifest merger failed" ile duruyor. Uygulamadaki değer geçerli olsun diye tools:replace eklenir.
const { withAndroidManifest } = require('expo/config-plugins');

const NAME = 'com.google.firebase.messaging.default_notification_color';

module.exports = function withNotificationColor(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = { ...manifest.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
    const app = manifest.application?.[0];
    const item = app?.['meta-data']?.find((m) => m.$['android:name'] === NAME);
    if (item) item.$['tools:replace'] = 'android:resource';
    return cfg;
  });
};
