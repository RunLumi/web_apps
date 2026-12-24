import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_JSON,
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  MAX_NESTING_DEPTH,
  PRESET_JSON,
  detectIsoFormat,
  formatJsonInput,
  formatPropertyKey,
  generateTypes,
  singularize,
  toPascalCase,
  type GenerateOptions,
} from '../src/apps/json-to-typescript/generator.ts';

function opts(overrides: Partial<GenerateOptions> = {}): GenerateOptions {
  return { ...DEFAULT_OPTIONS, ...overrides };
}

test('exact worked example matches locales in interface and zod modes', () => {
  const sample = '{"user":"An","posts":[{"id":1,"summary":"Hi","score":5},{"id":2,"score":null}]}';

  const tsResult = generateTypes(sample, opts({ mode: 'ts-interface', rootName: 'Root' }));
  assert.equal(tsResult.ok, true);
  assert.equal(
    tsResult.code,
    [
      'export interface Post {',
      '  id: number;',
      '  summary?: string;',
      '  score: number | null;',
      '}',
      '',
      'export interface Root {',
      '  user: string;',
      '  posts: Post[];',
      '}',
    ].join('\n'),
  );
  assert.deepEqual(tsResult.stats, {
    keyCount: 5,
    typeCount: 2,
    optionalCount: 1,
    nullableCount: 1,
    isoDateCount: 0,
  });
  assert.equal(tsResult.fileName, 'root.ts');

  const zodResult = generateTypes(sample, opts({ mode: 'zod', rootName: 'Root' }));
  assert.equal(zodResult.ok, true);
  assert.equal(
    zodResult.code,
    [
      "import { z } from 'zod';",
      '',
      'export const PostSchema = z.object({',
      '  id: z.number(),',
      '  summary: z.string().optional(),',
      '  score: z.number().nullable(),',
      '});',
      '',
      'export const RootSchema = z.object({',
      '  user: z.string(),',
      '  posts: z.array(PostSchema),',
      '});',
      '',
      'export type Root = z.infer<typeof RootSchema>;',
    ].join('\n'),
  );
});

test('generates TypeScript type aliases', () => {
  const result = generateTypes(
    JSON.stringify({ id: 1, active: true, profile: { bio: 'Hello' } }),
    opts({ mode: 'ts-type', rootName: 'account-response' }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.rootTypeName, 'AccountResponse');
  assert.equal(result.fileName, 'account-response.ts');
  assert.equal(
    result.code,
    [
      'export type Profile = {',
      '  bio: string;',
      '};',
      '',
      'export type AccountResponse = {',
      '  id: number;',
      '  active: boolean;',
      '  profile: Profile;',
      '};',
    ].join('\n'),
  );
});

test('merges optional and nullable fields across arrays of objects', () => {
  const json = JSON.stringify({
    items: [
      { id: 1, title: 'A', note: 'hello', extra: true },
      { id: 2, title: 'B', note: null },
      { id: 3, title: 'C' },
    ],
  });

  const tsRes = generateTypes(json, opts({ mode: 'ts-interface' }));
  assert.equal(tsRes.ok, true);
  assert.match(tsRes.code, /id: number;/);
  assert.match(tsRes.code, /title: string;/);
  assert.match(tsRes.code, /note\?: string \| null;/);
  assert.match(tsRes.code, /extra\?: boolean;/);

  const zodRes = generateTypes(json, opts({ mode: 'zod' }));
  assert.equal(zodRes.ok, true);
  assert.match(zodRes.code, /note: z\.string\(\)\.nullable\(\)\.optional\(\),/);
  assert.match(zodRes.code, /extra: z\.boolean\(\)\.optional\(\),/);
});

test('handles mixed-type arrays and empty arrays', () => {
  const json = JSON.stringify({
    mixed: [1, 'two', true],
    mixedNullable: [1, 'two', null],
    empty: [],
    emptyThenTyped: [[], [1, 2]],
  });

  const tsRes = generateTypes(json, opts({ mode: 'ts-interface' }));
  assert.equal(tsRes.ok, true);
  assert.match(tsRes.code, /mixed: \(number \| string \| boolean\)\[\];/);
  assert.match(tsRes.code, /mixedNullable: \(number \| string \| null\)\[\];/);
  assert.match(tsRes.code, /empty: unknown\[\];/);
  assert.match(tsRes.code, /emptyThenTyped: number\[\]\[\];/);

  const zodRes = generateTypes(json, opts({ mode: 'zod' }));
  assert.equal(zodRes.ok, true);
  assert.match(
    zodRes.code,
    /mixed: z\.array\(z\.union\(\[z\.number\(\), z\.string\(\), z\.boolean\(\)\]\)\),/,
  );
  assert.match(
    zodRes.code,
    /mixedNullable: z\.array\(z\.union\(\[z\.number\(\), z\.string\(\)\]\)\.nullable\(\)\),/,
  );
  assert.match(zodRes.code, /empty: z\.array\(z\.unknown\(\)\),/);
  assert.match(zodRes.code, /emptyThenTyped: z\.array\(z\.array\(z\.number\(\)\)\),/);
});

test('quotes invalid JavaScript identifier keys safely', () => {
  const json = JSON.stringify({
    'first-name': 'An',
    '123': 456,
    'user name': 'minh',
    'a.b': true,
    valid_key$1: 'ok',
  });

  const tsRes = generateTypes(json, opts({ mode: 'ts-interface' }));
  assert.equal(tsRes.ok, true);
  assert.match(tsRes.code, /"first-name": string;/);
  assert.match(tsRes.code, /"123": number;/);
  assert.match(tsRes.code, /"user name": string;/);
  assert.match(tsRes.code, /"a\.b": boolean;/);
  assert.match(tsRes.code, /valid_key\$1: string;/);

  const zodRes = generateTypes(json, opts({ mode: 'zod' }));
  assert.equal(zodRes.ok, true);
  assert.match(zodRes.code, /"first-name": z\.string\(\),/);
  assert.match(zodRes.code, /"123": z\.number\(\),/);
  assert.equal(formatPropertyKey('normalKey'), 'normalKey');
  assert.equal(formatPropertyKey('bad-key'), '"bad-key"');
});

test('supports inline nested objects vs extracted named types', () => {
  const json = JSON.stringify({
    user: { name: 'Mai', address: { city: 'Hue' } },
  });

  const extractedTs = generateTypes(json, opts({ mode: 'ts-interface', inlineNested: false }));
  assert.equal(extractedTs.ok, true);
  assert.match(extractedTs.code, /export interface Address \{/);
  assert.match(extractedTs.code, /export interface User \{/);
  assert.equal(extractedTs.stats.typeCount, 3);

  const inlineTs = generateTypes(json, opts({ mode: 'ts-interface', inlineNested: true }));
  assert.equal(inlineTs.ok, true);
  assert.equal(inlineTs.stats.typeCount, 1);
  assert.match(
    inlineTs.code,
    /user: \{\n {4}name: string;\n {4}address: \{\n {6}city: string;\n {4}\};\n {2}\};/,
  );

  const inlineZod = generateTypes(json, opts({ mode: 'zod', inlineNested: true }));
  assert.equal(inlineZod.ok, true);
  assert.equal(inlineZod.stats.typeCount, 1);
  assert.match(
    inlineZod.code,
    /user: z\.object\(\{\n {4}name: z\.string\(\),\n {4}address: z\.object\(\{\n {6}city: z\.string\(\),\n {4}\}\),\n {2}\}\),/,
  );
});

test('respects exportTypes, readonly, optionalAll, and detectIsoDates options', () => {
  const json = JSON.stringify({
    createdAt: '2026-03-14T09:30:00Z',
    updatedAt: '2026-03-14T16:30:00+07:00',
    birthDate: '2000-02-29',
    badDate: '2026-02-30',
  });

  const tsRes = generateTypes(
    json,
    opts({
      mode: 'ts-interface',
      exportTypes: false,
      readonly: true,
      optionalAll: true,
      detectIsoDates: true,
    }),
  );
  assert.equal(tsRes.ok, true);
  assert.doesNotMatch(tsRes.code, /^export /m);
  assert.match(tsRes.code, /readonly createdAt\?: string; \/\/ ISO datetime/);
  assert.match(tsRes.code, /readonly birthDate\?: string; \/\/ ISO date/);
  assert.match(tsRes.code, /readonly badDate\?: string;$/m);
  assert.equal(tsRes.stats.isoDateCount, 3);
  assert.equal(tsRes.stats.optionalCount, 4);

  const zodRes = generateTypes(json, opts({ mode: 'zod', exportTypes: false, detectIsoDates: true }));
  assert.equal(zodRes.ok, true);
  assert.doesNotMatch(zodRes.code, /^export /m);
  assert.match(zodRes.code, /createdAt: z\.string\(\)\.datetime\(\),/);
  assert.match(zodRes.code, /updatedAt: z\.string\(\)\.datetime\(\{ offset: true \}\),/);
  assert.match(zodRes.code, /birthDate: z\.string\(\)\.date\(\),/);
  assert.match(zodRes.code, /badDate: z\.string\(\),/);

  const noIsoZod = generateTypes(json, opts({ mode: 'zod', detectIsoDates: false }));
  assert.equal(noIsoZod.ok, true);
  assert.doesNotMatch(noIsoZod.code, /\.datetime\(/);
  assert.doesNotMatch(noIsoZod.code, /\.date\(/);
  assert.equal(noIsoZod.stats.isoDateCount, 0);
});

test('disambiguates colliding nested type names and handles top-level arrays', () => {
  const json = JSON.stringify({
    author: { meta: { verified: true } },
    post: { meta: { views: 100 } },
  });
  const res = generateTypes(json, opts({ mode: 'ts-interface', rootName: 'Payload' }));
  assert.equal(res.ok, true);
  assert.match(res.code, /export interface Meta \{/);
  assert.match(res.code, /export interface PostMeta \{/);

  const arrayRes = generateTypes(
    PRESET_JSON.products,
    opts({ mode: 'ts-interface', rootName: 'Products' }),
  );
  assert.equal(arrayRes.ok, true);
  assert.match(arrayRes.code, /export interface Product \{/);
  assert.match(arrayRes.code, /export type Products = Product\[\];/);
  assert.match(arrayRes.code, /discount: number \| null;/);
  assert.match(arrayRes.code, /updatedAt: string; \/\/ ISO datetime/);
  assert.match(arrayRes.code, /switches\?: string;/);
  assert.match(arrayRes.code, /attachments: string\[\];/);

  const arrayZodRes = generateTypes(PRESET_JSON.products, opts({ mode: 'zod', rootName: 'Products' }));
  assert.equal(arrayZodRes.ok, true);
  assert.match(arrayZodRes.code, /updatedAt: z\.string\(\)\.datetime\(\{ offset: true \}\),/);
});

test('all built-in presets generate valid output in every mode', () => {
  for (const [id, preset] of Object.entries(PRESET_JSON)) {
    for (const mode of ['ts-interface', 'ts-type', 'zod'] as const) {
      const res = generateTypes(preset, opts({ mode, rootName: id }));
      assert.equal(res.ok, true, `Preset ${id} failed in mode ${mode}`);
      assert.ok(res.code.length > 0);
    }
  }
  const defaultRes = generateTypes(DEFAULT_JSON, DEFAULT_OPTIONS);
  assert.equal(defaultRes.ok, true);
  assert.match(defaultRes.code, /"postal-code": string;/);
  assert.match(defaultRes.code, /summary\?: string;/);
  assert.match(defaultRes.code, /rating: number \| null;/);
});

test('helper functions behave predictably', () => {
  assert.equal(singularize('posts'), 'post');
  assert.equal(singularize('categories'), 'category');
  assert.equal(singularize('addresses'), 'address');
  assert.equal(singularize('address'), 'address');
  assert.equal(singularize('status'), 'status');
  assert.equal(toPascalCase('api-user_response'), 'ApiUserResponse');
  assert.equal(toPascalCase('123data'), 'Root123data');
  assert.equal(toPascalCase('123-data'), 'Root123Data');
  assert.equal(toPascalCase('   '), 'Root');
  assert.equal(detectIsoFormat('2026-03-14T09:30:00Z'), 'datetime');
  assert.equal(detectIsoFormat('2026-03-14T09:30:00+07:00'), 'datetime-offset');
  assert.equal(detectIsoFormat('2026-03-14'), 'date');
  assert.equal(detectIsoFormat('2026-13-01'), undefined);
});

test('singularizes -ie plurals and keeps words that are their own singular', () => {
  assert.equal(singularize('movies'), 'movie');
  assert.equal(singularize('Cookies'), 'Cookie');
  assert.equal(singularize('ties'), 'tie');
  assert.equal(singularize('categories'), 'category');
  assert.equal(singularize('series'), 'series');
  assert.equal(singularize('news'), 'news');
  const res = generateTypes(
    '{"movies":[{"title":"Dune"},{"title":"Arrival","year":2016}]}',
    opts({ mode: 'ts-interface', rootName: 'Library' }),
  );
  assert.equal(res.ok, true);
  assert.match(res.code, /export interface Movie \{/);
  assert.match(res.code, /movies: Movie\[\];/);
  assert.match(res.code, /year\?: number;/);
});

test('handles invalid JSON, empty input, size limit, depth guard, and formatting', () => {
  const emptyRes = generateTypes('   \n  ', DEFAULT_OPTIONS);
  assert.deepEqual(emptyRes, { ok: false, error: 'empty' });

  const invalidRes = generateTypes('{\n  "a": 1,\n  "b": \n}', DEFAULT_OPTIONS);
  assert.equal(invalidRes.ok, false);
  assert.equal(invalidRes.error, 'invalidJson');
  assert.ok(typeof invalidRes.detail === 'string' && invalidRes.detail.length > 0);

  const oversized = `"${'x'.repeat(MAX_INPUT_BYTES + 10)}"`;
  const sizeRes = generateTypes(oversized, DEFAULT_OPTIONS);
  assert.deepEqual(sizeRes, { ok: false, error: 'tooLarge' });

  const deepJson = `${'{"a":'.repeat(MAX_NESTING_DEPTH + 1)}1${'}'.repeat(MAX_NESTING_DEPTH + 1)}`;
  const depthRes = generateTypes(deepJson, DEFAULT_OPTIONS);
  assert.deepEqual(depthRes, { ok: false, error: 'maxDepth' });

  const formatted = formatJsonInput('{"a":1,"b":[2,3]}');
  assert.equal(formatted.ok, true);
  assert.equal(formatted.code, '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');

  const badFormat = formatJsonInput('{bad}');
  assert.equal(badFormat.ok, false);
  assert.equal(badFormat.error, 'invalidJson');
});

test('keeps a __proto__ key as a real property in the Zod shape', () => {
  const json = '{"__proto__":"x","id":1}';
  const zodRes = generateTypes(json, opts({ mode: 'zod' }));
  assert.equal(zodRes.ok, true);
  assert.match(zodRes.code, /\["__proto__"\]: z\.string\(\),/);
  const literal = /z\.object\((\{[\s\S]*?\})\);/.exec(zodRes.code)?.[1];
  const z = { string: () => 's', number: () => 'n' };
  const shape = new Function('z', `return (${literal});`)(z) as object;
  assert.deepEqual(Object.keys(shape), ['__proto__', 'id']);

  const tsRes = generateTypes(json, opts({ mode: 'ts-interface' }));
  assert.equal(tsRes.ok, true);
  assert.match(tsRes.code, /^ {2}__proto__: string;$/m);
});

test('keeps non-ASCII letters in generated type names', () => {
  assert.equal(toPascalCase('người dùng'), 'NgườiDùng');
  assert.equal(toPascalCase('người dùng'.normalize('NFD')), 'NgườiDùng');
  assert.equal(toPascalCase('адресДоставки'), 'АдресДоставки');
  assert.equal(toPascalCase('2 été'), 'Root2Été');

  const res = generateTypes('{"địa_chỉ":{"city":"Hue"}}', opts({ rootName: 'Kết quả' }));
  assert.equal(res.ok, true);
  assert.equal(res.rootTypeName, 'KếtQuả');
  assert.equal(res.fileName, 'kết-quả.ts');
  assert.match(res.code, /export interface ĐịaChỉ \{/);
  assert.match(res.code, /"địa_chỉ": ĐịaChỉ;/);
});

test('keycap emoji keys produce valid TypeScript identifiers', () => {
  const name = toPascalCase('step 1\uFE0F\u20E3');
  assert.equal(name, 'Step1');
  assert.match(name, /^[\p{ID_Start}_$][\p{ID_Continue}$\u200C\u200D]*$/u);
});

test('singularizes common -ses, -zes and compound plural keys', () => {
  const cases = {
    responses: 'response',
    houses: 'house',
    courses: 'course',
    databases: 'database',
    purchases: 'purchase',
    sizes: 'size',
    caches: 'cache',
    topMovies: 'topMovie',
    tvSeries: 'tvSeries',
    statuses: 'status',
    orderStatuses: 'orderStatus',
    aliases: 'alias',
    lenses: 'lens',
    boxes: 'box',
    branches: 'branch',
    dishes: 'dish',
    quizzes: 'quiz',
  };
  for (const [plural, singular] of Object.entries(cases)) {
    assert.equal(singularize(plural), singular, plural);
  }
  const res = generateTypes('{"responses":[{"id":1}]}', opts());
  assert.equal(res.ok, true);
  assert.match(res.code, /export interface Response \{/);
});

test('Format JSON keeps values exactly as typed', () => {
  const res = formatJsonInput(
    ' {"id":12345678901234567890,"rate":1.50,"a":1,"a":2,"s":"{[,:]} \\"q\\" \\\\","e":{ },"l":[ ]}\n',
  );
  assert.equal(res.ok, true);
  assert.equal(
    res.code,
    [
      '{',
      '  "id": 12345678901234567890,',
      '  "rate": 1.50,',
      '  "a": 1,',
      '  "a": 2,',
      '  "s": "{[,:]} \\"q\\" \\\\",',
      '  "e": {},',
      '  "l": []',
      '}',
    ].join('\n'),
  );
  for (const preset of Object.values(PRESET_JSON)) {
    const minified = formatJsonInput(JSON.stringify(JSON.parse(preset)));
    assert.equal(minified.ok, true);
    assert.equal(minified.code, preset);
  }
});
