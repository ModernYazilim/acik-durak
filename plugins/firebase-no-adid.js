// Firebase Analytics iOS'ta reklam kimliği (IDFA) desteği olmadan derlensin.
// Böylece AdSupport bağlanmaz ve App Tracking Transparency izni gerekmez.
const { withPodfile } = require('expo/config-plugins');

const LINE = '$RNFirebaseAnalyticsWithoutAdIdSupport = true';

module.exports = function withFirebaseNoAdId(config) {
  return withPodfile(config, (c) => {
    if (!c.modResults.contents.includes(LINE)) c.modResults.contents = `${LINE}\n${c.modResults.contents}`;
    return c;
  });
};
