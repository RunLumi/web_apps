import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconInfoCircle,
  IconLock,
  IconMapPin,
  IconPhoto,
  IconShieldCheck,
  IconShieldExclamation,
  IconShieldLock,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildReportJson,
  buildReportText,
  buildSampleJpegWithMetadata,
  DEFAULT_STRIP_OPTIONS,
  ImageParseError,
  parseImageMetadata,
  SAMPLE_JPEG_FILENAME,
  sanitizeOutputFilename,
  sanitizeReportFilename,
  stripImageMetadataLossless,
  type ImageFormat,
  type MetadataTag,
  type ParsedImageMetadata,
  type RiskFlagKind,
  type RiskLevel,
  type RiskSeverity,
  type StripOptions,
  type StripResult,
} from './exif';

type FilterMode = 'all' | 'privacy' | 'gps' | 'camera' | 'software';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const localeCode = getLocale(lang).code;
  const absBytes = Math.abs(bytes);
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  const sign = bytes < 0 ? '-' : '';
  if (absBytes < 1024) return `${sign}${fmt.format(absBytes)} ${units.b}`;
  if (absBytes < 1024 * 1024) return `${sign}${fmt.format(absBytes / 1024)} ${units.kb}`;
  return `${sign}${fmt.format(absBytes / (1024 * 1024))} ${units.mb}`;
}

function mapParseError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof ImageParseError) {
    switch (err.code) {
      case 'empty':
        return ui.errorEmpty;
      case 'unsupported':
        return ui.errorUnsupported;
      case 'corrupt':
        return ui.errorCorrupt;
      case 'tooLarge':
        return ui.errorTooLarge;
    }
  }
  return ui.errorGeneric;
}

function riskLevelLabel(level: RiskLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'clean':
      return ui.riskClean;
    case 'low':
      return ui.riskLow;
    case 'medium':
      return ui.riskMedium;
    case 'high':
      return ui.riskHigh;
    case 'critical':
      return ui.riskCritical;
  }
}

function riskSeverityLabel(severity: RiskSeverity, ui: Record<string, string>): string {
  switch (severity) {
    case 'critical':
      return ui.severityCritical;
    case 'high':
      return ui.severityHigh;
    case 'medium':
      return ui.severityMedium;
    case 'low':
      return ui.severityLow;
  }
}

function riskFlagText(kind: RiskFlagKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'gps':
      return ui.flagGps;
    case 'serial':
      return ui.flagSerial;
    case 'timestamp':
      return ui.flagTimestamp;
    case 'author':
      return ui.flagAuthor;
    case 'device':
      return ui.flagDevice;
    case 'thumbnail':
      return ui.flagThumbnail;
    case 'xmpIptc':
      return ui.flagXmpIptc;
  }
}

function severityColor(severity: RiskSeverity | RiskLevel): string {
  switch (severity) {
    case 'critical':
      return '#991b1b';
    case 'high':
      return '#b91c1c';
    case 'medium':
      return '#b45309';
    case 'low':
      return '#1d4ed8';
    case 'clean':
      return '#15803d';
  }
}

function mimeForFormat(format: ImageFormat): string {
  switch (format) {
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

function triggerBinaryDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const blob = new Blob([bytes.slice()], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function matchesFilter(tag: MetadataTag, filter: FilterMode): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'privacy':
      return Boolean(tag.privacyRisk) || tag.category === 'privacy' || tag.category === 'gps';
    case 'gps':
      return tag.category === 'gps' || tag.source === 'GPS';
    case 'camera':
      return tag.category === 'camera';
    case 'software':
      return (
        tag.category === 'software' ||
        tag.category === 'dates' ||
        tag.source === 'XMP' ||
        tag.source === 'IPTC' ||
        tag.source === 'PNG' ||
        tag.source === 'COM'
      );
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [parsed, setParsed] = useState<ParsedImageMetadata | null>(null);
  const [isSample, setIsSample] = useState(false);

  const [stripOptions, setStripOptions] = useState<StripOptions>({ ...DEFAULT_STRIP_OPTIONS });
  const [stripResult, setStripResult] = useState<StripResult | null>(null);
  const [parsedAfter, setParsedAfter] = useState<ParsedImageMetadata | null>(null);

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const units = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const outputFilename = useMemo(
    () => (fileName ? sanitizeOutputFilename(fileName) : ''),
    [fileName],
  );

  const jsonReportFilename = useMemo(
    () => (fileName ? sanitizeReportFilename(fileName, 'json') : 'exif-report.json'),
    [fileName],
  );

  const txtReportFilename = useMemo(
    () => (fileName ? sanitizeReportFilename(fileName, 'txt') : 'exif-report.txt'),
    [fileName],
  );

  const jsonReport = useMemo(() => {
    if (!parsed) return '';
    return buildReportJson({
      fileName,
      before: parsed,
      after: parsedAfter,
      stripResult,
    });
  }, [fileName, parsed, parsedAfter, stripResult]);

  const txtReport = useMemo(() => {
    if (!parsed) return '';
    return buildReportText({
      fileName,
      before: parsed,
      after: parsedAfter,
      stripResult,
    });
  }, [fileName, parsed, parsedAfter, stripResult]);

  const filteredTags = useMemo(() => {
    if (!parsed) return [] as MetadataTag[];
    const q = searchQuery.trim().toLowerCase();
    return parsed.tags.filter((tag) => {
      if (!matchesFilter(tag, filterMode)) return false;
      if (!q) return true;
      return (
        tag.name.toLowerCase().includes(q) ||
        tag.source.toLowerCase().includes(q) ||
        tag.value.toLowerCase().includes(q)
      );
    });
  }, [parsed, filterMode, searchQuery]);

  function loadBytes(name: string, bytes: Uint8Array, sampleFlag: boolean) {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const info = parseImageMetadata(bytes);
      setFileName(name);
      setSourceBytes(bytes);
      setParsed(info);
      setIsSample(sampleFlag);
      setStripResult(null);
      setParsedAfter(null);
      setFilterMode('all');
      setSearchQuery('');
    } catch (err) {
      setFileName('');
      setSourceBytes(null);
      setParsed(null);
      setIsSample(false);
      setStripResult(null);
      setParsedAfter(null);
      setErrorMessage(mapParseError(err, ui));
    }
  }

  async function handleFileInput(file: File) {
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const buffer = await file.arrayBuffer();
      loadBytes(file.name, new Uint8Array(buffer), false);
    } catch {
      setErrorMessage(ui.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  function handleLoadSample() {
    setBusy(true);
    try {
      const sample = buildSampleJpegWithMetadata();
      loadBytes(SAMPLE_JPEG_FILENAME, sample, true);
    } finally {
      setBusy(false);
    }
  }

  function handleClear() {
    setFileName('');
    setSourceBytes(null);
    setParsed(null);
    setIsSample(false);
    setStripResult(null);
    setParsedAfter(null);
    setStripOptions({ ...DEFAULT_STRIP_OPTIONS });
    setFilterMode('all');
    setSearchQuery('');
    setErrorMessage('');
    setStatusMessage('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void handleFileInput(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFileInput(file);
  }

  function handlePreserveIccToggle() {
    setStripOptions((prev) => ({ preserveIcc: !prev.preserveIcc }));
    setStripResult(null);
    setParsedAfter(null);
    setStatusMessage('');
  }

  function runStrip(): StripResult | null {
    if (!sourceBytes || !parsed) return null;
    setErrorMessage('');
    setStatusMessage('');
    setBusy(true);
    try {
      const result = stripImageMetadataLossless(sourceBytes, stripOptions);
      const afterInfo = parseImageMetadata(result.bytes);
      setStripResult(result);
      setParsedAfter(afterInfo);
      if (result.removedSegments.length === 0) {
        setStatusMessage(
          formatTemplate(ui.stripAlreadyCleanMessage, { filename: fileName }),
        );
      } else {
        setStatusMessage(
          formatTemplate(ui.stripSuccessMessage, {
            segments: result.removedSegments.length,
            filename: outputFilename,
            saved: formatFileSize(result.bytesSaved, lang, units),
            remaining: afterInfo.tags.length,
            beforeScore: parsed.audit.score,
            afterScore: afterInfo.audit.score,
          }),
        );
      }
      return result;
    } catch (err) {
      setErrorMessage(mapParseError(err, ui));
      return null;
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadClean() {
    if (!parsed) return;
    if (stripResult) {
      triggerBinaryDownload(stripResult.bytes, outputFilename, mimeForFormat(parsed.format));
      return;
    }
    const res = runStrip();
    if (res) {
      triggerBinaryDownload(res.bytes, outputFilename, mimeForFormat(parsed.format));
    }
  }

  const inputIdPrefix = 'exif-inspector';

  const filterButtons: { id: FilterMode; label: string }[] = [
    { id: 'all', label: ui.filterAll },
    { id: 'privacy', label: ui.filterPrivacy },
    { id: 'gps', label: ui.filterGps },
    { id: 'camera', label: ui.filterCamera },
    { id: 'software', label: ui.filterSoftware },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor={`${inputIdPrefix}-file`} style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id={`${inputIdPrefix}-file`}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {busy ? ui.processing : ui.chooseFile}
            </button>

            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={handleLoadSample}
            >
              <IconPhoto size={18} aria-hidden />
              {ui.loadSample}
            </button>

            {sourceBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClear}>
                <IconTrash size={18} aria-hidden />
                {ui.clearFile}
              </button>
            )}
          </div>

          {fileName && parsed && (
            <div className="stack" style={{ gap: '0.3rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontWeight: 600,
                    wordBreak: 'break-word',
                  }}
                >
                  <IconShieldLock size={18} aria-hidden />
                  <span dir="ltr">{fileName}</span>
                </span>
                <span className="meta" dir="ltr">
                  {parsed.format.toUpperCase()} · {formatFileSize(parsed.fileSize, lang, units)}
                  {parsed.width && parsed.height
                    ? ` · ${formatTemplate(ui.fileSummaryDimensions, { width: parsed.width, height: parsed.height })}`
                    : ''}
                </span>
              </div>

              {parsed.endianness && (
                <span className="meta" style={{ margin: 0 }}>
                  {parsed.endianness === 'little'
                    ? ui.fileSummaryEndianLittle
                    : ui.fileSummaryEndianBig}
                </span>
              )}

              {isSample && (
                <p
                  className="meta"
                  style={{
                    margin: 0,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.35rem',
                  }}
                >
                  <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{ui.sampleBannerNote}</span>
                </p>
              )}
            </div>
          )}
        </div>

        {parsed && (
          <div className="panel stack">
            <strong
              style={{
                fontSize: '0.95rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <IconAdjustments size={18} aria-hidden />
              {ui.stripSectionTitle}
            </strong>

            <p className="meta" style={{ margin: 0 }}>
              {ui.stripSectionHint}
            </p>

            <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={stripOptions.preserveIcc}
                disabled={busy}
                onChange={handlePreserveIccToggle}
              />
              <span>{ui.optionPreserveIcc}</span>
            </label>

            <span className="meta" style={{ margin: 0 }}>
              {parsed.hasIccProfile
                ? formatTemplate(ui.iccDetectedNote, {
                    bytes: formatFileSize(parsed.iccBytes, lang, units),
                  })
                : ui.iccNotDetectedNote}
            </span>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={runStrip}
              >
                <IconLock size={18} aria-hidden />
                {ui.stripButton}
              </button>

              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={handleDownloadClean}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadCleanButton}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {outputFilename}
              </code>
            </div>
          </div>
        )}

        {parsed && (
          <div className="panel stack">
            <strong
              style={{
                fontSize: '0.95rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <IconTable size={18} aria-hidden />
              {ui.segmentsTitle}
            </strong>

            {parsed.segments.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noneLabel}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSegment}</th>
                      <th>{ui.colOffset}</th>
                      <th>{ui.colLength}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.segments.map((seg) => (
                      <tr key={seg.id}>
                        <td>
                          <strong dir="ltr">{seg.label}</strong>
                        </td>
                        <td dir="ltr">{seg.offset}</td>
                        <td dir="ltr">{formatFileSize(seg.length, lang, units)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.resultsTitle}</h2>

        {errorMessage && (
          <p
            role="alert"
            style={{
              margin: 0,
              color: '#b91c1c',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </p>
        )}

        {!parsed ? (
          <p className="meta">{ui.emptyState}</p>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.auditScoreLabel}</span>
                <strong
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    color: severityColor(parsed.audit.level),
                  }}
                >
                  {parsed.audit.level === 'clean' ? (
                    <IconShieldCheck size={20} aria-hidden />
                  ) : (
                    <IconShieldExclamation size={20} aria-hidden />
                  )}
                  <span dir="ltr">
                    {formatTemplate(ui.auditScoreValue, { score: parsed.audit.score })}
                  </span>
                </strong>
                <span className="meta" style={{ margin: 0 }}>
                  {riskLevelLabel(parsed.audit.level, ui)}
                  {parsedAfter
                    ? ` · ${formatTemplate(ui.auditAfterLabel, {
                        score: parsedAfter.audit.score,
                        level: riskLevelLabel(parsedAfter.audit.level, ui),
                      })}`
                    : ''}
                </span>
              </div>

              <div className="stat">
                <span>{ui.statSizeAfter}</span>
                <strong dir="ltr">
                  {stripResult
                    ? formatFileSize(stripResult.bytesAfter, lang, units)
                    : ui.statPending}
                </strong>
                <span className="meta" style={{ margin: 0 }}>
                  {stripResult
                    ? `${formatTemplate(ui.statBytesSaved, {
                        bytes: formatFileSize(stripResult.bytesSaved, lang, units),
                      })} · ${
                        stripResult.scanIdentical ? ui.statScanVerified : ui.statScanMismatch
                      }`
                    : `${ui.statSizeBefore}: ${formatFileSize(parsed.fileSize, lang, units)}`}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statTagsFound}</span>
                <strong>{parsed.tags.length}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSegmentsFound}</span>
                <strong>{parsed.segments.length}</strong>
              </div>
            </div>

            {statusMessage && (
              <p
                role="status"
                className="meta"
                style={{
                  margin: 0,
                  color: '#15803d',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.35rem',
                }}
              >
                <IconCheck size={18} aria-hidden style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{statusMessage}</span>
              </p>
            )}

            {parsed.gps && (
              <div className="panel stack" style={{ gap: '0.45rem' }}>
                <strong
                  style={{
                    fontSize: '0.95rem',
                    color: '#991b1b',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <IconMapPin size={18} aria-hidden />
                  {ui.gpsCardTitle}
                </strong>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.gpsPrivacyWarning}
                </p>
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.gpsCoordsLabel}</span>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <code className="output" dir="ltr">
                      {parsed.gps.formatted}
                    </code>
                    <Copy text={parsed.gps.formatted} common={common} />
                  </div>
                </div>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                  {parsed.gps.altitudeMeters !== undefined && (
                    <span className="meta">
                      {ui.gpsAltitudeLabel}: <strong dir="ltr">{parsed.gps.altitudeMeters} m</strong>
                    </span>
                  )}
                  {parsed.gps.timestamp && (
                    <span className="meta">
                      {ui.gpsTimestampLabel}: <strong dir="ltr">{parsed.gps.timestamp} UTC</strong>
                    </span>
                  )}
                  {parsed.gps.datestamp && (
                    <span className="meta">
                      {ui.gpsDatestampLabel}: <strong dir="ltr">{parsed.gps.datestamp}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.flagsTitle}</strong>
              {parsed.audit.flags.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noFlags}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colStatus}</th>
                        <th>{ui.flagsTitle}</th>
                        <th>{ui.colValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.audit.flags.map((flag) => (
                        <tr key={flag.kind}>
                          <td>
                            <span
                              style={{
                                fontWeight: 600,
                                color: severityColor(flag.severity),
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {riskSeverityLabel(flag.severity, ui)} (+{flag.points})
                            </span>
                          </td>
                          <td>{riskFlagText(flag.kind, ui)}</td>
                          <td style={{ wordBreak: 'break-word', maxWidth: '14rem' }}>
                            <span dir="ltr">{flag.detail}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {stripResult && parsedAfter && (
              <div className="stack" style={{ gap: '0.45rem' }}>
                <strong style={{ fontSize: '0.95rem' }}>{ui.diffTitle}</strong>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colMetric}</th>
                        <th>{ui.colBefore}</th>
                        <th>{ui.colAfter}</th>
                        <th>{ui.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <strong>{ui.metricFileSize}</strong>
                        </td>
                        <td dir="ltr">{formatFileSize(parsed.fileSize, lang, units)}</td>
                        <td dir="ltr">{formatFileSize(parsedAfter.fileSize, lang, units)}</td>
                        <td style={{ color: '#15803d', fontWeight: 600 }}>
                          {stripResult.bytesSaved > 0
                            ? formatTemplate(ui.statBytesSaved, {
                                bytes: formatFileSize(stripResult.bytesSaved, lang, units),
                              })
                            : ui.statusKept}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.metricRiskScore}</strong>
                        </td>
                        <td dir="ltr">
                          {formatTemplate(ui.auditScoreValue, { score: parsed.audit.score })}
                        </td>
                        <td dir="ltr">
                          {formatTemplate(ui.auditScoreValue, { score: parsedAfter.audit.score })}
                        </td>
                        <td
                          style={{
                            color: severityColor(parsedAfter.audit.level),
                            fontWeight: 600,
                          }}
                        >
                          {riskLevelLabel(parsedAfter.audit.level, ui)}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.metricTotalTags}</strong>
                        </td>
                        <td dir="ltr">{parsed.tags.length}</td>
                        <td dir="ltr">{parsedAfter.tags.length}</td>
                        <td
                          style={{
                            color: parsedAfter.tags.length === 0 ? '#15803d' : '#b45309',
                            fontWeight: 600,
                          }}
                        >
                          {parsedAfter.tags.length === 0 ? ui.statusClean : ui.statusKept}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.metricSegments}</strong>
                        </td>
                        <td dir="ltr">{parsed.segments.length}</td>
                        <td dir="ltr">{parsedAfter.segments.length}</td>
                        <td style={{ color: '#15803d', fontWeight: 600 }}>
                          {stripResult.removedSegments.length > 0
                            ? `${ui.statusRemoved} (${stripResult.removedSegments.length})`
                            : ui.statusKept}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.metricPixelScan}</strong>
                        </td>
                        <td dir="ltr">
                          {parsed.scanLength
                            ? formatFileSize(parsed.scanLength, lang, units)
                            : parsed.format.toUpperCase()}
                        </td>
                        <td dir="ltr">
                          {parsedAfter.scanLength
                            ? formatFileSize(parsedAfter.scanLength, lang, units)
                            : parsedAfter.format.toUpperCase()}
                        </td>
                        <td
                          style={{
                            color: stripResult.scanIdentical ? '#15803d' : '#b91c1c',
                            fontWeight: 600,
                          }}
                        >
                          {stripResult.scanIdentical ? ui.statusIdentical : ui.statScanMismatch}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">
                    {ui.removedSegmentsLabel}:{' '}
                    <strong dir="ltr">
                      {stripResult.removedSegments.length > 0
                        ? stripResult.removedSegments.map((s) => s.label).join(', ')
                        : ui.noneLabel}
                    </strong>
                  </span>
                  {stripResult.preservedSegments.length > 0 && (
                    <span className="meta">
                      {ui.preservedSegmentsLabel}:{' '}
                      <strong dir="ltr">
                        {stripResult.preservedSegments.map((s) => s.label).join(', ')}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="stack" style={{ gap: '0.5rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.tagsTitle}</strong>

              <div
                className="actions"
                role="group"
                aria-label={ui.filterLabel}
                style={{ flexWrap: 'wrap', gap: '0.4rem' }}
              >
                {filterButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    className={filterMode === btn.id ? 'btn primary' : 'btn'}
                    aria-pressed={filterMode === btn.id}
                    onClick={() => setFilterMode(btn.id)}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <label htmlFor={`${inputIdPrefix}-search`}>
                {ui.searchLabel}
                <input
                  id={`${inputIdPrefix}-search`}
                  type="search"
                  value={searchQuery}
                  placeholder={ui.searchPlaceholder}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>

              {parsed.tags.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noTagsAtAll}
                </p>
              ) : filteredTags.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noTagsMatch}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colSource}</th>
                        <th>{ui.colTagName}</th>
                        <th>{ui.colValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTags.map((tag) => (
                        <tr key={tag.id}>
                          <td>
                            <span
                              dir="ltr"
                              style={{
                                fontWeight: 600,
                                color: tag.privacyRisk
                                  ? severityColor(tag.privacyRisk)
                                  : undefined,
                              }}
                            >
                              {tag.source}
                            </span>
                          </td>
                          <td style={{ wordBreak: 'break-word' }}>
                            <strong dir="ltr">{tag.name}</strong>
                          </td>
                          <td style={{ wordBreak: 'break-word', maxWidth: '18rem' }}>
                            <span dir="auto">{tag.value}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.exportTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.exportHint}
              </p>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <Copy text={jsonReport} common={common}>
                  {ui.exportJsonLabel}
                </Copy>
                <Download
                  common={common}
                  text={jsonReport}
                  name={jsonReportFilename}
                  type="application/json"
                />
                <Copy text={txtReport} common={common}>
                  {ui.exportTxtLabel}
                </Copy>
                <Download
                  common={common}
                  text={txtReport}
                  name={txtReportFilename}
                  type="text/plain"
                />
              </div>
            </div>
          </>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
