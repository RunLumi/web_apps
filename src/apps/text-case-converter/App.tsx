import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CASE_TRANSFORMS,
  DEFAULT_ACRONYMS_TEXT,
  DEFAULT_SAMPLE,
  convertAllFormats,
  convertCase,
  parseAcronymList,
  type AllFormatsResult,
  type CaseMode,
  type ConvertError,
  type ConvertResult,
} from './cases';

const MODE_LABEL_KEY: Record<CaseMode, string> = {
  'title-ap': 'modeTitleAp',
  'title-chicago': 'modeTitleChicago',
  'title-apa': 'modeTitleApa',
  sentence: 'modeSentence',
  upper: 'modeUpper',
  lower: 'modeLower',
  alternating: 'modeAlternating',
  inverse: 'modeInverse',
  camel: 'modeCamel',
  pascal: 'modePascal',
  snake: 'modeSnake',
  'screaming-snake': 'modeScreamingSnake',
  kebab: 'modeKebab',
  train: 'modeTrain',
  dot: 'modeDot',
  path: 'modePath',
};

const PREVIEW_MAX_CHARS = 220;

function formatPreview(text: string): string {
  const chars = Array.from(text);
  if (chars.length <= PREVIEW_MAX_CHARS) return text;
  return `${chars.slice(0, PREVIEW_MAX_CHARS).join('')}…`;
}

function getErrorMessage(error: ConvertError, ui: Record<string, string>): string {
  if (error === 'too_many_acronyms') {
    return ui.errorTooManyAcronyms;
  }
  return ui.errorLimit;
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(DEFAULT_SAMPLE);
  const [mode, setMode] = useState<CaseMode>('title-ap');
  const [preserveAcronyms, setPreserveAcronyms] = useState<boolean>(true);
  const [acronymsText, setAcronymsText] = useState<string>(DEFAULT_ACRONYMS_TEXT);
  const [transliterate, setTransliterate] = useState<boolean>(false);
  const [perLine, setPerLine] = useState<boolean>(false);

  const editorialTransforms = useMemo(
    () => CASE_TRANSFORMS.filter((item) => item.group === 'editorial'),
    [],
  );

  const developerTransforms = useMemo(
    () => CASE_TRANSFORMS.filter((item) => item.group === 'developer'),
    [],
  );

  const parsedAcronyms = useMemo(
    () => parseAcronymList(acronymsText),
    [acronymsText],
  );

  const activeAcronyms: string[] = parsedAcronyms.ok ? parsedAcronyms.list : [];

  const convertResult = useMemo<ConvertResult | null>(() => {
    if (!source) return null;
    if (!parsedAcronyms.ok) {
      return { ok: false, error: parsedAcronyms.error };
    }
    return convertCase(source, {
      mode,
      preserveAcronyms,
      acronyms: activeAcronyms,
      transliterate,
      perLine,
    });
  }, [source, mode, preserveAcronyms, activeAcronyms, parsedAcronyms, transliterate, perLine]);

  const allFormatsResult = useMemo<AllFormatsResult | null>(() => {
    if (!source) return null;
    if (!parsedAcronyms.ok) {
      return { ok: false, error: parsedAcronyms.error };
    }
    return convertAllFormats(source, {
      preserveAcronyms,
      acronyms: activeAcronyms,
      transliterate,
      perLine,
    });
  }, [source, preserveAcronyms, activeAcronyms, parsedAcronyms, transliterate, perLine]);

  const activeModeLabel = ui[MODE_LABEL_KEY[mode]];
  const convertedOutput = convertResult && convertResult.ok ? convertResult.value.output : '';
  const stats = convertResult && convertResult.ok ? convertResult.value.stats : null;

  const handleLoadOrClear = () => {
    if (source) {
      setSource('');
      return;
    }
    setSource(DEFAULT_SAMPLE);
  };

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <button type="button" className="btn" onClick={handleLoadOrClear}>
              {source ? ui.clear : ui.loadExample}
            </button>
          </div>

          <textarea
            aria-label={ui.inputHeading}
            spellCheck={false}
            rows={6}
            placeholder={ui.placeholder}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />

          <div className="stack">
            <span className="meta">{ui.groupEditorial}</span>
            <div className="actions" role="group" aria-label={ui.groupEditorial}>
              {editorialTransforms.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={mode === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={mode === item.id}
                  onClick={() => setMode(item.id)}
                >
                  {ui[MODE_LABEL_KEY[item.id]]}
                </button>
              ))}
            </div>
          </div>

          <div className="stack">
            <span className="meta">{ui.groupDeveloper}</span>
            <div className="actions" role="group" aria-label={ui.groupDeveloper}>
              {developerTransforms.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={mode === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={mode === item.id}
                  onClick={() => setMode(item.id)}
                >
                  {ui[MODE_LABEL_KEY[item.id]]}
                </button>
              ))}
            </div>
          </div>

          <div className="panel stack">
            <h3>{ui.optionsHeading}</h3>

            <label className="check">
              <input
                type="checkbox"
                checked={preserveAcronyms}
                onChange={(e) => setPreserveAcronyms(e.target.checked)}
              />
              {ui.preserveAcronyms}
            </label>

            {preserveAcronyms && (
              <div className="stack">
                <label>
                  {ui.acronymsLabel}
                  <input
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    placeholder={ui.acronymsPlaceholder}
                    value={acronymsText}
                    onChange={(e) => setAcronymsText(e.target.value)}
                  />
                </label>
                <div className="row">
                  <span className="meta">{ui.acronymsHint}</span>
                  {acronymsText !== DEFAULT_ACRONYMS_TEXT && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setAcronymsText(DEFAULT_ACRONYMS_TEXT)}
                    >
                      {ui.resetAcronyms}
                    </button>
                  )}
                </div>
                {!parsedAcronyms.ok && (
                  <p role="alert">{ui.errorTooManyAcronyms}</p>
                )}
              </div>
            )}

            <label className="check">
              <input
                type="checkbox"
                checked={transliterate}
                onChange={(e) => setTransliterate(e.target.checked)}
              />
              {ui.transliterate}
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={perLine}
                onChange={(e) => setPerLine(e.target.checked)}
              />
              {ui.perLine}
            </label>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <div aria-live="polite" className="stack">
            {convertResult && !convertResult.ok ? (
              <p role="alert">{getErrorMessage(convertResult.error, ui)}</p>
            ) : stats ? (
              <>
                <div className="pair">
                  <div className="stat">
                    <span>{ui.statWords}</span>
                    <strong>{formatNumber(lang, stats.words)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statCharacters}</span>
                    <strong>{formatNumber(lang, stats.characters)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statLines}</span>
                    <strong>{formatNumber(lang, stats.lines)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statActiveMode}</span>
                    <strong>{activeModeLabel}</strong>
                  </div>
                </div>
                <span className="meta">
                  {ui.changedCharsLabel}: {formatNumber(lang, stats.changedChars)}
                </span>
              </>
            ) : (
              <p className="meta">{ui.emptyPrompt}</p>
            )}
          </div>

          <pre className="output" dir="ltr">
            {convertedOutput}
          </pre>

          <div className="actions">
            <Copy common={common} text={convertedOutput} />
            <Download
              common={common}
              text={convertedOutput}
              name={`text-${mode}.txt`}
            />
          </div>
        </div>
      </div>

      {allFormatsResult && allFormatsResult.ok && (
        <div className="panel stack">
          <h2>{ui.cheatGridHeading}</h2>
          <p className="meta">{ui.cheatGridNote}</p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colFormat}</th>
                  <th>{ui.colPreview}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {allFormatsResult.items.map((item) => (
                  <tr key={item.mode}>
                    <td>
                      <button
                        type="button"
                        className={mode === item.mode ? 'btn primary' : 'btn'}
                        aria-pressed={mode === item.mode}
                        onClick={() => setMode(item.mode)}
                      >
                        {ui[MODE_LABEL_KEY[item.mode]]}
                      </button>
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {formatPreview(item.output)}
                      </code>
                    </td>
                    <td>
                      <Copy common={common} text={item.output} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
