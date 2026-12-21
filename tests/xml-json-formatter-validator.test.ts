import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_JSON_SAMPLE,
  XML_PRESETS,
  escapeXmlAttribute,
  escapeXmlText,
  formatXml,
  isValidXmlName,
  jsonToXml,
  parseXml,
  utf8ByteLength,
  xmlToJson,
} from '../src/apps/xml-json-formatter-validator/xml.ts';

test('all 4 presets parse cleanly and convert in both directions', () => {
  assert.equal(XML_PRESETS.length, 4);
  const expectedIds = ['soap', 'rss', 'maven', 'svg'];
  assert.deepEqual(
    XML_PRESETS.map((p) => p.id),
    expectedIds,
  );

  for (const preset of XML_PRESETS) {
    assert.ok(!preset.xml.includes('example.com'), `Preset ${preset.id} must not reference example.com`);
    const parsed = parseXml(preset.xml);
    assert.equal(parsed.ok, true, `Preset ${preset.id} should parse cleanly`);
    if (parsed.ok) {
      assert.ok(parsed.stats.elements > 0);
      assert.ok(parsed.stats.maxDepth >= 2);
    }

    const jsonRes = xmlToJson(preset.xml);
    assert.equal(jsonRes.ok, true, `Preset ${preset.id} should convert to JSON`);
    if (jsonRes.ok) {
      const obj = JSON.parse(jsonRes.output);
      assert.equal(typeof obj, 'object');
      assert.notEqual(obj, null);

      const roundTrip = jsonToXml(jsonRes.output, { includeDeclaration: false });
      assert.equal(roundTrip.ok, true, `Preset ${preset.id} should round-trip JSON → XML`);
    }

    const minRes = formatXml(preset.xml, { mode: 'minify', removeComments: true });
    assert.equal(minRes.ok, true, `Preset ${preset.id} should minify`);
    if (minRes.ok) {
      assert.ok(!minRes.output.includes('\n'), `Minified ${preset.id} should be single-line`);
      assert.ok(minRes.stats.outputBytes < minRes.stats.inputBytes);
    }

    const prettyRes = formatXml(preset.xml, { mode: 'pretty', indent: 4 });
    assert.equal(prettyRes.ok, true, `Preset ${preset.id} should pretty-print`);
  }
});

test('soap preset stats match worked example', () => {
  const soap = XML_PRESETS.find((p) => p.id === 'soap')!;
  const res = xmlToJson(soap.xml, { stripNamespaces: true, coercePrimitives: true });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.stats.elements, 17);
    assert.equal(res.stats.attributes, 11);
    assert.equal(res.stats.namespaces, 2);
    assert.equal(res.stats.maxDepth, 6);
    assert.equal(res.stats.comments, 1);
    assert.equal(res.stats.cdataSections, 1);
    assert.equal(res.stats.textNodes, 8);
    assert.equal(res.stats.inputBytes, 1007);
    assert.equal(res.stats.outputBytes, 865);

    const data = JSON.parse(res.output);
    assert.equal(data.Envelope.Body.OrderResponse['@status'], 'fulfilled');
    assert.equal(data.Envelope.Body.OrderResponse.Total['@currency'], 'USD');
    assert.equal(data.Envelope.Body.OrderResponse.Total['#text'], 149.5);
    assert.equal(data.Envelope.Body.OrderResponse.Items.Item.length, 2);
    assert.equal(data.Envelope.Body.OrderResponse.Items.Item[0].Name, 'USB-C Hub & Dock');
    assert.equal(data.Envelope.Body.OrderResponse.Items.Item[0].Taxable, true);
    assert.equal(
      data.Envelope.Body.OrderResponse.Note,
      'Leave package at reception <Gate B>.',
    );
  }
});

test('handles xmlToJson options: attributePrefix, textKey, coercion, alwaysArrayKeys, comments, namespaces', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ns:order xmlns:ns="urn:runlumi:test" id="007" active="true">
  <!-- priority note -->
  <ns:code>01234</ns:code>
  <ns:bigId>9007199254740993</ns:bigId>
  <ns:price currency="EUR">19.90</ns:price>
  <ns:flag>false</ns:flag>
  <ns:empty />
  <ns:item>solo</ns:item>
</ns:order>`;

  const res = xmlToJson(xml, {
    attributePrefix: '_',
    textKey: '$t',
    coercePrimitives: true,
    alwaysArrayKeys: ['item'],
    ignoreComments: false,
    stripNamespaces: true,
    indent: 2,
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    const obj = JSON.parse(res.output);
    assert.equal(obj.order._id, '007'); // leading zeros preserved
    assert.equal(obj.order._active, true);
    assert.equal(obj.order['#comment'], 'priority note');
    assert.equal(obj.order.code, '01234'); // leading zeros preserved
    assert.equal(obj.order.bigId, '9007199254740993'); // >15 digit int preserved
    assert.deepEqual(obj.order.price, { _currency: 'EUR', $t: 19.9 });
    assert.equal(obj.order.flag, false);
    assert.equal(obj.order.empty, null);
    assert.deepEqual(obj.order.item, ['solo']);
  }

  const noCoerce = xmlToJson(xml, { coercePrimitives: false, stripNamespaces: true });
  assert.equal(noCoerce.ok, true);
  if (noCoerce.ok) {
    const obj = JSON.parse(noCoerce.output);
    assert.equal(obj.order['@active'], 'true');
    assert.equal(obj.order.flag, 'false');
    assert.equal(obj.order.price['#text'], '19.90');
  }

  const noPrefix = xmlToJson('<item id="5" label="ok" />', {
    attributePrefix: '',
    preserveAttributeOrder: false,
  });
  assert.equal(noPrefix.ok, true);
  if (noPrefix.ok) {
    const obj = JSON.parse(noPrefix.output);
    assert.deepEqual(Object.keys(obj.item), ['id', 'label']);
  }

  const alphaSorted = xmlToJson('<item z="1" a="2" m="3" />', {
    preserveAttributeOrder: false,
  });
  assert.equal(alphaSorted.ok, true);
  if (alphaSorted.ok) {
    const obj = JSON.parse(alphaSorted.output);
    assert.deepEqual(Object.keys(obj.item), ['@a', '@m', '@z']);
  }
});

test('handles entities including numeric decimal and hex references', () => {
  const xml = '<msg attr="a &amp; &quot;b&quot;">&lt;hi&gt; &#65; &#x1F680; &apos;ok&apos;</msg>';
  const res = xmlToJson(xml);
  assert.equal(res.ok, true);
  if (res.ok) {
    const obj = JSON.parse(res.output);
    assert.equal(obj.msg['@attr'], 'a & "b"');
    assert.equal(obj.msg['#text'], "<hi> A 🚀 'ok'");
  }

  // Encoded ]]> sequence in text is allowed per XML 1.0
  const safeSeq = parseXml('<x>]]&gt;</x>');
  assert.equal(safeSeq.ok, true);
});

test('validates XML 1.0 well-formedness errors with exact line & column', () => {
  const cases: Array<{ name: string; xml: string; code: string; line?: number }> = [
    { name: 'empty', xml: '   \n  ', code: 'empty' },
    { name: 'mismatched tag', xml: '<root>\n  <a>text</b>\n</root>', code: 'mismatched-tag', line: 2 },
    { name: 'unclosed tag', xml: '<root>\n  <open>\n</root>', code: 'mismatched-tag', line: 3 },
    { name: 'unclosed root at EOF', xml: '<root>\n  <child />', code: 'unclosed-tag', line: 1 },
    { name: 'unexpected closing tag', xml: '<root />\n</extra>', code: 'unexpected-close-tag', line: 2 },
    { name: 'duplicate attribute', xml: '<root id="1" id="2" />', code: 'duplicate-attribute', line: 1 },
    { name: 'unquoted attribute', xml: '<root id=123 />', code: 'unquoted-attribute', line: 1 },
    { name: 'missing attribute value', xml: '<root disabled />', code: 'missing-attribute-value', line: 1 },
    { name: 'multiple roots', xml: '<a />\n<b />', code: 'multiple-roots', line: 2 },
    { name: 'malformed named entity', xml: '<root>a &unknown; b</root>', code: 'invalid-entity', line: 1 },
    { name: 'bare ampersand', xml: '<root>AT&T</root>', code: 'invalid-entity', line: 1 },
    { name: 'invalid hex entity', xml: '<root>&#xZZZZ;</root>', code: 'invalid-entity', line: 1 },
    { name: 'illegal control char entity', xml: '<root>&#x0;</root>', code: 'invalid-entity', line: 1 },
    { name: 'double dash in comment', xml: '<root><!-- a -- b --></root>', code: 'invalid-comment', line: 1 },
    { name: 'unclosed comment', xml: '<root><!-- never closed</root>', code: 'invalid-comment', line: 1 },
    { name: 'triple dash end comment', xml: '<root><!-- bad ---></root>', code: 'invalid-comment', line: 1 },
    { name: 'unclosed CDATA', xml: '<root><![CDATA[abc</root>', code: 'invalid-cdata', line: 1 },
    { name: 'raw ]]> in text', xml: '<root>oops ]]> here</root>', code: 'invalid-cdata', line: 1 },
    { name: 'bad declaration order', xml: '<?xml encoding="UTF-8" version="1.0"?><r />', code: 'invalid-declaration', line: 1 },
    { name: 'bad declaration version', xml: '<?xml version="2.0"?><r />', code: 'invalid-declaration', line: 1 },
    { name: 'late xml declaration', xml: '<!-- hi -->\n<?xml version="1.0"?><r />', code: 'invalid-declaration', line: 2 },
    { name: 'leading space before xml decl', xml: ' <?xml version="1.0"?><r />', code: 'invalid-declaration', line: 1 },
    { name: 'lt in attribute', xml: '<r a="1<2" />', code: 'invalid-attribute-value', line: 1 },
    { name: 'text outside root', xml: 'hello<r />', code: 'content-outside-root', line: 1 },
    { name: 'comment only no root', xml: '<!-- nothing -->', code: 'missing-root', line: 1 },
    { name: 'invalid tag name', xml: '<1bad />', code: 'invalid-tag-name', line: 1 },
  ];

  for (const tc of cases) {
    const res = parseXml(tc.xml);
    assert.equal(res.ok, false, `Case "${tc.name}" should fail`);
    if (!res.ok) {
      assert.equal(res.error.code, tc.code, `Case "${tc.name}" expected ${tc.code}, got ${res.error.code}`);
      if (tc.line !== undefined) {
        assert.equal(res.error.line, tc.line, `Case "${tc.name}" expected line ${tc.line}, got ${res.error.line}`);
      }
      assert.ok(res.error.column >= 1);
    }
  }
});

test('jsonToXml converts sample JSON and escapes special characters', () => {
  const res = jsonToXml(DEFAULT_JSON_SAMPLE, {
    rootName: 'payload',
    itemName: 'entry',
    includeDeclaration: true,
    indent: 2,
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.output.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<order id="ORD-2026-0419"'));
    assert.ok(res.output.includes('USB-C Hub &amp; Dock'));
    assert.ok(res.output.includes('<notes />'));
    const reParsed = parseXml(res.output);
    assert.equal(reParsed.ok, true);
  }

  const arrRes = jsonToXml('[1, "a < b", {"@k": "v"}]', {
    rootName: 'list',
    itemName: 'row',
    includeDeclaration: false,
    indent: 0,
  });
  assert.equal(arrRes.ok, true);
  if (arrRes.ok) {
    assert.equal(arrRes.output, '<list><row>1</row><row>a &lt; b</row><row k="v" /></list>');
  }

  const badJson = jsonToXml('{bad json}');
  assert.equal(badJson.ok, false);
  if (!badJson.ok) assert.equal(badJson.error.code, 'invalid-json');

  const badRoot = jsonToXml('{"a":1,"b":2}', { rootName: '123bad' });
  assert.equal(badRoot.ok, false);
  if (!badRoot.ok) assert.equal(badRoot.error.code, 'invalid-option-name');
});

test('formatXml handles pretty, minify, removeComments, collapseEmptyElements, and UTF-8 bytes', () => {
  const raw = '<root>  <!-- drop me -->  <empty></empty>  <msg>Xin chào 🚀</msg>  </root>';
  const min = formatXml(raw, { mode: 'minify', removeComments: true, collapseEmptyElements: true });
  assert.equal(min.ok, true);
  if (min.ok) {
    assert.equal(min.output, '<root><empty /><msg>Xin chào 🚀</msg></root>');
    assert.equal(min.stats.inputBytes, utf8ByteLength(raw));
    assert.equal(min.stats.outputBytes, utf8ByteLength(min.output));
  }

  const expanded = formatXml('<r><a /></r>', { mode: 'pretty', indent: 2, collapseEmptyElements: false });
  assert.equal(expanded.ok, true);
  if (expanded.ok) {
    assert.equal(expanded.output, '<r>\n  <a></a>\n</r>');
  }

  assert.equal(escapeXmlText('a < b & c > d'), 'a &lt; b &amp; c &gt; d');
  assert.equal(escapeXmlAttribute('a "b" & <c>'), 'a &quot;b&quot; &amp; &lt;c&gt;');
  assert.equal(isValidXmlName('soap:Envelope'), true);
  assert.equal(isValidXmlName('9bad'), false);
  assert.equal(isValidXmlName(''), false);
});

test('strips UTF-8 BOM cleanly before XML declaration', () => {
  const res = parseXml('\uFEFF<?xml version="1.0" encoding="UTF-8"?><ok />');
  assert.equal(res.ok, true);
});
