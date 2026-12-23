import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseLlmsTxt,
  SAMPLE_LLMS_DOC,
  validateAndFormatLlmsTxt,
  type LlmsDoc,
} from '../src/apps/llms-txt-generator/llms.ts';

test('formats standard llms.txt structure with summary, details, and links', () => {
  const doc: LlmsDoc = {
    siteName: 'My Project',
    summary: 'Line one summary.\nLine two summary.',
    details: 'Intro paragraph.\n\nSecond paragraph.',
    sections: [
      {
        name: 'Docs',
        links: [
          {
            title: 'Getting Started',
            url: 'https://example.com/start',
            description: 'Install and run',
          },
          {
            title: 'API Reference',
            url: 'http://example.com/api',
            description: '',
          },
        ],
      },
    ],
  };

  const result = validateAndFormatLlmsTxt(doc);
  assert.deepEqual(result.issues, []);
  assert.equal(result.sectionCount, 1);
  assert.equal(result.linkCount, 2);
  assert.equal(
    result.text,
    [
      '# My Project',
      '',
      '> Line one summary.',
      '> Line two summary.',
      '',
      'Intro paragraph.',
      '',
      'Second paragraph.',
      '',
      '## Docs',
      '',
      '- [Getting Started](https://example.com/start): Install and run',
      '- [API Reference](http://example.com/api)',
    ].join('\n'),
  );
});

test('verifies exact worked example output and byte length', () => {
  const doc: LlmsDoc = {
    siteName: 'Acme Docs',
    summary: 'Developer guides for Acme API.',
    details: '',
    sections: [
      {
        name: 'Optional',
        optional: true,
        links: [{ title: 'Changelog', url: 'https://acme.dev/changelog', description: '' }],
      },
      {
        name: 'Docs',
        optional: false,
        links: [
          {
            title: 'Quickstart',
            url: 'https://acme.dev/docs',
            description: '5-minute setup',
          },
        ],
      },
    ],
  };

  const result = validateAndFormatLlmsTxt(doc);
  assert.deepEqual(result.issues, []);
  assert.equal(result.sectionCount, 2);
  assert.equal(result.linkCount, 2);
  assert.equal(Buffer.byteLength(result.text, 'utf8'), 165);
  assert.equal(
    result.text,
    [
      '# Acme Docs',
      '',
      '> Developer guides for Acme API.',
      '',
      '## Docs',
      '',
      '- [Quickstart](https://acme.dev/docs): 5-minute setup',
      '',
      '## Optional',
      '',
      '- [Changelog](https://acme.dev/changelog)',
    ].join('\n'),
  );
});

test('orders Optional sections last while preserving relative order', () => {
  const doc: LlmsDoc = {
    siteName: 'Order Test',
    summary: '',
    details: '',
    sections: [
      {
        name: 'Optional',
        optional: false,
        links: [{ title: 'Opt 1', url: 'https://example.com/o1', description: '' }],
      },
      {
        name: 'Core',
        optional: false,
        links: [{ title: 'Core 1', url: 'https://example.com/c1', description: '' }],
      },
      {
        name: 'Extra',
        optional: true,
        links: [{ title: 'Opt 2', url: 'https://example.com/o2', description: '' }],
      },
      {
        name: 'Guides',
        optional: false,
        links: [{ title: 'Guide 1', url: 'https://example.com/g1', description: '' }],
      },
    ],
  };

  const result = validateAndFormatLlmsTxt(doc);
  const headings = result.text.split('\n').filter((line) => line.startsWith('## '));
  assert.deepEqual(headings, ['## Core', '## Guides', '## Optional', '## Extra']);
});

test('flags missing-title, invalid-url, and empty-section without throwing', () => {
  const doc: LlmsDoc = {
    siteName: '   \n  ',
    summary: '',
    details: '',
    sections: [
      {
        name: 'Broken Links',
        links: [
          { title: 'FTP', url: 'ftp://example.com/file', description: '' },
          { title: 'Relative', url: '/docs/intro', description: '' },
          { title: 'Malformed', url: 'https://', description: '' },
          { title: 'Spaces', url: 'https://example.com/has space', description: '' },
          { title: 'Valid', url: 'https://example.com/ok', description: '' },
        ],
      },
      {
        name: 'Empty Section',
        links: [{ title: '', url: '', description: '' }],
      },
    ],
  };

  const result = validateAndFormatLlmsTxt(doc);
  assert.equal(
    result.issues.some((issue) => issue.code === 'missing-title'),
    true,
  );
  const urlIssues = result.issues.filter((issue) => issue.code === 'invalid-url');
  assert.equal(urlIssues.length, 4);
  assert.deepEqual(
    urlIssues.map((i) => i.detail),
    ['ftp://example.com/file', '/docs/intro', 'https://', 'https://example.com/has space'],
  );
  assert.deepEqual(
    result.issues.filter((i) => i.code === 'empty-section'),
    [{ code: 'empty-section', detail: 'Empty Section' }],
  );
});

test('sanitizes newlines inside titles, URLs, and descriptions', () => {
  const doc: LlmsDoc = {
    siteName: 'Site\r\nName',
    summary: '',
    details: '',
    sections: [
      {
        name: 'My\nSection',
        links: [
          {
            title: 'Link\nTitle',
            url: 'https://example.com/\npath',
            description: 'First line\r\nSecond line',
          },
        ],
      },
    ],
  };

  const result = validateAndFormatLlmsTxt(doc);
  assert.deepEqual(result.issues, []);
  assert.equal(
    result.text,
    [
      '# Site Name',
      '',
      '## My Section',
      '',
      '- [Link Title](https://example.com/path): First line Second line',
    ].join('\n'),
  );
});

test('handles empty document and missing link title cleanly', () => {
  const empty = validateAndFormatLlmsTxt({
    siteName: '',
    summary: '',
    details: '',
    sections: [],
  });
  assert.equal(empty.text, '');
  assert.equal(empty.sectionCount, 0);
  assert.equal(empty.linkCount, 0);
  assert.deepEqual(empty.issues, [{ code: 'missing-title' }]);

  const noTitleLink = validateAndFormatLlmsTxt({
    siteName: 'Demo',
    summary: '',
    details: '',
    sections: [
      {
        name: 'Links',
        links: [{ title: '', url: 'https://example.com', description: 'Homepage' }],
      },
    ],
  });
  assert.deepEqual(noTitleLink.issues, []);
  assert.equal(
    noTitleLink.text,
    '# Demo\n\n## Links\n\n- [https://example.com](https://example.com): Homepage',
  );
});

test('parseLlmsTxt round-trips sample document and parses variants', () => {
  const formatted = validateAndFormatLlmsTxt(SAMPLE_LLMS_DOC);
  assert.deepEqual(formatted.issues, []);

  const parsed = parseLlmsTxt(formatted.text);
  assert.deepEqual(parsed, SAMPLE_LLMS_DOC);

  const reformatted = validateAndFormatLlmsTxt(parsed);
  assert.equal(reformatted.text, formatted.text);
});

test('parseLlmsTxt handles URLs with parentheses, asterisk bullets, and detail blockquotes', () => {
  const raw = [
    '# Wiki Tools',
    '',
    '> Concise reference index.',
    '',
    'General guidance.',
    '> Note inside details.',
    '',
    '## References',
    '* [Markdown](https://en.wikipedia.org/wiki/Markdown_(markup)) - Markup format',
    '- [Spec](https://llmstxt.org)',
    '',
    '## Optional',
    '- [Archive](https://example.com/archive): Older releases',
  ].join('\n');

  const doc = parseLlmsTxt(raw);
  assert.equal(doc.siteName, 'Wiki Tools');
  assert.equal(doc.summary, 'Concise reference index.');
  assert.equal(doc.details, 'General guidance.\n> Note inside details.');
  assert.equal(doc.sections.length, 2);
  assert.equal(doc.sections[0].optional, false);
  assert.deepEqual(doc.sections[0].links, [
    {
      title: 'Markdown',
      url: 'https://en.wikipedia.org/wiki/Markdown_(markup)',
      description: 'Markup format',
    },
    {
      title: 'Spec',
      url: 'https://llmstxt.org',
      description: '',
    },
  ]);
  assert.equal(doc.sections[1].optional, true);
  assert.deepEqual(doc.sections[1].links, [
    {
      title: 'Archive',
      url: 'https://example.com/archive',
      description: 'Older releases',
    },
  ]);
});

test('reports a titled link without a URL instead of dropping it silently', () => {
  const result = validateAndFormatLlmsTxt({
    siteName: 'Demo',
    summary: '',
    details: '',
    sections: [
      {
        name: 'Links',
        links: [
          { title: 'Pricing', url: '  ', description: 'Plans and limits' },
          { title: 'Home', url: 'https://example.com', description: '' },
        ],
      },
    ],
  });
  assert.deepEqual(result.issues, [{ code: 'invalid-url', detail: 'Pricing' }]);
  assert.equal(result.linkCount, 1);
  assert.equal(result.text, '# Demo\n\n## Links\n\n- [Home](https://example.com)');
});
