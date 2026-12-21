import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESET_CONFIGS,
  convert,
  isTomlDate,
  parseToml,
  serializeJson,
  serializeToml,
  serializeYaml,
  type ConvertOptions,
} from '../src/apps/toml-json-yaml-converter/toml.ts';

const baseOpts: ConvertOptions = {
  mode: 'toml-to-json',
  indent: 2,
  minifyJson: false,
  sortKeys: false,
  tomlStyle: 'tables',
  yamlQuoteStyle: 'auto',
};

test('worked example matches exact byte counts, keys, depth, and type distribution', () => {
  const sample = [
    'title = "runlumi-app"',
    'port = 8_080',
    'debug = false',
    'created = 2026-04-15T09:30:00Z',
    'tags = ["web", "cli"]',
  ].join('\n');

  const res = convert(sample, baseOpts);
  assert.equal(res.ok, true);
  assert.equal(res.stats.inputBytes, 101);
  assert.equal(res.stats.outputBytes, 137);
  assert.equal(res.stats.byteDelta, 36);
  assert.equal(Math.round(res.stats.byteDeltaRatio * 1000) / 10, 35.6);
  assert.equal(res.stats.keys, 5);
  assert.equal(res.stats.tables, 0);
  assert.equal(res.stats.arrayItems, 2);
  assert.equal(res.stats.maxDepth, 2);
  assert.deepEqual(res.stats.typeCounts, {
    string: 3,
    number: 1,
    boolean: 1,
    date: 1,
    array: 1,
    table: 1,
    null: 0,
  });
});

test('supports bare keys, quoted keys, and dotted keys', () => {
  const src = `
bare_key-123 = 1
"127.0.0.1" = "localhost"
'quoted.key' = true
a.b.c = 42
site."runlumi.app" = "https://runlumi.app/webapps/"
`;
  const { value } = parseToml(src);
  assert.equal(value['bare_key-123'], 1);
  assert.equal(value['127.0.0.1'], 'localhost');
  assert.equal(value['quoted.key'], true);
  assert.equal(((value.a as Record<string, unknown>).b as Record<string, unknown>).c, 42);
  assert.equal(
    (value.site as Record<string, unknown>)['runlumi.app'],
    'https://runlumi.app/webapps/',
  );
});

test('supports standard tables, nested tables, and arrays of tables', () => {
  const src = `
[owner]
name = "Ada"

[database.pool]
min = 2
max = 10

[[products]]
name = "Hammer"
sku = 738594937

[[products]]
name = "Nail"
sku = 284758393

[[products.variants]]
color = "silver"
weight = 0.05
`;
  const { value } = parseToml(src);
  assert.equal((value.owner as Record<string, unknown>).name, 'Ada');
  assert.equal(
    ((value.database as Record<string, unknown>).pool as Record<string, unknown>).max,
    10,
  );
  const products = value.products as Array<Record<string, unknown>>;
  assert.equal(products.length, 2);
  assert.equal(products[0].name, 'Hammer');
  assert.equal(products[1].name, 'Nail');
  const variants = products[1].variants as Array<Record<string, unknown>>;
  assert.equal(variants.length, 1);
  assert.equal(variants[0].color, 'silver');
  assert.equal(variants[0].weight, 0.05);
});

function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

test('supports inline tables and multiline arrays with trailing commas and comments', () => {
  const src = `
point = { x = 1, y = 2, meta = { label = "origin" } }
colors = [
  "red", # primary
  "green",
  "blue",
]
mixed = [1, "two", true, [3, 4],]
empty_obj = {}
empty_arr = []
`;
  const { value, comments } = parseToml(src);
  assert.equal(comments, 1);
  assert.deepEqual(plain(value.point), { x: 1, y: 2, meta: { label: 'origin' } });
  assert.deepEqual(value.colors, ['red', 'green', 'blue']);
  assert.deepEqual(value.mixed, [1, 'two', true, [3, 4]]);
  assert.deepEqual(plain(value.empty_obj), {});
  assert.deepEqual(value.empty_arr, []);
});

test('supports all four TOML string types and escape sequences', () => {
  const src = [
    'basic = "line1\\nline2\\t\\"quoted\\"\\\\\\u0041\\U0001F680"',
    'multi_basic = """',
    'The quick brown \\',
    '   fox jumps \\',
    'over the lazy dog."""',
    'multi_quotes = """Here are two quotes: ""."""',
    "literal = 'C:\\Users\\demo\\file.toml'",
    "multi_literal = '''",
    'Raw \\n stays \\t literal',
    "'''",
  ].join('\n');

  const { value } = parseToml(src);
  assert.equal(value.basic, 'line1\nline2\t"quoted"\\A\u{1F680}');
  assert.equal(value.multi_basic, 'The quick brown fox jumps over the lazy dog.');
  assert.equal(value.multi_quotes, 'Here are two quotes: "".');
  assert.equal(value.literal, 'C:\\Users\\demo\\file.toml');
  assert.equal(value.multi_literal, 'Raw \\n stays \\t literal\n');
});

test('supports decimal underscores, hex, octal, binary, floats, exponents, and special floats', () => {
  const src = `
dec = 1_000_000
neg = -42
hex = 0xDEAD_BEEF
oct = 0o755
bin = 0b1101_0110
flt = 3.141_59
exp = 6.626e-34
pos_inf = +inf
raw_inf = inf
neg_inf = -inf
nan_val = nan
`;
  const { value } = parseToml(src);
  assert.equal(value.dec, 1000000);
  assert.equal(value.neg, -42);
  assert.equal(value.hex, 0xdeadbeef);
  assert.equal(value.oct, 0o755);
  assert.equal(value.bin, 0b11010110);
  assert.equal(value.flt, 3.14159);
  assert.equal(value.exp, 6.626e-34);
  assert.equal(value.pos_inf, Infinity);
  assert.equal(value.raw_inf, Infinity);
  assert.equal(value.neg_inf, -Infinity);
  assert.equal(Number.isNaN(value.nan_val), true);

  const jsonRes = serializeJson(value, { indent: 2, minify: false, sortKeys: false });
  assert.equal(jsonRes.warnings.length, 1);
  assert.equal(jsonRes.warnings[0].code, 'non-finite-float');
  const parsedJson = JSON.parse(jsonRes.text);
  assert.equal(parsedJson.pos_inf, null);
  assert.equal(parsedJson.neg_inf, null);
  assert.equal(parsedJson.nan_val, null);

  const yamlText = serializeYaml(value, { indent: 2, sortKeys: false, quoteStyle: 'auto' });
  assert.match(yamlText, /pos_inf: \.inf/);
  assert.match(yamlText, /neg_inf: -\.inf/);
  assert.match(yamlText, /nan_val: \.nan/);
});

test('supports all four RFC 3339 date/time variants and tags them cleanly', () => {
  const src = `
odt = 1979-05-27T07:32:00Z
odt_space = 1979-05-27 07:32:00-07:00
ldt = 1979-05-27T07:32:00.5
ld = 2026-12-21
lt = 07:32:00.999
`;
  const { value } = parseToml(src);
  assert.equal(isTomlDate(value.odt) && value.odt.__tomlDate, 'offset-datetime');
  assert.equal(isTomlDate(value.odt_space) && value.odt_space.__tomlDate, 'offset-datetime');
  assert.equal(isTomlDate(value.ldt) && value.ldt.__tomlDate, 'local-datetime');
  assert.equal(isTomlDate(value.ld) && value.ld.__tomlDate, 'local-date');
  assert.equal(isTomlDate(value.lt) && value.lt.__tomlDate, 'local-time');

  const yamlText = serializeYaml(value, { indent: 2, sortKeys: false, quoteStyle: 'auto' });
  assert.match(yamlText, /lt: '07:32:00\.999'/);
  assert.match(yamlText, /ld: 2026-12-21/);
});

test('strictly rejects invalid TOML with exact line and column error codes', () => {
  const dup = convert('a = 1\na = 2', baseOpts);
  assert.equal(dup.ok, false);
  assert.equal(dup.error.code, 'duplicate-key');
  assert.equal(dup.error.line, 2);
  assert.equal(dup.error.col, 1);

  const redefScalar = convert('a = 1\n[a]\nb = 2', baseOpts);
  assert.equal(redefScalar.ok, false);
  assert.equal(redefScalar.error.code, 'redefine-table');
  assert.equal(redefScalar.error.line, 2);

  const redefExplicit = convert('[a]\nx = 1\n[a]\ny = 2', baseOpts);
  assert.equal(redefExplicit.ok, false);
  assert.equal(redefExplicit.error.code, 'redefine-table');
  assert.equal(redefExplicit.error.line, 3);

  const reopenDotted = convert('a.b = 1\n[a]\nc = 2', baseOpts);
  assert.equal(reopenDotted.ok, false);
  assert.equal(reopenDotted.error.code, 'redefine-table');
  assert.equal(reopenDotted.error.line, 2);

  const mutateInline = convert('a = { b = 1 }\n[a.c]\nd = 2', baseOpts);
  assert.equal(mutateInline.ok, false);
  assert.equal(mutateInline.error.code, 'inline-table-mutate');
  assert.equal(mutateInline.error.line, 2);

  const missingEq = convert('key_without_value', baseOpts);
  assert.equal(missingEq.ok, false);
  assert.equal(missingEq.error.code, 'missing-equals');

  const missingBracket = convert('[section\na = 1', baseOpts);
  assert.equal(missingBracket.ok, false);
  assert.equal(missingBracket.error.code, 'missing-bracket');

  const leadingZero = convert('n = 0123', baseOpts);
  assert.equal(leadingZero.ok, false);
  assert.equal(leadingZero.error.code, 'invalid-number');

  const badSurrogate = convert('s = "\\uD800"', baseOpts);
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, 'invalid-escape');

  const trailingInlineComma = convert('t = { a = 1, }', baseOpts);
  assert.equal(trailingInlineComma.ok, false);
  assert.equal(trailingInlineComma.error.code, 'syntax');

  const badDate = convert('d = 2025-02-29', baseOpts);
  assert.equal(badDate.ok, false);
  assert.equal(badDate.error.code, 'invalid-date');
});

test('converts JSON to TOML in both [table] and dotted modes with lossless round-trip', () => {
  const inputJson = JSON.stringify({
    name: 'demo',
    server: {
      host: '127.0.0.1',
      port: 8080,
      tls: { enabled: true },
    },
    routes: [
      { path: '/health', method: 'GET' },
      { path: '/api/v1', method: 'POST' },
    ],
    tags: ['edge', 'fast'],
  });

  const tablesRes = convert(inputJson, { ...baseOpts, mode: 'json-to-toml', tomlStyle: 'tables' });
  assert.equal(tablesRes.ok, true);
  assert.match(tablesRes.output, /\[server\]/);
  assert.match(tablesRes.output, /\[server\.tls\]/);
  assert.match(tablesRes.output, /\[\[routes\]\]/);
  const roundTripTables = convert(tablesRes.output, { ...baseOpts, mode: 'toml-to-json' });
  assert.equal(roundTripTables.ok, true);
  assert.deepEqual(JSON.parse(roundTripTables.output), JSON.parse(inputJson));

  const dottedRes = convert(inputJson, { ...baseOpts, mode: 'json-to-toml', tomlStyle: 'dotted' });
  assert.equal(dottedRes.ok, true);
  assert.match(dottedRes.output, /server\.host = "127\.0\.0\.1"/);
  assert.match(dottedRes.output, /server\.tls\.enabled = true/);
  const roundTripDotted = convert(dottedRes.output, { ...baseOpts, mode: 'toml-to-json' });
  assert.equal(roundTripDotted.ok, true);
  assert.deepEqual(JSON.parse(roundTripDotted.output), JSON.parse(inputJson));
});

test('handles JSON nulls with warning and rejects non-object JSON root', () => {
  const nullRes = convert('{"a": 1, "b": null, "c": [1, null, 2]}', {
    ...baseOpts,
    mode: 'json-to-toml',
  });
  assert.equal(nullRes.ok, true);
  assert.equal(nullRes.warnings.some((w) => w.code === 'json-null-omitted'), true);
  assert.deepEqual(plain(parseToml(nullRes.output).value), { a: 1, c: [1, 2] });

  const arrRoot = convert('[1, 2, 3]', { ...baseOpts, mode: 'json-to-toml' });
  assert.equal(arrRoot.ok, false);
  assert.equal(arrRoot.error.code, 'root-not-object');
});

test('all four realistic presets parse cleanly to JSON and YAML and round-trip', () => {
  for (const [name, src] of Object.entries(PRESET_CONFIGS)) {
    const jsonRes = convert(src, { ...baseOpts, mode: 'toml-to-json' });
    assert.equal(jsonRes.ok, true, `Preset "${name}" failed TOML -> JSON`);
    const parsedJson = JSON.parse(jsonRes.output);
    assert.equal(typeof parsedJson, 'object', `Preset "${name}" JSON must be an object`);

    const yamlRes = convert(src, { ...baseOpts, mode: 'toml-to-yaml' });
    assert.equal(yamlRes.ok, true, `Preset "${name}" failed TOML -> YAML`);
    assert.ok(yamlRes.output.length > 0, `Preset "${name}" YAML must be non-empty`);

    const backToToml = serializeToml(parsedJson, { indent: 2, sortKeys: false, style: 'tables' });
    const reparsed = parseToml(backToToml.text);
    assert.ok(Object.keys(reparsed.value).length > 0, `Preset "${name}" failed round-trip`);
  }
});

test('sortKeys and minifyJson options work as expected', () => {
  const src = 'z = 1\na = 2\nm = 3';
  const res = convert(src, { ...baseOpts, minifyJson: true, sortKeys: true });
  assert.equal(res.ok, true);
  assert.equal(res.output, '{"a":2,"m":3,"z":1}');
});

test('YAML quote styles format strings consistently', () => {
  const src = 'yes_word = "yes"\nname = "runlumi"';
  const autoYaml = convert(src, { ...baseOpts, mode: 'toml-to-yaml', yamlQuoteStyle: 'auto' });
  assert.equal(autoYaml.ok, true);
  assert.match(autoYaml.output, /yes_word: "yes"/);
  assert.match(autoYaml.output, /name: runlumi/);

  const singleYaml = convert(src, { ...baseOpts, mode: 'toml-to-yaml', yamlQuoteStyle: 'single' });
  assert.equal(singleYaml.ok, true);
  assert.match(singleYaml.output, /'name': 'runlumi'/);

  const doubleYaml = convert(src, { ...baseOpts, mode: 'toml-to-yaml', yamlQuoteStyle: 'double' });
  assert.equal(doubleYaml.ok, true);
  assert.match(doubleYaml.output, /"name": "runlumi"/);
});
