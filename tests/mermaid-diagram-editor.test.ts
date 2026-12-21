import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ZOOM,
  MAX_SOURCE_LENGTH,
  MAX_ZOOM,
  MERMAID_SNIPPETS,
  MERMAID_TEMPLATES,
  MERMAID_THEMES,
  MIN_ZOOM,
  analyzeMermaidSource,
  buildMermaidInitConfig,
  clampZoom,
  detectDiagramType,
  extractSvgDimensions,
  getTemplateById,
  getThemePreset,
  insertSnippetAtCursor,
  sanitizeSvgMarkup,
  slugifyFilename,
  wrapInMarkdown,
} from '../src/apps/mermaid-diagram-editor/mermaidHelpers.ts';

describe('mermaid-diagram-editor helpers', () => {
  it('provides 10 curated templates with zero false-positive errors or warnings', () => {
    assert.equal(MERMAID_TEMPLATES.length, 10);
    const ids = new Set(MERMAID_TEMPLATES.map((t) => t.id));
    assert.equal(ids.size, 10);

    for (const tpl of MERMAID_TEMPLATES) {
      const analysis = analyzeMermaidSource(tpl.source);
      assert.notEqual(
        analysis.diagramType,
        'unknown',
        `Template ${tpl.id} should have a detected diagram type`,
      );
      const blocking = analysis.hints.filter(
        (h) => h.severity === 'error' || h.severity === 'warning',
      );
      assert.deepEqual(
        blocking,
        [],
        `Template ${tpl.id} produced unexpected hints: ${JSON.stringify(blocking)}`,
      );
      assert.ok(analysis.nodeCount > 0, `Template ${tpl.id} should have nodes`);
    }
  });

  it('verifies the worked CI/CD pipeline example metrics exactly', () => {
    const cicd = getTemplateById('cicd-pipeline');
    assert.ok(cicd);
    const analysis = analyzeMermaidSource(cicd.source);
    assert.equal(analysis.diagramType, 'flowchart');
    assert.equal(analysis.lineCount, 14);
    assert.equal(analysis.nodeCount, 12);
    assert.equal(analysis.edgeCount, 11);
    assert.equal(analysis.subgraphCount, 1);
    assert.equal(analysis.complexity, 'complex');
  });

  it('verifies the quarterly engineering focus pie chart totals 100%', () => {
    const pie = getTemplateById('quarterly-focus');
    assert.ok(pie);
    assert.equal(detectDiagramType(pie.source), 'pie');
    const values: number[] = [...pie.source.matchAll(/:\s*(\d+)/g)].map((m) =>
      Number(m[1]),
    );
    assert.deepEqual(values, [45, 25, 15, 10, 5]);
    const total = values.reduce((acc, n) => acc + n, 0);
    assert.equal(total, 100);
  });

  it('detects all supported diagram types including with leading comments and directives', () => {
    assert.equal(
      detectDiagramType('%% comment\n%%{init: {"theme": "base"}}%%\nflowchart TD\n  A-->B'),
      'flowchart',
    );
    assert.equal(detectDiagramType('graph LR\n  A-->B'), 'flowchart');
    assert.equal(detectDiagramType('sequenceDiagram\n  A->>B: hi'), 'sequence');
    assert.equal(detectDiagramType('stateDiagram-v2\n  [*] --> Idle'), 'state');
    assert.equal(detectDiagramType('stateDiagram\n  [*] --> Idle'), 'state');
    assert.equal(detectDiagramType('classDiagram\n  class User'), 'class');
    assert.equal(detectDiagramType('erDiagram\n  USER ||--o{ ORDER : places'), 'er');
    assert.equal(detectDiagramType('gantt\n  title Demo'), 'gantt');
    assert.equal(detectDiagramType('pie showData\n  "A" : 10'), 'pie');
    assert.equal(detectDiagramType('mindmap\n  root((Home))'), 'mindmap');
    assert.equal(detectDiagramType('journey\n  title Flow'), 'journey');
    assert.equal(detectDiagramType('gitGraph\n  commit'), 'gitGraph');
    assert.equal(detectDiagramType('   \n%% only comment\n'), 'unknown');
    assert.equal(detectDiagramType('hello world'), 'unknown');
  });

  it('detects syntax sanity hints accurately', () => {
    assert.equal(analyzeMermaidSource('   ').hints[0]?.code, 'emptySource');

    const missing = analyzeMermaidSource('A --> B');
    assert.ok(missing.hints.some((h) => h.code === 'missingHeader'));

    const typo = analyzeMermaidSource('flochart LR\n  A --> B');
    assert.ok(typo.hints.some((h) => h.code === 'possibleTypoGraph'));

    const badBracket = analyzeMermaidSource('flowchart LR\n  A[Start --> B[End]');
    assert.ok(badBracket.hints.some((h) => h.code === 'unclosedBracket' && h.line === 2));

    const badParen = analyzeMermaidSource('flowchart LR\n  A([Start] --> B');
    assert.ok(badParen.hints.some((h) => h.code === 'unclosedParen'));

    const badBrace = analyzeMermaidSource('flowchart LR\n  A{Check --> B');
    assert.ok(badBrace.hints.some((h) => h.code === 'unclosedBrace'));

    const badQuote = analyzeMermaidSource('flowchart LR\n  A["Hello] --> B');
    assert.ok(badQuote.hints.some((h) => h.code === 'unclosedQuote'));

    const openSubgraph = analyzeMermaidSource('flowchart LR\n  subgraph G1\n    A --> B');
    assert.ok(openSubgraph.hints.some((h) => h.code === 'unclosedSubgraph'));

    const sec = analyzeMermaidSource('flowchart LR\n  A --> B\n  click A "javascript:alert(1)"');
    assert.ok(sec.hints.some((h) => h.code === 'securityDirective'));

    const huge = analyzeMermaidSource(`flowchart LR\n  ${'A'.repeat(MAX_SOURCE_LENGTH + 10)}`);
    assert.ok(huge.hints.some((h) => h.code === 'sourceTooLarge' && h.severity === 'error'));
  });

  it('wraps mermaid source in Markdown code fences safely', () => {
    assert.equal(wrapInMarkdown('   '), '');
    assert.equal(
      wrapInMarkdown('flowchart LR\n  A --> B'),
      '```mermaid\nflowchart LR\n  A --> B\n```',
    );
    assert.equal(
      wrapInMarkdown('flowchart LR\n  A["```code```"] --> B'),
      '````mermaid\nflowchart LR\n  A["```code```"] --> B\n````',
    );
  });

  it('sanitizes SVG markup, strips dangerous scripts/handlers, adds XML declaration and background rect', () => {
    const dirty = `<svg width="420" height="240"><script>alert(1)</script><iframe src="https://bad"></iframe><a href="javascript:alert(2)"><rect width="100" height="100" onclick="evil()" onmouseover='bad()' onload=oops() /></a></svg>`;
    const clean = sanitizeSvgMarkup(dirty, { backgroundColor: '#ffffff' });

    assert.ok(clean.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
    assert.ok(clean.includes('xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(clean.includes('viewBox="0 0 420 240"'));
    assert.ok(clean.includes('<rect x="0" y="0" width="420" height="240" fill="#ffffff"/>'));
    assert.equal(/<script/i.test(clean), false);
    assert.equal(/<iframe/i.test(clean), false);
    assert.equal(/\bonclick\s*=/i.test(clean), false);
    assert.equal(/\bonmouseover\s*=/i.test(clean), false);
    assert.equal(/\bonload\s*=/i.test(clean), false);
    assert.equal(/javascript:/i.test(clean), false);
    assert.ok(clean.includes('href="#"'));

    const transparent = sanitizeSvgMarkup('<svg viewBox="0 0 300 150"><circle r="10"/></svg>', {
      backgroundColor: 'transparent',
    });
    assert.equal(transparent.includes('<rect '), false);
    assert.equal(sanitizeSvgMarkup('   '), '');
  });

  it('extracts SVG dimensions from viewBox or width/height with safe bounds', () => {
    assert.deepEqual(extractSvgDimensions('<svg viewBox="0 0 640.4 319.6"></svg>'), {
      width: 640,
      height: 320,
      viewBox: '0 0 640.4 319.6',
    });
    assert.deepEqual(extractSvgDimensions('<svg width="500px" height="250px"></svg>'), {
      width: 500,
      height: 250,
      viewBox: '0 0 500 250',
    });
    assert.deepEqual(extractSvgDimensions('<svg></svg>'), {
      width: 800,
      height: 600,
      viewBox: '0 0 800 600',
    });
    assert.equal(extractSvgDimensions('<svg viewBox="0 0 99999 500"></svg>').width, 8192);
  });

  it('builds strict Mermaid init config with pure SVG labels for canvas PNG safety', () => {
    assert.equal(MERMAID_THEMES.length, 5);
    const blueprint = getThemePreset('blueprint');
    assert.equal(blueprint.isDark, true);
    const cfg = buildMermaidInitConfig('blueprint', 'stepAfter', 'handDrawn');
    assert.equal(cfg.securityLevel, 'strict');
    assert.equal(cfg.startOnLoad, false);
    assert.equal(cfg.suppressErrorRendering, true);
    assert.equal(cfg.look, 'handDrawn');
    assert.deepEqual((cfg.flowchart as Record<string, unknown>).htmlLabels, false);
    assert.equal((cfg.flowchart as Record<string, unknown>).curve, 'stepAfter');
  });

  it('clamps zoom, inserts snippets cleanly, and slugifies filenames', () => {
    assert.equal(clampZoom(10), MIN_ZOOM);
    assert.equal(clampZoom(999), MAX_ZOOM);
    assert.equal(clampZoom(Number.NaN), DEFAULT_ZOOM);
    assert.equal(clampZoom(125.4), 125);

    assert.equal(MERMAID_SNIPPETS.length, 5);
    const inserted = insertSnippetAtCursor('flowchart LR\n  A --> B', '  B --> C');
    assert.equal(inserted.source, 'flowchart LR\n  A --> B\n  B --> C');
    assert.equal(inserted.nextCursor, inserted.source.length);

    const mid = insertSnippetAtCursor('line1\nline3', 'line2', 6);
    assert.equal(mid.source, 'line1\nline2\nline3');

    assert.equal(slugifyFilename('CI/CD Release Pipeline!'), 'ci-cd-release-pipeline');
    assert.equal(slugifyFilename('   '), 'diagram');
  });
});
