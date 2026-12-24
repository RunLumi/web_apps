import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_HTML_LENGTH,
  stripHtml,
  type StripHtmlOptions,
} from '../src/apps/html-tag-stripper/strip.ts';

const allOn: StripHtmlOptions = {
  preserveLineBreaks: true,
  removeComments: true,
  removeScriptsAndStyles: true,
  decodeEntities: true,
  keepLinkUrls: true,
};

describe('html-tag-stripper', () => {
  it('matches the worked example with exact text, tagsRemoved, words, and chars', () => {
    const sample =
      '<article><h1>Hello</h1><script>alert(1)</script><p>Visit <a href="https://runlumi.app">Lumi</a> &amp; enjoy.</p></article>';
    const res = stripHtml(sample, allOn);
    assert.equal(res.text, 'Hello\nVisit Lumi (https://runlumi.app) & enjoy.');
    assert.equal(res.tagsRemoved, 10);
    assert.equal(res.words, 6);
    assert.equal(res.chars, 47);
  });

  it('strips script, style, noscript, and svg contents case-insensitively', () => {
    const html = [
      '<SCRIPT type="text/javascript">const x = 1 < 2 && 3 > 1; alert("</script");</SCRIPT >',
      '<Style>body { color: red; }</sTyLe>',
      '<NoScript>Enable JS</noscript>',
      '<svg viewBox="0 0 10 10"><svg><path d="M0 0"/></svg><title>Hidden</title></svg>',
      '<p>Visible text</p>',
    ].join('');

    const res = stripHtml(html, allOn);
    assert.equal(res.text, 'Visible text');
    assert.equal(res.words, 2);

    const keepRawText = stripHtml('<script>alert(1)</script><style>a{}</style><p>Ok</p>', {
      ...allOn,
      removeScriptsAndStyles: false,
    });
    assert.equal(keepRawText.text, 'alert(1)a{}\nOk');
  });

  it('handles unclosed script/style safely when removeScriptsAndStyles is true', () => {
    const res = stripHtml('<p>Before</p><script>stealCookie()', allOn);
    assert.equal(res.text, 'Before');
  });

  it('handles HTML comments according to removeComments option', () => {
    const html = '<p>Start</p><!-- secret comment --><p>End</p>';
    assert.equal(stripHtml(html, allOn).text, 'Start\nEnd');
    assert.equal(
      stripHtml(html, { ...allOn, removeComments: false }).text,
      'Start\n<!-- secret comment -->\nEnd',
    );
  });

  it('handles quoted attribute values containing > without breaking tag boundaries', () => {
    const html =
      '<p><a title="a > b" data-expr=\'x > y\' href="https://example.com/path?a=1&amp;b=2">Compare</a></p>';
    const res = stripHtml(html, allOn);
    assert.equal(res.text, 'Compare (https://example.com/path?a=1&b=2)');
    assert.equal(res.tagsRemoved, 4);
  });

  it('appends safe http, https, and mailto link URLs and skips unsafe protocols', () => {
    const html = [
      '<a href="https://runlumi.app">Web</a> ',
      '<a href="http://example.org">HTTP</a> ',
      '<a href="mailto:hi@example.com">Email</a> ',
      '<a href="javascript:alert(1)">Bad</a> ',
      '<a href="/relative">Rel</a>',
    ].join('');

    const withUrls = stripHtml(html, allOn);
    assert.equal(
      withUrls.text,
      'Web (https://runlumi.app) HTTP (http://example.org) Email (mailto:hi@example.com) Bad Rel',
    );

    const withoutUrls = stripHtml(html, { ...allOn, keepLinkUrls: false });
    assert.equal(withoutUrls.text, 'Web HTTP Email Bad Rel');
  });

  it('preserves line breaks and list bullets or collapses into one line when disabled', () => {
    const html =
      '<h2>Title</h2><div>Line 1<br>Line 2<br />Line 3</div><ul><li>First</li><li><p>Second</p></li></ul><blockquote>Quote</blockquote><table><tr><td>A</td><td>B</td></tr></table>';

    const preserved = stripHtml(html, allOn);
    assert.equal(
      preserved.text,
      'Title\nLine 1\nLine 2\nLine 3\n- First\n- Second\nQuote\nA B',
    );

    const flat = stripHtml(html, { ...allOn, preserveLineBreaks: false });
    assert.equal(flat.text, 'Title Line 1 Line 2 Line 3 First Second Quote A B');
  });

  it('collapses excess horizontal spaces and limits blank lines to at most one', () => {
    const html = '<p>  Hello    \t  world  </p>\n\n\n\n<p>  Next   line  </p>';
    const res = stripHtml(html, allOn);
    assert.equal(res.text, 'Hello world\n\nNext line');
  });

  it('decodes named, decimal, and hex entities in a single pass with safe code point bounds', () => {
    const html =
      '&amp; &lt;tag&gt; &quot;hi&quot; &#39;ok&#39; &apos;s&apos; a&nbsp;b &mdash; &ndash; &hellip; &copy; &reg; &trade; &#65; &#x1F600; &amp;lt; &#0; &#xD800; &#99999999; &unknown;';
    const res = stripHtml(html, allOn);
    assert.equal(
      res.text,
      '& <tag> "hi" \'ok\' \'s\' a b \u2014 \u2013 \u2026 \u00a9 \u00ae \u2122 A \u{1F600} &lt; &#0; &#xD800; &#99999999; &unknown;',
    );

    const undecoded = stripHtml('&amp; &lt;tag&gt; &#65;', {
      ...allOn,
      decodeEntities: false,
    });
    assert.equal(undecoded.text, '&amp; &lt;tag&gt; &#65;');
  });

  it('maps numeric references from 0x80 to 0x9F to Windows-1252 characters, as browsers do', () => {
    const res = stripHtml('&#150; &#x80; &#147;Quote&#148; &#153; &#129;', allOn);
    assert.equal(res.text, '\u2013 \u20ac \u201cQuote\u201d \u2122 \u0081');
  });

  it('preserves stray < characters that do not start valid tags', () => {
    const res = stripHtml('<p>3 < 5 and 10 > 2</p>', allOn);
    assert.equal(res.text, '3 < 5 and 10 > 2');
    assert.equal(res.tagsRemoved, 2);
  });

  it('strips DOCTYPE and handles CDATA cleanly', () => {
    const res = stripHtml('<!DOCTYPE html><html><body><![CDATA[raw <text>]]></body></html>', allOn);
    assert.equal(res.text, 'raw <text>');
  });

  it('handles empty input and enforces MAX_HTML_LENGTH boundary', () => {
    assert.deepEqual(stripHtml('', allOn), {
      text: '',
      tagsRemoved: 0,
      words: 0,
      chars: 0,
    });

    const atLimit = 'a'.repeat(MAX_HTML_LENGTH);
    const ok = stripHtml(atLimit, allOn);
    assert.equal(ok.chars, MAX_HTML_LENGTH);
    assert.equal(ok.words, 1);

    assert.throws(() => stripHtml('a'.repeat(MAX_HTML_LENGTH + 1), allOn), {
      message: 'limit',
    });
  });

  it('finishes when a quoted attribute name leaves a stray > inside a link tag', () => {
    const res = stripHtml('<a ">" href="https://example.com">x</a>', allOn);
    assert.equal(res.text, 'x (https://example.com)');
    assert.equal(res.tagsRemoved, 2);
  });

  it('keeps unclosed tags as text in bounded time on very large input', { timeout: 20_000 }, () => {
    for (const unit of ['<a ', '<!x ', '<a "', "<a x='"]) {
      const html = unit.repeat(Math.floor(MAX_HTML_LENGTH / unit.length));
      const started = performance.now();
      const res = stripHtml(html, allOn);
      assert.ok(performance.now() - started < 5_000, `slow for ${unit}`);
      assert.equal(res.tagsRemoved, 0);
      assert.equal(res.text, html.trim());
    }

    const unclosed = '<script>' + '</script '.repeat(100_000);
    const started = performance.now();
    assert.equal(stripHtml(unclosed, allOn).text, '');
    assert.ok(performance.now() - started < 5_000);
  });
});

describe('named entities beyond the core table', () => {
  it('decodes Latin-1 names, euro and common symbols in one pass', () => {
    const options: StripHtmlOptions = {
      preserveLineBreaks: false,
      removeComments: true,
      removeScriptsAndStyles: true,
      decodeEntities: true,
      keepLinkUrls: false,
    };
    const res = stripHtml('<p>Caf&eacute; &euro;5 &uuml;ber &times; &yuml; &amp;lt;</p>', options);
    assert.equal(res.text, 'Café €5 über × ÿ &lt;');
  });
});
