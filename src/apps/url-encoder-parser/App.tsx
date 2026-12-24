import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_URL_LENGTH,
  decodeText,
  encodeText,
  hasMalformedQuery,
  parseUrlString,
  rebuildUrl,
  withAssumedScheme,
  type EncodeScope,
  type QueryParam,
} from './url';

const SAMPLE_URL =
  'https://runlumi.app/webapps/json-to-csv?lang=vi&q=ch%C3%A0o%20b%E1%BA%A1n&tag=csv#preview';

type ActiveTab = 'codec' | 'parse';

type ParamRow = QueryParam & { id: number };

export default function App({ lang, ui, common }: AppProps) {
  const [idCounter, setIdCounter] = useState(10);
  const [tab, setTab] = useState<ActiveTab>('codec');
  const [input, setInput] = useState(SAMPLE_URL);
  const [scope, setScope] = useState<EncodeScope>('component');
  const [plusAsSpace, setPlusAsSpace] = useState(false);
  const [paramRows, setParamRows] = useState<ParamRow[]>(() => {
    const initial = parseUrlString(SAMPLE_URL)?.params ?? [];
    return initial.map((p, i) => ({ ...p, id: i + 1 }));
  });

  const isOverLimit = input.length > MAX_URL_LENGTH;

  const syncParamsFromUrl = (raw: string) => {
    const parsed = parseUrlString(raw);
    const items = parsed?.params ?? [];
    setIdCounter((prev) => {
      let current = prev;
      const nextRows = items.map((p) => {
        current += 1;
        return { ...p, id: current };
      });
      setParamRows(nextRows);
      return current;
    });
  };

  const handleInputChange = (next: string) => {
    setInput(next);
    if (tab === 'parse') {
      syncParamsFromUrl(next);
    }
  };

  const handleTabChange = (nextTab: ActiveTab) => {
    setTab(nextTab);
    if (nextTab === 'parse') {
      syncParamsFromUrl(input);
    }
  };

  const handleClearOrLoad = () => {
    const next = input ? '' : SAMPLE_URL;
    setInput(next);
    syncParamsFromUrl(next);
  };

  const handleAddParam = () => {
    const nextId = idCounter + 1;
    setIdCounter(nextId);
    setParamRows((prev) => [...prev, { id: nextId, key: '', value: '' }]);
  };

  const handleUpdateParam = (id: number, field: 'key' | 'value', val: string) => {
    setParamRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: val } : row)));
  };

  const handleRemoveParam = (id: number) => {
    setParamRows((prev) => prev.filter((row) => row.id !== id));
  };

  const codecResult = useMemo(() => {
    if (!input || isOverLimit) {
      return { encoded: '', encodeError: '', decoded: '', decodeFailed: false };
    }
    let encoded = '';
    let encodeError = '';
    try {
      encoded = encodeText(input, scope);
    } catch (err) {
      encodeError = err instanceof Error && err.message === 'limit' ? 'limit' : 'malformed';
    }
    const decoded = decodeText(input, scope, plusAsSpace);
    return {
      encoded,
      encodeError,
      decoded: decoded ?? '',
      decodeFailed: decoded === null,
    };
  }, [input, isOverLimit, scope, plusAsSpace]);

  const parsedUrl = useMemo(() => {
    if (isOverLimit) return null;
    return parseUrlString(input);
  }, [input, isOverLimit]);

  const malformedQuery = useMemo(() => !isOverLimit && hasMalformedQuery(input), [input, isOverLimit]);

  const schemeAssumed = useMemo(
    () => !isOverLimit && withAssumedScheme(input.trim()).assumed,
    [input, isOverLimit],
  );

  const rebuiltHref = useMemo(() => {
    if (!parsedUrl) return '';
    return (
      rebuildUrl(
        input,
        paramRows.map(({ key, value, segment }) => ({ key, value, segment })),
      ) ?? ''
    );
  }, [input, parsedUrl, paramRows]);

  const partRows = parsedUrl
    ? [
        { label: ui.protocol, value: parsedUrl.protocol },
        { label: ui.host, value: parsedUrl.host },
        { label: ui.pathname, value: parsedUrl.pathname },
        { label: ui.hash, value: parsedUrl.hash },
      ]
    : [];

  return (
    <div className="split">
      <div className="stack">
        <div className="actions">
          <button
            type="button"
            className={tab === 'codec' ? 'btn primary' : 'btn'}
            aria-pressed={tab === 'codec'}
            onClick={() => handleTabChange('codec')}
          >
            {ui.modeEncodeDecode}
          </button>
          <button
            type="button"
            className={tab === 'parse' ? 'btn primary' : 'btn'}
            aria-pressed={tab === 'parse'}
            onClick={() => handleTabChange('parse')}
          >
            {ui.modeParseUrl}
          </button>
        </div>

        <div className="row">
          <label htmlFor="url-encoder-input">{ui.inputLabel}</label>
          <button type="button" className="btn" onClick={handleClearOrLoad}>
            {input ? ui.clear : ui.loadExample}
          </button>
        </div>

        <textarea
          id="url-encoder-input"
          dir="ltr"
          rows={6}
          spellCheck={false}
          placeholder={ui.inputPlaceholder}
          value={input}
          onChange={(e) => handleInputChange(e.target.value)}
        />

        <p className="meta">
          {formatNumber(lang, input.length)} / {formatNumber(lang, MAX_URL_LENGTH)} {ui.charCount}
        </p>

        {tab === 'codec' && (
          <div className="stack">
            <label>
              {ui.scopeLabel}
              <select value={scope} onChange={(e) => setScope(e.target.value as EncodeScope)}>
                <option value="component">{ui.scopeComponent}</option>
                <option value="uri">{ui.scopeUri}</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={plusAsSpace}
                onChange={(e) => setPlusAsSpace(e.target.checked)}
              />
              {ui.plusAsSpace}
            </label>
          </div>
        )}
      </div>

      <div className="panel stack">
        {isOverLimit ? (
          <p role="alert">{ui.errorLimit}</p>
        ) : tab === 'codec' ? (
          !input ? (
            <p>{ui.emptyPrompt}</p>
          ) : (
            <div className="stack">
              <div className="stack">
                <h2>{ui.encodedHeading}</h2>
                {codecResult.encodeError ? (
                  <p role="alert">
                    {codecResult.encodeError === 'limit' ? ui.errorLimit : ui.errorMalformed}
                  </p>
                ) : (
                  <pre dir="ltr">{codecResult.encoded}</pre>
                )}
                <div className="actions">
                  <Copy common={common} text={codecResult.encodeError ? '' : codecResult.encoded} />
                </div>
              </div>

              <div className="stack">
                <h2>{ui.decodedHeading}</h2>
                {codecResult.decodeFailed ? (
                  <p role="alert">{ui.errorMalformed}</p>
                ) : (
                  <pre dir="ltr">{codecResult.decoded}</pre>
                )}
                <div className="actions">
                  <Copy common={common} text={codecResult.decodeFailed ? '' : codecResult.decoded} />
                </div>
              </div>
            </div>
          )
        ) : !input.trim() ? (
          <p>{ui.emptyPrompt}</p>
        ) : !parsedUrl ? (
          <p role="alert">{ui.errorInvalidUrl}</p>
        ) : (
          <div className="stack">
            <div className="stack">
              <h2>{ui.partsHeading}</h2>
              {schemeAssumed && <p className="meta">{ui.schemeAssumedNote}</p>}
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.partLabel}</th>
                      <th scope="col">{ui.valueLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partRows.map((row) => (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        <td>
                          {row.value ? (
                            <code dir="ltr">{row.value}</code>
                          ) : (
                            <span className="meta">{ui.none}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {malformedQuery ? (
              <p role="alert">{ui.errorMalformed}</p>
            ) : (
              <>
                <div className="stack">
                  <div className="row">
                    <h2>{ui.paramsHeading}</h2>
                    <button type="button" className="btn" onClick={handleAddParam}>
                      {ui.addParam}
                    </button>
                  </div>
                  {paramRows.length === 0 ? (
                    <p className="meta">{ui.noParams}</p>
                  ) : (
                    <div className="stack">
                      {paramRows.map((row, index) => (
                        <div key={row.id} className="stack">
                          <div className="pair">
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={`${ui.paramKeyLabel} ${index + 1}`}
                              placeholder={ui.paramKeyPlaceholder}
                              value={row.key}
                              onChange={(e) => handleUpdateParam(row.id, 'key', e.target.value)}
                            />
                            <input
                              type="text"
                              dir="ltr"
                              aria-label={`${ui.paramValueLabel} ${index + 1}`}
                              placeholder={ui.paramValuePlaceholder}
                              value={row.value}
                              onChange={(e) => handleUpdateParam(row.id, 'value', e.target.value)}
                            />
                          </div>
                          <div className="actions">
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.removeParam} ${index + 1}`}
                              onClick={() => handleRemoveParam(row.id)}
                            >
                              {ui.removeParam}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="stack">
                  <h2>{ui.rebuiltHeading}</h2>
                  <code className="output" dir="ltr">
                    {rebuiltHref}
                  </code>
                  <div className="actions">
                    <Copy common={common} text={rebuiltHref} />
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
