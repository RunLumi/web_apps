import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_INPUT_BYTES,
  PRESET_YAML,
  convert,
  parseJson,
  parseYaml,
  sortObjectKeys,
  stringifyJson,
  stringifyYaml,
  stripYamlComments,
  type ConvertOptions,
} from '../src/apps/yaml-json-converter/yaml.ts';

const baseOpts: ConvertOptions = {
  direction: 'yaml-to-json',
  indent: 2,
  quoteStyle: 'auto',
  flowThreshold: 3,
  sortKeys: false,
  minifyJson: false,
  stripComments: false,
  docStartMarker: false,
};

test('all 4 DevOps presets parse cleanly and round-trip via JSON -> YAML -> JSON', () => {
  for (const [id, yamlText] of Object.entries(PRESET_YAML)) {
    const toJson = convert(yamlText, baseOpts);
    assert.equal(toJson.ok, true, `Preset "${id}" failed to convert YAML -> JSON`);
    assert.ok(toJson.output.length > 0, `Preset "${id}" produced empty JSON`);

    const toYaml = convert(toJson.output, { ...baseOpts, direction: 'json-to-yaml' });
    assert.equal(toYaml.ok, true, `Preset "${id}" failed to convert JSON -> YAML`);

    const roundTrip = convert(toYaml.output, baseOpts);
    assert.equal(roundTrip.ok, true, `Preset "${id}" failed round-trip YAML -> JSON`);
    assert.deepEqual(
      roundTrip.parsed,
      toJson.parsed,
      `Preset "${id}" round-trip value mismatch`,
    );
  }
});

test('GitHub Actions preset flags the real-world unquoted "on" Norway gotcha key', () => {
  const res = parseYaml(PRESET_YAML.gha);
  assert.equal(res.ok, true);
  assert.ok(
    res.warnings.some((w) => w.code === 'norway-gotcha' && w.detail === 'on'),
    'Expected Norway gotcha warning for unquoted "on:" key in GitHub Actions workflow',
  );
});

test('worked example produces exact JSON output, bytes, and structure stats', () => {
  const yamlInput = [
    'app: runlumi-api',
    'version: "1.10"',
    'replicas: 3',
    'debug: false',
    'tags: [web, api]',
  ].join('\n');

  const res = convert(yamlInput, baseOpts);
  assert.equal(res.ok, true);
  assert.equal(res.stats.inputBytes, 74);
  assert.equal(res.stats.outputBytes, 120);
  assert.equal(res.stats.byteDelta, 46);
  assert.equal(res.stats.keys, 5);
  assert.equal(res.stats.maxDepth, 2);
  assert.equal(res.stats.arrayItems, 2);
  assert.deepEqual(res.stats.typeCounts, {
    string: 4,
    number: 1,
    boolean: 1,
    null: 0,
    array: 1,
    object: 1,
  });
});

test('nested block mappings, sequences, and compact mappings-in-sequences', () => {
  const yaml = `
service:
  name: auth
  ports:
    - container: 8080
      host: 80
    - container: 8443
      host: 443
  flags:
  - strict
  - fast
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, {
    service: {
      name: 'auth',
      ports: [
        { container: 8080, host: 80 },
        { container: 8443, host: 443 },
      ],
      flags: ['strict', 'fast'],
    },
  });
});

test('flow arrays, flow objects, trailing commas, and multiline flow collections', () => {
  const yaml = `
inlineArr: [1, 2, "three", true, null,]
inlineObj: {host: localhost, port: 5432, ssl: false,}
multi: [
  {name: a, val: 1},
  {name: b, val: 2},
]
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, {
    inlineArr: [1, 2, 'three', true, null],
    inlineObj: { host: 'localhost', port: 5432, ssl: false },
    multi: [
      { name: 'a', val: 1 },
      { name: 'b', val: 2 },
    ],
  });
});

test('double-quoted escapes and single-quoted strings preserve special characters', () => {
  const yaml = `
escaped: "line1\\nline2\\t\\"quoted\\" \\u0041 \\u2713"
single: 'it''s fine: no escape \\n here'
url: https://example.com:8443/path
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, {
    escaped: 'line1\nline2\t"quoted" A ✓',
    single: "it's fine: no escape \\n here",
    url: 'https://example.com:8443/path',
  });
});

test('YAML 1.2 scalars: null, booleans, decimal, hex, octal, scientific, and special floats', () => {
  const yaml = `
n1: null
n2: ~
n3:
b1: true
b2: False
b3: TRUE
dec: 42
neg: -7
hex: 0x1f
oct: 0o755
sci: 1.5e3
flt: 3.14
inf: .inf
ninf: -.inf
nan: .nan
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  const v = res.value as Record<string, unknown>;
  assert.equal(v.n1, null);
  assert.equal(v.n2, null);
  assert.equal(v.n3, null);
  assert.equal(v.b1, true);
  assert.equal(v.b2, false);
  assert.equal(v.b3, true);
  assert.equal(v.dec, 42);
  assert.equal(v.neg, -7);
  assert.equal(v.hex, 31);
  assert.equal(v.oct, 493);
  assert.equal(v.sci, 1500);
  assert.equal(v.flt, 3.14);
  assert.equal(v.inf, Infinity);
  assert.equal(v.ninf, -Infinity);
  assert.equal(Number.isNaN(v.nan), true);
});

test('literal (|, |-, |+) and folded (>, >-, >+) block scalars', () => {
  const yaml = `
litClip: |
  alpha
  beta
litStrip: |-
  alpha
  beta
litKeep: |+
  alpha
  beta

foldClip: >
  hello
  world

  next para
foldStrip: >-
  one
  two
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, {
    litClip: 'alpha\nbeta\n',
    litStrip: 'alpha\nbeta',
    litKeep: 'alpha\nbeta\n\n',
    foldClip: 'hello world\nnext para\n',
    foldStrip: 'one two',
  });
});

test('anchors, aliases, and merge keys (single and sequence merge precedence)', () => {
  const yaml = `
a: &baseA
  x: 1
  y: 2
b: &baseB
  y: 20
  z: 30
merged:
  <<: [*baseA, *baseB]
  z: 300
ref: *baseA
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, {
    a: { x: 1, y: 2 },
    b: { y: 20, z: 30 },
    merged: { x: 1, y: 2, z: 300 },
    ref: { x: 1, y: 2 },
  });
});

test('multi-document YAML streams parse into array and emit multi-doc warning', () => {
  const yaml = `---
kind: ConfigMap
name: cm-a
---
kind: Service
name: svc-b
...
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  assert.equal(res.isMultiDoc, true);
  assert.equal(res.documents.length, 2);
  assert.deepEqual(res.value, [
    { kind: 'ConfigMap', name: 'cm-a' },
    { kind: 'Service', name: 'svc-b' },
  ]);
  assert.ok(res.warnings.some((w) => w.code === 'multi-doc' && w.detail === '2'));

  const reserialized = stringifyYaml(res.documents, { isMultiDoc: true });
  assert.equal(reserialized.startsWith('---\n'), true);
  assert.equal(reserialized.split('---').length - 1, 2);
});

test('safety warnings detect tab indentation, duplicate keys, Norway words, and numeric strings', () => {
  const yaml = `
country: NO
enabled: yes
postal: 02138
pyVersion: 3.10
name: first
name: second
nested:
\tindented: true
`;
  const res = parseYaml(yaml);
  assert.equal(res.ok, true);
  const codes = res.warnings.map((w) => w.code);
  assert.ok(codes.includes('norway-gotcha'), 'Missing norway-gotcha warning');
  assert.ok(codes.includes('numeric-string'), 'Missing numeric-string warning');
  assert.ok(codes.includes('duplicate-key'), 'Missing duplicate-key warning');
  assert.ok(codes.includes('tab-indent'), 'Missing tab-indent warning');

  const dup = res.warnings.find((w) => w.code === 'duplicate-key');
  assert.equal(dup?.detail, 'name');
  assert.equal(dup?.line, 7);

  const tab = res.warnings.find((w) => w.code === 'tab-indent');
  assert.equal(tab?.line, 9);
  assert.equal(tab?.col, 1);
});

test('JSON duplicate key detection works cleanly', () => {
  const res = parseJson('{\n  "port": 80,\n  "port": 443\n}');
  assert.equal(res.ok, true);
  assert.ok(res.warnings.some((w) => w.code === 'duplicate-key' && w.detail === 'port' && w.line === 3));
});

test('stripYamlComments removes comments outside quotes and preserves block scalar lines', () => {
  const yaml = `# header comment
url: "https://a.example#frag" # inline comment
script: |
  # keep shell comment
  echo ok
`;
  const cleaned = stripYamlComments(yaml);
  assert.equal(cleaned.includes('# header comment'), false);
  assert.equal(cleaned.includes('# inline comment'), false);
  assert.equal(cleaned.includes('https://a.example#frag'), true);
  assert.equal(cleaned.includes('# keep shell comment'), true);
});

test('YAML serializer formatting options: indent, quoteStyle, flowThreshold, sortKeys, docStartMarker', () => {
  const data = { zebra: 1, alpha: 'hello', tags: ['a', 'b'] };

  const out = stringifyYaml(data, {
    indent: 4,
    quoteStyle: 'always-double',
    flowThreshold: 3,
    sortKeys: true,
    docStartMarker: true,
  });

  assert.equal(
    out,
    '---\n"alpha": "hello"\n"tags": ["a", "b"]\n"zebra": 1',
  );

  const single = stringifyYaml({ msg: "it's ok", flag: 'yes' }, { quoteStyle: 'always-single' });
  assert.equal(single, "'msg': 'it''s ok'\n'flag': 'yes'");

  const minified = stringifyJson(sortObjectKeys(data), { minify: true });
  assert.equal(minified, '{"alpha":"hello","tags":["a","b"],"zebra":1}');
});

test('error reporting provides exact line and column for invalid YAML and JSON', () => {
  const badQuote = parseYaml('ok: 1\nbroken: "unterminated');
  assert.equal(badQuote.ok, false);
  assert.equal(badQuote.error.code, 'unterminated-quote');
  assert.equal(badQuote.error.line, 2);

  const badFlow = parseYaml('list: [1, 2, 3');
  assert.equal(badFlow.ok, false);
  assert.equal(badFlow.error.code, 'unterminated-flow');
  assert.equal(badFlow.error.line, 1);

  const badAlias = parseYaml('ref: *missing');
  assert.equal(badAlias.ok, false);
  assert.equal(badAlias.error.code, 'unknown-alias');
  assert.equal(badAlias.error.line, 1);

  const badIndent = parseYaml('a: 1\n  b: 2');
  assert.equal(badIndent.ok, false);
  assert.equal(badIndent.error.code, 'unexpected-indent');
  assert.equal(badIndent.error.line, 2);

  const badJson = parseJson('{\n  "a": 1,\n}');
  assert.equal(badJson.ok, false);
  assert.equal(badJson.error.code, 'invalid-json');
});

test('size limit guard rejects oversized inputs cleanly', () => {
  const huge = 'a: ' + 'x'.repeat(MAX_INPUT_BYTES + 16);
  const yamlRes = parseYaml(huge);
  assert.equal(yamlRes.ok, false);
  assert.equal(yamlRes.error.code, 'limit');

  const jsonRes = parseJson(huge);
  assert.equal(jsonRes.ok, false);
  assert.equal(jsonRes.error.code, 'limit');
});
