import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import { stripHtml, type StripHtmlResult } from './strip';

const sample =
  '<article><h1>Hello</h1><script>alert(1)</script><p>Visit <a href="https://runlumi.app">Lumi</a> &amp; enjoy.</p></article>';

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(sample);
  const [preserveLineBreaks, setPreserveLineBreaks] = useState(true);
  const [removeComments, setRemoveComments] = useState(true);
  const [removeScriptsAndStyles, setRemoveScriptsAndStyles] = useState(true);
  const [decodeEntities, setDecodeEntities] = useState(true);
  const [keepLinkUrls, setKeepLinkUrls] = useState(true);

  const { result, error } = useMemo<{ result?: StripHtmlResult; error: boolean }>(() => {
    if (!source) return { error: false };
    try {
      return {
        result: stripHtml(source, {
          preserveLineBreaks,
          removeComments,
          removeScriptsAndStyles,
          decodeEntities,
          keepLinkUrls,
        }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [
    source,
    preserveLineBreaks,
    removeComments,
    removeScriptsAndStyles,
    decodeEntities,
    keepLinkUrls,
  ]);

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button className="btn" onClick={() => setSource(source ? '' : sample)}>
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>
        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={10}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={preserveLineBreaks}
            onChange={(e) => setPreserveLineBreaks(e.target.checked)}
          />
          {ui.preserveLineBreaks}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={removeComments}
            onChange={(e) => setRemoveComments(e.target.checked)}
          />
          {ui.removeComments}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={removeScriptsAndStyles}
            onChange={(e) => setRemoveScriptsAndStyles(e.target.checked)}
          />
          {ui.removeScriptsAndStyles}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={decodeEntities}
            onChange={(e) => setDecodeEntities(e.target.checked)}
          />
          {ui.decodeEntities}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={keepLinkUrls}
            onChange={(e) => setKeepLinkUrls(e.target.checked)}
          />
          {ui.keepLinkUrls}
        </label>
      </div>
      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>
        <div aria-live="polite">
          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result ? (
            <p className="meta">
              {formatNumber(lang, result.tagsRemoved)} {ui.tagsRemoved} ·{' '}
              {formatNumber(lang, result.words)} {ui.words} ·{' '}
              {formatNumber(lang, result.chars)} {ui.chars}
            </p>
          ) : (
            <p>{ui.emptyPrompt}</p>
          )}
        </div>
        <pre dir="ltr">{result?.text ?? ''}</pre>
        <div className="actions">
          <Copy common={common} text={result?.text ?? ''} />
          <Download common={common} text={result?.text ?? ''} name="clean-text.txt" />
        </div>
      </div>
    </div>
  );
}
