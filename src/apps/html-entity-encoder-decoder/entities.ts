export type CodecDirection = 'encode' | 'decode';

export type EncodeMode =
  | 'minimal'
  | 'named'
  | 'decimal'
  | 'hex'
  | 'non-ascii'
  | 'all';

export type EntityCategory =
  | 'xml'
  | 'punctuation'
  | 'currency'
  | 'math'
  | 'arrows'
  | 'greek'
  | 'latin';

export type EntityEntry = {
  name: string;
  codePoint: number;
  char: string;
  category: EntityCategory;
  label: string;
  legacy?: boolean;
};

export type CodecErrorCode = 'limit';

export type EncodeOptions = {
  mode: EncodeMode;
  useAposEntity?: boolean;
};

export type EncodeResult =
  | {
      ok: false;
      error: CodecErrorCode;
    }
  | {
      ok: true;
      value: string;
      inputChars: number;
      outputChars: number;
      encodedCount: number;
      namedCount: number;
      numericCount: number;
      ratio: number;
      distribution: DistributionStats;
    };

export type DecodeOptions = {
  allowLegacy?: boolean;
  multiPass?: boolean;
  maxPasses?: number;
  mapWin1252?: boolean;
};

export type DecodeResult =
  | {
      ok: false;
      error: CodecErrorCode;
    }
  | {
      ok: true;
      value: string;
      inputChars: number;
      outputChars: number;
      entitiesDecoded: number;
      namedDecoded: number;
      decimalDecoded: number;
      hexDecoded: number;
      legacyDecoded: number;
      win1252Remapped: number;
      invalidNumericReplaced: number;
      passesUsed: number;
      doubleEncodedDetected: boolean;
      stillEncoded: boolean;
      ratio: number;
      distribution: DistributionStats;
    };

export type DistributionStats = {
  asciiSafe: number;
  reservedHtml: number;
  nonAscii: number;
  entities: number;
};

export type InspectorRow = {
  char: string;
  displayChar: string;
  codePoint: number;
  unicodeHex: string;
  utf8Hex: string;
  namedEntity: string | null;
  decimalEntity: string;
  hexEntity: string;
  count: number;
  isReserved: boolean;
  isNonAscii: boolean;
};

export type InspectorResult = {
  rows: InspectorRow[];
  totalUniqueInteresting: number;
  truncatedCount: number;
};

export type PresetId = 'typography' | 'xss' | 'double' | 'email' | 'math';

export type PresetDef = {
  id: PresetId;
  direction: CodecDirection;
  encodeMode: EncodeMode;
  multiPass: boolean;
  sample: string;
};

export const MAX_INPUT_LENGTH = 200_000;
export const DEFAULT_MAX_PASSES = 5;
export const DEFAULT_INSPECTOR_LIMIT = 60;

export const ENTITY_CATEGORIES: readonly EntityCategory[] = [
  'xml',
  'punctuation',
  'currency',
  'math',
  'arrows',
  'greek',
  'latin',
] as const;

type RawEntityTuple = [
  name: string,
  codePoint: number,
  category: EntityCategory,
  label: string,
  legacy?: boolean,
];

// Curated HTML5 named character references (all verified against WHATWG HTML5 spec).
const RAW_ENTITIES: readonly RawEntityTuple[] = [
  // Core XML / HTML Reserved (5)
  ['amp', 0x0026, 'xml', 'Ampersand', true],
  ['lt', 0x003c, 'xml', 'Less-than sign', true],
  ['gt', 0x003e, 'xml', 'Greater-than sign', true],
  ['quot', 0x0022, 'xml', 'Quotation mark', true],
  ['apos', 0x0027, 'xml', 'Apostrophe'],

  // Punctuation, Spaces & Typographic Symbols (47)
  ['nbsp', 0x00a0, 'punctuation', 'No-break space', true],
  ['ensp', 0x2002, 'punctuation', 'En space'],
  ['emsp', 0x2003, 'punctuation', 'Em space'],
  ['thinsp', 0x2009, 'punctuation', 'Thin space'],
  ['zwnj', 0x200c, 'punctuation', 'Zero-width non-joiner'],
  ['zwj', 0x200d, 'punctuation', 'Zero-width joiner'],
  ['lrm', 0x200e, 'punctuation', 'Left-to-right mark'],
  ['rlm', 0x200f, 'punctuation', 'Right-to-left mark'],
  ['shy', 0x00ad, 'punctuation', 'Soft hyphen', true],
  ['ndash', 0x2013, 'punctuation', 'En dash'],
  ['mdash', 0x2014, 'punctuation', 'Em dash'],
  ['hellip', 0x2026, 'punctuation', 'Horizontal ellipsis'],
  ['lsquo', 0x2018, 'punctuation', 'Left single quote'],
  ['rsquo', 0x2019, 'punctuation', 'Right single quote'],
  ['sbquo', 0x201a, 'punctuation', 'Single low-9 quote'],
  ['ldquo', 0x201c, 'punctuation', 'Left double quote'],
  ['rdquo', 0x201d, 'punctuation', 'Right double quote'],
  ['bdquo', 0x201e, 'punctuation', 'Double low-9 quote'],
  ['laquo', 0x00ab, 'punctuation', 'Left guillemet', true],
  ['raquo', 0x00bb, 'punctuation', 'Right guillemet', true],
  ['lsaquo', 0x2039, 'punctuation', 'Single left guillemet'],
  ['rsaquo', 0x203a, 'punctuation', 'Single right guillemet'],
  ['bull', 0x2022, 'punctuation', 'Bullet'],
  ['middot', 0x00b7, 'punctuation', 'Middle dot', true],
  ['dagger', 0x2020, 'punctuation', 'Dagger'],
  ['Dagger', 0x2021, 'punctuation', 'Double dagger'],
  ['sect', 0x00a7, 'punctuation', 'Section sign', true],
  ['para', 0x00b6, 'punctuation', 'Pilcrow / paragraph', true],
  ['copy', 0x00a9, 'punctuation', 'Copyright sign', true],
  ['reg', 0x00ae, 'punctuation', 'Registered sign', true],
  ['trade', 0x2122, 'punctuation', 'Trade mark sign'],
  ['iexcl', 0x00a1, 'punctuation', 'Inverted exclamation', true],
  ['iquest', 0x00bf, 'punctuation', 'Inverted question mark', true],
  ['prime', 0x2032, 'punctuation', 'Prime (feet / min)'],
  ['Prime', 0x2033, 'punctuation', 'Double prime (in / sec)'],
  ['brvbar', 0x00a6, 'punctuation', 'Broken vertical bar', true],
  ['macr', 0x00af, 'punctuation', 'Macron', true],
  ['acute', 0x00b4, 'punctuation', 'Acute accent', true],
  ['cedil', 0x00b8, 'punctuation', 'Cedilla', true],
  ['uml', 0x00a8, 'punctuation', 'Diaeresis', true],
  ['ordf', 0x00aa, 'punctuation', 'Feminine ordinal', true],
  ['ordm', 0x00ba, 'punctuation', 'Masculine ordinal', true],
  ['spades', 0x2660, 'punctuation', 'Black spade suit'],
  ['clubs', 0x2663, 'punctuation', 'Black club suit'],
  ['hearts', 0x2665, 'punctuation', 'Black heart suit'],
  ['diams', 0x2666, 'punctuation', 'Black diamond suit'],
  ['loz', 0x25ca, 'punctuation', 'Lozenge'],

  // Currency (7)
  ['dollar', 0x0024, 'currency', 'Dollar sign'],
  ['cent', 0x00a2, 'currency', 'Cent sign', true],
  ['pound', 0x00a3, 'currency', 'Pound sign', true],
  ['curren', 0x00a4, 'currency', 'Currency sign', true],
  ['yen', 0x00a5, 'currency', 'Yen sign', true],
  ['euro', 0x20ac, 'currency', 'Euro sign'],
  ['fnof', 0x0192, 'currency', 'Latin f with hook (florin)'],

  // Math & Logic (52)
  ['plusmn', 0x00b1, 'math', 'Plus-minus sign', true],
  ['times', 0x00d7, 'math', 'Multiplication sign', true],
  ['divide', 0x00f7, 'math', 'Division sign', true],
  ['minus', 0x2212, 'math', 'Minus sign'],
  ['frasl', 0x2044, 'math', 'Fraction slash'],
  ['lowast', 0x2217, 'math', 'Asterisk operator'],
  ['sdot', 0x22c5, 'math', 'Dot operator'],
  ['deg', 0x00b0, 'math', 'Degree sign', true],
  ['sup1', 0x00b9, 'math', 'Superscript one', true],
  ['sup2', 0x00b2, 'math', 'Superscript two', true],
  ['sup3', 0x00b3, 'math', 'Superscript three', true],
  ['frac14', 0x00bc, 'math', 'Vulgar fraction 1/4', true],
  ['frac12', 0x00bd, 'math', 'Vulgar fraction 1/2', true],
  ['frac34', 0x00be, 'math', 'Vulgar fraction 3/4', true],
  ['micro', 0x00b5, 'math', 'Micro sign', true],
  ['permil', 0x2030, 'math', 'Per mille sign'],
  ['not', 0x00ac, 'math', 'Not sign', true],
  ['forall', 0x2200, 'math', 'For all'],
  ['exist', 0x2203, 'math', 'There exists'],
  ['empty', 0x2205, 'math', 'Empty set'],
  ['nabla', 0x2207, 'math', 'Nabla'],
  ['part', 0x2202, 'math', 'Partial differential'],
  ['isin', 0x2208, 'math', 'Element of'],
  ['notin', 0x2209, 'math', 'Not an element of'],
  ['ni', 0x220b, 'math', 'Contains as member'],
  ['prod', 0x220f, 'math', 'N-ary product'],
  ['sum', 0x2211, 'math', 'N-ary summation'],
  ['radic', 0x221a, 'math', 'Square root'],
  ['prop', 0x221d, 'math', 'Proportional to'],
  ['infin', 0x221e, 'math', 'Infinity'],
  ['ang', 0x2220, 'math', 'Angle'],
  ['and', 0x2227, 'math', 'Logical and'],
  ['or', 0x2228, 'math', 'Logical or'],
  ['cap', 0x2229, 'math', 'Intersection'],
  ['cup', 0x222a, 'math', 'Union'],
  ['int', 0x222b, 'math', 'Integral'],
  ['there4', 0x2234, 'math', 'Therefore'],
  ['sim', 0x223c, 'math', 'Tilde operator'],
  ['cong', 0x2245, 'math', 'Approximately equal to'],
  ['asymp', 0x2248, 'math', 'Almost equal to'],
  ['ne', 0x2260, 'math', 'Not equal to'],
  ['equiv', 0x2261, 'math', 'Identical to'],
  ['le', 0x2264, 'math', 'Less-than or equal to'],
  ['ge', 0x2265, 'math', 'Greater-than or equal to'],
  ['sub', 0x2282, 'math', 'Subset of'],
  ['sup', 0x2283, 'math', 'Superset of'],
  ['nsub', 0x2284, 'math', 'Not a subset of'],
  ['sube', 0x2286, 'math', 'Subset of or equal to'],
  ['supe', 0x2287, 'math', 'Superset of or equal to'],
  ['oplus', 0x2295, 'math', 'Circled plus'],
  ['otimes', 0x2297, 'math', 'Circled times'],
  ['perp', 0x22a5, 'math', 'Up tack (perpendicular)'],

  // Arrows (18)
  ['larr', 0x2190, 'arrows', 'Leftwards arrow'],
  ['uarr', 0x2191, 'arrows', 'Upwards arrow'],
  ['rarr', 0x2192, 'arrows', 'Rightwards arrow'],
  ['darr', 0x2193, 'arrows', 'Downwards arrow'],
  ['harr', 0x2194, 'arrows', 'Left right arrow'],
  ['crarr', 0x21b5, 'arrows', 'Carriage return arrow'],
  ['lArr', 0x21d0, 'arrows', 'Leftwards double arrow'],
  ['uArr', 0x21d1, 'arrows', 'Upwards double arrow'],
  ['rArr', 0x21d2, 'arrows', 'Rightwards double arrow'],
  ['dArr', 0x21d3, 'arrows', 'Downwards double arrow'],
  ['hArr', 0x21d4, 'arrows', 'Left right double arrow'],
  ['nwarr', 0x2196, 'arrows', 'North west arrow'],
  ['nearr', 0x2197, 'arrows', 'North east arrow'],
  ['searr', 0x2198, 'arrows', 'South east arrow'],
  ['swarr', 0x2199, 'arrows', 'South west arrow'],
  ['xlarr', 0x27f5, 'arrows', 'Long leftwards arrow'],
  ['xrarr', 0x27f6, 'arrows', 'Long rightwards arrow'],
  ['xharr', 0x27f7, 'arrows', 'Long left right arrow'],

  // Greek Letters (52)
  ['Alpha', 0x0391, 'greek', 'Greek capital Alpha'],
  ['Beta', 0x0392, 'greek', 'Greek capital Beta'],
  ['Gamma', 0x0393, 'greek', 'Greek capital Gamma'],
  ['Delta', 0x0394, 'greek', 'Greek capital Delta'],
  ['Epsilon', 0x0395, 'greek', 'Greek capital Epsilon'],
  ['Zeta', 0x0396, 'greek', 'Greek capital Zeta'],
  ['Eta', 0x0397, 'greek', 'Greek capital Eta'],
  ['Theta', 0x0398, 'greek', 'Greek capital Theta'],
  ['Iota', 0x0399, 'greek', 'Greek capital Iota'],
  ['Kappa', 0x039a, 'greek', 'Greek capital Kappa'],
  ['Lambda', 0x039b, 'greek', 'Greek capital Lambda'],
  ['Mu', 0x039c, 'greek', 'Greek capital Mu'],
  ['Nu', 0x039d, 'greek', 'Greek capital Nu'],
  ['Xi', 0x039e, 'greek', 'Greek capital Xi'],
  ['Omicron', 0x039f, 'greek', 'Greek capital Omicron'],
  ['Pi', 0x03a0, 'greek', 'Greek capital Pi'],
  ['Rho', 0x03a1, 'greek', 'Greek capital Rho'],
  ['Sigma', 0x03a3, 'greek', 'Greek capital Sigma'],
  ['Tau', 0x03a4, 'greek', 'Greek capital Tau'],
  ['Upsilon', 0x03a5, 'greek', 'Greek capital Upsilon'],
  ['Phi', 0x03a6, 'greek', 'Greek capital Phi'],
  ['Chi', 0x03a7, 'greek', 'Greek capital Chi'],
  ['Psi', 0x03a8, 'greek', 'Greek capital Psi'],
  ['Omega', 0x03a9, 'greek', 'Greek capital Omega'],
  ['alpha', 0x03b1, 'greek', 'Greek small alpha'],
  ['beta', 0x03b2, 'greek', 'Greek small beta'],
  ['gamma', 0x03b3, 'greek', 'Greek small gamma'],
  ['delta', 0x03b4, 'greek', 'Greek small delta'],
  ['epsilon', 0x03b5, 'greek', 'Greek small epsilon'],
  ['zeta', 0x03b6, 'greek', 'Greek small zeta'],
  ['eta', 0x03b7, 'greek', 'Greek small eta'],
  ['theta', 0x03b8, 'greek', 'Greek small theta'],
  ['iota', 0x03b9, 'greek', 'Greek small iota'],
  ['kappa', 0x03ba, 'greek', 'Greek small kappa'],
  ['lambda', 0x03bb, 'greek', 'Greek small lambda'],
  ['mu', 0x03bc, 'greek', 'Greek small mu'],
  ['nu', 0x03bd, 'greek', 'Greek small nu'],
  ['xi', 0x03be, 'greek', 'Greek small xi'],
  ['omicron', 0x03bf, 'greek', 'Greek small omicron'],
  ['pi', 0x03c0, 'greek', 'Greek small pi'],
  ['rho', 0x03c1, 'greek', 'Greek small rho'],
  ['sigmaf', 0x03c2, 'greek', 'Greek small final sigma'],
  ['sigma', 0x03c3, 'greek', 'Greek small sigma'],
  ['tau', 0x03c4, 'greek', 'Greek small tau'],
  ['upsilon', 0x03c5, 'greek', 'Greek small upsilon'],
  ['phi', 0x03c6, 'greek', 'Greek small phi'],
  ['chi', 0x03c7, 'greek', 'Greek small chi'],
  ['psi', 0x03c8, 'greek', 'Greek small psi'],
  ['omega', 0x03c9, 'greek', 'Greek small omega'],
  ['thetasym', 0x03d1, 'greek', 'Greek theta symbol'],
  ['upsih', 0x03d2, 'greek', 'Greek upsilon with hook'],
  ['piv', 0x03d6, 'greek', 'Greek pi symbol'],

  // Latin Accented (67)
  ['Agrave', 0x00c0, 'latin', 'Latin capital A with grave', true],
  ['Aacute', 0x00c1, 'latin', 'Latin capital A with acute', true],
  ['Acirc', 0x00c2, 'latin', 'Latin capital A with circumflex', true],
  ['Atilde', 0x00c3, 'latin', 'Latin capital A with tilde', true],
  ['Auml', 0x00c4, 'latin', 'Latin capital A with diaeresis', true],
  ['Aring', 0x00c5, 'latin', 'Latin capital A with ring above', true],
  ['AElig', 0x00c6, 'latin', 'Latin capital AE', true],
  ['Ccedil', 0x00c7, 'latin', 'Latin capital C with cedilla', true],
  ['Egrave', 0x00c8, 'latin', 'Latin capital E with grave', true],
  ['Eacute', 0x00c9, 'latin', 'Latin capital E with acute', true],
  ['Ecirc', 0x00ca, 'latin', 'Latin capital E with circumflex', true],
  ['Euml', 0x00cb, 'latin', 'Latin capital E with diaeresis', true],
  ['Igrave', 0x00cc, 'latin', 'Latin capital I with grave', true],
  ['Iacute', 0x00cd, 'latin', 'Latin capital I with acute', true],
  ['Icirc', 0x00ce, 'latin', 'Latin capital I with circumflex', true],
  ['Iuml', 0x00cf, 'latin', 'Latin capital I with diaeresis', true],
  ['ETH', 0x00d0, 'latin', 'Latin capital ETH', true],
  ['Ntilde', 0x00d1, 'latin', 'Latin capital N with tilde', true],
  ['Ograve', 0x00d2, 'latin', 'Latin capital O with grave', true],
  ['Oacute', 0x00d3, 'latin', 'Latin capital O with acute', true],
  ['Ocirc', 0x00d4, 'latin', 'Latin capital O with circumflex', true],
  ['Otilde', 0x00d5, 'latin', 'Latin capital O with tilde', true],
  ['Ouml', 0x00d6, 'latin', 'Latin capital O with diaeresis', true],
  ['Oslash', 0x00d8, 'latin', 'Latin capital O with stroke', true],
  ['Ugrave', 0x00d9, 'latin', 'Latin capital U with grave', true],
  ['Uacute', 0x00da, 'latin', 'Latin capital U with acute', true],
  ['Ucirc', 0x00db, 'latin', 'Latin capital U with circumflex', true],
  ['Uuml', 0x00dc, 'latin', 'Latin capital U with diaeresis', true],
  ['Yacute', 0x00dd, 'latin', 'Latin capital Y with acute', true],
  ['THORN', 0x00de, 'latin', 'Latin capital THORN', true],
  ['szlig', 0x00df, 'latin', 'Latin small sharp s', true],
  ['agrave', 0x00e0, 'latin', 'Latin small a with grave', true],
  ['aacute', 0x00e1, 'latin', 'Latin small a with acute', true],
  ['acirc', 0x00e2, 'latin', 'Latin small a with circumflex', true],
  ['atilde', 0x00e3, 'latin', 'Latin small a with tilde', true],
  ['auml', 0x00e4, 'latin', 'Latin small a with diaeresis', true],
  ['aring', 0x00e5, 'latin', 'Latin small a with ring above', true],
  ['aelig', 0x00e6, 'latin', 'Latin small ae', true],
  ['ccedil', 0x00e7, 'latin', 'Latin small c with cedilla', true],
  ['egrave', 0x00e8, 'latin', 'Latin small e with grave', true],
  ['eacute', 0x00e9, 'latin', 'Latin small e with acute', true],
  ['ecirc', 0x00ea, 'latin', 'Latin small e with circumflex', true],
  ['euml', 0x00eb, 'latin', 'Latin small e with diaeresis', true],
  ['igrave', 0x00ec, 'latin', 'Latin small i with grave', true],
  ['iacute', 0x00ed, 'latin', 'Latin small i with acute', true],
  ['icirc', 0x00ee, 'latin', 'Latin small i with circumflex', true],
  ['iuml', 0x00ef, 'latin', 'Latin small i with diaeresis', true],
  ['eth', 0x00f0, 'latin', 'Latin small eth', true],
  ['ntilde', 0x00f1, 'latin', 'Latin small n with tilde', true],
  ['ograve', 0x00f2, 'latin', 'Latin small o with grave', true],
  ['oacute', 0x00f3, 'latin', 'Latin small o with acute', true],
  ['ocirc', 0x00f4, 'latin', 'Latin small o with circumflex', true],
  ['otilde', 0x00f5, 'latin', 'Latin small o with tilde', true],
  ['ouml', 0x00f6, 'latin', 'Latin small o with diaeresis', true],
  ['oslash', 0x00f8, 'latin', 'Latin small o with stroke', true],
  ['ugrave', 0x00f9, 'latin', 'Latin small u with grave', true],
  ['uacute', 0x00fa, 'latin', 'Latin small u with acute', true],
  ['ucirc', 0x00fb, 'latin', 'Latin small u with circumflex', true],
  ['uuml', 0x00fc, 'latin', 'Latin small u with diaeresis', true],
  ['yacute', 0x00fd, 'latin', 'Latin small y with acute', true],
  ['thorn', 0x00fe, 'latin', 'Latin small thorn', true],
  ['yuml', 0x00ff, 'latin', 'Latin small y with diaeresis', true],
  ['OElig', 0x0152, 'latin', 'Latin capital ligature OE'],
  ['oelig', 0x0153, 'latin', 'Latin small ligature oe'],
  ['Scaron', 0x0160, 'latin', 'Latin capital S with caron'],
  ['scaron', 0x0161, 'latin', 'Latin small s with caron'],
  ['Yuml', 0x0178, 'latin', 'Latin capital Y with diaeresis'],
];

export const ENTITY_REFERENCE: readonly EntityEntry[] = RAW_ENTITIES.map(
  ([name, codePoint, category, label, legacy]) => ({
    name,
    codePoint,
    char: String.fromCodePoint(codePoint),
    category,
    label,
    ...(legacy ? { legacy: true } : {}),
  }),
);

// Fast lookup maps.
const NAME_TO_CODE_POINT = new Map<string, number>();
const CODE_POINT_TO_NAME = new Map<number, string>();
const LEGACY_NAMES = new Set<string>();

// Additional common HTML5 aliases recognized when decoding.
const EXTRA_DECODE_ALIASES: ReadonlyArray<readonly [string, number]> = [
  ['real', 0x211c],
  ['image', 0x2111],
  ['weierp', 0x2118],
  ['alefsym', 0x2135],
  ['lceil', 0x2308],
  ['rceil', 0x2309],
  ['lfloor', 0x230a],
  ['rfloor', 0x230b],
  ['lang', 0x27e8],
  ['rang', 0x27e9],
  ['olt', 0x29c0],
  ['ogt', 0x29c1],
  ['bull', 0x2022],
  ['tilde', 0x02dc],
  ['circ', 0x02c6],
  ['check', 0x2713],
  ['cross', 0x2717],
  ['star', 0x2606],
  ['starf', 0x2605],
  ['phone', 0x260e],
  ['commat', 0x0040],
  ['num', 0x0023],
  ['percnt', 0x0025],
  ['lpar', 0x0028],
  ['rpar', 0x0029],
  ['ast', 0x002a],
  ['plus', 0x002b],
  ['comma', 0x002c],
  ['period', 0x002e],
  ['sol', 0x002f],
  ['colon', 0x003a],
  ['semi', 0x003b],
  ['equals', 0x003d],
  ['quest', 0x003f],
  ['lsqb', 0x005b],
  ['bsol', 0x005c],
  ['rsqb', 0x005d],
  ['Hat', 0x005e],
  ['lowbar', 0x005f],
  ['grave', 0x0060],
  ['lcub', 0x007b],
  ['verbar', 0x007c],
  ['rcub', 0x007d],
  ['NewLine', 0x000a],
  ['Tab', 0x0009],
];

for (const entry of ENTITY_REFERENCE) {
  if (!NAME_TO_CODE_POINT.has(entry.name)) {
    NAME_TO_CODE_POINT.set(entry.name, entry.codePoint);
  }
  // Keep `dollar` out of reverse-encoding for plain ASCII text readability in `named` mode.
  if (entry.codePoint !== 0x0024 && !CODE_POINT_TO_NAME.has(entry.codePoint)) {
    CODE_POINT_TO_NAME.set(entry.codePoint, entry.name);
  }
  if (entry.legacy) {
    LEGACY_NAMES.add(entry.name);
  }
}

for (const [alias, cp] of EXTRA_DECODE_ALIASES) {
  if (!NAME_TO_CODE_POINT.has(alias)) {
    NAME_TO_CODE_POINT.set(alias, cp);
  }
}

// WHATWG HTML5 numeric character reference Windows-1252 replacement table (0x80..0x9F).
const WIN1252_MAP: Readonly<Record<number, number>> = {
  0x80: 0x20ac, // €
  0x82: 0x201a, // ‚
  0x83: 0x0192, // ƒ
  0x84: 0x201e, // „
  0x85: 0x2026, // …
  0x86: 0x2020, // †
  0x87: 0x2021, // ‡
  0x88: 0x02c6, // ˆ
  0x89: 0x2030, // ‰
  0x8a: 0x0160, // Š
  0x8b: 0x2039, // ‹
  0x8c: 0x0152, // Œ
  0x8e: 0x017d, // Ž
  0x91: 0x2018, // ‘
  0x92: 0x2019, // ’
  0x93: 0x201c, // “
  0x94: 0x201d, // ”
  0x95: 0x2022, // •
  0x96: 0x2013, // –
  0x97: 0x2014, // —
  0x98: 0x02dc, // ˜
  0x99: 0x2122, // ™
  0x9a: 0x0161, // š
  0x9b: 0x203a, // ›
  0x9c: 0x0153, // œ
  0x9e: 0x017e, // ž
  0x9f: 0x0178, // Ÿ
};

const RESERVED_HTML_SET = new Set([0x26, 0x3c, 0x3e, 0x22, 0x27]);

const LEGACY_SORTED_NAMES = Array.from(LEGACY_NAMES).sort((a, b) => b.length - a.length);

// Invisible / whitespace glyphs get readable placeholder tags in the inspector.
const SPECIAL_DISPLAY_MAP: Readonly<Record<number, string>> = {
  0x0020: 'SP',
  0x00a0: 'NBSP',
  0x00ad: 'SHY',
  0x2002: 'ENSP',
  0x2003: 'EMSP',
  0x2009: 'THSP',
  0x200c: 'ZWNJ',
  0x200d: 'ZWJ',
  0x200e: 'LRM',
  0x200f: 'RLM',
  0x0009: 'TAB',
  0x000a: 'LF',
  0x000d: 'CR',
};

export const PRESETS: readonly PresetDef[] = [
  {
    id: 'typography',
    direction: 'encode',
    encodeMode: 'named',
    multiPass: true,
    sample: 'Café naïve — “RunLumi © 2026” costs €19.99 & £15.50… 🚀',
  },
  {
    id: 'xss',
    direction: 'encode',
    encodeMode: 'minimal',
    multiPass: true,
    sample: `<script>alert("XSS & 'cookies'!")</script><img src=x onerror="steal()">`,
  },
  {
    id: 'double',
    direction: 'decode',
    encodeMode: 'minimal',
    multiPass: true,
    sample: '&amp;lt;p&amp;gt;Caf&amp;eacute; &amp;amp; Tea &amp;#x2014; &amp;copy; 2026&amp;lt;/p&amp;gt;',
  },
  {
    id: 'email',
    direction: 'encode',
    encodeMode: 'all',
    multiPass: true,
    sample: 'hello@runlumi.app',
  },
  {
    id: 'math',
    direction: 'encode',
    encodeMode: 'named',
    multiPass: true,
    sample: '∀x ∈ ℝ: ∑(α² + β²) ≥ π × √Δ → ∞ (±0.01°)',
  },
] as const;

export const DEFAULT_PRESET: PresetDef = PRESETS[0];

export function formatUnicodeHex(codePoint: number): string {
  const hex = codePoint.toString(16).toUpperCase();
  return 'U+' + (hex.length < 4 ? hex.padStart(4, '0') : hex);
}

export function formatDecimalEntity(codePoint: number): string {
  return `&#${codePoint};`;
}

export function formatHexEntity(codePoint: number): string {
  return `&#x${codePoint.toString(16).toUpperCase()};`;
}

export function formatUtf8Bytes(codePoint: number): string {
  const bytes: number[] = [];
  if (codePoint <= 0x7f) {
    bytes.push(codePoint);
  } else if (codePoint <= 0x7ff) {
    bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
  } else if (codePoint <= 0xffff) {
    bytes.push(
      0xe0 | (codePoint >> 12),
      0x80 | ((codePoint >> 6) & 0x3f),
      0x80 | (codePoint & 0x3f),
    );
  } else if (codePoint <= 0x10ffff) {
    bytes.push(
      0xf0 | (codePoint >> 18),
      0x80 | ((codePoint >> 12) & 0x3f),
      0x80 | ((codePoint >> 6) & 0x3f),
      0x80 | (codePoint & 0x3f),
    );
  }
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function getDisplayGlyph(codePoint: number): string {
  if (SPECIAL_DISPLAY_MAP[codePoint]) return SPECIAL_DISPLAY_MAP[codePoint];
  if (codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f)) {
    return `0x${codePoint.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  return String.fromCodePoint(codePoint);
}

export function countCodePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i)!;
    count++;
    if (cp > 0xffff) i++;
  }
  return count;
}

function measureTextBuckets(text: string): {
  asciiSafe: number;
  reservedHtml: number;
  nonAscii: number;
} {
  let asciiSafe = 0;
  let reservedHtml = 0;
  let nonAscii = 0;
  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i)!;
    if (cp > 0xffff) i++;
    if (RESERVED_HTML_SET.has(cp)) {
      reservedHtml++;
    } else if (cp > 0x7f) {
      nonAscii++;
    } else {
      asciiSafe++;
    }
  }
  return { asciiSafe, reservedHtml, nonAscii };
}

function encodeMinimalChar(cp: number, useAposEntity: boolean): string | null {
  switch (cp) {
    case 0x26:
      return '&amp;';
    case 0x3c:
      return '&lt;';
    case 0x3e:
      return '&gt;';
    case 0x22:
      return '&quot;';
    case 0x27:
      return useAposEntity ? '&apos;' : '&#39;';
    default:
      return null;
  }
}

export function encodeHtmlEntities(
  input: string,
  options: EncodeOptions,
): EncodeResult {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'limit' };
  }

  const { mode, useAposEntity = false } = options;
  const parts: string[] = [];
  let inputChars = 0;
  let encodedCount = 0;
  let namedCount = 0;
  let numericCount = 0;

  for (let i = 0; i < input.length; i++) {
    const cp = input.codePointAt(i)!;
    const rawChar = cp > 0xffff ? input.slice(i, i + 2) : input[i];
    if (cp > 0xffff) i++;
    inputChars++;

    if (mode === 'minimal') {
      const escaped = encodeMinimalChar(cp, useAposEntity);
      if (escaped) {
        parts.push(escaped);
        encodedCount++;
        if (escaped.startsWith('&#')) numericCount++;
        else namedCount++;
      } else {
        parts.push(rawChar);
      }
      continue;
    }

    if (mode === 'named') {
      if (cp === 0x27) {
        const escaped = '&apos;';
        parts.push(escaped);
        encodedCount++;
        namedCount++;
        continue;
      }
      const name = CODE_POINT_TO_NAME.get(cp);
      if (name) {
        parts.push(`&${name};`);
        encodedCount++;
        namedCount++;
      } else if (cp > 0x7f) {
        parts.push(formatHexEntity(cp));
        encodedCount++;
        numericCount++;
      } else {
        parts.push(rawChar);
      }
      continue;
    }

    if (mode === 'decimal') {
      if (RESERVED_HTML_SET.has(cp) || cp > 0x7f) {
        parts.push(formatDecimalEntity(cp));
        encodedCount++;
        numericCount++;
      } else {
        parts.push(rawChar);
      }
      continue;
    }

    if (mode === 'hex') {
      if (RESERVED_HTML_SET.has(cp) || cp > 0x7f) {
        parts.push(formatHexEntity(cp));
        encodedCount++;
        numericCount++;
      } else {
        parts.push(rawChar);
      }
      continue;
    }

    if (mode === 'non-ascii') {
      if (cp > 0x7f) {
        parts.push(formatDecimalEntity(cp));
        encodedCount++;
        numericCount++;
      } else {
        parts.push(rawChar);
      }
      continue;
    }

    // mode === 'all' (preserve line breaks for multiline readability)
    if (cp === 0x0a || cp === 0x0d) {
      parts.push(rawChar);
    } else {
      parts.push(formatDecimalEntity(cp));
      encodedCount++;
      numericCount++;
    }
  }

  const value = parts.join('');
  const outputChars = countCodePoints(value);
  const buckets = measureTextBuckets(input);
  const ratio = inputChars > 0 ? (outputChars - inputChars) / inputChars : 0;

  return {
    ok: true,
    value,
    inputChars,
    outputChars,
    encodedCount,
    namedCount,
    numericCount,
    ratio,
    distribution: {
      asciiSafe: buckets.asciiSafe,
      reservedHtml: buckets.reservedHtml,
      nonAscii: buckets.nonAscii,
      entities: encodedCount,
    },
  };
}

type SinglePassStats = {
  output: string;
  entitiesDecoded: number;
  namedDecoded: number;
  decimalDecoded: number;
  hexDecoded: number;
  legacyDecoded: number;
  win1252Remapped: number;
  invalidNumericReplaced: number;
};

function decodeNumericCodePoint(
  rawValue: number,
  mapWin1252: boolean,
): { char: string; win1252: boolean; invalid: boolean } {
  if (rawValue === 0 || (rawValue >= 0xd800 && rawValue <= 0xdfff) || rawValue > 0x10ffff) {
    return { char: '\uFFFD', win1252: false, invalid: true };
  }
  if (mapWin1252 && rawValue >= 0x80 && rawValue <= 0x9f) {
    const mapped = WIN1252_MAP[rawValue];
    if (mapped !== undefined) {
      return { char: String.fromCodePoint(mapped), win1252: true, invalid: false };
    }
  }
  return { char: String.fromCodePoint(rawValue), win1252: false, invalid: false };
}

function isAsciiAlphaNum(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122)
  );
}

function decodeSinglePass(
  input: string,
  allowLegacy: boolean,
  mapWin1252: boolean,
): SinglePassStats {
  const parts: string[] = [];
  let entitiesDecoded = 0;
  let namedDecoded = 0;
  let decimalDecoded = 0;
  let hexDecoded = 0;
  let legacyDecoded = 0;
  let win1252Remapped = 0;
  let invalidNumericReplaced = 0;

  let i = 0;
  const len = input.length;

  while (i < len) {
    const ampIndex = input.indexOf('&', i);
    if (ampIndex === -1) {
      parts.push(input.slice(i));
      break;
    }

    if (ampIndex > i) {
      parts.push(input.slice(i, ampIndex));
    }

    const next = input[ampIndex + 1];
    if (!next) {
      parts.push('&');
      break;
    }

    // Numeric reference: &#123; or &#x1F680; (also optional missing semicolon when allowLegacy is true)
    if (next === '#') {
      const rest = input.slice(ampIndex + 2, ampIndex + 16);
      const hexMatch = /^[xX]([0-9a-fA-F]+)(;?)/.exec(rest);
      if (hexMatch && (hexMatch[2] === ';' || allowLegacy)) {
        const consumed = 2 + hexMatch[0].length;
        const parsed = Number.parseInt(hexMatch[1], 16);
        const decoded = decodeNumericCodePoint(parsed, mapWin1252);
        parts.push(decoded.char);
        entitiesDecoded++;
        hexDecoded++;
        if (hexMatch[2] !== ';') legacyDecoded++;
        if (decoded.win1252) win1252Remapped++;
        if (decoded.invalid) invalidNumericReplaced++;
        i = ampIndex + consumed;
        continue;
      }
      const decMatch = /^([0-9]+)(;?)/.exec(rest);
      if (decMatch && (decMatch[2] === ';' || allowLegacy)) {
        const consumed = 2 + decMatch[0].length;
        const parsed = Number.parseInt(decMatch[1], 10);
        const decoded = decodeNumericCodePoint(parsed, mapWin1252);
        parts.push(decoded.char);
        entitiesDecoded++;
        decimalDecoded++;
        if (decMatch[2] !== ';') legacyDecoded++;
        if (decoded.win1252) win1252Remapped++;
        if (decoded.invalid) invalidNumericReplaced++;
        i = ampIndex + consumed;
        continue;
      }
      parts.push('&');
      i = ampIndex + 1;
      continue;
    }

    // Named reference with semicolon: &name;
    const semiIndex = input.indexOf(';', ampIndex + 1);
    if (semiIndex !== -1 && semiIndex - ampIndex <= 32) {
      const candidate = input.slice(ampIndex + 1, semiIndex);
      if (/^[A-Za-z][A-Za-z0-9]*$/.test(candidate)) {
        const cp = NAME_TO_CODE_POINT.get(candidate);
        if (cp !== undefined) {
          parts.push(String.fromCodePoint(cp));
          entitiesDecoded++;
          namedDecoded++;
          i = semiIndex + 1;
          continue;
        }
      }
    }

    // Legacy HTML4 semicolon-less named entities (e.g., &copy, &amp, &nbsp)
    if (allowLegacy && isAsciiAlphaNum(next)) {
      let matchedName: string | null = null;
      for (const name of LEGACY_SORTED_NAMES) {
        if (input.startsWith(name, ampIndex + 1)) {
          const after = input[ampIndex + 1 + name.length];
          // Avoid corrupting query strings (?a=1&copy=2) or word prefixes (&ampbar).
          if (!isAsciiAlphaNum(after) && after !== '=') {
            matchedName = name;
            break;
          }
        }
      }
      if (matchedName !== null) {
        const cp = NAME_TO_CODE_POINT.get(matchedName)!;
        parts.push(String.fromCodePoint(cp));
        entitiesDecoded++;
        namedDecoded++;
        legacyDecoded++;
        i = ampIndex + 1 + matchedName.length;
        continue;
      }
    }

    parts.push('&');
    i = ampIndex + 1;
  }

  return {
    output: parts.join(''),
    entitiesDecoded,
    namedDecoded,
    decimalDecoded,
    hexDecoded,
    legacyDecoded,
    win1252Remapped,
    invalidNumericReplaced,
  };
}

export function decodeHtmlEntities(
  input: string,
  options: DecodeOptions = {},
): DecodeResult {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'limit' };
  }

  const {
    allowLegacy = false,
    multiPass = false,
    maxPasses = DEFAULT_MAX_PASSES,
    mapWin1252 = true,
  } = options;

  const safeMaxPasses = Math.max(1, Math.min(10, Math.floor(maxPasses)));
  const inputChars = countCodePoints(input);

  const first = decodeSinglePass(input, allowLegacy, mapWin1252);
  let currentOutput = first.output;
  let entitiesDecoded = first.entitiesDecoded;
  let namedDecoded = first.namedDecoded;
  let decimalDecoded = first.decimalDecoded;
  let hexDecoded = first.hexDecoded;
  let legacyDecoded = first.legacyDecoded;
  let win1252Remapped = first.win1252Remapped;
  let invalidNumericReplaced = first.invalidNumericReplaced;
  let passesUsed = first.entitiesDecoded > 0 ? 1 : 0;

  // Peek one more pass to detect double-encoding accurately.
  const probe = decodeSinglePass(currentOutput, allowLegacy, mapWin1252);
  const doubleEncodedDetected = first.entitiesDecoded > 0 && probe.entitiesDecoded > 0;
  let stillEncoded = probe.entitiesDecoded > 0;

  if (multiPass && doubleEncodedDetected) {
    let nextPass = probe;
    for (let pass = 2; pass <= safeMaxPasses; pass++) {
      if (nextPass.entitiesDecoded === 0) break;
      currentOutput = nextPass.output;
      entitiesDecoded += nextPass.entitiesDecoded;
      namedDecoded += nextPass.namedDecoded;
      decimalDecoded += nextPass.decimalDecoded;
      hexDecoded += nextPass.hexDecoded;
      legacyDecoded += nextPass.legacyDecoded;
      win1252Remapped += nextPass.win1252Remapped;
      invalidNumericReplaced += nextPass.invalidNumericReplaced;
      passesUsed = pass;

      if (pass < safeMaxPasses) {
        nextPass = decodeSinglePass(currentOutput, allowLegacy, mapWin1252);
        stillEncoded = nextPass.entitiesDecoded > 0;
      } else {
        const finalProbe = decodeSinglePass(currentOutput, allowLegacy, mapWin1252);
        stillEncoded = finalProbe.entitiesDecoded > 0;
      }
    }
  }

  const outputChars = countCodePoints(currentOutput);
  const buckets = measureTextBuckets(currentOutput);
  const ratio = inputChars > 0 ? (outputChars - inputChars) / inputChars : 0;

  return {
    ok: true,
    value: currentOutput,
    inputChars,
    outputChars,
    entitiesDecoded,
    namedDecoded,
    decimalDecoded,
    hexDecoded,
    legacyDecoded,
    win1252Remapped,
    invalidNumericReplaced,
    passesUsed,
    doubleEncodedDetected,
    stillEncoded,
    ratio,
    distribution: {
      asciiSafe: buckets.asciiSafe,
      reservedHtml: buckets.reservedHtml,
      nonAscii: buckets.nonAscii,
      entities: entitiesDecoded,
    },
  };
}

export function inspectCharacters(
  text: string,
  maxRows: number = DEFAULT_INSPECTOR_LIMIT,
): InspectorResult {
  const counts = new Map<number, number>();
  const order: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i)!;
    if (cp > 0xffff) i++;
    const prev = counts.get(cp);
    if (prev === undefined) {
      counts.set(cp, 1);
      order.push(cp);
    } else {
      counts.set(cp, prev + 1);
    }
  }

  const isInteresting = (cp: number): boolean =>
    RESERVED_HTML_SET.has(cp) ||
    cp > 0x7f ||
    (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d);

  const interestingOrder = order.filter(isInteresting);
  const targetOrder = interestingOrder.length > 0 ? interestingOrder : order;
  const totalUniqueInteresting = targetOrder.length;
  const sliced = targetOrder.slice(0, Math.max(1, maxRows));

  const rows: InspectorRow[] = sliced.map((cp) => {
    const name = CODE_POINT_TO_NAME.get(cp);
    return {
      char: String.fromCodePoint(cp),
      displayChar: getDisplayGlyph(cp),
      codePoint: cp,
      unicodeHex: formatUnicodeHex(cp),
      utf8Hex: formatUtf8Bytes(cp),
      namedEntity: name ? `&${name};` : cp === 0x27 ? '&apos;' : null,
      decimalEntity: formatDecimalEntity(cp),
      hexEntity: formatHexEntity(cp),
      count: counts.get(cp) ?? 1,
      isReserved: RESERVED_HTML_SET.has(cp),
      isNonAscii: cp > 0x7f,
    };
  });

  return {
    rows,
    totalUniqueInteresting,
    truncatedCount: Math.max(0, totalUniqueInteresting - rows.length),
  };
}

export function filterReferenceEntities(
  query: string,
  category: EntityCategory | 'all',
): EntityEntry[] {
  const normalized = query.trim().toLowerCase();
  return ENTITY_REFERENCE.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!normalized) return true;
    const named = `&${entry.name};`.toLowerCase();
    const dec = formatDecimalEntity(entry.codePoint).toLowerCase();
    const hex = formatHexEntity(entry.codePoint).toLowerCase();
    const uni = formatUnicodeHex(entry.codePoint).toLowerCase();
    return (
      entry.char === query.trim() ||
      entry.name.toLowerCase().includes(normalized) ||
      named.includes(normalized) ||
      dec.includes(normalized) ||
      hex.includes(normalized) ||
      uni.includes(normalized) ||
      entry.label.toLowerCase().includes(normalized)
    );
  });
}

export function getEntityCount(): number {
  return ENTITY_REFERENCE.length;
}
