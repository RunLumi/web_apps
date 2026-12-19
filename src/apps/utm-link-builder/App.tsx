import { useMemo, useRef, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildUtmUrl,
  CHANNEL_PRESETS,
  createBulkRow,
  DEFAULT_INPUT,
  DEFAULT_OPTIONS,
  exportBulkCsv,
  UTM_KEYS,
  type BulkCampaignRow,
  type PresetId,
  type SpaceReplacement,
  type UtmErrorCode,
  type UtmOptions,
  type UtmWarning,
} from './utm';

function errorText(code: UtmErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'EMPTY_URL':
      return ui.errorEmptyUrl;
    case 'URL_TOO_LONG':
      return ui.errorUrlTooLong;
    case 'INVALID_PROTOCOL':
      return ui.errorInvalidProtocol;
    case 'INVALID_URL':
      return ui.errorInvalidUrl;
    case 'MISSING_SOURCE':
      return ui.errorMissingSource;
    case 'MISSING_MEDIUM':
      return ui.errorMissingMedium;
    case 'MISSING_CAMPAIGN':
      return ui.errorMissingCampaign;
    case 'PARAM_TOO_LONG':
      return ui.errorParamTooLong;
    case 'TOO_MANY_ROWS':
      return ui.errorTooManyRows;
  }
}

function warningText(code: UtmWarning, ui: Record<string, string>): string {
  switch (code) {
    case 'MIXED_CASE_DISABLED':
      return ui.warningMixedCase;
    case 'REPLACED_EXISTING_UTM':
      return ui.warningReplacedUtm;
    case 'HAS_HASH_FRAGMENT':
      return ui.warningHashFragment;
  }
}

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'newsletter':
      return ui.presetNewsletter;
    case 'paid-search':
      return ui.presetPaidSearch;
    case 'social-post':
      return ui.presetSocialPost;
    case 'affiliate':
      return ui.presetAffiliate;
    case 'qr-print':
      return ui.presetQrPrint;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_INPUT.baseUrl);
  const [rowLabel, setRowLabel] = useState('');
  const [source, setSource] = useState(DEFAULT_INPUT.source);
  const [medium, setMedium] = useState(DEFAULT_INPUT.medium);
  const [campaign, setCampaign] = useState(DEFAULT_INPUT.campaign);
  const [idValue, setIdValue] = useState(DEFAULT_INPUT.id ?? '');
  const [term, setTerm] = useState(DEFAULT_INPUT.term ?? '');
  const [content, setContent] = useState(DEFAULT_INPUT.content ?? '');
  const [options, setOptions] = useState<UtmOptions>(DEFAULT_OPTIONS);
  const [rows, setRows] = useState<BulkCampaignRow[]>([]);
  const [bulkError, setBulkError] = useState<UtmErrorCode | null>(null);
  const [bulkNotice, setBulkNotice] = useState('');
  const nextIdRef = useRef(1);

  const currentInput = useMemo(
    () => ({
      baseUrl,
      source,
      medium,
      campaign,
      id: idValue,
      term,
      content,
    }),
    [baseUrl, source, medium, campaign, idValue, term, content],
  );

  const result = useMemo(
    () => buildUtmUrl(currentInput, options),
    [currentInput, options],
  );

  const csvOutput = useMemo(
    () => (rows.length > 0 ? exportBulkCsv(rows) : ''),
    [rows],
  );

  const applyPreset = (presetId: PresetId) => {
    const preset = CHANNEL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setSource(preset.source);
    setMedium(preset.medium);
    setCampaign(preset.campaign);
    setIdValue(preset.idValue);
    setTerm(preset.term);
    setContent(preset.content);
    setRowLabel(presetLabel(preset.id, ui));
    setBulkNotice('');
    setBulkError(null);
  };

  const resetDefaults = () => {
    setBaseUrl(DEFAULT_INPUT.baseUrl);
    setRowLabel('');
    setSource(DEFAULT_INPUT.source);
    setMedium(DEFAULT_INPUT.medium);
    setCampaign(DEFAULT_INPUT.campaign);
    setIdValue(DEFAULT_INPUT.id ?? '');
    setTerm(DEFAULT_INPUT.term ?? '');
    setContent(DEFAULT_INPUT.content ?? '');
    setOptions(DEFAULT_OPTIONS);
    setBulkNotice('');
    setBulkError(null);
  };

  const handleAddRow = () => {
    setBulkError(null);
    setBulkNotice('');
    const rowId = `utm-row-${nextIdRef.current}`;
    const res = createBulkRow(rowId, rowLabel, currentInput, options, rows.length);
    if (!res.ok) {
      setBulkError(res.error);
      return;
    }
    nextIdRef.current += 1;
    setRows((prev) => [...prev, res.row]);
    setBulkNotice(ui.addedToBulk);
  };

  const handleAddAllPresets = () => {
    setBulkError(null);
    setBulkNotice('');
    const targetUrl = baseUrl.trim() || DEFAULT_INPUT.baseUrl;
    const additions: BulkCampaignRow[] = [];
    let count = rows.length;

    for (const preset of CHANNEL_PRESETS) {
      const rowId = `utm-row-${nextIdRef.current}`;
      const res = createBulkRow(
        rowId,
        presetLabel(preset.id, ui),
        {
          baseUrl: targetUrl,
          source: preset.source,
          medium: preset.medium,
          campaign: preset.campaign,
          id: preset.idValue,
          term: preset.term,
          content: preset.content,
        },
        options,
        count,
      );
      if (!res.ok) {
        setBulkError(res.error);
        break;
      }
      nextIdRef.current += 1;
      count += 1;
      additions.push(res.row);
    }

    if (additions.length > 0) {
      setRows((prev) => [...prev, ...additions]);
      setBulkNotice(ui.addedToBulk);
    }
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((item) => item.rowId !== rowId));
    setBulkError(null);
  };

  const activeParams = result.ok
    ? UTM_KEYS.map((key) => ({ key, value: result.params[key] ?? '' })).filter(
        (entry) => entry.value.length > 0,
      )
    : [];

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.builderHeading}</h2>
            <button type="button" className="btn" onClick={resetDefaults}>
              {ui.resetDefaults}
            </button>
          </div>

          <div className="stack">
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions">
              {CHANNEL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(preset.id)}
                >
                  {presetLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>

          <label>
            {ui.baseUrlLabel}
            <input
              type="url"
              dir="ltr"
              spellCheck={false}
              placeholder={ui.baseUrlPlaceholder}
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setBulkNotice('');
              }}
            />
          </label>

          <label>
            {ui.rowLabel}
            <input
              type="text"
              placeholder={ui.rowLabelPlaceholder}
              value={rowLabel}
              onChange={(e) => setRowLabel(e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.sourceLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.sourcePlaceholder}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
            <label>
              {ui.mediumLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.mediumPlaceholder}
                value={medium}
                onChange={(e) => setMedium(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.campaignLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.campaignPlaceholder}
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
              />
            </label>
            <label>
              {ui.idLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.idPlaceholder}
                value={idValue}
                onChange={(e) => setIdValue(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.termLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.termPlaceholder}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
            <label>
              {ui.contentLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.contentPlaceholder}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </label>
          </div>

          <div className="panel stack">
            <h3>{ui.hygieneHeading}</h3>
            <label className="check">
              <input
                type="checkbox"
                checked={options.lowercase}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, lowercase: e.target.checked }))
                }
              />
              {ui.lowercaseToggle}
            </label>
            <label>
              {ui.spaceReplacementLabel}
              <select
                value={options.replaceSpacesWith}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    replaceSpacesWith: e.target.value as SpaceReplacement,
                  }))
                }
              >
                <option value="-">{ui.spaceHyphen}</option>
                <option value="_">{ui.spaceUnderscore}</option>
                <option value="+">{ui.spacePlus}</option>
              </select>
            </label>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.resultHeading}</h2>

          <div aria-live="polite" className="stack">
            {!result.ok ? (
              <p role="alert">{errorText(result.error, ui)}</p>
            ) : (
              <>
                <code className="output" dir="ltr">
                  {result.url}
                </code>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statLength}</span>
                    <strong>
                      {formatNumber(lang, result.url.length)} {ui.statChars}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statPreserved}</span>
                    <strong>{formatNumber(lang, result.preservedQueryCount)}</strong>
                  </div>
                </div>

                {(result.overwrittenUtmCount > 0 || result.hash.length > 0) && (
                  <p className="meta">
                    {result.overwrittenUtmCount > 0
                      ? `${ui.statReplaced}: ${formatNumber(lang, result.overwrittenUtmCount)}`
                      : ''}
                    {result.overwrittenUtmCount > 0 && result.hash.length > 0
                      ? ' · '
                      : ''}
                    {result.hash.length > 0 ? ui.hashPreserved : ''}
                  </p>
                )}

                {result.warnings.map((warning) => (
                  <p key={warning} className="meta">
                    {warningText(warning, ui)}
                  </p>
                ))}
              </>
            )}
          </div>

          <div className="actions">
            <Copy common={common} text={result.ok ? result.url : ''} />
            <button
              type="button"
              className="btn primary"
              disabled={!result.ok}
              onClick={handleAddRow}
            >
              {ui.addToBulk}
            </button>
          </div>

          {bulkNotice && (
            <p className="meta" aria-live="polite">
              {bulkNotice}
            </p>
          )}
          {bulkError && <p role="alert">{errorText(bulkError, ui)}</p>}

          {result.ok && activeParams.length > 0 && (
            <div className="stack">
              <h3>{ui.paramsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.paramCol}</th>
                      <th>{ui.valueCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeParams.map((entry) => (
                      <tr key={entry.key}>
                        <td dir="ltr">{entry.key}</td>
                        <td dir="ltr">{entry.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="panel stack">
        <div className="row">
          <h2>{ui.bulkHeading}</h2>
          <span className="meta">
            {formatNumber(lang, rows.length)} {ui.bulkCountSuffix}
          </span>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={handleAddAllPresets}
          >
            {ui.loadSampleBatch}
          </button>
          <Copy common={common} text={csvOutput}>
            {ui.copyCsv}
          </Copy>
          <Download
            common={common}
            text={csvOutput}
            name="utm-campaigns.csv"
            type="text/csv"
          />
          <button
            type="button"
            className="btn"
            disabled={rows.length === 0}
            onClick={() => {
              setRows([]);
              setBulkNotice('');
              setBulkError(null);
            }}
          >
            {ui.clearBulk}
          </button>
        </div>

        {rows.length === 0 ? (
          <p className="meta">{ui.bulkEmpty}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colLabel}</th>
                  <th>{ui.colSource}</th>
                  <th>{ui.colMedium}</th>
                  <th>{ui.colCampaign}</th>
                  <th>{ui.colId}</th>
                  <th>{ui.colTerm}</th>
                  <th>{ui.colContent}</th>
                  <th>{ui.colTaggedUrl}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowId}>
                    <td>{row.label}</td>
                    <td dir="ltr">{row.source}</td>
                    <td dir="ltr">{row.medium}</td>
                    <td dir="ltr">{row.campaign}</td>
                    <td dir="ltr">{row.id}</td>
                    <td dir="ltr">{row.term}</td>
                    <td dir="ltr">{row.content}</td>
                    <td dir="ltr">
                      <code className="output" dir="ltr">
                        {row.taggedUrl}
                      </code>
                    </td>
                    <td>
                      <div className="actions">
                        <Copy common={common} text={row.taggedUrl} />
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleRemoveRow(row.rowId)}
                        >
                          {ui.removeRow}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
