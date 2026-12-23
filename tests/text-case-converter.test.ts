import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CASE_TRANSFORMS,
  DEFAULT_ACRONYMS,
  DEFAULT_SAMPLE,
  MAX_ACRONYM_LIST,
  MAX_INPUT_BYTES,
  computeStats,
  convertAllFormats,
  convertCase,
  parseAcronymList,
  tokenizeWords,
  transliterateToAscii,
  type CaseMode,
  type ConvertOptions,
} from '../src/apps/text-case-converter/cases.ts';

const baseOptions: Omit<ConvertOptions, 'mode'> = {
  preserveAcronyms: true,
  acronyms: DEFAULT_ACRONYMS,
  transliterate: false,
  perLine: false,
};

test('worked example: default sample in Title Case (AP), camelCase, and snake_case', () => {
  const apRes = convertCase(DEFAULT_SAMPLE, { ...baseOptions, mode: 'title-ap' });
  if (!apRes.ok) assert.fail(apRes.error);
  assert.equal(
    apRes.value.output,
    'The Quick Brown Fox and the API Guide for Building Fast Web Apps',
  );
  assert.equal(apRes.value.stats.words, 13);
  assert.equal(apRes.value.stats.characters, 64);
  assert.equal(apRes.value.stats.lines, 1);
  assert.equal(apRes.value.stats.changedChars, 9);

  const camelRes = convertCase(DEFAULT_SAMPLE, { ...baseOptions, mode: 'camel' });
  if (!camelRes.ok) assert.fail(camelRes.error);
  assert.equal(
    camelRes.value.output,
    'theQuickBrownFoxAndTheAPIGuideForBuildingFastWebApps',
  );

  const snakeRes = convertCase(DEFAULT_SAMPLE, { ...baseOptions, mode: 'snake' });
  if (!snakeRes.ok) assert.fail(snakeRes.error);
  assert.equal(
    snakeRes.value.output,
    'the_quick_brown_fox_and_the_api_guide_for_building_fast_web_apps',
  );
});

test('Title Case rules distinguish AP/APA from Chicago on 4+ letter prepositions', () => {
  const input = 'walking through the forest with an API guide for building apps';

  const ap = convertCase(input, { ...baseOptions, mode: 'title-ap' });
  if (!ap.ok) assert.fail(ap.error);
  assert.equal(
    ap.value.output,
    'Walking Through the Forest With an API Guide for Building Apps',
  );

  const apa = convertCase(input, { ...baseOptions, mode: 'title-apa' });
  if (!apa.ok) assert.fail(apa.error);
  assert.equal(
    apa.value.output,
    'Walking Through the Forest With an API Guide for Building Apps',
  );

  const chicago = convertCase(input, { ...baseOptions, mode: 'title-chicago' });
  if (!chicago.ok) assert.fail(chicago.error);
  assert.equal(
    chicago.value.output,
    'Walking through the Forest with an API Guide for Building Apps',
  );
});

test('Title Case capitalizes first/last words, words after colons, and hyphenated compounds', () => {
  const input = 'the state-of-the-art guide: a deep dive from start to in';
  const chicago = convertCase(input, { ...baseOptions, mode: 'title-chicago' });
  if (!chicago.ok) assert.fail(chicago.error);
  assert.equal(
    chicago.value.output,
    'The State-of-the-Art Guide: A Deep Dive from Start to In',
  );
});

test('Sentence case handles sentence boundaries, acronyms, and hyphenated acronyms', () => {
  const input = 'HELLO WORLD! building an API-based tool for iOS and github. another line';
  const res = convertCase(input, { ...baseOptions, mode: 'sentence' });
  if (!res.ok) assert.fail(res.error);
  assert.equal(
    res.value.output,
    'Hello world! Building an API-based tool for iOS and GitHub. Another line',
  );

  const noAcronym = convertCase(input, {
    ...baseOptions,
    mode: 'sentence',
    preserveAcronyms: false,
  });
  if (!noAcronym.ok) assert.fail(noAcronym.error);
  assert.equal(
    noAcronym.value.output,
    'Hello world! Building an api-based tool for ios and github. Another line',
  );
});

test('editorial transforms: upper, lower, alternating, inverse', () => {
  const upper = convertCase('Hello World', { ...baseOptions, mode: 'upper' });
  if (!upper.ok) assert.fail(upper.error);
  assert.equal(upper.value.output, 'HELLO WORLD');

  const lower = convertCase('Hello WORLD', { ...baseOptions, mode: 'lower' });
  if (!lower.ok) assert.fail(lower.error);
  assert.equal(lower.value.output, 'hello world');

  const alt = convertCase('Hello world!', { ...baseOptions, mode: 'alternating' });
  if (!alt.ok) assert.fail(alt.error);
  assert.equal(alt.value.output, 'hElLo WoRlD!');

  const inv = convertCase('Hello World 123', { ...baseOptions, mode: 'inverse' });
  if (!inv.ok) assert.fail(inv.error);
  assert.equal(inv.value.output, 'hELLO wORLD 123');
});

test('Unicode-aware tokenizer splits camelCase, PascalCase, acronyms, dots, slashes, and underscores', () => {
  assert.deepEqual(
    tokenizeWords('HTMLParser_getHTTPResponse.v2-user/API'),
    ['HTML', 'Parser', 'get', 'HTTP', 'Response', 'v2', 'user', 'API'],
  );
  assert.deepEqual(tokenizeWords('fooBarBaz'), ['foo', 'Bar', 'Baz']);
  assert.deepEqual(tokenizeWords('user\'s_profile-name'), ['users', 'profile', 'name']);
});

test('all 8 developer identifier transforms work cleanly on acronym-heavy input', () => {
  const input = 'HTMLParser_get-user.API/response';
  const expected: Record<
    'camel' | 'pascal' | 'snake' | 'screaming-snake' | 'kebab' | 'train' | 'dot' | 'path',
    string
  > = {
    camel: 'htmlParserGetUserAPIResponse',
    pascal: 'HTMLParserGetUserAPIResponse',
    snake: 'html_parser_get_user_api_response',
    'screaming-snake': 'HTML_PARSER_GET_USER_API_RESPONSE',
    kebab: 'html-parser-get-user-api-response',
    train: 'HTML-PARSER-GET-USER-API-RESPONSE',
    dot: 'html.parser.get.user.api.response',
    path: 'html/parser/get/user/api/response',
  };

  for (const mode of Object.keys(expected) as (keyof typeof expected)[]) {
    const res = convertCase(input, { ...baseOptions, mode });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.output, expected[mode], `Failed for mode ${mode}`);
  }
});

test('diacritic transliteration folds Vietnamese and special Latin characters to ASCII', () => {
  assert.equal(transliterateToAscii('Nguyễn Văn A'), 'Nguyen Van A');
  assert.equal(transliterateToAscii('Đường phố Hà Nội ß ł ø'), 'Duong pho Ha Noi ss l o');

  const snake = convertCase('Nguyễn Văn A', {
    ...baseOptions,
    mode: 'snake',
    transliterate: true,
  });
  if (!snake.ok) assert.fail(snake.error);
  assert.equal(snake.value.output, 'nguyen_van_a');

  const camel = convertCase('Đặng Thị Minh Châu', {
    ...baseOptions,
    mode: 'camel',
    transliterate: true,
  });
  if (!camel.ok) assert.fail(camel.error);
  assert.equal(camel.value.output, 'dangThiMinhChau');

  const preserveUnicode = convertCase('Nguyễn Văn A', {
    ...baseOptions,
    mode: 'snake',
    transliterate: false,
  });
  if (!preserveUnicode.ok) assert.fail(preserveUnicode.error);
  assert.equal(preserveUnicode.value.output, 'nguyễn_văn_a');
});

test('perLine batch mode converts each line independently and preserves CRLF/LF endings', () => {
  const input = 'first line here\r\nsecond API line\nthird_var_name';
  const snakeBatch = convertCase(input, {
    ...baseOptions,
    mode: 'snake',
    perLine: true,
  });
  if (!snakeBatch.ok) assert.fail(snakeBatch.error);
  assert.equal(snakeBatch.value.output, 'first_line_here\r\nsecond_api_line\nthird_var_name');
  assert.equal(snakeBatch.value.stats.lines, 3);

  const sentenceBatch = convertCase(input, {
    ...baseOptions,
    mode: 'sentence',
    perLine: true,
  });
  if (!sentenceBatch.ok) assert.fail(sentenceBatch.error);
  assert.equal(sentenceBatch.value.output, 'First line here\r\nSecond API line\nThird_var_name');

  const singleId = convertCase('first line\nsecond line', {
    ...baseOptions,
    mode: 'camel',
    perLine: false,
  });
  if (!singleId.ok) assert.fail(singleId.error);
  assert.equal(singleId.value.output, 'firstLineSecondLine');
});

test('convertAllFormats produces all 16 transforms', () => {
  const res = convertAllFormats(DEFAULT_SAMPLE, baseOptions);
  if (!res.ok) assert.fail(res.error);
  assert.equal(CASE_TRANSFORMS.length, 16);
  assert.equal(res.items.length, 16);

  const seenModes: Set<CaseMode> = new Set();
  for (const item of res.items) {
    assert.ok(item.output.length > 0);
    seenModes.add(item.mode);
  }
  assert.equal(seenModes.size, 16);
});

test('empty input and punctuation-only input behave safely', () => {
  const empty = convertCase('', { ...baseOptions, mode: 'title-ap' });
  if (!empty.ok) assert.fail(empty.error);
  assert.equal(empty.value.output, '');
  assert.equal(empty.value.stats.words, 0);
  assert.equal(empty.value.stats.characters, 0);
  assert.equal(empty.value.stats.lines, 0);
  assert.equal(empty.value.stats.changedChars, 0);

  const punct = convertCase('--- / ...', { ...baseOptions, mode: 'camel' });
  if (!punct.ok) assert.fail(punct.error);
  assert.equal(punct.value.output, '');
});

test('parseAcronymList deduplicates and enforces max bound', () => {
  const parsed = parseAcronymList('API, api; JSON\n iOS  GitHub');
  if (!parsed.ok) assert.fail(parsed.error);
  assert.deepEqual(parsed.list, ['API', 'JSON', 'iOS', 'GitHub']);

  const tooMany = Array.from({ length: MAX_ACRONYM_LIST + 1 }, (_: unknown, i: number) => `A${i}`).join(',');
  const failRes = parseAcronymList(tooMany);
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.equal(failRes.error, 'too_many_acronyms');
  }
});

test('convertCase and convertAllFormats reject oversized input and too many acronyms', () => {
  const huge = 'a'.repeat(MAX_INPUT_BYTES + 1);
  const res = convertCase(huge, { ...baseOptions, mode: 'upper' });
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.error, 'input_too_large');
  }

  const allHuge = convertAllFormats(huge, baseOptions);
  assert.equal(allHuge.ok, false);
  if (!allHuge.ok) {
    assert.equal(allHuge.error, 'input_too_large');
  }

  const tooManyList: string[] = Array.from(
    { length: MAX_ACRONYM_LIST + 1 },
    (_: unknown, i: number) => `T${i}`,
  );
  const acronymErr = convertCase('hello', {
    ...baseOptions,
    mode: 'title-ap',
    acronyms: tooManyList,
  });
  assert.equal(acronymErr.ok, false);
  if (!acronymErr.ok) {
    assert.equal(acronymErr.error, 'too_many_acronyms');
  }
});

test('dot-separated initialisms are not capitalised letter by letter', () => {
  const run = (mode: CaseMode, text: string) => {
    const result = convertCase(text, {
      mode,
      preserveAcronyms: true,
      acronyms: DEFAULT_ACRONYMS,
      transliterate: false,
      perLine: false,
    });
    assert.equal(result.ok, true);
    return result.ok ? result.value : null;
  };

  assert.equal(run('title-ap', 'e.g. this and i.e. that')?.output, 'E.g. This and i.e. That');
  assert.equal(run('title-ap', 'the trip to the U.S. today')?.output, 'The Trip to the U.S. Today');
  assert.equal(run('sentence', 'go to the U.S. today')?.output, 'Go to the U.S. today');
  assert.equal(run('sentence', 'e.g. this works')?.output, 'E.g. this works');
  assert.equal(
    run('sentence', 'We woke at 6 a.m. Then we ran.')?.output,
    'We woke at 6 a.m. Then we ran.',
  );
  assert.equal(run('sentence', 'Visit e.g. the U.S.A. and a.m. news.')?.stats.words, 7);
});

test('protected brand words stay whole in developer identifier formats', () => {
  const brands = ['iOS', 'GitHub', 'JavaScript', 'API', 'ID', 'HTTP', 'UI'];
  const run = (mode: CaseMode, text: string) => {
    const result = convertCase(text, {
      mode,
      preserveAcronyms: true,
      acronyms: brands,
      transliterate: false,
      perLine: false,
    });
    assert.equal(result.ok, true);
    return result.ok ? result.value.output : '';
  };

  assert.equal(run('camel', 'build for iOS and GitHub'), 'buildForiOSAndGitHub');
  assert.equal(run('camel', 'iOS apps'), 'iOSApps');
  assert.equal(run('pascal', 'build for iOS and GitHub'), 'BuildForiOSAndGitHub');
  assert.equal(run('snake', 'build for iOS and GitHub'), 'build_for_ios_and_github');
  assert.equal(run('kebab', 'JavaScript apps'), 'javascript-apps');
  assert.equal(run('camel', 'buildForiOS'), 'buildForiOS');
  assert.equal(run('snake', 'myGitHubToken'), 'my_github_token');
  assert.equal(run('snake', 'IDEAL userID'), 'ideal_user_id');
  assert.equal(run('kebab', 'radios and ids'), 'radios-and-ids');
  assert.equal(run('camel', 'HTTPResponse getHTTPCode'), 'httpResponseGetHTTPCode');
  assert.equal(run('snake', 'UIDesign'), 'ui_design');
  assert.equal(run('pascal', 'iOSVersion'), 'iOSVersion');
  assert.deepEqual(tokenizeWords('buildForiOS', false, ['iOS']), ['build', 'For', 'iOS']);
});

test('changed characters count edits, not shifted positions, in developer formats', () => {
  const changed = (mode: CaseMode, text: string) => {
    const result = convertCase(text, {
      mode,
      preserveAcronyms: false,
      acronyms: [],
      transliterate: false,
      perLine: false,
    });
    assert.equal(result.ok, true);
    return result.ok ? result.value.stats.changedChars : -1;
  };

  assert.equal(changed('camel', 'the quick brown'), 4);
  assert.equal(changed('snake', 'the quick brown'), 2);
  assert.equal(changed('sentence', 'THE QUICK'), 7);
  assert.equal(computeStats('a b', 'a_b').changedChars, 1);
});
