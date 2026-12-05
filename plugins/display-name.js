// Telefonda görünen uygulama adı. app.json'daki "name" ASCII tutulur, çünkü iOS'ta Xcode
// proje ve target adı ondan üretiliyor ve Türkçe karakterler EAS build'inde farklı
// dönüştürülüp target bulunamıyor. Görünen ad burada Türkçe karakterleriyle verilir.
const { withInfoPlist, withStringsXml, AndroidConfig } = require('expo/config-plugins');

module.exports = function withDisplayName(config, name) {
  config = withInfoPlist(config, (c) => {
    c.modResults.CFBundleDisplayName = name;
    return c;
  });
  return withStringsXml(config, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: 'app_name', value: name })],
      c.modResults,
    );
    return c;
  });
};
