export type ContinentId =
  | 'africa'
  | 'asia'
  | 'europe'
  | 'north-america'
  | 'south-america'
  | 'oceania';

export type RegionFilter = 'all' | 'europe' | 'asia' | 'africa' | 'americas' | 'oceania';

export type DifficultyFilter = 'core40' | 'full96';

export type RoundLength = 10 | 20 | 'all';

export type QuizMode = 'country-to-capital' | 'capital-to-country' | 'blind-map';

export type AppTab = QuizMode | 'study-atlas';

export type AnswerFormat = 'choice' | 'type';

export type AnswerKind = 'capital' | 'country';

export type CountryEntry = {
  code: string;
  nameEn: string;
  nameVi: string;
  capitalEn: string;
  capitalVi: string;
  altCountries: readonly string[];
  altCapitals: readonly string[];
  continent: ContinentId;
  subregion: string;
  currency: string;
  core: boolean;
  lat: number;
  lon: number;
};

export type QuizQuestion = {
  id: string;
  country: CountryEntry;
  answerKind: AnswerKind;
  options: readonly CountryEntry[];
};

export type AnswerCheckResult = {
  correct: boolean;
  exact: boolean;
  empty: boolean;
  matchedText: string;
  distance: number;
  threshold: number;
};

export type HintInfo = {
  firstLetter: string;
  letterCount: number;
  continent: ContinentId;
  currency: string;
  coordinates: string;
};

export type DatasetStats = {
  total: number;
  core: number;
  byContinent: Record<ContinentId, number>;
};

export const CONTINENT_IDS: readonly ContinentId[] = [
  'africa',
  'asia',
  'europe',
  'north-america',
  'south-america',
  'oceania',
];

export const REGION_FILTERS: readonly RegionFilter[] = [
  'all',
  'europe',
  'asia',
  'africa',
  'americas',
  'oceania',
];

export const ROUND_LENGTHS: readonly RoundLength[] = [10, 20, 'all'];

export const COUNTRIES: readonly CountryEntry[] = [
  // Europe (24 — 12 core)
  {
    code: 'FR',
    nameEn: 'France',
    nameVi: 'Pháp',
    capitalEn: 'Paris',
    capitalVi: 'Paris',
    altCountries: ['French Republic'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'EUR',
    core: true,
    lat: 48.86,
    lon: 2.35,
  },
  {
    code: 'DE',
    nameEn: 'Germany',
    nameVi: 'Đức',
    capitalEn: 'Berlin',
    capitalVi: 'Berlin',
    altCountries: ['Deutschland'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'EUR',
    core: true,
    lat: 52.52,
    lon: 13.4,
  },
  {
    code: 'GB',
    nameEn: 'United Kingdom',
    nameVi: 'Vương quốc Anh',
    capitalEn: 'London',
    capitalVi: 'Luân Đôn',
    altCountries: ['UK', 'Britain', 'Great Britain', 'Anh'],
    altCapitals: ['Luan Don'],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'GBP',
    core: true,
    lat: 51.51,
    lon: -0.13,
  },
  {
    code: 'IT',
    nameEn: 'Italy',
    nameVi: 'Ý',
    capitalEn: 'Rome',
    capitalVi: 'Roma',
    altCountries: ['Italia'],
    altCapitals: ['Roma', 'Rome'],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'EUR',
    core: true,
    lat: 41.9,
    lon: 12.5,
  },
  {
    code: 'ES',
    nameEn: 'Spain',
    nameVi: 'Tây Ban Nha',
    capitalEn: 'Madrid',
    capitalVi: 'Madrid',
    altCountries: ['Espana'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'EUR',
    core: true,
    lat: 40.42,
    lon: -3.7,
  },
  {
    code: 'PT',
    nameEn: 'Portugal',
    nameVi: 'Bồ Đào Nha',
    capitalEn: 'Lisbon',
    capitalVi: 'Lisboa',
    altCountries: [],
    altCapitals: ['Lisboa', 'Lisbon'],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'EUR',
    core: true,
    lat: 38.72,
    lon: -9.14,
  },
  {
    code: 'NL',
    nameEn: 'Netherlands',
    nameVi: 'Hà Lan',
    capitalEn: 'Amsterdam',
    capitalVi: 'Amsterdam',
    altCountries: ['Holland', 'The Netherlands'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'EUR',
    core: true,
    lat: 52.37,
    lon: 4.9,
  },
  {
    code: 'BE',
    nameEn: 'Belgium',
    nameVi: 'Bỉ',
    capitalEn: 'Brussels',
    capitalVi: 'Bruxelles',
    altCountries: [],
    altCapitals: ['Bruxelles', 'Brussel'],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'EUR',
    core: false,
    lat: 50.85,
    lon: 4.35,
  },
  {
    code: 'CH',
    nameEn: 'Switzerland',
    nameVi: 'Thụy Sĩ',
    capitalEn: 'Bern',
    capitalVi: 'Bern',
    altCountries: ['Thuy Si', 'Thuy Sy'],
    altCapitals: ['Berne'],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'CHF',
    core: true,
    lat: 46.95,
    lon: 7.45,
  },
  {
    code: 'AT',
    nameEn: 'Austria',
    nameVi: 'Áo',
    capitalEn: 'Vienna',
    capitalVi: 'Viên',
    altCountries: ['Osterreich'],
    altCapitals: ['Wien', 'Vienna', 'Vien'],
    continent: 'europe',
    subregion: 'Western Europe',
    currency: 'EUR',
    core: true,
    lat: 48.21,
    lon: 16.37,
  },
  {
    code: 'PL',
    nameEn: 'Poland',
    nameVi: 'Ba Lan',
    capitalEn: 'Warsaw',
    capitalVi: 'Warszawa',
    altCountries: ['Polska'],
    altCapitals: ['Warszawa', 'Vacsava'],
    continent: 'europe',
    subregion: 'Eastern Europe',
    currency: 'PLN',
    core: true,
    lat: 52.23,
    lon: 21.01,
  },
  {
    code: 'SE',
    nameEn: 'Sweden',
    nameVi: 'Thụy Điển',
    capitalEn: 'Stockholm',
    capitalVi: 'Stockholm',
    altCountries: ['Sverige'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'SEK',
    core: true,
    lat: 59.33,
    lon: 18.07,
  },
  {
    code: 'NO',
    nameEn: 'Norway',
    nameVi: 'Na Uy',
    capitalEn: 'Oslo',
    capitalVi: 'Oslo',
    altCountries: ['Norge'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'NOK',
    core: false,
    lat: 59.91,
    lon: 10.75,
  },
  {
    code: 'DK',
    nameEn: 'Denmark',
    nameVi: 'Đan Mạch',
    capitalEn: 'Copenhagen',
    capitalVi: 'Copenhagen',
    altCountries: ['Danmark'],
    altCapitals: ['Kobenhavn', 'Kopenhagen'],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'DKK',
    core: false,
    lat: 55.68,
    lon: 12.57,
  },
  {
    code: 'FI',
    nameEn: 'Finland',
    nameVi: 'Phần Lan',
    capitalEn: 'Helsinki',
    capitalVi: 'Helsinki',
    altCountries: ['Suomi'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'EUR',
    core: false,
    lat: 60.17,
    lon: 24.94,
  },
  {
    code: 'IE',
    nameEn: 'Ireland',
    nameVi: 'Ireland',
    capitalEn: 'Dublin',
    capitalVi: 'Dublin',
    altCountries: ['Republic of Ireland', 'Eire', 'Ai Len'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'EUR',
    core: false,
    lat: 53.35,
    lon: -6.26,
  },
  {
    code: 'GR',
    nameEn: 'Greece',
    nameVi: 'Hy Lạp',
    capitalEn: 'Athens',
    capitalVi: 'Athens',
    altCountries: ['Hellas'],
    altCapitals: ['Athina', 'Aten'],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'EUR',
    core: true,
    lat: 37.98,
    lon: 23.73,
  },
  {
    code: 'CZ',
    nameEn: 'Czechia',
    nameVi: 'Cộng hòa Séc',
    capitalEn: 'Prague',
    capitalVi: 'Praha',
    altCountries: ['Czech Republic', 'Sec', 'Cong hoa Sec'],
    altCapitals: ['Praha'],
    continent: 'europe',
    subregion: 'Eastern Europe',
    currency: 'CZK',
    core: false,
    lat: 50.08,
    lon: 14.44,
  },
  {
    code: 'HU',
    nameEn: 'Hungary',
    nameVi: 'Hungary',
    capitalEn: 'Budapest',
    capitalVi: 'Budapest',
    altCountries: [],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Eastern Europe',
    currency: 'HUF',
    core: false,
    lat: 47.5,
    lon: 19.04,
  },
  {
    code: 'RO',
    nameEn: 'Romania',
    nameVi: 'Romania',
    capitalEn: 'Bucharest',
    capitalVi: 'Bucharest',
    altCountries: ['Rumani'],
    altCapitals: ['Bucuresti'],
    continent: 'europe',
    subregion: 'Eastern Europe',
    currency: 'RON',
    core: false,
    lat: 44.43,
    lon: 26.1,
  },
  {
    code: 'UA',
    nameEn: 'Ukraine',
    nameVi: 'Ukraine',
    capitalEn: 'Kyiv',
    capitalVi: 'Kyiv',
    altCountries: ['Ukraina'],
    altCapitals: ['Kiev'],
    continent: 'europe',
    subregion: 'Eastern Europe',
    currency: 'UAH',
    core: false,
    lat: 50.45,
    lon: 30.52,
  },
  {
    code: 'IS',
    nameEn: 'Iceland',
    nameVi: 'Iceland',
    capitalEn: 'Reykjavik',
    capitalVi: 'Reykjavik',
    altCountries: ['Island'],
    altCapitals: ['Reykjavík'],
    continent: 'europe',
    subregion: 'Northern Europe',
    currency: 'ISK',
    core: false,
    lat: 64.15,
    lon: -21.94,
  },
  {
    code: 'HR',
    nameEn: 'Croatia',
    nameVi: 'Croatia',
    capitalEn: 'Zagreb',
    capitalVi: 'Zagreb',
    altCountries: ['Hrvatska'],
    altCapitals: [],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'EUR',
    core: false,
    lat: 45.81,
    lon: 15.98,
  },
  {
    code: 'RS',
    nameEn: 'Serbia',
    nameVi: 'Serbia',
    capitalEn: 'Belgrade',
    capitalVi: 'Belgrade',
    altCountries: [],
    altCapitals: ['Beograd'],
    continent: 'europe',
    subregion: 'Southern Europe',
    currency: 'RSD',
    core: false,
    lat: 44.79,
    lon: 20.45,
  },

  // Asia (24 — 12 core)
  {
    code: 'JP',
    nameEn: 'Japan',
    nameVi: 'Nhật Bản',
    capitalEn: 'Tokyo',
    capitalVi: 'Tokyo',
    altCountries: ['Nippon', 'Nhat Ban'],
    altCapitals: ['Tokio'],
    continent: 'asia',
    subregion: 'East Asia',
    currency: 'JPY',
    core: true,
    lat: 35.68,
    lon: 139.65,
  },
  {
    code: 'KR',
    nameEn: 'South Korea',
    nameVi: 'Hàn Quốc',
    capitalEn: 'Seoul',
    capitalVi: 'Seoul',
    altCountries: ['Korea', 'Republic of Korea', 'Han Quoc'],
    altCapitals: ['Sơ-un', 'So-un'],
    continent: 'asia',
    subregion: 'East Asia',
    currency: 'KRW',
    core: true,
    lat: 37.57,
    lon: 126.98,
  },
  {
    code: 'CN',
    nameEn: 'China',
    nameVi: 'Trung Quốc',
    capitalEn: 'Beijing',
    capitalVi: 'Bắc Kinh',
    altCountries: ['PRC', 'Trung Quoc'],
    altCapitals: ['Peking', 'Bac Kinh'],
    continent: 'asia',
    subregion: 'East Asia',
    currency: 'CNY',
    core: true,
    lat: 39.9,
    lon: 116.41,
  },
  {
    code: 'VN',
    nameEn: 'Vietnam',
    nameVi: 'Việt Nam',
    capitalEn: 'Hanoi',
    capitalVi: 'Hà Nội',
    altCountries: ['Viet Nam'],
    altCapitals: ['Ha Noi'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'VND',
    core: true,
    lat: 21.03,
    lon: 105.85,
  },
  {
    code: 'TH',
    nameEn: 'Thailand',
    nameVi: 'Thái Lan',
    capitalEn: 'Bangkok',
    capitalVi: 'Bangkok',
    altCountries: ['Thai Lan'],
    altCapitals: ['Bang Coc', 'Krung Thep'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'THB',
    core: true,
    lat: 13.76,
    lon: 100.5,
  },
  {
    code: 'ID',
    nameEn: 'Indonesia',
    nameVi: 'Indonesia',
    capitalEn: 'Jakarta',
    capitalVi: 'Jakarta',
    altCountries: [],
    altCapitals: ['Djakarta'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'IDR',
    core: true,
    lat: -6.21,
    lon: 106.85,
  },
  {
    code: 'MY',
    nameEn: 'Malaysia',
    nameVi: 'Malaysia',
    capitalEn: 'Kuala Lumpur',
    capitalVi: 'Kuala Lumpur',
    altCountries: [],
    altCapitals: ['KL'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'MYR',
    core: true,
    lat: 3.14,
    lon: 101.69,
  },
  {
    code: 'SG',
    nameEn: 'Singapore',
    nameVi: 'Singapore',
    capitalEn: 'Singapore',
    capitalVi: 'Singapore',
    altCountries: [],
    altCapitals: ['Singapore City'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'SGD',
    core: true,
    lat: 1.35,
    lon: 103.82,
  },
  {
    code: 'PH',
    nameEn: 'Philippines',
    nameVi: 'Philippines',
    capitalEn: 'Manila',
    capitalVi: 'Manila',
    altCountries: ['The Philippines'],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'PHP',
    core: false,
    lat: 14.6,
    lon: 120.98,
  },
  {
    code: 'KH',
    nameEn: 'Cambodia',
    nameVi: 'Campuchia',
    capitalEn: 'Phnom Penh',
    capitalVi: 'Phnom Penh',
    altCountries: [],
    altCapitals: ['Phnompenh'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'KHR',
    core: false,
    lat: 11.56,
    lon: 104.92,
  },
  {
    code: 'LA',
    nameEn: 'Laos',
    nameVi: 'Lào',
    capitalEn: 'Vientiane',
    capitalVi: 'Viêng Chăn',
    altCountries: ['Lao'],
    altCapitals: ['Vieng Chan'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'LAK',
    core: false,
    lat: 17.97,
    lon: 102.63,
  },
  {
    code: 'MM',
    nameEn: 'Myanmar',
    nameVi: 'Myanmar',
    capitalEn: 'Naypyidaw',
    capitalVi: 'Naypyidaw',
    altCountries: ['Burma', 'Mien Dien'],
    altCapitals: ['Nay Pyi Taw', 'Naypyitaw'],
    continent: 'asia',
    subregion: 'Southeast Asia',
    currency: 'MMK',
    core: false,
    lat: 19.76,
    lon: 96.07,
  },
  {
    code: 'IN',
    nameEn: 'India',
    nameVi: 'Ấn Độ',
    capitalEn: 'New Delhi',
    capitalVi: 'New Delhi',
    altCountries: ['An Do'],
    altCapitals: ['Delhi', 'Niu De-li'],
    continent: 'asia',
    subregion: 'South Asia',
    currency: 'INR',
    core: true,
    lat: 28.61,
    lon: 77.21,
  },
  {
    code: 'PK',
    nameEn: 'Pakistan',
    nameVi: 'Pakistan',
    capitalEn: 'Islamabad',
    capitalVi: 'Islamabad',
    altCountries: [],
    altCapitals: [],
    continent: 'asia',
    subregion: 'South Asia',
    currency: 'PKR',
    core: false,
    lat: 33.68,
    lon: 73.05,
  },
  {
    code: 'BD',
    nameEn: 'Bangladesh',
    nameVi: 'Bangladesh',
    capitalEn: 'Dhaka',
    capitalVi: 'Dhaka',
    altCountries: [],
    altCapitals: ['Dacca'],
    continent: 'asia',
    subregion: 'South Asia',
    currency: 'BDT',
    core: false,
    lat: 23.81,
    lon: 90.41,
  },
  {
    code: 'LK',
    nameEn: 'Sri Lanka',
    nameVi: 'Sri Lanka',
    capitalEn: 'Sri Jayawardenepura Kotte',
    capitalVi: 'Sri Jayawardenepura Kotte',
    altCountries: [],
    altCapitals: ['Colombo', 'Kotte'],
    continent: 'asia',
    subregion: 'South Asia',
    currency: 'LKR',
    core: false,
    lat: 6.89,
    lon: 79.92,
  },
  {
    code: 'NP',
    nameEn: 'Nepal',
    nameVi: 'Nepal',
    capitalEn: 'Kathmandu',
    capitalVi: 'Kathmandu',
    altCountries: [],
    altCapitals: ['Katmandu'],
    continent: 'asia',
    subregion: 'South Asia',
    currency: 'NPR',
    core: false,
    lat: 27.72,
    lon: 85.32,
  },
  {
    code: 'MN',
    nameEn: 'Mongolia',
    nameVi: 'Mông Cổ',
    capitalEn: 'Ulaanbaatar',
    capitalVi: 'Ulaanbaatar',
    altCountries: ['Mong Co'],
    altCapitals: ['Ulan Bator'],
    continent: 'asia',
    subregion: 'East Asia',
    currency: 'MNT',
    core: false,
    lat: 47.92,
    lon: 106.92,
  },
  {
    code: 'KZ',
    nameEn: 'Kazakhstan',
    nameVi: 'Kazakhstan',
    capitalEn: 'Astana',
    capitalVi: 'Astana',
    altCountries: [],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Central Asia',
    currency: 'KZT',
    core: false,
    lat: 51.17,
    lon: 71.45,
  },
  {
    code: 'TR',
    nameEn: 'Turkey',
    nameVi: 'Thổ Nhĩ Kỳ',
    capitalEn: 'Ankara',
    capitalVi: 'Ankara',
    altCountries: ['Turkiye', 'Tho Nhi Ky'],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Western Asia',
    currency: 'TRY',
    core: true,
    lat: 39.93,
    lon: 32.86,
  },
  {
    code: 'SA',
    nameEn: 'Saudi Arabia',
    nameVi: 'Ả Rập Xê Út',
    capitalEn: 'Riyadh',
    capitalVi: 'Riyadh',
    altCountries: ['A Rap Xe Ut'],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Western Asia',
    currency: 'SAR',
    core: true,
    lat: 24.71,
    lon: 46.68,
  },
  {
    code: 'AE',
    nameEn: 'United Arab Emirates',
    nameVi: 'Các Tiểu vương quốc Ả Rập Thống nhất',
    capitalEn: 'Abu Dhabi',
    capitalVi: 'Abu Dhabi',
    altCountries: ['UAE', 'Emirates'],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Western Asia',
    currency: 'AED',
    core: true,
    lat: 24.45,
    lon: 54.38,
  },
  {
    code: 'JO',
    nameEn: 'Jordan',
    nameVi: 'Jordan',
    capitalEn: 'Amman',
    capitalVi: 'Amman',
    altCountries: [],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Western Asia',
    currency: 'JOD',
    core: false,
    lat: 31.95,
    lon: 35.93,
  },
  {
    code: 'OM',
    nameEn: 'Oman',
    nameVi: 'Oman',
    capitalEn: 'Muscat',
    capitalVi: 'Muscat',
    altCountries: [],
    altCapitals: [],
    continent: 'asia',
    subregion: 'Western Asia',
    currency: 'OMR',
    core: false,
    lat: 23.59,
    lon: 58.38,
  },

  // Africa (20 — 6 core)
  {
    code: 'EG',
    nameEn: 'Egypt',
    nameVi: 'Ai Cập',
    capitalEn: 'Cairo',
    capitalVi: 'Cairo',
    altCountries: ['Ai Cap'],
    altCapitals: ['Al Qahira'],
    continent: 'africa',
    subregion: 'Northern Africa',
    currency: 'EGP',
    core: true,
    lat: 30.04,
    lon: 31.24,
  },
  {
    code: 'MA',
    nameEn: 'Morocco',
    nameVi: 'Ma-rốc',
    capitalEn: 'Rabat',
    capitalVi: 'Rabat',
    altCountries: ['Maroc', 'Ma roc'],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Northern Africa',
    currency: 'MAD',
    core: true,
    lat: 34.02,
    lon: -6.84,
  },
  {
    code: 'DZ',
    nameEn: 'Algeria',
    nameVi: 'Algeria',
    capitalEn: 'Algiers',
    capitalVi: 'Algiers',
    altCountries: ['An-gie-ri'],
    altCapitals: ['Alger'],
    continent: 'africa',
    subregion: 'Northern Africa',
    currency: 'DZD',
    core: false,
    lat: 36.75,
    lon: 3.04,
  },
  {
    code: 'TN',
    nameEn: 'Tunisia',
    nameVi: 'Tunisia',
    capitalEn: 'Tunis',
    capitalVi: 'Tunis',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Northern Africa',
    currency: 'TND',
    core: false,
    lat: 36.81,
    lon: 10.18,
  },
  {
    code: 'ZA',
    nameEn: 'South Africa',
    nameVi: 'Nam Phi',
    capitalEn: 'Pretoria',
    capitalVi: 'Pretoria',
    altCountries: ['RSA', 'Nam Phi'],
    altCapitals: ['Cape Town', 'Bloemfontein'],
    continent: 'africa',
    subregion: 'Southern Africa',
    currency: 'ZAR',
    core: true,
    lat: -25.75,
    lon: 28.23,
  },
  {
    code: 'NG',
    nameEn: 'Nigeria',
    nameVi: 'Nigeria',
    capitalEn: 'Abuja',
    capitalVi: 'Abuja',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Western Africa',
    currency: 'NGN',
    core: true,
    lat: 9.08,
    lon: 7.4,
  },
  {
    code: 'KE',
    nameEn: 'Kenya',
    nameVi: 'Kenya',
    capitalEn: 'Nairobi',
    capitalVi: 'Nairobi',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'KES',
    core: true,
    lat: -1.29,
    lon: 36.82,
  },
  {
    code: 'ET',
    nameEn: 'Ethiopia',
    nameVi: 'Ethiopia',
    capitalEn: 'Addis Ababa',
    capitalVi: 'Addis Ababa',
    altCountries: [],
    altCapitals: ['Addis Abeba'],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'ETB',
    core: true,
    lat: 9.02,
    lon: 38.75,
  },
  {
    code: 'GH',
    nameEn: 'Ghana',
    nameVi: 'Ghana',
    capitalEn: 'Accra',
    capitalVi: 'Accra',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Western Africa',
    currency: 'GHS',
    core: false,
    lat: 5.6,
    lon: -0.19,
  },
  {
    code: 'SN',
    nameEn: 'Senegal',
    nameVi: 'Senegal',
    capitalEn: 'Dakar',
    capitalVi: 'Dakar',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Western Africa',
    currency: 'XOF',
    core: false,
    lat: 14.72,
    lon: -17.47,
  },
  {
    code: 'CI',
    nameEn: "Côte d'Ivoire",
    nameVi: 'Bờ Biển Ngà',
    capitalEn: 'Yamoussoukro',
    capitalVi: 'Yamoussoukro',
    altCountries: ['Ivory Coast', 'Cote dIvoire', 'Bo Bien Nga'],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Western Africa',
    currency: 'XOF',
    core: false,
    lat: 6.83,
    lon: -5.28,
  },
  {
    code: 'TZ',
    nameEn: 'Tanzania',
    nameVi: 'Tanzania',
    capitalEn: 'Dodoma',
    capitalVi: 'Dodoma',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'TZS',
    core: false,
    lat: -6.16,
    lon: 35.75,
  },
  {
    code: 'UG',
    nameEn: 'Uganda',
    nameVi: 'Uganda',
    capitalEn: 'Kampala',
    capitalVi: 'Kampala',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'UGX',
    core: false,
    lat: 0.35,
    lon: 32.58,
  },
  {
    code: 'RW',
    nameEn: 'Rwanda',
    nameVi: 'Rwanda',
    capitalEn: 'Kigali',
    capitalVi: 'Kigali',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'RWF',
    core: false,
    lat: -1.94,
    lon: 30.06,
  },
  {
    code: 'ZM',
    nameEn: 'Zambia',
    nameVi: 'Zambia',
    capitalEn: 'Lusaka',
    capitalVi: 'Lusaka',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Southern Africa',
    currency: 'ZMW',
    core: false,
    lat: -15.39,
    lon: 28.32,
  },
  {
    code: 'ZW',
    nameEn: 'Zimbabwe',
    nameVi: 'Zimbabwe',
    capitalEn: 'Harare',
    capitalVi: 'Harare',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Southern Africa',
    currency: 'ZWG',
    core: false,
    lat: -17.83,
    lon: 31.05,
  },
  {
    code: 'NA',
    nameEn: 'Namibia',
    nameVi: 'Namibia',
    capitalEn: 'Windhoek',
    capitalVi: 'Windhoek',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Southern Africa',
    currency: 'NAD',
    core: false,
    lat: -22.56,
    lon: 17.07,
  },
  {
    code: 'BW',
    nameEn: 'Botswana',
    nameVi: 'Botswana',
    capitalEn: 'Gaborone',
    capitalVi: 'Gaborone',
    altCountries: [],
    altCapitals: [],
    continent: 'africa',
    subregion: 'Southern Africa',
    currency: 'BWP',
    core: false,
    lat: -24.63,
    lon: 25.92,
  },
  {
    code: 'MG',
    nameEn: 'Madagascar',
    nameVi: 'Madagascar',
    capitalEn: 'Antananarivo',
    capitalVi: 'Antananarivo',
    altCountries: [],
    altCapitals: ['Tana'],
    continent: 'africa',
    subregion: 'Eastern Africa',
    currency: 'MGA',
    core: false,
    lat: -18.88,
    lon: 47.51,
  },
  {
    code: 'CM',
    nameEn: 'Cameroon',
    nameVi: 'Cameroon',
    capitalEn: 'Yaoundé',
    capitalVi: 'Yaoundé',
    altCountries: [],
    altCapitals: ['Yaounde'],
    continent: 'africa',
    subregion: 'Middle Africa',
    currency: 'XAF',
    core: false,
    lat: 3.85,
    lon: 11.5,
  },

  // North America (12 — 4 core)
  {
    code: 'US',
    nameEn: 'United States',
    nameVi: 'Hoa Kỳ',
    capitalEn: 'Washington, D.C.',
    capitalVi: 'Washington, D.C.',
    altCountries: ['USA', 'United States of America', 'America', 'US', 'My', 'Nuoc My'],
    altCapitals: ['Washington D.C.', 'Washington DC', 'Washington'],
    continent: 'north-america',
    subregion: 'North America',
    currency: 'USD',
    core: true,
    lat: 38.91,
    lon: -77.04,
  },
  {
    code: 'CA',
    nameEn: 'Canada',
    nameVi: 'Canada',
    capitalEn: 'Ottawa',
    capitalVi: 'Ottawa',
    altCountries: [],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'North America',
    currency: 'CAD',
    core: true,
    lat: 45.42,
    lon: -75.7,
  },
  {
    code: 'MX',
    nameEn: 'Mexico',
    nameVi: 'Mexico',
    capitalEn: 'Mexico City',
    capitalVi: 'Mexico City',
    altCountries: ['Me-hi-co'],
    altCapitals: ['Ciudad de Mexico', 'CDMX', 'Thanh pho Mexico'],
    continent: 'north-america',
    subregion: 'North America',
    currency: 'MXN',
    core: true,
    lat: 19.43,
    lon: -99.13,
  },
  {
    code: 'CU',
    nameEn: 'Cuba',
    nameVi: 'Cuba',
    capitalEn: 'Havana',
    capitalVi: 'Havana',
    altCountries: [],
    altCapitals: ['La Habana'],
    continent: 'north-america',
    subregion: 'Caribbean',
    currency: 'CUP',
    core: true,
    lat: 23.11,
    lon: -82.37,
  },
  {
    code: 'GT',
    nameEn: 'Guatemala',
    nameVi: 'Guatemala',
    capitalEn: 'Guatemala City',
    capitalVi: 'Guatemala City',
    altCountries: [],
    altCapitals: ['Ciudad de Guatemala'],
    continent: 'north-america',
    subregion: 'Central America',
    currency: 'GTQ',
    core: false,
    lat: 14.63,
    lon: -90.51,
  },
  {
    code: 'CR',
    nameEn: 'Costa Rica',
    nameVi: 'Costa Rica',
    capitalEn: 'San José',
    capitalVi: 'San José',
    altCountries: [],
    altCapitals: ['San Jose'],
    continent: 'north-america',
    subregion: 'Central America',
    currency: 'CRC',
    core: false,
    lat: 9.93,
    lon: -84.09,
  },
  {
    code: 'PA',
    nameEn: 'Panama',
    nameVi: 'Panama',
    capitalEn: 'Panama City',
    capitalVi: 'Panama City',
    altCountries: [],
    altCapitals: ['Ciudad de Panama', 'Thanh pho Panama'],
    continent: 'north-america',
    subregion: 'Central America',
    currency: 'PAB',
    core: false,
    lat: 8.98,
    lon: -79.52,
  },
  {
    code: 'HN',
    nameEn: 'Honduras',
    nameVi: 'Honduras',
    capitalEn: 'Tegucigalpa',
    capitalVi: 'Tegucigalpa',
    altCountries: [],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'Central America',
    currency: 'HNL',
    core: false,
    lat: 14.07,
    lon: -87.19,
  },
  {
    code: 'SV',
    nameEn: 'El Salvador',
    nameVi: 'El Salvador',
    capitalEn: 'San Salvador',
    capitalVi: 'San Salvador',
    altCountries: [],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'Central America',
    currency: 'USD',
    core: false,
    lat: 13.69,
    lon: -89.22,
  },
  {
    code: 'JM',
    nameEn: 'Jamaica',
    nameVi: 'Jamaica',
    capitalEn: 'Kingston',
    capitalVi: 'Kingston',
    altCountries: [],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'Caribbean',
    currency: 'JMD',
    core: false,
    lat: 17.97,
    lon: -76.79,
  },
  {
    code: 'DO',
    nameEn: 'Dominican Republic',
    nameVi: 'Cộng hòa Dominica',
    capitalEn: 'Santo Domingo',
    capitalVi: 'Santo Domingo',
    altCountries: ['Cong hoa Dominica'],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'Caribbean',
    currency: 'DOP',
    core: false,
    lat: 18.49,
    lon: -69.93,
  },
  {
    code: 'BS',
    nameEn: 'Bahamas',
    nameVi: 'Bahamas',
    capitalEn: 'Nassau',
    capitalVi: 'Nassau',
    altCountries: ['The Bahamas'],
    altCapitals: [],
    continent: 'north-america',
    subregion: 'Caribbean',
    currency: 'BSD',
    core: false,
    lat: 25.05,
    lon: -77.35,
  },

  // South America (10 — 4 core)
  {
    code: 'BR',
    nameEn: 'Brazil',
    nameVi: 'Brazil',
    capitalEn: 'Brasília',
    capitalVi: 'Brasília',
    altCountries: ['Brasil', 'Bra-xin'],
    altCapitals: ['Brasilia'],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'BRL',
    core: true,
    lat: -15.79,
    lon: -47.88,
  },
  {
    code: 'AR',
    nameEn: 'Argentina',
    nameVi: 'Argentina',
    capitalEn: 'Buenos Aires',
    capitalVi: 'Buenos Aires',
    altCountries: [],
    altCapitals: [],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'ARS',
    core: true,
    lat: -34.6,
    lon: -58.38,
  },
  {
    code: 'CL',
    nameEn: 'Chile',
    nameVi: 'Chile',
    capitalEn: 'Santiago',
    capitalVi: 'Santiago',
    altCountries: ['Chi-le'],
    altCapitals: ['Santiago de Chile'],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'CLP',
    core: true,
    lat: -33.45,
    lon: -70.67,
  },
  {
    code: 'CO',
    nameEn: 'Colombia',
    nameVi: 'Colombia',
    capitalEn: 'Bogotá',
    capitalVi: 'Bogotá',
    altCountries: [],
    altCapitals: ['Bogota'],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'COP',
    core: true,
    lat: 4.71,
    lon: -74.07,
  },
  {
    code: 'PE',
    nameEn: 'Peru',
    nameVi: 'Peru',
    capitalEn: 'Lima',
    capitalVi: 'Lima',
    altCountries: [],
    altCapitals: [],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'PEN',
    core: false,
    lat: -12.05,
    lon: -77.04,
  },
  {
    code: 'EC',
    nameEn: 'Ecuador',
    nameVi: 'Ecuador',
    capitalEn: 'Quito',
    capitalVi: 'Quito',
    altCountries: [],
    altCapitals: [],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'USD',
    core: false,
    lat: -0.18,
    lon: -78.47,
  },
  {
    code: 'VE',
    nameEn: 'Venezuela',
    nameVi: 'Venezuela',
    capitalEn: 'Caracas',
    capitalVi: 'Caracas',
    altCountries: [],
    altCapitals: [],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'VES',
    core: false,
    lat: 10.48,
    lon: -66.9,
  },
  {
    code: 'BO',
    nameEn: 'Bolivia',
    nameVi: 'Bolivia',
    capitalEn: 'Sucre',
    capitalVi: 'Sucre',
    altCountries: [],
    altCapitals: ['La Paz'],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'BOB',
    core: false,
    lat: -19.04,
    lon: -65.26,
  },
  {
    code: 'PY',
    nameEn: 'Paraguay',
    nameVi: 'Paraguay',
    capitalEn: 'Asunción',
    capitalVi: 'Asunción',
    altCountries: [],
    altCapitals: ['Asuncion'],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'PYG',
    core: false,
    lat: -25.26,
    lon: -57.58,
  },
  {
    code: 'UY',
    nameEn: 'Uruguay',
    nameVi: 'Uruguay',
    capitalEn: 'Montevideo',
    capitalVi: 'Montevideo',
    altCountries: [],
    altCapitals: [],
    continent: 'south-america',
    subregion: 'South America',
    currency: 'UYU',
    core: false,
    lat: -34.9,
    lon: -56.16,
  },

  // Oceania (6 — 2 core)
  {
    code: 'AU',
    nameEn: 'Australia',
    nameVi: 'Úc',
    capitalEn: 'Canberra',
    capitalVi: 'Canberra',
    altCountries: ['Uc'],
    altCapitals: [],
    continent: 'oceania',
    subregion: 'Australia & New Zealand',
    currency: 'AUD',
    core: true,
    lat: -35.28,
    lon: 149.13,
  },
  {
    code: 'NZ',
    nameEn: 'New Zealand',
    nameVi: 'New Zealand',
    capitalEn: 'Wellington',
    capitalVi: 'Wellington',
    altCountries: ['Niu Di-lan', 'Aotearoa'],
    altCapitals: [],
    continent: 'oceania',
    subregion: 'Australia & New Zealand',
    currency: 'NZD',
    core: true,
    lat: -41.29,
    lon: 174.78,
  },
  {
    code: 'FJ',
    nameEn: 'Fiji',
    nameVi: 'Fiji',
    capitalEn: 'Suva',
    capitalVi: 'Suva',
    altCountries: [],
    altCapitals: [],
    continent: 'oceania',
    subregion: 'Melanesia',
    currency: 'FJD',
    core: false,
    lat: -18.14,
    lon: 178.44,
  },
  {
    code: 'PG',
    nameEn: 'Papua New Guinea',
    nameVi: 'Papua New Guinea',
    capitalEn: 'Port Moresby',
    capitalVi: 'Port Moresby',
    altCountries: ['PNG'],
    altCapitals: [],
    continent: 'oceania',
    subregion: 'Melanesia',
    currency: 'PGK',
    core: false,
    lat: -9.44,
    lon: 147.18,
  },
  {
    code: 'WS',
    nameEn: 'Samoa',
    nameVi: 'Samoa',
    capitalEn: 'Apia',
    capitalVi: 'Apia',
    altCountries: [],
    altCapitals: [],
    continent: 'oceania',
    subregion: 'Polynesia',
    currency: 'WST',
    core: false,
    lat: -13.83,
    lon: -171.76,
  },
  {
    code: 'TO',
    nameEn: 'Tonga',
    nameVi: 'Tonga',
    capitalEn: "Nuku'alofa",
    capitalVi: "Nuku'alofa",
    altCountries: [],
    altCapitals: ['Nukualofa', 'Nukuʻalofa'],
    continent: 'oceania',
    subregion: 'Polynesia',
    currency: 'TOP',
    core: false,
    lat: -21.14,
    lon: -175.2,
  },
];

export type WorldOutline = {
  id: string;
  continent: ContinentId | 'other';
  points: readonly (readonly [number, number])[];
};

/**
 * Simplified stylized landmass polygons in [lon, lat] degrees for offline
 * equirectangular blind-map rendering. Exact enough for pin recognition
 * across every continent without external GeoJSON dependencies.
 */
export const WORLD_OUTLINES: readonly WorldOutline[] = [
  {
    id: 'north-america',
    continent: 'north-america',
    points: [
      [-168, 66], [-162, 70], [-141, 70], [-125, 70], [-110, 68], [-94, 68],
      [-83, 62], [-78, 52], [-66, 59], [-55, 52], [-60, 46], [-70, 42],
      [-76, 35], [-81, 25], [-83, 30], [-90, 29], [-97, 26], [-96, 19],
      [-87, 21], [-88, 16], [-83, 14], [-83, 9], [-78, 8], [-80, 7],
      [-85, 10], [-92, 15], [-105, 19], [-112, 27], [-110, 23], [-117, 32],
      [-124, 42], [-125, 49], [-136, 58], [-152, 60], [-166, 55], [-163, 60],
    ],
  },
  {
    id: 'greenland',
    continent: 'north-america',
    points: [
      [-55, 60], [-43, 60], [-21, 70], [-18, 81], [-45, 83], [-70, 76], [-58, 68],
    ],
  },
  {
    id: 'cuba',
    continent: 'north-america',
    points: [
      [-84.9, 21.9], [-81.5, 23.1], [-77.5, 21.9], [-74.1, 20.2], [-77.2, 19.9], [-82.5, 21.7],
    ],
  },
  {
    id: 'hispaniola',
    continent: 'north-america',
    points: [
      [-74.5, 18.5], [-72.0, 20.0], [-68.4, 18.6], [-71.5, 17.6],
    ],
  },
  {
    id: 'south-america',
    continent: 'south-america',
    points: [
      [-78, 9], [-72, 12], [-62, 10], [-50, 2], [-35, -6], [-38, -16],
      [-43, -23], [-52, -33], [-64, -41], [-68, -54], [-73, -53], [-75, -45],
      [-71, -30], [-70, -18], [-81, -5], [-79, 2],
    ],
  },
  {
    id: 'europe',
    continent: 'europe',
    points: [
      [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54],
      [9, 57], [12, 55], [16, 55], [21, 56], [28, 60], [21, 61],
      [25, 66], [19, 64], [12, 57], [10, 59], [5, 60], [11, 66],
      [20, 70], [31, 70], [38, 66], [42, 60], [42, 47], [38, 45],
      [29, 46], [28, 41], [24, 38], [20, 39], [19, 42], [14, 45],
      [18, 40], [15, 38], [12, 42], [9, 44], [3, 42], [-2, 37], [-6, 36],
    ],
  },
  {
    id: 'uk-ireland',
    continent: 'europe',
    points: [
      [-6, 50], [2, 51], [1, 54], [-3, 58], [-6, 58], [-5, 53],
    ],
  },
  {
    id: 'ireland',
    continent: 'europe',
    points: [
      [-10.2, 51.8], [-6.2, 52.2], [-6.1, 55.2], [-9.5, 54.8],
    ],
  },
  {
    id: 'iceland',
    continent: 'europe',
    points: [
      [-24, 64], [-22, 66.2], [-14, 66.1], [-15, 64], [-20, 63.4],
    ],
  },
  {
    id: 'africa',
    continent: 'africa',
    points: [
      [-17, 15], [-16, 21], [-10, 30], [-6, 36], [10, 37], [15, 32],
      [25, 32], [32, 31], [35, 25], [43, 12], [51, 11], [44, 2],
      [41, -10], [35, -24], [28, -33], [18, -34], [12, -18], [9, -2],
      [9, 4], [1, 6], [-8, 5], [-15, 11],
    ],
  },
  {
    id: 'madagascar',
    continent: 'africa',
    points: [
      [44, -25], [47, -25], [50, -14], [49, -12], [44, -18],
    ],
  },
  {
    id: 'asia',
    continent: 'asia',
    points: [
      [26, 40], [30, 42], [42, 47], [42, 60], [38, 66], [56, 70],
      [75, 73], [104, 77], [140, 72], [176, 66], [163, 59], [161, 51],
      [155, 52], [141, 55], [136, 44], [129, 36], [126, 35], [125, 40],
      [121, 38], [122, 31], [120, 24], [110, 21], [109, 13], [105, 9],
      [101, 13], [103, 1], [100, 5], [98, 16], [90, 22], [80, 14],
      [77, 8], [72, 22], [62, 25], [56, 26], [59, 22], [51, 15],
      [44, 13], [36, 28], [35, 36], [27, 37],
    ],
  },
  {
    id: 'japan',
    continent: 'asia',
    points: [
      [130, 31], [133, 33], [140, 35], [142, 40], [145, 44], [141, 45], [138, 37], [131, 34],
    ],
  },
  {
    id: 'sri-lanka',
    continent: 'asia',
    points: [
      [79.6, 6.2], [81.8, 7.2], [80.7, 9.7], [79.8, 7.9],
    ],
  },
  {
    id: 'philippines',
    continent: 'asia',
    points: [
      [120, 18], [122, 18], [126, 7], [123, 6], [120, 14],
    ],
  },
  {
    id: 'sumatra',
    continent: 'asia',
    points: [
      [95.3, 5.5], [100.5, 1.5], [105.8, -5.8], [104.2, -5.9], [97.8, 1.8],
    ],
  },
  {
    id: 'java',
    continent: 'asia',
    points: [
      [105.8, -6.1], [114.4, -7.8], [114.2, -8.7], [106.0, -7.0],
    ],
  },
  {
    id: 'borneo',
    continent: 'asia',
    points: [
      [109.5, 1.5], [115.5, 6.8], [118.8, 5.2], [116.5, -3.5], [110.2, -2.5],
    ],
  },
  {
    id: 'australia',
    continent: 'oceania',
    points: [
      [114, -22], [122, -18], [131, -12], [137, -15], [143, -11],
      [150, -21], [154, -28], [150, -37], [141, -38], [131, -32],
      [122, -34], [115, -34],
    ],
  },
  {
    id: 'new-zealand-north',
    continent: 'oceania',
    points: [
      [172.7, -34.5], [178.4, -37.7], [175.0, -41.5], [173.8, -39.2],
    ],
  },
  {
    id: 'new-zealand-south',
    continent: 'oceania',
    points: [
      [172.8, -40.8], [174.1, -41.6], [169.3, -46.5], [166.7, -45.6],
    ],
  },
  {
    id: 'papua-new-guinea',
    continent: 'oceania',
    points: [
      [131, -2], [141, -2.6], [150.5, -10.5], [147.2, -9.5], [141, -8.8], [134, -4.5],
    ],
  },
];

export const CONTINENT_BOUNDS: Record<
  ContinentId,
  { minLon: number; maxLon: number; minLat: number; maxLat: number }
> = {
  europe: { minLon: -25, maxLon: 44, minLat: 35, maxLat: 71 },
  asia: { minLon: 26, maxLon: 150, minLat: -10, maxLat: 62 },
  africa: { minLon: -19, maxLon: 52, minLat: -36, maxLat: 38 },
  'north-america': { minLon: -135, maxLon: -55, minLat: 6, maxLat: 66 },
  'south-america': { minLon: -83, maxLon: -34, minLat: -56, maxLat: 13 },
  oceania: { minLon: 112, maxLon: 180, minLat: -47, maxLat: -1 },
};

/**
 * Deterministic Mulberry32 PRNG for reproducible decks and unit tests.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const copy: T[] = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/ʻ|’|'/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

export function fuzzyThreshold(normalizedLength: number): number {
  if (normalizedLength <= 4) return 0;
  if (normalizedLength <= 8) return 1;
  return 2;
}

export function getCountryName(country: CountryEntry, lang: 'en' | 'vi'): string {
  return lang === 'vi' ? country.nameVi : country.nameEn;
}

export function getCapitalName(country: CountryEntry, lang: 'en' | 'vi'): string {
  return lang === 'vi' ? country.capitalVi : country.capitalEn;
}

export function getAcceptedAnswers(country: CountryEntry, kind: AnswerKind): string[] {
  if (kind === 'capital') {
    return [country.capitalEn, country.capitalVi, ...country.altCapitals];
  }
  return [country.nameEn, country.nameVi, ...country.altCountries];
}

export function checkAnswer(
  rawInput: string,
  target: CountryEntry,
  kind: AnswerKind,
  lang: 'en' | 'vi',
): AnswerCheckResult {
  const normInput = normalizeAnswer(rawInput);
  const displayTarget = kind === 'capital' ? getCapitalName(target, lang) : getCountryName(target, lang);

  if (!normInput) {
    return {
      correct: false,
      exact: false,
      empty: true,
      matchedText: displayTarget,
      distance: 0,
      threshold: 0,
    };
  }

  const candidates = getAcceptedAnswers(target, kind);
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestThreshold = 0;
  let bestMatched = displayTarget;

  for (const candidate of candidates) {
    const normCand = normalizeAnswer(candidate);
    if (!normCand) continue;
    if (normInput === normCand) {
      return {
        correct: true,
        exact: true,
        empty: false,
        matchedText: candidate,
        distance: 0,
        threshold: fuzzyThreshold(normCand.length),
      };
    }
    const dist = damerauLevenshtein(normInput, normCand);
    const thresh = fuzzyThreshold(normCand.length);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestThreshold = thresh;
      bestMatched = candidate;
    }
  }

  return {
    correct: bestDistance <= bestThreshold,
    exact: false,
    empty: false,
    matchedText: bestMatched,
    distance: Number.isFinite(bestDistance) ? bestDistance : normInput.length,
    threshold: bestThreshold,
  };
}

export function matchesRegion(country: CountryEntry, region: RegionFilter): boolean {
  if (region === 'all') return true;
  if (region === 'americas') {
    return country.continent === 'north-america' || country.continent === 'south-america';
  }
  return country.continent === region;
}

export function filterCountries(
  region: RegionFilter,
  difficulty: DifficultyFilter,
): CountryEntry[] {
  const list: CountryEntry[] = [...COUNTRIES];
  return list.filter((c) => {
    if (difficulty === 'core40' && !c.core) return false;
    return matchesRegion(c, region);
  });
}

export function buildQuizDeck(options: {
  mode: QuizMode;
  region: RegionFilter;
  difficulty: DifficultyFilter;
  roundLength: RoundLength;
  missedCodes?: readonly string[];
  rng?: () => number;
  blindMapTarget?: AnswerKind;
}): QuizQuestion[] {
  const rng = options.rng ?? Math.random;
  const answerKind: AnswerKind =
    options.mode === 'country-to-capital'
      ? 'capital'
      : options.mode === 'capital-to-country'
        ? 'country'
        : options.blindMapTarget ?? 'country';

  let pool: CountryEntry[];
  if (options.missedCodes && options.missedCodes.length > 0) {
    const codeSet = new Set(options.missedCodes);
    const allCountries: CountryEntry[] = [...COUNTRIES];
    pool = allCountries.filter((c) => codeSet.has(c.code));
  } else {
    pool = filterCountries(options.region, options.difficulty);
  }

  if (pool.length === 0) return [];

  const shuffled = shuffleDeterministic(pool, rng);
  const count = options.roundLength === 'all' ? shuffled.length : Math.min(options.roundLength, shuffled.length);
  const selected = shuffled.slice(0, count);
  const allCountries: CountryEntry[] = [...COUNTRIES];

  return selected.map((country, idx) => {
    const sameContinentPool = allCountries.filter(
      (c) => c.code !== country.code && c.continent === country.continent,
    );
    const otherPool = allCountries.filter(
      (c) => c.code !== country.code && c.continent !== country.continent,
    );

    const distractors: CountryEntry[] = [];
    const seenCapitals = new Set<string>([normalizeAnswer(country.capitalEn)]);
    const candidateLists = [
      shuffleDeterministic(sameContinentPool, rng),
      shuffleDeterministic(otherPool, rng),
    ];

    for (const candidateList of candidateLists) {
      for (const candidate of candidateList) {
        if (distractors.length >= 3) break;
        const capKey = normalizeAnswer(candidate.capitalEn);
        if (seenCapitals.has(capKey)) continue;
        seenCapitals.add(capKey);
        distractors.push(candidate);
      }
      if (distractors.length >= 3) break;
    }

    const choiceOptions = shuffleDeterministic([country, ...distractors], rng);
    return {
      id: `${options.mode}-${country.code}-${idx}`,
      country,
      answerKind,
      options: choiceOptions,
    };
  });
}

export function projectEquirectangular(
  lon: number,
  lat: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const clampedLon = Math.max(-180, Math.min(180, lon));
  const clampedLat = Math.max(-90, Math.min(90, lat));
  return {
    x: ((clampedLon + 180) / 360) * width,
    y: ((90 - clampedLat) / 180) * height,
  };
}

export function formatCoordinates(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

export function buildHint(
  country: CountryEntry,
  kind: AnswerKind,
  lang: 'en' | 'vi',
): HintInfo {
  const answer = kind === 'capital' ? getCapitalName(country, lang) : getCountryName(country, lang);
  const trimmed = answer.trim();
  const lettersOnly = trimmed.replace(/[^\p{L}]/gu, '');
  return {
    firstLetter: trimmed.charAt(0).toUpperCase(),
    letterCount: lettersOnly.length,
    continent: country.continent,
    currency: country.currency,
    coordinates: formatCoordinates(country.lat, country.lon),
  };
}

export function searchAtlas(
  query: string,
  region: RegionFilter,
  difficulty: DifficultyFilter,
): CountryEntry[] {
  const baseList = filterCountries(region, difficulty);
  const q = normalizeAnswer(query);
  if (!q) return baseList;
  return baseList.filter((c) => {
    const haystack = normalizeAnswer(
      [
        c.code,
        c.nameEn,
        c.nameVi,
        c.capitalEn,
        c.capitalVi,
        c.subregion,
        c.currency,
        c.continent,
        ...c.altCountries,
        ...c.altCapitals,
      ].join(' '),
    );
    return haystack.includes(q);
  });
}

export function getDatasetStats(): DatasetStats {
  const byContinent: Record<ContinentId, number> = {
    africa: 0,
    asia: 0,
    europe: 0,
    'north-america': 0,
    'south-america': 0,
    oceania: 0,
  };
  let core = 0;
  for (const country of COUNTRIES) {
    byContinent[country.continent] += 1;
    if (country.core) core += 1;
  }
  return {
    total: COUNTRIES.length,
    core,
    byContinent,
  };
}

export function buildOutlinePath(
  outline: WorldOutline,
  width: number,
  height: number,
): string {
  if (outline.points.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < outline.points.length; i++) {
    const [lon, lat] = outline.points[i];
    const pt = projectEquirectangular(lon, lat, width, height);
    parts.push(`${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

export function calculateAccuracyFraction(correct: number, answered: number): number {
  if (answered <= 0) return 0;
  return Math.max(0, Math.min(1, correct / answered));
}

export function getCountryByCode(code: string): CountryEntry | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

export function buildSessionSummaryText(params: {
  title: string;
  modeLabel: string;
  score: number;
  total: number;
  accuracyText: string;
  bestStreak: number;
  bestStreakLabel: string;
  reviewLabel: string;
  missedLabels: readonly string[];
}): string {
  const lines = [
    params.title,
    `${params.modeLabel} | ${params.score}/${params.total} (${params.accuracyText}) | ${params.bestStreakLabel}: ${params.bestStreak}`,
  ];
  if (params.missedLabels.length > 0) {
    lines.push(`${params.reviewLabel}: ${params.missedLabels.join(', ')}`);
  }
  return lines.join('\n');
}
