export type IpaCategory = 'consonant' | 'vowel' | 'suprasegmental' | 'diacritic';

export type LanguageFilterId = 'all' | 'en' | 'vi' | 'fr' | 'es' | 'de' | 'ja';

export type WrapperMode = 'none' | 'phonemic' | 'phonetic';

export type PulmonicManner =
  | 'plosive'
  | 'nasal'
  | 'trill'
  | 'tap'
  | 'fricative'
  | 'lateralFricative'
  | 'approximant'
  | 'lateralApproximant';

export type PulmonicPlace =
  | 'bilabial'
  | 'labiodental'
  | 'dental'
  | 'alveolar'
  | 'postalveolar'
  | 'retroflex'
  | 'palatal'
  | 'velar'
  | 'uvular'
  | 'pharyngeal'
  | 'glottal';

export type VowelHeight =
  | 'close'
  | 'nearClose'
  | 'closeMid'
  | 'mid'
  | 'openMid'
  | 'nearOpen'
  | 'open';

export type VowelBackness = 'front' | 'central' | 'back';

export type SuprasegmentalGroup = 'stress' | 'length' | 'break' | 'tone';

export type IpaSymbol = {
  symbol: string;
  name: string;
  category: IpaCategory;
  voiced?: boolean;
  place?: PulmonicPlace;
  manner?: PulmonicManner;
  height?: VowelHeight;
  backness?: VowelBackness;
  rounded?: boolean;
  svgX?: number;
  svgY?: number;
  subGroup?: SuprasegmentalGroup | 'coarticulated';
  displayPrefix?: boolean;
  examples: string[];
  languages: Exclude<LanguageFilterId, 'all'>[];
  xsampa?: string;
};

export type UnicodeCodepointInfo = {
  char: string;
  codepoint: number;
  hex: string;
  decimal: number;
  name: string;
  knownSymbol?: IpaSymbol;
};

export const MAX_INPUT_LENGTH = 5000;

export const PULMONIC_MANNERS: readonly PulmonicManner[] = [
  'plosive',
  'nasal',
  'trill',
  'tap',
  'fricative',
  'lateralFricative',
  'approximant',
  'lateralApproximant',
];

export const PULMONIC_PLACES: readonly PulmonicPlace[] = [
  'bilabial',
  'labiodental',
  'dental',
  'alveolar',
  'postalveolar',
  'retroflex',
  'palatal',
  'velar',
  'uvular',
  'pharyngeal',
  'glottal',
];

export const LANGUAGE_FILTER_IDS: readonly LanguageFilterId[] = [
  'all',
  'en',
  'vi',
  'fr',
  'es',
  'de',
  'ja',
];

export const IPA_SYMBOLS: readonly IpaSymbol[] = [
  // === PULMONIC CONSONANTS ===
  // Plosives
  {
    symbol: 'p',
    name: 'Voiceless bilabial plosive',
    category: 'consonant',
    voiced: false,
    place: 'bilabial',
    manner: 'plosive',
    examples: ['EN pen /pɛn/', 'VI pin /pin/', 'FR père /pɛʁ/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'p',
  },
  {
    symbol: 'b',
    name: 'Voiced bilabial plosive',
    category: 'consonant',
    voiced: true,
    place: 'bilabial',
    manner: 'plosive',
    examples: ['EN bad /bæd/', 'FR beau /bo/', 'DE Ball /bal/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'b',
  },
  {
    symbol: 't',
    name: 'Voiceless alveolar plosive',
    category: 'consonant',
    voiced: false,
    place: 'alveolar',
    manner: 'plosive',
    examples: ['EN ten /tɛn/', 'VI ta /ta/', 'ES tres /tɾes/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 't',
  },
  {
    symbol: 'd',
    name: 'Voiced alveolar plosive',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'plosive',
    examples: ['EN day /deɪ/', 'FR dans /dɑ̃/', 'DE Dach /dax/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'd',
  },
  {
    symbol: 'ʈ',
    name: 'Voiceless retroflex plosive',
    category: 'consonant',
    voiced: false,
    place: 'retroflex',
    manner: 'plosive',
    examples: ['VI (South) tra /ʈa/', 'HI ट (ṭa)'],
    languages: ['vi'],
    xsampa: 't`',
  },
  {
    symbol: 'ɖ',
    name: 'Voiced retroflex plosive',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'plosive',
    examples: ['SV bord /buːɖ/', 'HI ड (ḍa)'],
    languages: [],
    xsampa: 'd`',
  },
  {
    symbol: 'c',
    name: 'Voiceless palatal plosive',
    category: 'consonant',
    voiced: false,
    place: 'palatal',
    manner: 'plosive',
    examples: ['VI cha /ca/', 'HU tyúk /cuːk/'],
    languages: ['vi'],
    xsampa: 'c',
  },
  {
    symbol: 'ɟ',
    name: 'Voiced palatal plosive',
    category: 'consonant',
    voiced: true,
    place: 'palatal',
    manner: 'plosive',
    examples: ['HU gyár /ɟaːr/', 'EL γιός /ɟos/'],
    languages: [],
    xsampa: 'J\\',
  },
  {
    symbol: 'k',
    name: 'Voiceless velar plosive',
    category: 'consonant',
    voiced: false,
    place: 'velar',
    manner: 'plosive',
    examples: ['EN cat /kæt/', 'VI cá /ka˧˥/', 'JA か /ka/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'k',
  },
  {
    symbol: 'ɡ',
    name: 'Voiced velar plosive',
    category: 'consonant',
    voiced: true,
    place: 'velar',
    manner: 'plosive',
    examples: ['EN go /ɡoʊ/', 'VI gà /ɣa˨˩/', 'FR gare /ɡaʁ/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'g',
  },
  {
    symbol: 'q',
    name: 'Voiceless uvular plosive',
    category: 'consonant',
    voiced: false,
    place: 'uvular',
    manner: 'plosive',
    examples: ['AR قمر /qamar/', 'QU qullqi'],
    languages: [],
    xsampa: 'q',
  },
  {
    symbol: 'ɢ',
    name: 'Voiced uvular plosive',
    category: 'consonant',
    voiced: true,
    place: 'uvular',
    manner: 'plosive',
    examples: ['FA قو /ɢuː/', 'SO qaab'],
    languages: [],
    xsampa: 'G\\',
  },
  {
    symbol: 'ʔ',
    name: 'Glottal plosive',
    category: 'consonant',
    voiced: false,
    place: 'glottal',
    manner: 'plosive',
    examples: ['EN uh-oh /ˈʌʔoʊ/', 'DE Apfel /ˈʔapfl̩/', 'VI ăn /ʔan˧˧/'],
    languages: ['en', 'vi', 'de'],
    xsampa: '?',
  },

  // Nasals
  {
    symbol: 'm',
    name: 'Voiced bilabial nasal',
    category: 'consonant',
    voiced: true,
    place: 'bilabial',
    manner: 'nasal',
    examples: ['EN map /mæp/', 'VI mẹ /mɛ˧ˀ˨/', 'JA ま /ma/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'm',
  },
  {
    symbol: 'ɱ',
    name: 'Voiced labiodental nasal',
    category: 'consonant',
    voiced: true,
    place: 'labiodental',
    manner: 'nasal',
    examples: ['EN comfort /ˈkʌɱfərt/', 'ES enfermo /eɱˈfeɾmo/'],
    languages: ['en', 'es'],
    xsampa: 'F',
  },
  {
    symbol: 'n',
    name: 'Voiced alveolar nasal',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'nasal',
    examples: ['EN no /noʊ/', 'VI năm /nam˧˧/', 'ES no /no/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'n',
  },
  {
    symbol: 'ɳ',
    name: 'Voiced retroflex nasal',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'nasal',
    examples: ['SV barn /bɑːɳ/', 'HI ण (ṇa)'],
    languages: [],
    xsampa: 'n`',
  },
  {
    symbol: 'ɲ',
    name: 'Voiced palatal nasal',
    category: 'consonant',
    voiced: true,
    place: 'palatal',
    manner: 'nasal',
    examples: ['VI nhà /ɲa˨˩/', 'FR agneau /aɲo/', 'ES niño /ˈniɲo/'],
    languages: ['vi', 'fr', 'es', 'ja'],
    xsampa: 'J',
  },
  {
    symbol: 'ŋ',
    name: 'Voiced velar nasal',
    category: 'consonant',
    voiced: true,
    place: 'velar',
    manner: 'nasal',
    examples: ['EN sing /sɪŋ/', 'VI nga /ŋa˧˧/', 'DE lang /laŋ/'],
    languages: ['en', 'vi', 'de', 'ja'],
    xsampa: 'N',
  },
  {
    symbol: 'ɴ',
    name: 'Voiced uvular nasal',
    category: 'consonant',
    voiced: true,
    place: 'uvular',
    manner: 'nasal',
    examples: ['JA さん /saɴ/', 'KL qaniq'],
    languages: ['ja'],
    xsampa: 'N\\',
  },

  // Trills
  {
    symbol: 'ʙ',
    name: 'Voiced bilabial trill',
    category: 'consonant',
    voiced: true,
    place: 'bilabial',
    manner: 'trill',
    examples: ['EN brrr /ʙ/', 'KE mbut'],
    languages: [],
    xsampa: 'B\\',
  },
  {
    symbol: 'r',
    name: 'Voiced alveolar trill',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'trill',
    examples: ['ES perro /ˈpero/', 'IT carro /ˈkarro/'],
    languages: ['es'],
    xsampa: 'r',
  },
  {
    symbol: 'ʀ',
    name: 'Voiced uvular trill',
    category: 'consonant',
    voiced: true,
    place: 'uvular',
    manner: 'trill',
    examples: ['DE rot /ʀoːt/', 'FR (trilled) rue /ʀy/'],
    languages: ['de'],
    xsampa: 'R\\',
  },

  // Tap or Flap
  {
    symbol: 'ⱱ',
    name: 'Voiced labiodental flap',
    category: 'consonant',
    voiced: true,
    place: 'labiodental',
    manner: 'tap',
    examples: ['Mono vwa'],
    languages: [],
  },
  {
    symbol: 'ɾ',
    name: 'Voiced alveolar tap or flap',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'tap',
    examples: ['EN (US) butter /ˈbʌɾər/', 'ES pero /ˈpeɾo/', 'JA ら /ɾa/'],
    languages: ['en', 'es', 'ja'],
    xsampa: '4',
  },
  {
    symbol: 'ɽ',
    name: 'Voiced retroflex flap',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'tap',
    examples: ['HI बड़ा /bəɽaː/', 'NB ola /uːɽa/'],
    languages: [],
    xsampa: 'r`',
  },

  // Fricatives
  {
    symbol: 'ɸ',
    name: 'Voiceless bilabial fricative',
    category: 'consonant',
    voiced: false,
    place: 'bilabial',
    manner: 'fricative',
    examples: ['JA ふ /ɸɯ/', 'ES (dialectal)'],
    languages: ['ja'],
    xsampa: 'p\\',
  },
  {
    symbol: 'β',
    name: 'Voiced bilabial fricative',
    category: 'consonant',
    voiced: true,
    place: 'bilabial',
    manner: 'fricative',
    examples: ['ES lava /ˈlaβa/', 'JA あば /aβa/'],
    languages: ['es'],
    xsampa: 'B',
  },
  {
    symbol: 'f',
    name: 'Voiceless labiodental fricative',
    category: 'consonant',
    voiced: false,
    place: 'labiodental',
    manner: 'fricative',
    examples: ['EN fish /fɪʃ/', 'VI phở /fəː˧˩˧/', 'FR feu /fø/'],
    languages: ['en', 'vi', 'fr', 'es', 'de'],
    xsampa: 'f',
  },
  {
    symbol: 'v',
    name: 'Voiced labiodental fricative',
    category: 'consonant',
    voiced: true,
    place: 'labiodental',
    manner: 'fricative',
    examples: ['EN van /væn/', 'VI và /va˨˩/', 'FR vin /vɛ̃/'],
    languages: ['en', 'vi', 'fr', 'de'],
    xsampa: 'v',
  },
  {
    symbol: 'θ',
    name: 'Voiceless dental fricative',
    category: 'consonant',
    voiced: false,
    place: 'dental',
    manner: 'fricative',
    examples: ['EN think /θɪŋk/', 'ES (Spain) zapato /θaˈpato/'],
    languages: ['en', 'es'],
    xsampa: 'T',
  },
  {
    symbol: 'ð',
    name: 'Voiced dental fricative',
    category: 'consonant',
    voiced: true,
    place: 'dental',
    manner: 'fricative',
    examples: ['EN this /ðɪs/', 'ES dedo /ˈdeðo/'],
    languages: ['en', 'es'],
    xsampa: 'D',
  },
  {
    symbol: 's',
    name: 'Voiceless alveolar fricative',
    category: 'consonant',
    voiced: false,
    place: 'alveolar',
    manner: 'fricative',
    examples: ['EN see /siː/', 'VI xa /sa˧˧/', 'JA さ /sa/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 's',
  },
  {
    symbol: 'z',
    name: 'Voiced alveolar fricative',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'fricative',
    examples: ['EN zoo /zuː/', 'VI da /za˧˧/', 'FR zéro /zeʁo/'],
    languages: ['en', 'vi', 'fr', 'de', 'ja'],
    xsampa: 'z',
  },
  {
    symbol: 'ʃ',
    name: 'Voiceless postalveolar fricative',
    category: 'consonant',
    voiced: false,
    place: 'postalveolar',
    manner: 'fricative',
    examples: ['EN ship /ʃɪp/', 'FR chat /ʃa/', 'DE Schule /ˈʃuːlə/'],
    languages: ['en', 'fr', 'de'],
    xsampa: 'S',
  },
  {
    symbol: 'ʒ',
    name: 'Voiced postalveolar fricative',
    category: 'consonant',
    voiced: true,
    place: 'postalveolar',
    manner: 'fricative',
    examples: ['EN measure /ˈmɛʒər/', 'FR jour /ʒuʁ/', 'DE Garage /ɡaˈʁaːʒə/'],
    languages: ['en', 'fr', 'de'],
    xsampa: 'Z',
  },
  {
    symbol: 'ʂ',
    name: 'Voiceless retroflex fricative',
    category: 'consonant',
    voiced: false,
    place: 'retroflex',
    manner: 'fricative',
    examples: ['VI (South) sapa /ʂa˧˧/', 'ZH shān /ʂán/'],
    languages: ['vi'],
    xsampa: 's`',
  },
  {
    symbol: 'ʐ',
    name: 'Voiced retroflex fricative',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'fricative',
    examples: ['VI (South) rà /ʐa˨˩/', 'ZH rì /ʐî/'],
    languages: ['vi'],
    xsampa: 'z`',
  },
  {
    symbol: 'ç',
    name: 'Voiceless palatal fricative',
    category: 'consonant',
    voiced: false,
    place: 'palatal',
    manner: 'fricative',
    examples: ['DE ich /ɪç/', 'JA ひ /çi/', 'EN hue /çuː/'],
    languages: ['de', 'ja'],
    xsampa: 'C',
  },
  {
    symbol: 'ʝ',
    name: 'Voiced palatal fricative',
    category: 'consonant',
    voiced: true,
    place: 'palatal',
    manner: 'fricative',
    examples: ['ES yema /ˈʝema/', 'EL γεια /ʝa/'],
    languages: ['es'],
    xsampa: 'j\\',
  },
  {
    symbol: 'x',
    name: 'Voiceless velar fricative',
    category: 'consonant',
    voiced: false,
    place: 'velar',
    manner: 'fricative',
    examples: ['VI không /xəwŋ͡m˧˧/', 'ES caja /ˈkaxa/', 'DE Bach /bax/'],
    languages: ['vi', 'es', 'de'],
    xsampa: 'x',
  },
  {
    symbol: 'ɣ',
    name: 'Voiced velar fricative',
    category: 'consonant',
    voiced: true,
    place: 'velar',
    manner: 'fricative',
    examples: ['VI gà /ɣa˨˩/', 'ES lago /ˈlaɣo/'],
    languages: ['vi', 'es'],
    xsampa: 'G',
  },
  {
    symbol: 'χ',
    name: 'Voiceless uvular fricative',
    category: 'consonant',
    voiced: false,
    place: 'uvular',
    manner: 'fricative',
    examples: ['DE (after back vowel) Dach /daχ/', 'AR خ'],
    languages: ['de'],
    xsampa: 'X',
  },
  {
    symbol: 'ʁ',
    name: 'Voiced uvular fricative',
    category: 'consonant',
    voiced: true,
    place: 'uvular',
    manner: 'fricative',
    examples: ['FR rouge /ʁuʒ/', 'DE rot /ʁoːt/'],
    languages: ['fr', 'de'],
    xsampa: 'R',
  },
  {
    symbol: 'ħ',
    name: 'Voiceless pharyngeal fricative',
    category: 'consonant',
    voiced: false,
    place: 'pharyngeal',
    manner: 'fricative',
    examples: ['AR حب /ħubb/', 'HE חם /ħam/'],
    languages: [],
    xsampa: 'X\\',
  },
  {
    symbol: 'ʕ',
    name: 'Voiced pharyngeal fricative',
    category: 'consonant',
    voiced: true,
    place: 'pharyngeal',
    manner: 'fricative',
    examples: ['AR عين /ʕajn/', 'SO caano'],
    languages: [],
    xsampa: '?\\',
  },
  {
    symbol: 'h',
    name: 'Voiceless glottal fricative',
    category: 'consonant',
    voiced: false,
    place: 'glottal',
    manner: 'fricative',
    examples: ['EN hat /hæt/', 'VI hà /ha˨˩/', 'DE Haus /haʊs/', 'JA は /ha/'],
    languages: ['en', 'vi', 'de', 'ja'],
    xsampa: 'h',
  },
  {
    symbol: 'ɦ',
    name: 'Voiced glottal fricative',
    category: 'consonant',
    voiced: true,
    place: 'glottal',
    manner: 'fricative',
    examples: ['EN ahead /əˈɦɛd/', 'CS hora /ˈɦora/'],
    languages: [],
    xsampa: 'h\\',
  },

  // Lateral fricatives
  {
    symbol: 'ɬ',
    name: 'Voiceless alveolar lateral fricative',
    category: 'consonant',
    voiced: false,
    place: 'alveolar',
    manner: 'lateralFricative',
    examples: ['CY llan /ɬan/', 'ZU -hlala'],
    languages: [],
    xsampa: 'K',
  },
  {
    symbol: 'ɮ',
    name: 'Voiced alveolar lateral fricative',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'lateralFricative',
    examples: ['ZU dlala /ˈɮaːla/', 'MN дэл /ɮeɮ/'],
    languages: [],
    xsampa: 'K\\',
  },

  // Approximants
  {
    symbol: 'ʋ',
    name: 'Voiced labiodental approximant',
    category: 'consonant',
    voiced: true,
    place: 'labiodental',
    manner: 'approximant',
    examples: ['NL water /ˈʋaːtər/', 'FI vesi /ˈʋesi/'],
    languages: [],
    xsampa: 'v\\',
  },
  {
    symbol: 'ɹ',
    name: 'Voiced alveolar approximant',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'approximant',
    examples: ['EN red /ɹɛd/', 'EN car /kɑːɹ/'],
    languages: ['en'],
    xsampa: 'r\\',
  },
  {
    symbol: 'ɻ',
    name: 'Voiced retroflex approximant',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'approximant',
    examples: ['EN (US) run /ɻʌn/', 'ZH ròu /ɻôʊ/'],
    languages: ['en'],
    xsampa: 'r\\`',
  },
  {
    symbol: 'j',
    name: 'Voiced palatal approximant',
    category: 'consonant',
    voiced: true,
    place: 'palatal',
    manner: 'approximant',
    examples: ['EN yes /jɛs/', 'VI yêu /jəw˧˧/', 'FR yeux /jø/', 'DE ja /jaː/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'j',
  },
  {
    symbol: 'ɰ',
    name: 'Voiced velar approximant',
    category: 'consonant',
    voiced: true,
    place: 'velar',
    manner: 'approximant',
    examples: ['ES agua /ˈaɰwa/', 'KO 의사 /ɰisa/'],
    languages: ['es'],
    xsampa: 'M\\',
  },

  // Lateral approximants
  {
    symbol: 'l',
    name: 'Voiced alveolar lateral approximant',
    category: 'consonant',
    voiced: true,
    place: 'alveolar',
    manner: 'lateralApproximant',
    examples: ['EN let /lɛt/', 'VI là /la˨˩/', 'FR lune /lyn/'],
    languages: ['en', 'vi', 'fr', 'es', 'de'],
    xsampa: 'l',
  },
  {
    symbol: 'ɭ',
    name: 'Voiced retroflex lateral approximant',
    category: 'consonant',
    voiced: true,
    place: 'retroflex',
    manner: 'lateralApproximant',
    examples: ['SV pärla /ˈpæːɭa/', 'TA ள்'],
    languages: [],
    xsampa: 'l`',
  },
  {
    symbol: 'ʎ',
    name: 'Voiced palatal lateral approximant',
    category: 'consonant',
    voiced: true,
    place: 'palatal',
    manner: 'lateralApproximant',
    examples: ['IT figlio /ˈfiʎʎo/', 'ES calle /ˈkaʎe/'],
    languages: ['es'],
    xsampa: 'L',
  },
  {
    symbol: 'ʟ',
    name: 'Voiced velar lateral approximant',
    category: 'consonant',
    voiced: true,
    place: 'velar',
    manner: 'lateralApproximant',
    examples: ['Melpa paʟa'],
    languages: [],
    xsampa: 'L\\',
  },

  // Co-articulated common approximants (used in quick language filters & X-SAMPA)
  {
    symbol: 'w',
    name: 'Voiced labial-velar approximant',
    category: 'consonant',
    voiced: true,
    subGroup: 'coarticulated',
    examples: ['EN we /wiː/', 'VI hoa /hwa˧˧/', 'FR oui /wi/'],
    languages: ['en', 'vi', 'fr', 'es', 'ja'],
    xsampa: 'w',
  },
  {
    symbol: 'ɥ',
    name: 'Voiced labial-palatal approximant',
    category: 'consonant',
    voiced: true,
    subGroup: 'coarticulated',
    examples: ['FR nuit /nɥi/', 'FR huit /ɥit/'],
    languages: ['fr'],
    xsampa: 'H',
  },
  {
    symbol: 'ʍ',
    name: 'Voiceless labial-velar fricative',
    category: 'consonant',
    voiced: false,
    subGroup: 'coarticulated',
    examples: ['EN (Scottish) which /ʍɪtʃ/'],
    languages: ['en'],
    xsampa: 'W',
  },

  // === VOWELS (Trapezoid coordinates: viewBox 0 0 640 420) ===
  // Close (y=60)
  {
    symbol: 'i',
    name: 'Close front unrounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'front',
    rounded: false,
    svgX: 88,
    svgY: 60,
    examples: ['EN fleece /fliːs/', 'VI đi /ɗi˧˧/', 'FR si /si/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'i',
  },
  {
    symbol: 'y',
    name: 'Close front rounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'front',
    rounded: true,
    svgX: 132,
    svgY: 60,
    examples: ['FR tu /ty/', 'DE über /ˈyːbɐ/'],
    languages: ['fr', 'de'],
    xsampa: 'y',
  },
  {
    symbol: 'ɨ',
    name: 'Close central unrounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'central',
    rounded: false,
    svgX: 318,
    svgY: 60,
    examples: ['VI từ /tɨ˨˩/', 'EN roses /ˈroʊzɨz/'],
    languages: ['vi'],
    xsampa: '1',
  },
  {
    symbol: 'ʉ',
    name: 'Close central rounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'central',
    rounded: true,
    svgX: 362,
    svgY: 60,
    examples: ['SV hus /hʉːs/', 'EN (AU) goose /ɡʉːs/'],
    languages: [],
    xsampa: '}',
  },
  {
    symbol: 'ɯ',
    name: 'Close back unrounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'back',
    rounded: false,
    svgX: 548,
    svgY: 60,
    examples: ['JA す /sɯ/', 'VI mưa /mɯə˧˧/', 'TR ılık /ɯˈɫɯk/'],
    languages: ['vi', 'ja'],
    xsampa: 'M',
  },
  {
    symbol: 'u',
    name: 'Close back rounded vowel',
    category: 'vowel',
    height: 'close',
    backness: 'back',
    rounded: true,
    svgX: 592,
    svgY: 60,
    examples: ['EN goose /ɡuːs/', 'VI thu /tʰu˧˧/', 'ES uno /ˈuno/'],
    languages: ['en', 'vi', 'fr', 'es', 'de'],
    xsampa: 'u',
  },

  // Near-close (y=110)
  {
    symbol: 'ɪ',
    name: 'Near-close near-front unrounded vowel',
    category: 'vowel',
    height: 'nearClose',
    backness: 'front',
    rounded: false,
    svgX: 204,
    svgY: 110,
    examples: ['EN kit /kɪt/', 'DE Mitte /ˈmɪtə/'],
    languages: ['en', 'de'],
    xsampa: 'I',
  },
  {
    symbol: 'ʏ',
    name: 'Near-close near-front rounded vowel',
    category: 'vowel',
    height: 'nearClose',
    backness: 'front',
    rounded: true,
    svgX: 244,
    svgY: 110,
    examples: ['DE schützen /ˈʃʏtsn̩/', 'NL hut /ɦʏt/'],
    languages: ['de'],
    xsampa: 'Y',
  },
  {
    symbol: 'ʊ',
    name: 'Near-close near-back rounded vowel',
    category: 'vowel',
    height: 'nearClose',
    backness: 'back',
    rounded: true,
    svgX: 484,
    svgY: 110,
    examples: ['EN foot /fʊt/', 'DE Mund /mʊnt/'],
    languages: ['en', 'de'],
    xsampa: 'U',
  },

  // Close-mid (y=160)
  {
    symbol: 'e',
    name: 'Close-mid front unrounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'front',
    rounded: false,
    svgX: 153,
    svgY: 160,
    examples: ['VI lê /le˧˧/', 'FR été /ete/', 'ES mesa /ˈmesa/'],
    languages: ['vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'e',
  },
  {
    symbol: 'ø',
    name: 'Close-mid front rounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'front',
    rounded: true,
    svgX: 197,
    svgY: 160,
    examples: ['FR peu /pø/', 'DE schön /ʃøːn/'],
    languages: ['fr', 'de'],
    xsampa: '2',
  },
  {
    symbol: 'ɘ',
    name: 'Close-mid central unrounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'central',
    rounded: false,
    svgX: 351,
    svgY: 160,
    examples: ['EN (NZ) kit /kɘt/'],
    languages: [],
    xsampa: '@\\',
  },
  {
    symbol: 'ɵ',
    name: 'Close-mid central rounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'central',
    rounded: true,
    svgX: 395,
    svgY: 160,
    examples: ['SV dum /dɵm/', 'EN (AU) good /ɡɵd/'],
    languages: [],
    xsampa: '8',
  },
  {
    symbol: 'ɤ',
    name: 'Close-mid back unrounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'back',
    rounded: false,
    svgX: 548,
    svgY: 160,
    examples: ['VI mơ /mɤ˧˧/', 'ZH hē /xɤ́/'],
    languages: ['vi'],
    xsampa: '7',
  },
  {
    symbol: 'o',
    name: 'Close-mid back rounded vowel',
    category: 'vowel',
    height: 'closeMid',
    backness: 'back',
    rounded: true,
    svgX: 592,
    svgY: 160,
    examples: ['VI cô /ko˧˧/', 'FR beau /bo/', 'ES solo /ˈsolo/', 'JA ここ /koko/'],
    languages: ['vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'o',
  },

  // Mid (y=210)
  {
    symbol: 'ə',
    name: 'Mid central vowel (schwa)',
    category: 'vowel',
    height: 'mid',
    backness: 'central',
    rounded: false,
    svgX: 389,
    svgY: 210,
    examples: ['EN about /əˈbaʊt/', 'VI ơn /ʔəːn˧˧/', 'FR le /lə/', 'DE bitte /ˈbɪtə/'],
    languages: ['en', 'vi', 'fr', 'de'],
    xsampa: '@',
  },

  // Open-mid (y=260)
  {
    symbol: 'ɛ',
    name: 'Open-mid front unrounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'front',
    rounded: false,
    svgX: 218,
    svgY: 260,
    examples: ['EN dress /drɛs/', 'VI me /mɛ˧˧/', 'FR mère /mɛʁ/', 'DE Bett /bɛt/'],
    languages: ['en', 'vi', 'fr', 'de'],
    xsampa: 'E',
  },
  {
    symbol: 'œ',
    name: 'Open-mid front rounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'front',
    rounded: true,
    svgX: 262,
    svgY: 260,
    examples: ['FR peur /pœʁ/', 'DE Götter /ˈɡœtɐ/'],
    languages: ['fr', 'de'],
    xsampa: '9',
  },
  {
    symbol: 'ɜ',
    name: 'Open-mid central unrounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'central',
    rounded: false,
    svgX: 383,
    svgY: 260,
    examples: ['EN (RP) nurse /nɜːs/', 'EN (US) bird /bɜːrd/'],
    languages: ['en'],
    xsampa: '3',
  },
  {
    symbol: 'ɞ',
    name: 'Open-mid central rounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'central',
    rounded: true,
    svgX: 427,
    svgY: 260,
    examples: ['GA tomhaill /ˈtɞɫ̪/'],
    languages: [],
    xsampa: '3\\',
  },
  {
    symbol: 'ʌ',
    name: 'Open-mid back unrounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'back',
    rounded: false,
    svgX: 548,
    svgY: 260,
    examples: ['EN strut /strʌt/', 'VI ân /ʔʌn˧˧/'],
    languages: ['en', 'vi'],
    xsampa: 'V',
  },
  {
    symbol: 'ɔ',
    name: 'Open-mid back rounded vowel',
    category: 'vowel',
    height: 'openMid',
    backness: 'back',
    rounded: true,
    svgX: 592,
    svgY: 260,
    examples: ['EN thought /θɔːt/', 'VI co /kɔ˧˧/', 'FR port /pɔʁ/', 'DE doch /dɔx/'],
    languages: ['en', 'vi', 'fr', 'de'],
    xsampa: 'O',
  },

  // Near-open (y=310)
  {
    symbol: 'æ',
    name: 'Near-open front unrounded vowel',
    category: 'vowel',
    height: 'nearOpen',
    backness: 'front',
    rounded: false,
    svgX: 273,
    svgY: 310,
    examples: ['EN trap /træp/', 'EN cat /kæt/'],
    languages: ['en'],
    xsampa: '{',
  },
  {
    symbol: 'ɐ',
    name: 'Near-open central vowel',
    category: 'vowel',
    height: 'nearOpen',
    backness: 'central',
    rounded: false,
    svgX: 421,
    svgY: 310,
    examples: ['VI ắt /ʔɐt˧˥/', 'DE besser /ˈbɛsɐ/'],
    languages: ['vi', 'de'],
    xsampa: '6',
  },

  // Open (y=360)
  {
    symbol: 'a',
    name: 'Open front unrounded vowel',
    category: 'vowel',
    height: 'open',
    backness: 'front',
    rounded: false,
    svgX: 283,
    svgY: 360,
    examples: ['VI ba /ba˧˧/', 'FR patte /pat/', 'ES casa /ˈkasa/', 'JA あ /a/'],
    languages: ['vi', 'fr', 'es', 'de', 'ja'],
    xsampa: 'a',
  },
  {
    symbol: 'ɶ',
    name: 'Open front rounded vowel',
    category: 'vowel',
    height: 'open',
    backness: 'front',
    rounded: true,
    svgX: 327,
    svgY: 360,
    examples: ['AT (Vienna) Seil /sɶː/'],
    languages: [],
    xsampa: '&',
  },
  {
    symbol: 'ɑ',
    name: 'Open back unrounded vowel',
    category: 'vowel',
    height: 'open',
    backness: 'back',
    rounded: false,
    svgX: 548,
    svgY: 360,
    examples: ['EN palm /pɑːm/', 'FR pâte /pɑt/'],
    languages: ['en', 'fr'],
    xsampa: 'A',
  },
  {
    symbol: 'ɒ',
    name: 'Open back rounded vowel',
    category: 'vowel',
    height: 'open',
    backness: 'back',
    rounded: true,
    svgX: 592,
    svgY: 360,
    examples: ['EN (RP) lot /lɒt/'],
    languages: ['en'],
    xsampa: 'Q',
  },

  // === SUPRASEGMENTALS & TONES ===
  {
    symbol: 'ˈ',
    name: 'Primary stress',
    category: 'suprasegmental',
    subGroup: 'stress',
    examples: ['EN phonetics /fəˈnɛtɪks/'],
    languages: ['en', 'es', 'de'],
    xsampa: '"',
  },
  {
    symbol: 'ˌ',
    name: 'Secondary stress',
    category: 'suprasegmental',
    subGroup: 'stress',
    examples: ['EN phonetician /ˌfoʊnəˈtɪʃən/'],
    languages: ['en', 'de'],
    xsampa: '%',
  },
  {
    symbol: 'ː',
    name: 'Long (length mark)',
    category: 'suprasegmental',
    subGroup: 'length',
    examples: ['EN see /siː/', 'DE Staat /ʃtaːt/', 'JA おかあさん /okaːsaɴ/'],
    languages: ['en', 'de', 'ja'],
    xsampa: ':',
  },
  {
    symbol: 'ˑ',
    name: 'Half-long',
    category: 'suprasegmental',
    subGroup: 'length',
    examples: ['EN beat [biˑt]', 'ET saada [saˑdɑ]'],
    languages: ['en'],
    xsampa: ':\\',
  },
  {
    symbol: '\u0306',
    name: 'Extra-short',
    category: 'suprasegmental',
    subGroup: 'length',
    displayPrefix: true,
    examples: ['RO i [i\u0306]'],
    languages: [],
  },
  {
    symbol: '.',
    name: 'Syllable break',
    category: 'suprasegmental',
    subGroup: 'break',
    examples: ['EN /rɪ.ækt/'],
    languages: ['en', 'vi', 'fr', 'es', 'de', 'ja'],
    xsampa: '.',
  },
  {
    symbol: '|',
    name: 'Minor (foot) group',
    category: 'suprasegmental',
    subGroup: 'break',
    examples: ['Intonation phrase boundary'],
    languages: ['en', 'fr', 'de'],
    xsampa: '|',
  },
  {
    symbol: '‖',
    name: 'Major (intonation) group',
    category: 'suprasegmental',
    subGroup: 'break',
    examples: ['End of utterance / sentence'],
    languages: ['en', 'fr', 'de'],
    xsampa: '||',
  },
  {
    symbol: '‿',
    name: 'Linking (absence of a break)',
    category: 'suprasegmental',
    subGroup: 'break',
    examples: ['FR les‿amis /le.z‿a.mi/'],
    languages: ['fr', 'en', 'es'],
    xsampa: '-\\',
  },
  {
    symbol: '↗',
    name: 'Global rise',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Yes/no question rising pitch'],
    languages: ['en', 'fr', 'es', 'de'],
  },
  {
    symbol: '↘',
    name: 'Global fall',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Statement falling pitch'],
    languages: ['en', 'fr', 'es', 'de'],
  },
  // Chao tone letters
  {
    symbol: '˥',
    name: 'Extra high tone',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['ZH mā /ma˥/'],
    languages: ['vi'],
  },
  {
    symbol: '˦',
    name: 'High tone',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Level high pitch'],
    languages: ['vi'],
  },
  {
    symbol: '˧',
    name: 'Mid tone',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Level mid pitch'],
    languages: ['vi'],
  },
  {
    symbol: '˨',
    name: 'Low tone',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Level low pitch'],
    languages: ['vi'],
  },
  {
    symbol: '˩',
    name: 'Extra low tone',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['Lowest level pitch'],
    languages: ['vi'],
  },
  // Vietnamese tone contours (Northern / Hanoi)
  {
    symbol: '˧˧',
    name: 'Vietnamese ngang (level mid tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI ma /ma˧˧/'],
    languages: ['vi'],
  },
  {
    symbol: '˨˩',
    name: 'Vietnamese huyền (low falling tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI mà /ma˨˩/'],
    languages: ['vi'],
  },
  {
    symbol: '˧˥',
    name: 'Vietnamese sắc (high rising tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI má /ma˧˥/'],
    languages: ['vi'],
  },
  {
    symbol: '˧˩˧',
    name: 'Vietnamese hỏi (dipping tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI mả /ma˧˩˧/'],
    languages: ['vi'],
  },
  {
    symbol: '˧ˀ˥',
    name: 'Vietnamese ngã (creaky rising tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI mã /ma˧ˀ˥/'],
    languages: ['vi'],
  },
  {
    symbol: '˧ˀ˨',
    name: 'Vietnamese nặng (low glottalized tone)',
    category: 'suprasegmental',
    subGroup: 'tone',
    examples: ['VI mạ /ma˧ˀ˨/'],
    languages: ['vi'],
  },

  // === DIACRITICS ===
  {
    symbol: 'ʰ',
    name: 'Aspirated',
    category: 'diacritic',
    examples: ['EN pin [pʰɪn]', 'VI thờ [tʰəː˨˩]'],
    languages: ['en', 'vi', 'de'],
    xsampa: '_h',
  },
  {
    symbol: 'ʷ',
    name: 'Labialized',
    category: 'diacritic',
    examples: ['EN queen [kʷiːn]'],
    languages: ['en', 'fr'],
    xsampa: '_w',
  },
  {
    symbol: 'ʲ',
    name: 'Palatalized',
    category: 'diacritic',
    examples: ['RU нет [nʲet]'],
    languages: ['ja'],
    xsampa: '_j',
  },
  {
    symbol: 'ˠ',
    name: 'Velarized',
    category: 'diacritic',
    examples: ['EN dark l [ɫ] / [lˠ]'],
    languages: ['en'],
    xsampa: '_G',
  },
  {
    symbol: 'ˤ',
    name: 'Pharyngealized',
    category: 'diacritic',
    examples: ['AR ص [sˤ]'],
    languages: [],
    xsampa: '_?\\',
  },
  {
    symbol: 'ʼ',
    name: 'Ejective',
    category: 'diacritic',
    examples: ['KA პ [pʼ]'],
    languages: [],
    xsampa: '_>',
  },
  {
    symbol: '˞',
    name: 'Rhoticity (r-colored)',
    category: 'diacritic',
    examples: ['EN (US) better [ˈbɛɾə˞]'],
    languages: ['en'],
    xsampa: '_`',
  },
  {
    symbol: '\u0303',
    name: 'Nasalized',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['FR bon [bɔ̃]', 'EN man [mæ̃n]'],
    languages: ['fr', 'en'],
    xsampa: '_~',
  },
  {
    symbol: '\u0325',
    name: 'Voiceless',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN please [pl̥iːz]', 'JA すき [sɯ̥ki]'],
    languages: ['en', 'ja'],
    xsampa: '_0',
  },
  {
    symbol: '\u032C',
    name: 'Voiced',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN water [ˈwɔːt̬ər]'],
    languages: ['en'],
    xsampa: '_v',
  },
  {
    symbol: '\u032A',
    name: 'Dental',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['ES dos [d̪os]', 'EN eighth [eɪt̪θ]'],
    languages: ['es', 'en', 'vi'],
    xsampa: '_d',
  },
  {
    symbol: '\u0329',
    name: 'Syllabic',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN button [ˈbʌtn̩]', 'DE leben [ˈleːbm̩]'],
    languages: ['en', 'de'],
    xsampa: '_=',
  },
  {
    symbol: '\u032F',
    name: 'Non-syllabic',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN eye [aɪ̯]', 'ES aire [ˈai̯ɾe]'],
    languages: ['en', 'es', 'de'],
  },
  {
    symbol: '\u0330',
    name: 'Creaky voiced',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['VI ngã /ma˧ˀ˥/'],
    languages: ['vi'],
    xsampa: '_k',
  },
  {
    symbol: '\u0324',
    name: 'Breathy voiced',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['HI भ [b̤]'],
    languages: [],
    xsampa: '_t',
  },
  {
    symbol: '\u031F',
    name: 'Advanced',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN key [k̟iː]'],
    languages: ['en'],
    xsampa: '_+',
  },
  {
    symbol: '\u0320',
    name: 'Retracted',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN cool [k̠uːɫ]'],
    languages: ['en'],
    xsampa: '_-',
  },
  {
    symbol: '\u031D',
    name: 'Raised',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['ES dedo [d̪eð̝o]'],
    languages: ['es'],
    xsampa: '_r',
  },
  {
    symbol: '\u031E',
    name: 'Lowered',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['ES agua [ˈaɣ̞wa]'],
    languages: ['es'],
    xsampa: '_o',
  },
  {
    symbol: '\u0361',
    name: 'Tie bar (affricate / double articulation)',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['EN chip /t͡ʃɪp/', 'EN judge /d͡ʒʌd͡ʒ/'],
    languages: ['en', 'vi', 'de', 'ja'],
  },
  {
    symbol: '\u031A',
    name: 'No audible release (unreleased)',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['VI một [mot̚˧ˀ˨]', 'EN apt [æp̚t]'],
    languages: ['vi', 'en'],
  },
  {
    symbol: '\u033A',
    name: 'Apical',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['ES (Castilian) s [s̺]'],
    languages: ['es'],
    xsampa: '_a',
  },
  {
    symbol: '\u033B',
    name: 'Laminal',
    category: 'diacritic',
    displayPrefix: true,
    examples: ['FR t [t̻]'],
    languages: ['fr'],
    xsampa: '_m',
  },
];

const SYMBOL_MAP: ReadonlyMap<string, IpaSymbol> = new Map(
  IPA_SYMBOLS.map((entry) => [entry.symbol, entry]),
);

const PULMONIC_CELL_MAP: ReadonlyMap<string, { voiceless?: IpaSymbol; voiced?: IpaSymbol }> = (() => {
  const map = new Map<string, { voiceless?: IpaSymbol; voiced?: IpaSymbol }>();
  for (const sym of IPA_SYMBOLS) {
    if (sym.category !== 'consonant' || !sym.manner || !sym.place) continue;
    const key = `${sym.manner}:${sym.place}`;
    const existing = map.get(key) ?? {};
    if (sym.voiced) {
      existing.voiced = sym;
    } else {
      existing.voiceless = sym;
    }
    map.set(key, existing);
  }
  return map;
})();

export function findSymbol(symbol: string): IpaSymbol | undefined {
  return SYMBOL_MAP.get(symbol);
}

export function getPulmonicCell(
  manner: PulmonicManner,
  place: PulmonicPlace,
): { voiceless?: IpaSymbol; voiced?: IpaSymbol } {
  return PULMONIC_CELL_MAP.get(`${manner}:${place}`) ?? {};
}

export function getVowels(): IpaSymbol[] {
  return IPA_SYMBOLS.filter((s) => s.category === 'vowel');
}

export function getSuprasegmentals(): IpaSymbol[] {
  return IPA_SYMBOLS.filter((s) => s.category === 'suprasegmental');
}

export function getDiacritics(): IpaSymbol[] {
  return IPA_SYMBOLS.filter((s) => s.category === 'diacritic');
}

export function getSymbolsByLanguage(langId: LanguageFilterId): IpaSymbol[] {
  if (langId === 'all') return [...IPA_SYMBOLS];
  return IPA_SYMBOLS.filter((s) => s.languages.includes(langId));
}

export function getSymbolDisplayLabel(sym: IpaSymbol): string {
  return sym.displayPrefix ? `◌${sym.symbol}` : sym.symbol;
}

export function formatCodepoints(text: string): string {
  const chars = Array.from(text);
  if (chars.length === 0) return '';
  return chars
    .map((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
    })
    .join(' ');
}

export function inspectUnicode(text: string): UnicodeCodepointInfo[] {
  if (text.length > MAX_INPUT_LENGTH) {
    throw new Error('Input exceeds maximum allowed length.');
  }
  const chars = Array.from(text);
  return chars.map((ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    const hex = `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
    const knownSymbol = SYMBOL_MAP.get(ch);
    const name = knownSymbol
      ? knownSymbol.name
      : ch === ' '
        ? 'Space'
        : ch === '/'
          ? 'Solidus (phonemic delimiter)'
          : ch === '['
            ? 'Left square bracket (phonetic delimiter)'
            : ch === ']'
              ? 'Right square bracket (phonetic delimiter)'
              : ch === '\n'
                ? 'Line feed'
                : `Unicode character ${hex}`;
    return {
      char: ch,
      codepoint: cp,
      hex,
      decimal: cp,
      name,
      knownSymbol,
    };
  });
}

export function insertAtCursor(
  text: string,
  insertion: string,
  selectionStart: number,
  selectionEnd: number,
): { text: string; cursor: number } {
  const start = Math.max(0, Math.min(selectionStart, text.length));
  const end = Math.max(start, Math.min(selectionEnd, text.length));
  const next = text.slice(0, start) + insertion + text.slice(end);
  if (next.length > MAX_INPUT_LENGTH) {
    return { text, cursor: start };
  }
  return { text: next, cursor: start + insertion.length };
}

export function backspaceAtCursor(
  text: string,
  selectionStart: number,
  selectionEnd: number,
): { text: string; cursor: number } {
  const start = Math.max(0, Math.min(selectionStart, text.length));
  const end = Math.max(start, Math.min(selectionEnd, text.length));
  if (start !== end) {
    return { text: text.slice(0, start) + text.slice(end), cursor: start };
  }
  if (start === 0) {
    return { text, cursor: 0 };
  }
  const before = Array.from(text.slice(0, start));
  before.pop();
  const nextBefore = before.join('');
  return { text: nextBefore + text.slice(end), cursor: nextBefore.length };
}

export function detectWrapper(text: string): WrapperMode {
  const trimmed = text.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('/') && trimmed.endsWith('/')) {
    return 'phonemic';
  }
  if (trimmed.length >= 2 && trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return 'phonetic';
  }
  return 'none';
}

export function stripWrapper(text: string): string {
  const trimmed = text.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('/') && trimmed.endsWith('/')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']')))
  ) {
    return trimmed.slice(1, -1);
  }
  return text;
}

export function applyWrapper(text: string, mode: WrapperMode): string {
  const inner = stripWrapper(text);
  if (mode === 'phonemic') return `/${inner}/`;
  if (mode === 'phonetic') return `[${inner}]`;
  return inner;
}

const XSAMPA_TO_IPA_PAIRS: readonly (readonly [string, string])[] = [
  // 3+ char tokens first
  ['_?\\', 'ˤ'],
  ['r\\`', 'ɻ'],
  // 2 char tokens
  ['t`', 'ʈ'],
  ['d`', 'ɖ'],
  ['n`', 'ɳ'],
  ['r`', 'ɽ'],
  ['s`', 'ʂ'],
  ['z`', 'ʐ'],
  ['l`', 'ɭ'],
  ['p\\', 'ɸ'],
  ['B\\', 'ʙ'],
  ['G\\', 'ɢ'],
  ['J\\', 'ɟ'],
  ['K\\', 'ɮ'],
  ['L\\', 'ʟ'],
  ['M\\', 'ɰ'],
  ['N\\', 'ɴ'],
  ['R\\', 'ʀ'],
  ['X\\', 'ħ'],
  ['?\\', 'ʕ'],
  ['h\\', 'ɦ'],
  ['v\\', 'ʋ'],
  ['r\\', 'ɹ'],
  ['j\\', 'ʝ'],
  ['@\\', 'ɘ'],
  ['3\\', 'ɞ'],
  [':\\', 'ˑ'],
  ['-\\', '‿'],
  ['||', '‖'],
  ['_h', 'ʰ'],
  ['_w', 'ʷ'],
  ['_j', 'ʲ'],
  ['_G', 'ˠ'],
  ['_>', 'ʼ'],
  ['_`', '˞'],
  ['_~', '\u0303'],
  ['_0', '\u0325'],
  ['_v', '\u032C'],
  ['_d', '\u032A'],
  ['_a', '\u033A'],
  ['_m', '\u033B'],
  ['_=', '\u0329'],
  ['_k', '\u0330'],
  ['_t', '\u0324'],
  ['_+', '\u031F'],
  ['_-', '\u0320'],
  ['_r', '\u031D'],
  ['_o', '\u031E'],
  // 1 char tokens
  ['S', 'ʃ'],
  ['Z', 'ʒ'],
  ['T', 'θ'],
  ['D', 'ð'],
  ['N', 'ŋ'],
  ['J', 'ɲ'],
  ['C', 'ç'],
  ['G', 'ɣ'],
  ['B', 'β'],
  ['F', 'ɱ'],
  ['H', 'ɥ'],
  ['I', 'ɪ'],
  ['Y', 'ʏ'],
  ['U', 'ʊ'],
  ['E', 'ɛ'],
  ['O', 'ɔ'],
  ['V', 'ʌ'],
  ['A', 'ɑ'],
  ['Q', 'ɒ'],
  ['M', 'ɯ'],
  ['W', 'ʍ'],
  ['X', 'χ'],
  ['K', 'ɬ'],
  ['L', 'ʎ'],
  ['R', 'ʁ'],
  ['@', 'ə'],
  ['1', 'ɨ'],
  ['2', 'ø'],
  ['3', 'ɜ'],
  ['4', 'ɾ'],
  ['6', 'ɐ'],
  ['7', 'ɤ'],
  ['8', 'ɵ'],
  ['9', 'œ'],
  ['{', 'æ'],
  ['}', 'ʉ'],
  ['&', 'ɶ'],
  ['?', 'ʔ'],
  ['"', 'ˈ'],
  ['%', 'ˌ'],
  [':', 'ː'],
  ['g', 'ɡ'],
  ['~', '\u0303'],
];

const IPA_TO_XSAMPA_PAIRS: readonly (readonly [string, string])[] = XSAMPA_TO_IPA_PAIRS.filter(
  ([xs]) => xs !== '~',
)
  .map(([xs, ipa]) => [ipa, xs] as const)
  .sort((a, b) => b[0].length - a[0].length);

function replaceByLongestPrefix(
  input: string,
  pairs: readonly (readonly [string, string])[],
): string {
  if (input.length > MAX_INPUT_LENGTH) {
    throw new Error('Input exceeds maximum allowed length.');
  }
  const out: string[] = [];
  let i = 0;
  while (i < input.length) {
    let matched = false;
    for (const [src, dst] of pairs) {
      if (input.startsWith(src, i)) {
        out.push(dst);
        i += src.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const cp = input.codePointAt(i);
      if (cp !== undefined) {
        const ch = String.fromCodePoint(cp);
        out.push(ch);
        i += ch.length;
      } else {
        i += 1;
      }
    }
  }
  return out.join('');
}

export function xsampaToIpa(input: string): string {
  return replaceByLongestPrefix(input, XSAMPA_TO_IPA_PAIRS);
}

export function ipaToXsampa(input: string): string {
  return replaceByLongestPrefix(input, IPA_TO_XSAMPA_PAIRS);
}

// Trapezoid polygon corners (matching viewBox 0 0 640 420)
export const VOWEL_TRAPEZOID_POINTS = '110,60 570,60 570,360 305,360';
export const VOWEL_CENTRAL_LINE = { x1: 340, y1: 60, x2: 438, y2: 360 } as const;
export const VOWEL_GRID_LINES: readonly { y: number; x1: number; x2: number; height: VowelHeight }[] = [
  { y: 60, x1: 110, x2: 570, height: 'close' },
  { y: 160, x1: 175, x2: 570, height: 'closeMid' },
  { y: 260, x1: 240, x2: 570, height: 'openMid' },
  { y: 360, x1: 305, x2: 570, height: 'open' },
];
