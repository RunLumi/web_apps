import { useMemo, useState, type ClipboardEvent } from 'react';
import {
  IconAdjustments,
  IconCode,
  IconFileText,
  IconScissors,
  IconShieldCheck,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  cleanPlainTextPaste,
  convertHtmlToMarkdown,
  type BulletMarker,
  type ConversionStats,
  type ConvertOptions,
  type HeadingOffset,
  type HeadingStyle,
  type LinkStyle,
  type StrongMarker,
  type WrapWidth,
} from './converter';

type SampleKey = 'docs' | 'word' | 'blog';

type BreakdownSegment = {
  key: 'markup' | 'styles' | 'removed' | 'content';
  label: string;
  bytes: number;
  color: string;
};

function CleanupBreakdownSvg({
  lang,
  stats,
  ui,
}: {
  lang: AppProps['lang'];
  stats: ConversionStats;
  ui: AppProps['ui'];
}) {
  const dir = getLocale(lang).dir;
  const total = Math.max(1, stats.inputBytes);
  const rawSegments: BreakdownSegment[] = [
    {
      key: 'markup',
      label: ui.breakdownMarkup,
      bytes: stats.markupBytes,
      color: '#f59e0b',
    },
    {
      key: 'styles',
      label: ui.breakdownStyles,
      bytes: stats.styleBytes,
      color: '#ef4444',
    },
    {
      key: 'removed',
      label: ui.breakdownRemoved,
      bytes: stats.removedBlockBytes,
      color: '#7c3aed',
    },
    {
      key: 'content',
      label: ui.breakdownContent,
      bytes: stats.retainedContentBytes,
      color: '#10b981',
    },
  ];
  const segments = rawSegments.filter((seg) => seg.bytes > 0);

  const barX = 12;
  const barY = 26;
  const barWidth = 456;
  const barHeight = 20;

  const isRtl = dir === 'rtl';
  let cursor = isRtl ? barX + barWidth : barX;

  const renderedBars = segments.map((seg) => {
    const rawW = (seg.bytes / total) * barWidth;
    const width = Math.max(2, rawW);
    const x = isRtl ? Math.max(barX, cursor - width) : cursor;
    cursor = isRtl ? cursor - width : cursor + width;
    return { ...seg, x, width };
  });

  const mdRatio = Math.min(1, stats.outputBytes / total);
  const mdWidth = stats.outputBytes > 0 ? Math.max(4, mdRatio * barWidth) : 0;
  const mdX = isRtl ? barX + barWidth - mdWidth : barX;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong style={{ fontSize: '0.9rem' }}>{ui.breakdownTitle}</strong>
        <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatPercent(lang, stats.reductionRatio)} {ui.bloatStrippedLabel}
        </span>
      </div>
      <svg
        viewBox="0 0 480 104"
        role="img"
        aria-label={ui.breakdownSummary}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <text
          x={isRtl ? barX + barWidth : barX}
          y={18}
          textAnchor={isRtl ? 'end' : 'start'}
          fill="currentColor"
          fontSize={12}
          fontWeight={600}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.inputBytesLabel}: {formatNumber(lang, stats.inputBytes)} {ui.bytesUnit}
        </text>
        <rect
          x={barX}
          y={barY}
          width={barWidth}
          height={barHeight}
          rx={6}
          fill="currentColor"
          fillOpacity={0.08}
        />
        {renderedBars.map((seg) => (
          <rect
            key={seg.key}
            x={seg.x}
            y={barY}
            width={seg.width}
            height={barHeight}
            rx={3}
            fill={seg.color}
          />
        ))}

        <text
          x={isRtl ? barX + barWidth : barX}
          y={68}
          textAnchor={isRtl ? 'end' : 'start'}
          fill="currentColor"
          fontSize={12}
          fontWeight={600}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {ui.outputBytesLabel}: {formatNumber(lang, stats.outputBytes)} {ui.bytesUnit}
        </text>
        <rect
          x={barX}
          y={76}
          width={barWidth}
          height={18}
          rx={6}
          fill="currentColor"
          fillOpacity={0.08}
        />
        {mdWidth > 0 && (
          <rect
            x={mdX}
            y={76}
            width={mdWidth}
            height={18}
            rx={6}
            fill="#0ea5e9"
          />
        )}
      </svg>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem 0.9rem',
          fontSize: '0.8rem',
        }}
      >
        {rawSegments.map((seg) => (
          <span
            key={seg.key}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span
              aria-hidden
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: seg.color,
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span>
              {seg.label}: {formatNumber(lang, seg.bytes)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(ui.sampleDocs);
  const [activeSample, setActiveSample] = useState<SampleKey | null>('docs');
  const [inputMode, setInputMode] = useState<'paste' | 'html'>('paste');
  const [pasteMessage, setPasteMessage] = useState<string>('');
  const [pasteError, setPasteError] = useState<string>('');
  const [options, setOptions] = useState<ConvertOptions>(DEFAULT_OPTIONS);

  const updateOption = <K extends keyof ConvertOptions>(
    key: K,
    value: ConvertOptions[K],
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const loadSample = (key: SampleKey) => {
    const map: Record<SampleKey, string> = {
      docs: ui.sampleDocs,
      word: ui.sampleWord,
      blog: ui.sampleBlog,
    };
    setSource(map[key]);
    setActiveSample(key);
    setPasteMessage('');
    setPasteError('');
  };

  const handleRichPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = event.clipboardData.getData('text/html');
    const plain = event.clipboardData.getData('text/plain');
    event.preventDefault();

    if (html && html.trim()) {
      setSource(html);
      setActiveSample(null);
      setPasteError('');
      setPasteMessage(ui.pasteCapturedHtml);
      return;
    }

    if (plain && plain.trim()) {
      setSource(cleanPlainTextPaste(plain, options.normalizeTypography));
      setActiveSample(null);
      setPasteError('');
      setPasteMessage(ui.pasteCapturedText);
      return;
    }

    setPasteMessage('');
    setPasteError(ui.pasteEmptyError);
  };

  const converted = useMemo(() => {
    try {
      return {
        result: convertHtmlToMarkdown(source, options),
        error: '',
      };
    } catch (err) {
      return {
        result: undefined,
        error: err instanceof Error ? err.message : 'limit',
      };
    }
  }, [source, options]);

  const markdown = converted.result?.markdown ?? '';
  const stats = converted.result?.stats;

  const sampleButtons: { key: SampleKey; label: string }[] = [
    { key: 'docs', label: ui.sampleDocsLabel },
    { key: 'word', label: ui.sampleWordLabel },
    { key: 'blog', label: ui.sampleBlogLabel },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconFileText size={20} aria-hidden />
            {ui.inputHeading}
          </h2>
          <div className="actions">
            <button
              type="button"
              className={inputMode === 'paste' ? 'btn primary' : 'btn'}
              aria-pressed={inputMode === 'paste'}
              onClick={() => setInputMode('paste')}
            >
              <IconShieldCheck size={17} aria-hidden />
              {ui.pasteTab}
            </button>
            <button
              type="button"
              className={inputMode === 'html' ? 'btn primary' : 'btn'}
              aria-pressed={inputMode === 'html'}
              onClick={() => setInputMode('html')}
            >
              <IconCode size={17} aria-hidden />
              {ui.htmlTab}
            </button>
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.samplesLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {sampleButtons.map((sample) => (
              <button
                key={sample.key}
                type="button"
                className={activeSample === sample.key ? 'btn primary' : 'btn'}
                onClick={() => loadSample(sample.key)}
              >
                <IconSparkles size={16} aria-hidden />
                {sample.label}
              </button>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (source) {
                  setSource('');
                  setActiveSample(null);
                  setPasteMessage('');
                  setPasteError('');
                } else {
                  loadSample('docs');
                }
              }}
            >
              <IconTrash size={16} aria-hidden />
              {source ? ui.clear : ui.loadSample}
            </button>
          </div>
        </div>

        {inputMode === 'paste' ? (
          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <label className="stack" style={{ gap: '0.4rem' }}>
              <strong>{ui.pasteZoneTitle}</strong>
              <span className="meta">{ui.pasteZoneHint}</span>
              <textarea
                aria-label={ui.pasteZoneTitle}
                rows={6}
                readOnly
                value=""
                placeholder={ui.pasteZoneHint}
                onPaste={handleRichPaste}
              />
            </label>
            <div aria-live="polite">
              {pasteError && <p role="alert">{pasteError}</p>}
              {!pasteError && pasteMessage && (
                <p className="meta">{pasteMessage}</p>
              )}
            </div>
          </div>
        ) : (
          <textarea
            aria-label={ui.inputLabel}
            dir="ltr"
            spellCheck={false}
            rows={12}
            placeholder={ui.htmlPlaceholder}
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setActiveSample(null);
              setPasteMessage('');
              setPasteError('');
            }}
          />
        )}

        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.optionsHeading}
          </h3>
          <div className="pair">
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.headingStyleLabel}</span>
              <select
                value={options.headingStyle}
                onChange={(e) =>
                  updateOption('headingStyle', e.target.value as HeadingStyle)
                }
              >
                <option value="atx">{ui.headingAtx}</option>
                <option value="setext">{ui.headingSetext}</option>
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.bulletMarkerLabel}</span>
              <select
                value={options.bulletMarker}
                onChange={(e) =>
                  updateOption('bulletMarker', e.target.value as BulletMarker)
                }
              >
                <option value="-">{ui.bulletDash}</option>
                <option value="*">{ui.bulletStar}</option>
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.strongMarkerLabel}</span>
              <select
                value={options.strongMarker}
                onChange={(e) =>
                  updateOption('strongMarker', e.target.value as StrongMarker)
                }
              >
                <option value="**">{ui.strongAsterisk}</option>
                <option value="__">{ui.strongUnderscore}</option>
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.linkStyleLabel}</span>
              <select
                value={options.linkStyle}
                onChange={(e) =>
                  updateOption('linkStyle', e.target.value as LinkStyle)
                }
              >
                <option value="inline">{ui.linkInline}</option>
                <option value="reference">{ui.linkReference}</option>
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.headingOffsetLabel}</span>
              <select
                value={String(options.headingOffset)}
                onChange={(e) =>
                  updateOption(
                    'headingOffset',
                    Number(e.target.value) as HeadingOffset,
                  )
                }
              >
                <option value="0">{ui.offsetNone}</option>
                <option value="1">{ui.offsetPlus1}</option>
                <option value="2">{ui.offsetPlus2}</option>
              </select>
            </label>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.wrapWidthLabel}</span>
              <select
                value={String(options.wrapWidth)}
                onChange={(e) =>
                  updateOption('wrapWidth', Number(e.target.value) as WrapWidth)
                }
              >
                <option value="0">{ui.wrapOff}</option>
                <option value="80">{ui.wrap80}</option>
                <option value="100">{ui.wrap100}</option>
              </select>
            </label>
          </div>
          <div className="stack" style={{ gap: '0.45rem' }}>
            <label className="check">
              <input
                type="checkbox"
                checked={options.cleanupWordArtifacts}
                onChange={(e) =>
                  updateOption('cleanupWordArtifacts', e.target.checked)
                }
              />
              {ui.cleanupWordArtifacts}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.unwrapGoogleRedirects}
                onChange={(e) =>
                  updateOption('unwrapGoogleRedirects', e.target.checked)
                }
              />
              {ui.unwrapGoogleRedirects}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.normalizeTypography}
                onChange={(e) =>
                  updateOption('normalizeTypography', e.target.checked)
                }
              />
              {ui.normalizeTypography}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.stripImages}
                onChange={(e) => updateOption('stripImages', e.target.checked)}
              />
              {ui.stripImages}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.includeFrontmatter}
                onChange={(e) =>
                  updateOption('includeFrontmatter', e.target.checked)
                }
              />
              {ui.includeFrontmatter}
            </label>
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconScissors size={20} aria-hidden />
            {ui.outputHeading}
          </h2>
          <div className="actions">
            <Copy common={common} text={markdown} />
            <Download
              common={common}
              text={markdown}
              name={ui.outputFilename}
              type="text/markdown"
            />
          </div>
        </div>

        <div aria-live="polite">
          {converted.error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : !stats || stats.inputBytes === 0 ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : (
            <div className="pair" style={{ gap: '0.6rem' }}>
              <div className="stat">
                <strong>{formatPercent(lang, stats.reductionRatio)}</strong>
                <span>{ui.bloatStrippedLabel}</span>
              </div>
              <div className="stat">
                <strong>
                  {formatNumber(lang, stats.savedBytes)} {ui.bytesUnit}
                </strong>
                <span>{ui.savedBytesLabel}</span>
              </div>
            </div>
          )}
        </div>

        {stats && stats.inputBytes > 0 && !converted.error && (
          <>
            <CleanupBreakdownSvg lang={lang} stats={stats} ui={ui} />

            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.statHeadings}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.headings)}
                    </td>
                    <td>{ui.statTagsStripped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.tagsStripped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statLists}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.lists)}
                    </td>
                    <td>{ui.statStylesStripped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.styleAttrsStripped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statTables}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.tables)}
                    </td>
                    <td>{ui.statMsoStripped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.msoArtifactsStripped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statLinks}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.links)}
                    </td>
                    <td>{ui.statRedirectsUnwrapped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.redirectsUnwrapped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statWords}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.words)}
                    </td>
                    <td>{ui.statCommentsStripped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.commentsStripped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statCodeBlocks}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.codeBlocks)}
                    </td>
                    <td>{ui.statDangerousStripped}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.dangerousBlocksStripped)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.statImages}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.images)}
                    </td>
                    <td>{ui.statLines}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, stats.lines)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <pre
              aria-label={ui.outputLabel}
              dir="ltr"
              style={{
                overflowX: 'auto',
                maxHeight: '28rem',
                margin: 0,
              }}
            >
              <code className="output" dir="ltr">
                {markdown}
              </code>
            </pre>
          </>
        )}
      </div>
    </div>
  );
}
