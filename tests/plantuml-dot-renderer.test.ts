import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SOURCE_LENGTH,
  TEMPLATES,
  THEME_IDS,
  detectFormat,
  escapeXml,
  parseDot,
  parsePlantUmlGraph,
  parsePlantUmlSequence,
  renderDiagramSvg,
  sanitizeColor,
} from '../src/apps/plantuml-dot-renderer/diagramEngine.ts';

test('auto-detects DOT, PlantUML sequence, and PlantUML graph formats', () => {
  assert.equal(detectFormat('digraph G { a -> b; }'), 'dot');
  assert.equal(detectFormat('strict graph U { a -- b; }'), 'dot');
  assert.equal(
    detectFormat('@startuml\nparticipant A\nA -> B : hello\n@enduml'),
    'plantuml-sequence',
  );
  assert.equal(
    detectFormat('@startuml\npackage "Core" {\n  component API\n}\nAPI --> DB\n@enduml'),
    'plantuml-graph',
  );
});

test('parses DOT clusters, nested clusters, shapes, chained edges, and attributes', () => {
  const src = `
    digraph Demo {
      rankdir=LR;
      label="Nested Demo";
      node [shape=box];
      subgraph cluster_outer {
        label="Outer VPC";
        subgraph cluster_inner {
          label="Private";
          api [label="API\\nServer", fillcolor="#e0f2fe"];
          db [shape=cylinder, label="Postgres"];
        }
      }
      a -> b -> c [label="hop", style=dashed, color="#dc2626"];
      rec [shape=record, label="{Header | {left | right}}"];
      api -> db [label="SQL"];
    }
  `;
  const parsed = parseDot(src);
  assert.equal(parsed.title, 'Nested Demo');
  assert.equal(parsed.rankDir, 'LR');
  assert.equal(parsed.directed, true);
  assert.equal(parsed.clusters.length, 2);
  assert.equal(parsed.clusters[0].label, 'Outer VPC');
  assert.equal(parsed.clusters[1].parentId, 'cluster_outer');
  assert.equal(parsed.warnings.length, 0);

  const db = parsed.nodes.find((n) => n.id === 'db');
  assert.equal(db?.shape, 'cylinder');
  const rec = parsed.nodes.find((n) => n.id === 'rec');
  assert.ok(rec?.label.includes('Header'));
  assert.ok(rec?.label.includes('left'));

  // Chained edge a -> b -> c expands to 2 edges + api -> db = 3 edges
  assert.equal(parsed.edges.length, 3);
  assert.equal(parsed.edges[0].dashed, true);
  assert.equal(parsed.edges[0].color, '#dc2626');
});

test('detects DOT cycles and handles pure cycle graphs without looping', () => {
  const pureCycle = `
    digraph Ring {
      A -> B;
      B -> C;
      C -> A;
      A -> A [label="self"];
    }
  `;
  const res = renderDiagramSvg(pureCycle, { direction: 'TB', theme: 'paper' });
  assert.equal(res.ok, true);
  assert.equal(res.stats.nodeCount, 3);
  assert.equal(res.stats.edgeCount, 4);
  assert.equal(res.stats.cycleCount, 1);
  assert.ok(res.svg.startsWith('<svg '));
  assert.ok(res.svg.endsWith('</svg>'));
});

test('respects rankdir overrides TB, LR, BT, RL', () => {
  const dot = 'digraph Dir { A -> B; B -> C; }';
  const tb = renderDiagramSvg(dot, { direction: 'TB' });
  const lr = renderDiagramSvg(dot, { direction: 'LR' });
  const bt = renderDiagramSvg(dot, { direction: 'BT' });
  const rl = renderDiagramSvg(dot, { direction: 'RL' });

  assert.equal(tb.ok, true);
  assert.equal(lr.ok, true);
  assert.equal(bt.ok, true);
  assert.equal(rl.ok, true);

  assert.equal(tb.stats.rankDir, 'TB');
  assert.equal(lr.stats.rankDir, 'LR');
  assert.equal(bt.stats.rankDir, 'BT');
  assert.equal(rl.stats.rankDir, 'RL');
  assert.ok(lr.width > tb.width, 'LR layout should be wider than TB layout');
  assert.ok(tb.height > lr.height, 'TB layout should be taller than LR layout');
});

test('parses PlantUML sequence with autonumber, alt/else/end, self-message, notes, and dividers', () => {
  const src = `
    @startuml
    title Auth Check
    autonumber 10
    actor "User" as u
    participant "API" as api
    database "DB" as db
    == Step 1 ==
    u -> api : Login
    activate api
    api -> api : Hash check
    alt Found
      api -> db : SELECT user
      db --> api : Row
      api --> u : 200 OK
    else Missing
      api --> u : 401 Denied
    end
    note right of api : Token expires in 15m
    deactivate api
    @enduml
  `;
  const parsed = parsePlantUmlSequence(src);
  assert.equal(parsed.title, 'Auth Check');
  assert.equal(parsed.autonumber, true);
  assert.equal(parsed.autonumberStart, 10);
  assert.equal(parsed.participants.length, 3);
  assert.equal(parsed.warnings.length, 0);

  const res = renderDiagramSvg(src, { theme: 'obsidian' });
  assert.equal(res.ok, true);
  assert.equal(res.stats.detectedFormat, 'plantuml-sequence');
  assert.equal(res.stats.participantCount, 3);
  assert.equal(res.stats.messageCount, 6);
  assert.equal(res.stats.frameCount, 1);
  assert.equal(res.stats.noteCount, 1);
  assert.ok(res.svg.includes('>10<'), 'autonumber should start at 10');
  assert.ok(res.svg.includes('[Found]'));
  assert.ok(res.svg.includes('[Missing]'));
  assert.ok(res.svg.includes('Step 1'));
  assert.ok(!res.svg.includes('<title'), 'SVG must not include <title>');

  const noNum = renderDiagramSvg(src, { showAutonumber: 'off' });
  assert.equal(noNum.ok, true);
  assert.ok(!noNum.svg.includes('>10<'), 'autonumber off should hide step badges');
});

test('parses PlantUML component/package graph with left to right direction', () => {
  const src = `
    @startuml
    left to right direction
    package "Edge" {
      component "Gateway" as gw
    }
    database "Store" as db
    [*] --> gw : init
    gw ..> db : async write
    @enduml
  `;
  const parsed = parsePlantUmlGraph(src);
  assert.equal(parsed.rankDir, 'LR');
  assert.equal(parsed.clusters.length, 1);
  assert.equal(parsed.nodes.length, 3);
  assert.equal(parsed.edges.length, 2);
  assert.equal(parsed.edges[1].dashed, true);
  assert.equal(parsed.warnings.length, 0);
});

test('escapes XML special characters and sanitizes unsafe color strings', () => {
  assert.equal(
    escapeXml('<script>"alert"&\'x\'</script>'),
    '&lt;script&gt;&quot;alert&quot;&amp;&#39;x&#39;&lt;/script&gt;',
  );
  assert.equal(sanitizeColor('#ff8800'), '#ff8800');
  assert.equal(sanitizeColor('lightblue'), 'lightblue');
  assert.equal(sanitizeColor('rgb(10, 20, 30)'), 'rgb(10, 20, 30)');
  assert.equal(sanitizeColor('red" onload="alert(1)'), undefined);
  assert.equal(sanitizeColor('url(javascript:alert(1))'), undefined);

  const hostileDot = `digraph X { a [label="<img src=x onerror=alert(1)>", fillcolor="red\\" onclick=\\"bad"]; a -> b; }`;
  const res = renderDiagramSvg(hostileDot);
  assert.equal(res.ok, true);
  assert.ok(!res.svg.includes('<img'));
  assert.ok(!res.svg.includes('onclick='));
  assert.ok(res.svg.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('renders all 4 themes cleanly without <title> tags', () => {
  const dot = TEMPLATES[0].source;
  const backgrounds = new Set<string>();
  for (const theme of THEME_IDS) {
    const res = renderDiagramSvg(dot, { theme });
    assert.equal(res.ok, true);
    assert.ok(res.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(!res.svg.includes('<title'));
    backgrounds.add(res.backgroundHex);
  }
  assert.equal(backgrounds.size, 4, 'each theme should have a distinct background');
});

test('all 8 built-in templates render cleanly with zero parse warnings', () => {
  assert.equal(TEMPLATES.length, 8);
  for (const tpl of TEMPLATES) {
    const res = renderDiagramSvg(tpl.source);
    assert.equal(res.ok, true, `template ${tpl.id} failed to render`);
    assert.equal(res.stats.detectedFormat, tpl.formatHint, `format mismatch for ${tpl.id}`);
    assert.equal(
      res.stats.warnings.length,
      0,
      `template ${tpl.id} had warnings: ${JSON.stringify(res.stats.warnings)}`,
    );
    assert.ok(res.width >= 260 && res.height >= 160);
    assert.ok(!res.svg.includes('<title'));
    if (tpl.id === 'dot-vpc-topology') {
      assert.equal(res.stats.clusterCount, 4, 'VPC topology must retain outer + 3 inner clusters');
    }
  }
});

test('verifies exact worked example stats for OAuth2 sequence template', () => {
  const oauth = TEMPLATES.find((t) => t.id === 'puml-oauth2');
  assert.ok(oauth);
  const res = renderDiagramSvg(oauth.source);
  assert.equal(res.ok, true);
  assert.equal(res.stats.participantCount, 5);
  assert.equal(res.stats.messageCount, 13);
  assert.equal(res.stats.frameCount, 1);
  assert.equal(res.stats.noteCount, 1);
  assert.equal(res.stats.warnings.length, 0);
});

test('enforces validation errors for empty, oversized, and empty-element inputs', () => {
  const emptyRes = renderDiagramSvg('   \n  ');
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.errorCode, 'empty');

  const tooLargeRes = renderDiagramSvg('a'.repeat(MAX_SOURCE_LENGTH + 1));
  assert.equal(tooLargeRes.ok, false);
  assert.equal(tooLargeRes.errorCode, 'too-large');

  const noElems = renderDiagramSvg('digraph Empty { rankdir=LR; }');
  assert.equal(noElems.ok, false);
  assert.equal(noElems.errorCode, 'no-elements');

  const tooManyNodes = Array.from({ length: 260 }, (_, i) => `n${i} [label="N${i}"];`).join('\n');
  const limitRes = renderDiagramSvg(`digraph Big {\n${tooManyNodes}\n}`);
  assert.equal(limitRes.ok, false);
  assert.equal(limitRes.errorCode, 'limit-exceeded');
});
