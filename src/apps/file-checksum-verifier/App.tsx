import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileText,
  IconFileUpload,
  IconHash,
  IconInfoCircle,
  IconShieldCheck,
  IconShieldExclamation,
  IconShieldLock,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALGO_META,
  HASH_ALGOS,
  MAX_FILE_BYTES,
  MAX_FILE_COUNT,
  MAX_MANIFEST_BYTES,
  MAX_TEXT_BYTES,
  buildCsvReport,
  buildSumManifest,
  computeBytesDigests,
  constantTimeEqual,
  digestsToHexMap,
  formatByteSize,
  formatDigest,
  matchManifestEntry,
  parseManifest,
  utf8Bytes,
  verifyDigest,
  type ChecksumFormatKind,
  type DigestFormat,
  type DigestSet,
  type HashAlgo,
  type HexDigestSet,
} from './hash';

type InputMode = 'text' | 'files';

type HashedFileRecord = {
  id: string;
  name: string;
  size: number;
  digests: DigestSet;
  hexLower: HexDigestSet;
  elapsedMs: number;
};

const SAMPLE_TEXT = 'hello';

const ALGO_EXT: Record<HashAlgo, string> = {
  'CRC-32': 'crc32',
  MD5: 'md5',
  'SHA-1': 'sha1',
  'SHA-256': 'sha256',
  'SHA-384': 'sha384',
  'SHA-512': 'sha512',
};

function statusLabelForAlgo(algo: HashAlgo, ui: AppProps['ui']): string {
  const status = ALGO_META[algo].status;
  if (status === 'recommended') return ui.badgeRecommended;
  if (status === 'legacy') return ui.badgeLegacy;
  return ui.badgeNonCrypto;
}

function statusColorForAlgo(algo: HashAlgo): string {
  const status = ALGO_META[algo].status;
  if (status === 'recommended') return 'var(--green)';
  if (status === 'legacy') return 'var(--risk)';
  return 'var(--muted)';
}

function chartNoteForAlgo(algo: HashAlgo, ui: AppProps['ui']): string {
  switch (algo) {
    case 'CRC-32':
      return ui.chartNoteCrc32;
    case 'MD5':
      return ui.chartNoteMd5;
    case 'SHA-1':
      return ui.chartNoteSha1;
    case 'SHA-256':
      return ui.chartNoteSha256;
    case 'SHA-384':
      return ui.chartNoteSha384;
    case 'SHA-512':
      return ui.chartNoteSha512;
  }
}

function formatKindLabel(kind: ChecksumFormatKind, ui: AppProps['ui']): string {
  switch (kind) {
    case 'gnu':
      return ui.formatKindGnu;
    case 'bsd':
      return ui.formatKindBsd;
    case 'base64':
      return ui.formatKindBase64;
    default:
      return ui.formatKindHex;
  }
}

function triggerDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function DigestRows({
  lang,
  ui,
  common,
  digests,
  format,
  highlightAlgo,
  highlightStatus,
  selectedAlgo,
  onSelectAlgo,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  common: AppProps['common'];
  digests: DigestSet;
  format: DigestFormat;
  highlightAlgo: HashAlgo | null;
  highlightStatus: 'match' | 'mismatch' | null;
  selectedAlgo: HashAlgo;
  onSelectAlgo: (algo: HashAlgo) => void;
}) {
  return (
    <div className="stack" style={{ gap: '0.65rem' }}>
      {HASH_ALGOS.map((algo) => {
        const meta = ALGO_META[algo];
        const formatted = formatDigest(digests[algo], format);
        const isHighlighted = highlightAlgo === algo;
        const isSelected = selectedAlgo === algo;
        const borderColor = isHighlighted
          ? highlightStatus === 'match'
            ? 'var(--green)'
            : highlightStatus === 'mismatch'
              ? 'var(--risk)'
              : 'var(--accent)'
          : isSelected
            ? 'var(--accent)'
            : 'var(--line)';
        const StatusIcon =
          isHighlighted && highlightStatus === 'match'
            ? IconShieldCheck
            : isHighlighted && highlightStatus === 'mismatch'
              ? IconShieldExclamation
              : meta.status === 'recommended'
                ? IconShieldLock
                : meta.status === 'legacy'
                  ? IconAlertTriangle
                  : IconInfoCircle;

        return (
          <div
            key={algo}
            className="panel"
            style={{
              padding: '0.75rem',
              borderColor,
              borderWidth: isHighlighted ? '2px' : '1px',
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <button
                type="button"
                className="plain"
                onClick={() => onSelectAlgo(algo)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontWeight: 700,
                }}
              >
                <StatusIcon
                  size={16}
                  aria-hidden
                  style={{
                    color: isHighlighted
                      ? highlightStatus === 'match'
                        ? 'var(--green)'
                        : 'var(--risk)'
                      : statusColorForAlgo(algo),
                  }}
                />
                <span>{algo}</span>
              </button>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  fontSize: '0.8rem',
                }}
              >
                <span
                  style={{
                    fontWeight: 600,
                    color: statusColorForAlgo(algo),
                  }}
                >
                  {statusLabelForAlgo(algo, ui)}
                </span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, meta.bits)} {ui.bitsUnit}
                </span>
                {isHighlighted && highlightStatus && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontWeight: 700,
                      color: highlightStatus === 'match' ? 'var(--green)' : 'var(--risk)',
                    }}
                  >
                    {highlightStatus === 'match' ? (
                      <IconCheck size={14} aria-hidden />
                    ) : (
                      <IconX size={14} aria-hidden />
                    )}
                    {highlightStatus === 'match' ? ui.badgeMatch : ui.badgeMismatch}
                  </span>
                )}
              </div>
            </div>
            <div
              className="row"
              style={{
                gap: '0.5rem',
                alignItems: 'stretch',
                flexWrap: 'wrap',
              }}
            >
              <code
                className="output"
                dir="ltr"
                style={{
                  flex: '1 1 200px',
                  minWidth: 0,
                  margin: 0,
                  padding: '0.45rem 0.6rem',
                  fontSize: '0.82rem',
                  wordBreak: 'break-all',
                }}
              >
                {formatted}
              </code>
              <Copy common={common} text={formatted}>
                {ui.copyDigest}
              </Copy>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StrengthChart({
  lang,
  ui,
  selectedAlgo,
  onSelectAlgo,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  selectedAlgo: HashAlgo;
  onSelectAlgo: (algo: HashAlgo) => void;
}) {
  const dir = getLocale(lang).dir;
  const maxBits = 512;
  const chartW = 640;
  const labelW = 86;
  const barAreaW = 450;
  const rightPad = 104;
  const rowH = 38;
  const topPad = 24;
  const chartH = topPad + HASH_ALGOS.length * rowH + 14;
  const activeMeta = ALGO_META[selectedAlgo];

  return (
    <section className="panel stack" style={{ marginTop: '1.25rem' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <h2 style={{ margin: 0 }}>{ui.chartHeading}</h2>
          <p className="meta" style={{ marginTop: '0.2rem' }}>
            {ui.chartSubtitle}
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            gap: '0.9rem',
            flexWrap: 'wrap',
            fontSize: '0.82rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: 'var(--accent)',
                opacity: 0.35,
                display: 'inline-block',
              }}
            />
            {ui.chartLegendDigest}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              aria-hidden
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: 'var(--green)',
                display: 'inline-block',
              }}
            />
            {ui.chartLegendCollision}
          </span>
        </div>
      </div>

      <div className="table-scroll" style={{ direction: dir }}>
        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${chartW} ${chartH}`}
          style={{ width: '100%', maxWidth: `${chartW}px`, height: 'auto', display: 'block' }}
        >
          {[0, 128, 256, 384, 512].map((tick) => {
            const x = labelW + (tick / maxBits) * barAreaW;
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={topPad - 4}
                  x2={x}
                  y2={chartH - 12}
                  stroke="var(--line)"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={14}
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontSize="11"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatNumber(lang, tick)}
                </text>
              </g>
            );
          })}

          {HASH_ALGOS.map((algo, idx) => {
            const meta = ALGO_META[algo];
            const y = topPad + idx * rowH;
            const digestW = (meta.bits / maxBits) * barAreaW;
            const collisionW = (meta.collisionBits / maxBits) * barAreaW;
            const isSelected = algo === selectedAlgo;
            const collisionColor =
              meta.status === 'recommended'
                ? 'var(--green)'
                : meta.status === 'legacy'
                  ? 'var(--risk)'
                  : 'var(--muted)';

            return (
              <g
                key={algo}
                role="button"
                tabIndex={0}
                onClick={() => onSelectAlgo(algo)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectAlgo(algo);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={0}
                  y={y + 2}
                  width={chartW}
                  height={rowH - 4}
                  rx={6}
                  fill={isSelected ? 'var(--accent)' : 'transparent'}
                  fillOpacity={isSelected ? 0.08 : 0}
                />
                <text
                  x={labelW - 10}
                  y={y + 23}
                  textAnchor="end"
                  fill="var(--ink)"
                  fontSize="12.5"
                  fontWeight={isSelected ? 700 : 600}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {algo}
                </text>
                <rect
                  x={labelW}
                  y={y + 8}
                  width={Math.max(digestW, 4)}
                  height={11}
                  rx={3}
                  fill="var(--accent)"
                  fillOpacity={0.32}
                />
                <rect
                  x={labelW}
                  y={y + 21}
                  width={collisionW > 0 ? Math.max(collisionW, 4) : 2}
                  height={9}
                  rx={3}
                  fill={collisionColor}
                />
                <text
                  x={labelW + barAreaW + 10}
                  y={y + 22}
                  textAnchor="start"
                  fill={isSelected ? 'var(--ink)' : 'var(--muted)'}
                  fontSize="11.5"
                  fontWeight={isSelected ? 700 : 500}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${formatNumber(lang, meta.bits)} / ${formatNumber(lang, meta.collisionBits)} ${ui.bitsUnit}`}
                </text>
              </g>
            );
          })}
          <rect
            x={chartW - rightPad}
            y={0}
            width={1}
            height={1}
            fill="transparent"
          />
        </svg>
      </div>

      <div
        className="row"
        style={{
          flexWrap: 'wrap',
          gap: '0.65rem',
          paddingTop: '0.5rem',
          borderTop: '1px solid var(--line)',
        }}
      >
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <strong style={{ color: statusColorForAlgo(selectedAlgo) }}>
            {selectedAlgo} · {statusLabelForAlgo(selectedAlgo, ui)}
          </strong>
          <p className="meta" style={{ marginTop: '0.2rem' }}>
            {chartNoteForAlgo(selectedAlgo, ui)}
          </p>
        </div>
        <div
          className="meta"
          style={{
            display: 'flex',
            gap: '0.8rem',
            flexWrap: 'wrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span>
            {ui.chartYearLabel}: {activeMeta.year}
          </span>
          <span>
            {formatNumber(lang, activeMeta.bytes)} {ui.bytesUnit}
          </span>
          <span>
            {formatNumber(lang, activeMeta.hexLength)} {ui.hexCharsUnit}
          </span>
        </div>
      </div>
    </section>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<InputMode>('text');
  const [digestFormat, setDigestFormat] = useState<DigestFormat>('hex-lower');
  const [selectedAlgo, setSelectedAlgo] = useState<HashAlgo>('SHA-256');

  // Text mode state
  const [textInput, setTextInput] = useState(SAMPLE_TEXT);
  const [expectedInput, setExpectedInput] = useState('');
  const [textDigests, setTextDigests] = useState<DigestSet | null>(null);
  const [textByteCount, setTextByteCount] = useState(5);
  const [textError, setTextError] = useState<'' | 'limit' | 'unsupported'>('');

  // Files mode state
  const [files, setFiles] = useState<HashedFileRecord[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [manifestText, setManifestText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isHashing, setIsHashing] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);

  const dir = getLocale(lang).dir;

  // Live text hashing
  useEffect(() => {
    let cancelled = false;
    const bytes = utf8Bytes(textInput);
    setTextByteCount(bytes.length);
    setTextError('');
    if (bytes.length > MAX_TEXT_BYTES) {
      setTextDigests(null);
      setTextError('limit');
      return;
    }
    computeBytesDigests(bytes)
      .then((res) => {
        if (!cancelled) setTextDigests(res);
      })
      .catch(() => {
        if (!cancelled) {
          setTextDigests(null);
          setTextError('unsupported');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [textInput]);

  const textHexMap = useMemo(
    () => (textDigests ? digestsToHexMap(textDigests, false) : null),
    [textDigests],
  );

  const textVerification = useMemo(() => {
    if (!textHexMap) {
      return {
        status: 'empty' as const,
        algo: null,
        expectedHex: null,
        actualHex: null,
        expectedFilename: null,
        format: 'invalid' as const,
      };
    }
    return verifyDigest(textHexMap, expectedInput);
  }, [textHexMap, expectedInput]);

  const manifestEntries = useMemo(() => parseManifest(manifestText), [manifestText]);

  const fileVerificationMap = useMemo(() => {
    const map = new Map<
      string,
      { status: 'match' | 'mismatch' | 'pending'; algo: HashAlgo | null; expectedHex: string | null }
    >();
    for (const file of files) {
      const entry = matchManifestEntry(file.name, manifestEntries);
      if (!entry || !entry.algo) {
        map.set(file.id, { status: 'pending', algo: null, expectedHex: null });
        continue;
      }
      const actual = file.hexLower[entry.algo];
      const matched = constantTimeEqual(actual, entry.hash);
      map.set(file.id, {
        status: matched ? 'match' : 'mismatch',
        algo: entry.algo,
        expectedHex: entry.hash,
      });
    }
    return map;
  }, [files, manifestEntries]);

  const batchStats = useMemo(() => {
    let matches = 0;
    let mismatches = 0;
    let pending = 0;
    let totalBytes = 0;
    let totalMs = 0;
    for (const f of files) {
      totalBytes += f.size;
      totalMs += f.elapsedMs;
      const v = fileVerificationMap.get(f.id);
      if (v?.status === 'match') matches += 1;
      else if (v?.status === 'mismatch') mismatches += 1;
      else pending += 1;
    }
    const mbPerSec =
      totalMs > 0 && totalBytes > 0 ? totalBytes / (1024 * 1024) / (totalMs / 1000) : 0;
    return { matches, mismatches, pending, totalBytes, totalMs, mbPerSec };
  }, [files, fileVerificationMap]);

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? files[0] ?? null,
    [files, selectedFileId],
  );

  const exportedManifest = useMemo(() => {
    if (files.length === 0) return '';
    return buildSumManifest(
      files.map((f) => ({ filename: f.name, hex: f.hexLower[selectedAlgo] })),
      digestFormat === 'hex-upper',
    );
  }, [files, selectedAlgo, digestFormat]);

  const processFileList = useCallback(
    async (incoming: FileList | File[]) => {
      setFileError('');
      const arr = Array.from(incoming);
      if (arr.length === 0) return;

      const availableSlots = MAX_FILE_COUNT - files.length;
      if (availableSlots <= 0) {
        setFileError(ui.errorTooManyFiles);
        return;
      }

      let warning = '';
      let batch = arr;
      if (batch.length > availableSlots) {
        warning = ui.errorTooManyFiles;
        batch = batch.slice(0, availableSlots);
      }

      const validFiles: File[] = [];
      for (const f of batch) {
        if (f.size > MAX_FILE_BYTES) {
          warning = ui.errorFileTooLarge;
          continue;
        }
        validFiles.push(f);
      }

      if (validFiles.length === 0) {
        if (warning) setFileError(warning);
        return;
      }

      setIsHashing(true);
      try {
        const computed: HashedFileRecord[] = [];
        for (const file of validFiles) {
          const started = performance.now();
          const buf = await file.arrayBuffer();
          const bytes = new Uint8Array(buf);
          const digests = await computeBytesDigests(bytes);
          const elapsedMs = Math.max(0.1, performance.now() - started);
          computed.push({
            id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            size: file.size,
            digests,
            hexLower: digestsToHexMap(digests, false),
            elapsedMs,
          });
        }
        setFiles((prev) => {
          const merged = [...prev, ...computed];
          return merged.slice(0, MAX_FILE_COUNT);
        });
        setSelectedFileId((prev) => prev ?? computed[0]?.id ?? null);
        if (warning) setFileError(warning);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setFileError(msg === 'subtle-unavailable' ? ui.errorUnsupported : ui.errorReadFailed);
      } finally {
        setIsHashing(false);
      }
    },
    [files.length, ui.errorFileTooLarge, ui.errorReadFailed, ui.errorTooManyFiles, ui.errorUnsupported],
  );

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      void processFileList(e.dataTransfer.files);
    }
  };

  const handleManifestFile = async (file: File) => {
    setFileError('');
    if (file.size > MAX_MANIFEST_BYTES) {
      setFileError(ui.errorManifestLimit);
      return;
    }
    try {
      const content = await file.text();
      setManifestText(content);
    } catch {
      setFileError(ui.errorReadFailed);
    }
  };

  const handleDownloadCsv = () => {
    if (files.length === 0) return;
    const csv = buildCsvReport(
      files.map((f) => {
        const v = fileVerificationMap.get(f.id);
        return {
          filename: f.name,
          sizeBytes: f.size,
          digests: f.hexLower,
          status: v?.status ?? 'pending',
          matchedAlgo: v?.algo ?? '',
        };
      }),
    );
    triggerDownload(csv, 'checksums-report.csv', 'text/csv');
  };

  const selectedFileVerification = selectedFile ? fileVerificationMap.get(selectedFile.id) : null;

  return (
    <div dir={dir} className="stack">
      <div
        className="row"
        style={{
          flexWrap: 'wrap',
          gap: '0.75rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div
          role="tablist"
          aria-label={ui.modeLabel}
          style={{ display: 'inline-flex', gap: '0.5rem', flexWrap: 'wrap' }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            className={mode === 'text' ? 'btn primary' : 'btn'}
            onClick={() => setMode('text')}
          >
            <IconFileText size={17} aria-hidden />
            {ui.modeText}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'files'}
            className={mode === 'files' ? 'btn primary' : 'btn'}
            onClick={() => setMode('files')}
          >
            <IconFileUpload size={17} aria-hidden />
            {ui.modeFiles}
            {files.length > 0 ? ` (${formatNumber(lang, files.length)})` : ''}
          </button>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            margin: 0,
            fontSize: '0.9rem',
          }}
        >
          <span>{ui.formatLabel}</span>
          <select
            aria-label={ui.formatLabel}
            value={digestFormat}
            onChange={(e) => setDigestFormat(e.target.value as DigestFormat)}
            style={{ width: 'auto' }}
          >
            <option value="hex-lower">{ui.formatHexLower}</option>
            <option value="hex-upper">{ui.formatHexUpper}</option>
            <option value="base64">{ui.formatBase64}</option>
          </select>
        </label>
      </div>

      {mode === 'text' ? (
        <div className="split">
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.inputHeading}</h2>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (textInput) {
                    setTextInput('');
                  } else {
                    setTextInput(SAMPLE_TEXT);
                  }
                }}
              >
                {textInput ? ui.clear : ui.loadSample}
              </button>
            </div>

            <label>
              <span className="row" style={{ marginBottom: '0.25rem' }}>
                <span>{ui.textLabel}</span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, textByteCount)} {ui.utf8BytesLabel}
                </span>
              </span>
              <textarea
                aria-label={ui.textLabel}
                rows={5}
                spellCheck={false}
                placeholder={ui.textPlaceholder}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
              />
            </label>

            {textError === 'limit' && <p role="alert">{ui.errorTextLimit}</p>}
            {textError === 'unsupported' && <p role="alert">{ui.errorUnsupported}</p>}

            <div className="panel stack" style={{ padding: '0.85rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <label
                  htmlFor="fcv-expected"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', margin: 0, fontWeight: 600 }}
                >
                  <IconHash size={16} aria-hidden />
                  {ui.verifyLabel}
                </label>
                {expectedInput && (
                  <button
                    type="button"
                    className="plain"
                    onClick={() => setExpectedInput('')}
                  >
                    {ui.clearVerify}
                  </button>
                )}
              </div>
              <input
                id="fcv-expected"
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.verifyPlaceholder}
                value={expectedInput}
                onChange={(e) => setExpectedInput(e.target.value)}
              />
              <p className="meta" style={{ margin: 0 }}>
                {ui.verifyHint}
              </p>

              {textVerification.status === 'invalid' && (
                <p role="alert" style={{ margin: 0 }}>
                  {ui.statusInvalid}
                </p>
              )}

              {(textVerification.status === 'match' || textVerification.status === 'mismatch') && (
                <div
                  role="status"
                  style={{
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: `1px solid ${textVerification.status === 'match' ? 'var(--green)' : 'var(--risk)'}`,
                    color: textVerification.status === 'match' ? 'var(--green)' : 'var(--risk)',
                  }}
                >
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontWeight: 700,
                    }}
                  >
                    {textVerification.status === 'match' ? (
                      <IconShieldCheck size={18} aria-hidden />
                    ) : (
                      <IconShieldExclamation size={18} aria-hidden />
                    )}
                    <span>
                      {textVerification.status === 'match' ? ui.statusMatch : ui.statusMismatch}
                    </span>
                  </div>
                  <p className="meta" style={{ margin: '0.25rem 0 0', color: 'var(--ink)' }}>
                    {ui.detectedAlgoLabel}: <strong>{textVerification.algo}</strong> ·{' '}
                    {ui.detectedFormatLabel}: {formatKindLabel(textVerification.format, ui)}
                    {textVerification.expectedFilename
                      ? ` · ${ui.expectedFilenameLabel}: ${textVerification.expectedFilename}`
                      : ''}
                  </p>
                </div>
              )}
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </div>

          <div className="panel stack" aria-live="polite">
            <h2 style={{ margin: 0 }}>{ui.outputHeading}</h2>
            {textDigests && (
              <DigestRows
                lang={lang}
                ui={ui}
                common={common}
                digests={textDigests}
                format={digestFormat}
                highlightAlgo={textVerification.algo}
                highlightStatus={
                  textVerification.status === 'match' || textVerification.status === 'mismatch'
                    ? textVerification.status
                    : null
                }
                selectedAlgo={selectedAlgo}
                onSelectAlgo={setSelectedAlgo}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="split">
            <div
              className="panel stack"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              style={{
                borderStyle: 'dashed',
                borderWidth: '2px',
                borderColor: isDragging ? 'var(--accent)' : 'var(--line)',
                justifyContent: 'center',
                minHeight: '190px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <IconFileUpload size={24} aria-hidden style={{ color: 'var(--accent)' }} />
                <h2 style={{ margin: 0 }}>{ui.dropzoneTitle}</h2>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.dropzoneSubtitle}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files) {
                    void processFileList(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isHashing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconFileUpload size={17} aria-hidden />
                  {ui.chooseFilesBtn}
                </button>
                {files.length > 0 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setFiles([]);
                      setSelectedFileId(null);
                      setFileError('');
                    }}
                  >
                    <IconTrash size={17} aria-hidden />
                    {ui.clearQueueBtn}
                  </button>
                )}
              </div>
              {isHashing && (
                <p role="status" className="meta" style={{ margin: 0 }}>
                  {ui.hashingStatus}
                </p>
              )}
              {fileError && (
                <p role="alert" style={{ margin: 0 }}>
                  {fileError}
                </p>
              )}
            </div>

            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.manifestHeading}</h2>
                <div style={{ display: 'inline-flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    ref={manifestInputRef}
                    type="file"
                    accept=".sha256,.sha512,.sha384,.sha1,.md5,.crc32,.sum,.txt"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleManifestFile(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => manifestInputRef.current?.click()}
                  >
                    {ui.manifestImportBtn}
                  </button>
                  {manifestText && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setManifestText('')}
                    >
                      {ui.manifestClearBtn}
                    </button>
                  )}
                </div>
              </div>
              <label style={{ margin: 0 }}>
                <span className="meta">{ui.manifestLabel}</span>
                <textarea
                  aria-label={ui.manifestLabel}
                  rows={4}
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.manifestPlaceholder}
                  value={manifestText}
                  onChange={(e) => setManifestText(e.target.value)}
                />
              </label>
              <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                {ui.manifestParsedLabel}: <strong>{formatNumber(lang, manifestEntries.length)}</strong> ·{' '}
                {ui.manifestSingleNote}
              </p>
            </div>
          </div>

          {files.length === 0 ? (
            <div className="panel stack" style={{ textAlign: 'center', padding: '1.5rem' }}>
              <IconShieldLock
                size={32}
                aria-hidden
                style={{ color: 'var(--accent)', margin: '0 auto' }}
              />
              <h2 style={{ margin: 0 }}>{ui.emptyQueueHeading}</h2>
              <p className="meta" style={{ maxWidth: '58ch', margin: '0 auto' }}>
                {ui.emptyQueueBody}
              </p>
            </div>
          ) : (
            <div className="stack">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                  gap: '0.65rem',
                }}
              >
                <div className="stat">
                  <span>{ui.statFiles}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, files.length)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statMatches}</span>
                  <strong style={{ color: 'var(--green)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, batchStats.matches)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statMismatches}</span>
                  <strong style={{ color: 'var(--risk)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, batchStats.mismatches)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statUnverified}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, batchStats.pending)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statTotalSize}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatByteSize(batchStats.totalBytes)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statThroughput}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {batchStats.mbPerSec >= 0.1
                      ? `${formatNumber(lang, batchStats.mbPerSec, { maximumFractionDigits: 1 })} ${ui.mbPerSecUnit}`
                      : `${formatNumber(lang, Math.round(batchStats.totalMs))} ${ui.msUnit}`}
                  </strong>
                </div>
              </div>

              <div className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      margin: 0,
                    }}
                  >
                    <span>{ui.exportAlgoLabel}</span>
                    <select
                      aria-label={ui.exportAlgoLabel}
                      value={selectedAlgo}
                      onChange={(e) => setSelectedAlgo(e.target.value as HashAlgo)}
                      style={{ width: 'auto' }}
                    >
                      {HASH_ALGOS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <Copy common={common} text={exportedManifest}>
                      {ui.copyManifestBtn}
                    </Copy>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() =>
                        triggerDownload(
                          exportedManifest,
                          `checksums.${ALGO_EXT[selectedAlgo]}`,
                          'text/plain',
                        )
                      }
                    >
                      <IconDownload size={17} aria-hidden />
                      {ui.downloadManifestBtn} (.{ALGO_EXT[selectedAlgo]})
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleDownloadCsv}
                    >
                      <IconDownload size={17} aria-hidden />
                      {ui.downloadCsvBtn}
                    </button>
                  </div>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.tableColFile}</th>
                        <th>
                          {ui.tableColDigest} ({selectedAlgo})
                        </th>
                        <th>{ui.tableColStatus}</th>
                        <th>{ui.tableColActions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {files.map((file) => {
                        const v = fileVerificationMap.get(file.id);
                        const formatted = formatDigest(file.digests[selectedAlgo], digestFormat);
                        const isSelected = selectedFile?.id === file.id;
                        return (
                          <tr
                            key={file.id}
                            style={{
                              background: isSelected ? 'var(--bg-alt, transparent)' : undefined,
                            }}
                          >
                            <td>
                              <strong style={{ wordBreak: 'break-word' }}>{file.name}</strong>
                              <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {formatByteSize(file.size)}
                              </div>
                            </td>
                            <td>
                              <code
                                dir="ltr"
                                style={{
                                  fontSize: '0.78rem',
                                  wordBreak: 'break-all',
                                  display: 'block',
                                  maxWidth: '34ch',
                                }}
                              >
                                {formatted}
                              </code>
                            </td>
                            <td>
                              {v?.status === 'match' ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    color: 'var(--green)',
                                    fontWeight: 700,
                                  }}
                                >
                                  <IconShieldCheck size={16} aria-hidden />
                                  {ui.badgeMatch} ({v.algo})
                                </span>
                              ) : v?.status === 'mismatch' ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    color: 'var(--risk)',
                                    fontWeight: 700,
                                  }}
                                >
                                  <IconShieldExclamation size={16} aria-hidden />
                                  {ui.badgeMismatch} ({v.algo})
                                </span>
                              ) : (
                                <span className="meta">{ui.badgePending}</span>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn"
                                  onClick={() => setSelectedFileId(file.id)}
                                >
                                  {ui.inspectFileBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  aria-label={`${ui.removeFileBtn} ${file.name}`}
                                  onClick={() => {
                                    setFiles((prev) => prev.filter((item) => item.id !== file.id));
                                    if (selectedFileId === file.id) {
                                      setSelectedFileId(null);
                                    }
                                  }}
                                >
                                  <IconTrash size={15} aria-hidden />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedFile && (
                <div className="panel stack">
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h2 style={{ margin: 0 }}>{ui.selectedFileHeading}</h2>
                    <span className="meta" style={{ wordBreak: 'break-word' }}>
                      {selectedFile.name} · {formatByteSize(selectedFile.size)}
                    </span>
                  </div>
                  <DigestRows
                    lang={lang}
                    ui={ui}
                    common={common}
                    digests={selectedFile.digests}
                    format={digestFormat}
                    highlightAlgo={selectedFileVerification?.algo ?? null}
                    highlightStatus={
                      selectedFileVerification?.status === 'match' ||
                      selectedFileVerification?.status === 'mismatch'
                        ? selectedFileVerification.status
                        : null
                    }
                    selectedAlgo={selectedAlgo}
                    onSelectAlgo={setSelectedAlgo}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <StrengthChart
        lang={lang}
        ui={ui}
        selectedAlgo={selectedAlgo}
        onSelectAlgo={setSelectedAlgo}
      />
    </div>
  );
}
