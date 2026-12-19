export type LocaleTier = 1 | 2 | 3 | 4;
export type TextDirection = 'ltr' | 'rtl';
export type ScriptFamily =
  | 'latin'
  | 'cjk'
  | 'arabic'
  | 'hebrew'
  | 'cyrillic'
  | 'greek'
  | 'thai'
  | 'devanagari'
  | 'bengali'
  | 'tamil'
  | 'telugu'
  | 'gujarati'
  | 'kannada'
  | 'malayalam'
  | 'gurmukhi'
  | 'odia'
  | 'khmer'
  | 'myanmar'
  | 'lao'
  | 'georgian'
  | 'armenian'
  | 'ethiopic';

export type LocaleDefaults = {
  measurement: 'metric' | 'imperial';
  paper: 'A4' | 'Letter';
  csvDelimiter: ',' | ';';
};

export type LocaleDefinitionBase = {
  /** Lowercase filesystem & URL key (e.g. 'en', 'es-419', 'pt-br', 'zh-hans', 'sr-latn'). */
  id: string;
  /** Canonical BCP 47 tag for <html lang>, hreflang, Schema.org inLanguage, and Intl APIs. */
  code: string;
  /** URL path segment under /webapps (empty string for default English). */
  urlPrefix: string;
  /** Native endonym displayed in the language switcher. */
  nativeName: string;
  /** English display name for tooling, reports, and accessibility fallbacks. */
  englishName: string;
  tier: LocaleTier;
  dir: TextDirection;
  /** True for all 50 official Google AdSense languages (51 locales across Tiers 1-3); false for all 35 Tier 4 locales. */
  adsense: boolean;
  ogLocale: string;
  script: ScriptFamily;
  /** True for scripts without spaces between words (enables substring search matching). */
  noWordSpaces?: boolean;
  defaults: LocaleDefaults;
};

type RawLocale = Omit<LocaleDefinitionBase, 'urlPrefix' | 'dir' | 'adsense' | 'defaults'> & {
  dir?: TextDirection;
  defaults?: Partial<LocaleDefaults>;
};

const defaultLocalePrefs = (overrides?: Partial<LocaleDefaults>): LocaleDefaults => ({
  measurement: overrides?.measurement ?? 'metric',
  paper: overrides?.paper ?? 'A4',
  csvDelimiter: overrides?.csvDelimiter ?? ',',
});

const rawLocales = [
  // =========================================================================
  // TIER 1: Global Revenue & Volume Core (12 AdSense entries / 13 locales)
  // =========================================================================
  {
    id: 'en',
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    tier: 1,
    ogLocale: 'en_US',
    script: 'latin',
    defaults: { measurement: 'metric', paper: 'Letter', csvDelimiter: ',' },
  },
  {
    id: 'es-419',
    code: 'es-419',
    nativeName: 'Español (Latinoamérica)',
    englishName: 'Spanish (Latin America)',
    tier: 1,
    ogLocale: 'es_419',
    script: 'latin',
    defaults: { paper: 'Letter', csvDelimiter: ',' },
  },
  {
    id: 'es-es',
    code: 'es-ES',
    nativeName: 'Español (España)',
    englishName: 'Spanish (Spain)',
    tier: 1,
    ogLocale: 'es_ES',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'de',
    code: 'de',
    nativeName: 'Deutsch',
    englishName: 'German',
    tier: 1,
    ogLocale: 'de_DE',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ja',
    code: 'ja',
    nativeName: '日本語',
    englishName: 'Japanese',
    tier: 1,
    ogLocale: 'ja_JP',
    script: 'cjk',
    noWordSpaces: true,
  },
  {
    id: 'fr',
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    tier: 1,
    ogLocale: 'fr_FR',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'pt-br',
    code: 'pt-BR',
    nativeName: 'Português (Brasil)',
    englishName: 'Portuguese (Brazil)',
    tier: 1,
    ogLocale: 'pt_BR',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'pt-pt',
    code: 'pt-PT',
    nativeName: 'Português (Portugal)',
    englishName: 'Portuguese (Portugal)',
    tier: 1,
    ogLocale: 'pt_PT',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'it',
    code: 'it',
    nativeName: 'Italiano',
    englishName: 'Italian',
    tier: 1,
    ogLocale: 'it_IT',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'nl',
    code: 'nl',
    nativeName: 'Nederlands',
    englishName: 'Dutch',
    tier: 1,
    ogLocale: 'nl_NL',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ko',
    code: 'ko',
    nativeName: '한국어',
    englishName: 'Korean',
    tier: 1,
    ogLocale: 'ko_KR',
    script: 'cjk',
  },
  {
    id: 'zh-hans',
    code: 'zh-Hans',
    nativeName: '简体中文',
    englishName: 'Chinese (Simplified)',
    tier: 1,
    ogLocale: 'zh_CN',
    script: 'cjk',
    noWordSpaces: true,
  },
  {
    id: 'zh-hant',
    code: 'zh-Hant',
    nativeName: '繁體中文',
    englishName: 'Chinese (Traditional)',
    tier: 1,
    ogLocale: 'zh_TW',
    script: 'cjk',
    noWordSpaces: true,
  },

  // =========================================================================
  // TIER 2: High-RPM, Low-Competition Goldmines (12 AdSense entries)
  // =========================================================================
  {
    id: 'sv',
    code: 'sv',
    nativeName: 'Svenska',
    englishName: 'Swedish',
    tier: 2,
    ogLocale: 'sv_SE',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'nb',
    code: 'nb',
    nativeName: 'Norsk bokmål',
    englishName: 'Norwegian (Bokmål)',
    tier: 2,
    ogLocale: 'nb_NO',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'da',
    code: 'da',
    nativeName: 'Dansk',
    englishName: 'Danish',
    tier: 2,
    ogLocale: 'da_DK',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'fi',
    code: 'fi',
    nativeName: 'Suomi',
    englishName: 'Finnish',
    tier: 2,
    ogLocale: 'fi_FI',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'pl',
    code: 'pl',
    nativeName: 'Polski',
    englishName: 'Polish',
    tier: 2,
    ogLocale: 'pl_PL',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'cs',
    code: 'cs',
    nativeName: 'Čeština',
    englishName: 'Czech',
    tier: 2,
    ogLocale: 'cs_CZ',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'he',
    code: 'he',
    nativeName: 'עברית',
    englishName: 'Hebrew',
    tier: 2,
    dir: 'rtl',
    ogLocale: 'he_IL',
    script: 'hebrew',
  },
  {
    id: 'el',
    code: 'el',
    nativeName: 'Ελληνικά',
    englishName: 'Greek',
    tier: 2,
    ogLocale: 'el_GR',
    script: 'greek',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'hu',
    code: 'hu',
    nativeName: 'Magyar',
    englishName: 'Hungarian',
    tier: 2,
    ogLocale: 'hu_HU',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ro',
    code: 'ro',
    nativeName: 'Română',
    englishName: 'Romanian',
    tier: 2,
    ogLocale: 'ro_RO',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'sk',
    code: 'sk',
    nativeName: 'Slovenčina',
    englishName: 'Slovak',
    tier: 2,
    ogLocale: 'sk_SK',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ca',
    code: 'ca',
    nativeName: 'Català',
    englishName: 'Catalan',
    tier: 2,
    ogLocale: 'ca_ES',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },

  // =========================================================================
  // TIER 3: Supply-Demand Arbitrage & High Volume (26 AdSense entries)
  // =========================================================================
  {
    id: 'ar',
    code: 'ar',
    nativeName: 'العربية',
    englishName: 'Arabic',
    tier: 3,
    dir: 'rtl',
    ogLocale: 'ar_AR',
    script: 'arabic',
  },
  {
    id: 'id',
    code: 'id',
    nativeName: 'Bahasa Indonesia',
    englishName: 'Indonesian',
    tier: 3,
    ogLocale: 'id_ID',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'vi',
    code: 'vi',
    nativeName: 'Tiếng Việt',
    englishName: 'Vietnamese',
    tier: 3,
    ogLocale: 'vi_VN',
    script: 'latin',
    defaults: { csvDelimiter: ',' },
  },
  {
    id: 'tr',
    code: 'tr',
    nativeName: 'Türkçe',
    englishName: 'Turkish',
    tier: 3,
    ogLocale: 'tr_TR',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'th',
    code: 'th',
    nativeName: 'ไทย',
    englishName: 'Thai',
    tier: 3,
    ogLocale: 'th_TH',
    script: 'thai',
    noWordSpaces: true,
  },
  {
    id: 'ru',
    code: 'ru',
    nativeName: 'Русский',
    englishName: 'Russian',
    tier: 3,
    ogLocale: 'ru_RU',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'uk',
    code: 'uk',
    nativeName: 'Українська',
    englishName: 'Ukrainian',
    tier: 3,
    ogLocale: 'uk_UA',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'fil',
    code: 'fil',
    nativeName: 'Filipino',
    englishName: 'Filipino / Tagalog',
    tier: 3,
    ogLocale: 'tl_PH',
    script: 'latin',
    defaults: { paper: 'Letter' },
  },
  {
    id: 'ms',
    code: 'ms',
    nativeName: 'Bahasa Melayu',
    englishName: 'Malay',
    tier: 3,
    ogLocale: 'ms_MY',
    script: 'latin',
  },
  {
    id: 'hi',
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    tier: 3,
    ogLocale: 'hi_IN',
    script: 'devanagari',
  },
  {
    id: 'bn',
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali (Bangla)',
    tier: 3,
    ogLocale: 'bn_BD',
    script: 'bengali',
  },
  {
    id: 'ta',
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    tier: 3,
    ogLocale: 'ta_IN',
    script: 'tamil',
  },
  {
    id: 'te',
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    tier: 3,
    ogLocale: 'te_IN',
    script: 'telugu',
  },
  {
    id: 'mr',
    code: 'mr',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    tier: 3,
    ogLocale: 'mr_IN',
    script: 'devanagari',
  },
  {
    id: 'gu',
    code: 'gu',
    nativeName: 'ગુજરાતી',
    englishName: 'Gujarati',
    tier: 3,
    ogLocale: 'gu_IN',
    script: 'gujarati',
  },
  {
    id: 'kn',
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    tier: 3,
    ogLocale: 'kn_IN',
    script: 'kannada',
  },
  {
    id: 'ml',
    code: 'ml',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    tier: 3,
    ogLocale: 'ml_IN',
    script: 'malayalam',
  },
  {
    id: 'pa',
    code: 'pa',
    nativeName: 'ਪੰਜਾਬੀ',
    englishName: 'Punjabi',
    tier: 3,
    ogLocale: 'pa_IN',
    script: 'gurmukhi',
  },
  {
    id: 'ur',
    code: 'ur',
    nativeName: 'اردو',
    englishName: 'Urdu',
    tier: 3,
    dir: 'rtl',
    ogLocale: 'ur_PK',
    script: 'arabic',
  },
  {
    id: 'bg',
    code: 'bg',
    nativeName: 'Български',
    englishName: 'Bulgarian',
    tier: 3,
    ogLocale: 'bg_BG',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'hr',
    code: 'hr',
    nativeName: 'Hrvatski',
    englishName: 'Croatian',
    tier: 3,
    ogLocale: 'hr_HR',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'sr-latn',
    code: 'sr-Latn',
    nativeName: 'Srpski',
    englishName: 'Serbian (Latin)',
    tier: 3,
    ogLocale: 'sr_RS',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'sl',
    code: 'sl',
    nativeName: 'Slovenščina',
    englishName: 'Slovenian',
    tier: 3,
    ogLocale: 'sl_SI',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'lt',
    code: 'lt',
    nativeName: 'Lietuvių',
    englishName: 'Lithuanian',
    tier: 3,
    ogLocale: 'lt_LT',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'lv',
    code: 'lv',
    nativeName: 'Latviešu',
    englishName: 'Latvian',
    tier: 3,
    ogLocale: 'lv_LV',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'et',
    code: 'et',
    nativeName: 'Eesti',
    englishName: 'Estonian',
    tier: 3,
    ogLocale: 'et_EE',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },

  // =========================================================================
  // TIER 4: Zero-Competition Long Tail (35 Non-AdSense Locales)
  // AdSense MUST remain disabled on all Tier 4 routes.
  // =========================================================================
  // Europe (11)
  {
    id: 'is',
    code: 'is',
    nativeName: 'Íslenska',
    englishName: 'Icelandic',
    tier: 4,
    ogLocale: 'is_IS',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'sq',
    code: 'sq',
    nativeName: 'Shqip',
    englishName: 'Albanian',
    tier: 4,
    ogLocale: 'sq_AL',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'bs',
    code: 'bs',
    nativeName: 'Bosanski',
    englishName: 'Bosnian',
    tier: 4,
    ogLocale: 'bs_BA',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'mk',
    code: 'mk',
    nativeName: 'Македонски',
    englishName: 'Macedonian',
    tier: 4,
    ogLocale: 'mk_MK',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'be',
    code: 'be',
    nativeName: 'Беларуская',
    englishName: 'Belarusian',
    tier: 4,
    ogLocale: 'be_BY',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'eu',
    code: 'eu',
    nativeName: 'Euskara',
    englishName: 'Basque',
    tier: 4,
    ogLocale: 'eu_ES',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'gl',
    code: 'gl',
    nativeName: 'Galego',
    englishName: 'Galician',
    tier: 4,
    ogLocale: 'gl_ES',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'cy',
    code: 'cy',
    nativeName: 'Cymraeg',
    englishName: 'Welsh',
    tier: 4,
    ogLocale: 'cy_GB',
    script: 'latin',
  },
  {
    id: 'ga',
    code: 'ga',
    nativeName: 'Gaeilge',
    englishName: 'Irish',
    tier: 4,
    ogLocale: 'ga_IE',
    script: 'latin',
  },
  {
    id: 'mt',
    code: 'mt',
    nativeName: 'Malti',
    englishName: 'Maltese',
    tier: 4,
    ogLocale: 'mt_MT',
    script: 'latin',
  },
  {
    id: 'lb',
    code: 'lb',
    nativeName: 'Lëtzebuergesch',
    englishName: 'Luxembourgish',
    tier: 4,
    ogLocale: 'lb_LU',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },

  // Middle East & Central Asia (9)
  {
    id: 'fa',
    code: 'fa',
    nativeName: 'فارسی',
    englishName: 'Persian / Farsi',
    tier: 4,
    dir: 'rtl',
    ogLocale: 'fa_IR',
    script: 'arabic',
  },
  {
    id: 'kk',
    code: 'kk',
    nativeName: 'Қазақша',
    englishName: 'Kazakh',
    tier: 4,
    ogLocale: 'kk_KZ',
    script: 'cyrillic',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'uz',
    code: 'uz',
    nativeName: 'Oʻzbekcha',
    englishName: 'Uzbek',
    tier: 4,
    ogLocale: 'uz_UZ',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'az',
    code: 'az',
    nativeName: 'Azərbaycan dili',
    englishName: 'Azerbaijani',
    tier: 4,
    ogLocale: 'az_AZ',
    script: 'latin',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ka',
    code: 'ka',
    nativeName: 'ქართული',
    englishName: 'Georgian',
    tier: 4,
    ogLocale: 'ka_GE',
    script: 'georgian',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'hy',
    code: 'hy',
    nativeName: 'Հայերեն',
    englishName: 'Armenian',
    tier: 4,
    ogLocale: 'hy_AM',
    script: 'armenian',
    defaults: { csvDelimiter: ';' },
  },
  {
    id: 'ku',
    code: 'ku',
    nativeName: 'Kurdî',
    englishName: 'Kurdish',
    tier: 4,
    ogLocale: 'ku_TR',
    script: 'latin',
  },
  {
    id: 'ps',
    code: 'ps',
    nativeName: 'پښتو',
    englishName: 'Pashto',
    tier: 4,
    dir: 'rtl',
    ogLocale: 'ps_AF',
    script: 'arabic',
  },
  {
    id: 'mn',
    code: 'mn',
    nativeName: 'Монгол',
    englishName: 'Mongolian',
    tier: 4,
    ogLocale: 'mn_MN',
    script: 'cyrillic',
  },

  // South & Southeast Asia (8)
  {
    id: 'ne',
    code: 'ne',
    nativeName: 'नेपाली',
    englishName: 'Nepali',
    tier: 4,
    ogLocale: 'ne_NP',
    script: 'devanagari',
  },
  {
    id: 'si',
    code: 'si',
    nativeName: 'සිංහල',
    englishName: 'Sinhala',
    tier: 4,
    ogLocale: 'si_LK',
    script: 'latin',
  },
  {
    id: 'km',
    code: 'km',
    nativeName: 'ខ្មែរ',
    englishName: 'Khmer',
    tier: 4,
    ogLocale: 'km_KH',
    script: 'khmer',
    noWordSpaces: true,
  },
  {
    id: 'my',
    code: 'my',
    nativeName: 'မြန်မာ',
    englishName: 'Burmese',
    tier: 4,
    ogLocale: 'my_MM',
    script: 'myanmar',
    noWordSpaces: true,
  },
  {
    id: 'lo',
    code: 'lo',
    nativeName: 'ລາວ',
    englishName: 'Lao',
    tier: 4,
    ogLocale: 'lo_LA',
    script: 'lao',
    noWordSpaces: true,
  },
  {
    id: 'or',
    code: 'or',
    nativeName: 'ଓଡ଼ିଆ',
    englishName: 'Odia',
    tier: 4,
    ogLocale: 'or_IN',
    script: 'odia',
  },
  {
    id: 'jv',
    code: 'jv',
    nativeName: 'Basa Jawa',
    englishName: 'Javanese',
    tier: 4,
    ogLocale: 'jv_ID',
    script: 'latin',
  },
  {
    id: 'ceb',
    code: 'ceb',
    nativeName: 'Cebuano',
    englishName: 'Cebuano',
    tier: 4,
    ogLocale: 'ceb_PH',
    script: 'latin',
  },

  // Africa (7)
  {
    id: 'sw',
    code: 'sw',
    nativeName: 'Kiswahili',
    englishName: 'Swahili',
    tier: 4,
    ogLocale: 'sw_KE',
    script: 'latin',
  },
  {
    id: 'am',
    code: 'am',
    nativeName: 'አማርኛ',
    englishName: 'Amharic',
    tier: 4,
    ogLocale: 'am_ET',
    script: 'ethiopic',
  },
  {
    id: 'af',
    code: 'af',
    nativeName: 'Afrikaans',
    englishName: 'Afrikaans',
    tier: 4,
    ogLocale: 'af_ZA',
    script: 'latin',
  },
  {
    id: 'ha',
    code: 'ha',
    nativeName: 'Hausa',
    englishName: 'Hausa',
    tier: 4,
    ogLocale: 'ha_NG',
    script: 'latin',
  },
  {
    id: 'yo',
    code: 'yo',
    nativeName: 'Yorùbá',
    englishName: 'Yoruba',
    tier: 4,
    ogLocale: 'yo_NG',
    script: 'latin',
  },
  {
    id: 'ig',
    code: 'ig',
    nativeName: 'Igbo',
    englishName: 'Igbo',
    tier: 4,
    ogLocale: 'ig_NG',
    script: 'latin',
  },
  {
    id: 'zu',
    code: 'zu',
    nativeName: 'isiZulu',
    englishName: 'Zulu',
    tier: 4,
    ogLocale: 'zu_ZA',
    script: 'latin',
  },
] as const satisfies readonly RawLocale[];

export type LocaleId = (typeof rawLocales)[number]['id'];

export type LocaleDefinition = Omit<LocaleDefinitionBase, 'id'> & { id: LocaleId };

export const defaultLocale: LocaleId = 'en';

export const locales: readonly LocaleDefinition[] = rawLocales.map((entry) => ({
  ...entry,
  urlPrefix: entry.id === defaultLocale ? '' : entry.id,
  dir: 'dir' in entry && entry.dir ? entry.dir : 'ltr',
  adsense: entry.tier <= 3,
  defaults: defaultLocalePrefs('defaults' in entry ? entry.defaults : undefined),
}));

export const localeIds = locales.map((l) => l.id) as readonly LocaleId[];

export const localeMap: ReadonlyMap<string, LocaleDefinition> = new Map(
  locales.map((l) => [l.id, l]),
);

export const rtlLocaleIds: readonly LocaleId[] = locales
  .filter((l) => l.dir === 'rtl')
  .map((l) => l.id);

export const adsenseLocaleIds: readonly LocaleId[] = locales
  .filter((l) => l.adsense)
  .map((l) => l.id);

export const tier4LocaleIds: readonly LocaleId[] = locales
  .filter((l) => !l.adsense)
  .map((l) => l.id);

export function isLocaleId(value: string): value is LocaleId {
  return localeMap.has(value);
}

export function getLocale(id: LocaleId): LocaleDefinition {
  const found = localeMap.get(id);
  if (!found) throw new Error('Unknown locale: ' + id);
  return found;
}

export function isAdsenseEligible(id: LocaleId): boolean {
  return getLocale(id).adsense;
}

export function isRtlLocale(id: LocaleId): boolean {
  return getLocale(id).dir === 'rtl';
}
