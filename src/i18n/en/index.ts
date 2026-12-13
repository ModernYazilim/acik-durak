// İngilizce sözlük. Anahtar koddaki Türkçe metindir. Ekran gruplarına göre ayrı dosyalarda tutulur.
import api from './api';
import common from './common';
import home from './home';
import rail from './rail';
import settings from './settings';
import transit from './transit';

const en: Record<string, string> = { ...api, ...rail, ...transit, ...settings, ...home, ...common };

export default en;
