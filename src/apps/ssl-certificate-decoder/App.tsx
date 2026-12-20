import { useMemo, useState, type ChangeEvent } from 'react';
import { IconRotate, IconUpload, IconShieldCheck, IconAlertTriangle, IconLink } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_INPUT_BYTES,
  buildExpiredSelfSignedPem,
  buildSampleChainPem,
  bytesToPemOrText,
  formatCertificateText,
  formatChainSummaryJson,
  parseCertificateInput,
  type CertStatus,
  type ParseErrorCode,
  type WarningCode,
} from './x509';

const SAMPLE_CHAIN_PEM = buildSampleChainPem();
const EXPIRED_SELF_SIGNED_PEM = buildExpiredSelfSignedPem();

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function errorLabel(code: ParseErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'limit':
      return ui.errLimit;
    case 'private-key':
      return ui.errPrivateKey;
    case 'invalid-pem':
      return ui.errInvalidPem;
    case 'invalid-der':
      return ui.errInvalidDer;
    case 'invalid-encoding':
      return ui.errInvalidEncoding;
    case 'no-certificate':
      return ui.errNoCertificate;
  }
}

function statusLabel(status: CertStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'valid':
      return ui.statusValid;
    case 'expiring-soon':
      return ui.statusExpiringSoon;
    case 'expired':
      return ui.statusExpired;
    case 'not-yet-valid':
      return ui.statusNotYetValid;
  }
}

function warningLabel(code: WarningCode, ui: Record<string, string>): string {
  switch (code) {
    case 'expired':
      return ui.warnExpired;
    case 'not-yet-valid':
      return ui.warnNotYetValid;
    case 'expiring-soon':
      return ui.warnExpiringSoon;
    case 'weak-key':
      return ui.warnWeakKey;
    case 'sha1-sig':
      return ui.warnSha1Sig;
    case 'md5-sig':
      return ui.warnMd5Sig;
    case 'self-signed':
      return ui.warnSelfSigned;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState<string>(SAMPLE_CHAIN_PEM);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [fileError, setFileError] = useState<'' | 'limit' | 'read'>('');
  const [fileName, setFileName] = useState<string>('');
  const [exportFormat, setExportFormat] = useState<'text' | 'json'>('text');

  const parsed = useMemo(() => parseCertificateInput(input, new Date()), [input]);

  const activeIndex = useMemo(() => {
    if (!parsed.ok) return 0;
    return selectedIndex < parsed.data.certificates.length ? selectedIndex : 0;
  }, [parsed, selectedIndex]);

  const activeCert = parsed.ok ? parsed.data.certificates[activeIndex] ?? null : null;

  const exportContent = useMemo(() => {
    if (!parsed.ok || !activeCert) return '';
    return exportFormat === 'json'
      ? formatChainSummaryJson(parsed.data)
      : formatCertificateText(activeCert);
  }, [parsed, activeCert, exportFormat]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');
    if (file.size > MAX_INPUT_BYTES) {
      setFileError('limit');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (result instanceof ArrayBuffer) {
        const bytes = new Uint8Array(result);
        setInput(bytesToPemOrText(bytes));
        setFileName(file.name);
        setSelectedIndex(0);
      } else {
        setFileError('read');
      }
    };
    reader.onerror = () => {
      setFileError('read');
    };
    reader.readAsArrayBuffer(file);
  };

  const timelinePct = activeCert
    ? Math.max(0, Math.min(100, Math.round(activeCert.validityProgress * 100)))
    : 0;

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
          <label htmlFor="cert-input">{ui.inputLabel}</label>
          <div className="chips">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setInput(SAMPLE_CHAIN_PEM);
                setFileName('');
                setFileError('');
                setSelectedIndex(0);
              }}
            >
              {ui.loadSampleChain}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setInput(EXPIRED_SELF_SIGNED_PEM);
                setFileName('');
                setFileError('');
                setSelectedIndex(0);
              }}
            >
              {ui.loadExpiredSample}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setInput('');
                setFileName('');
                setFileError('');
                setSelectedIndex(0);
              }}
            >
              <IconRotate size={16} aria-hidden />
              {ui.clearBtn}
            </button>
          </div>
        </div>

        <textarea
          id="cert-input"
          dir="ltr"
          rows={7}
          spellCheck={false}
          placeholder={ui.inputPlaceholder}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setFileError('');
            setSelectedIndex(0);
          }}
        />

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <label className="btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconUpload size={16} aria-hidden />
            {ui.uploadBtn}
            <input
              type="file"
              accept=".pem,.crt,.cer,.der,.txt"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </label>
          <span className="meta">{ui.privacyNote}</span>
          {fileName && <span className="meta" dir="ltr">{fileName}</span>}
        </div>
        {fileError === 'limit' && <p role="alert">{ui.errLimit}</p>}
        {fileError === 'read' && <p role="alert">{ui.errReadFile}</p>}
      </div>

      {!parsed.ok ? (
        <div className="panel" role="alert">
          <p>{errorLabel(parsed.error, ui)}</p>
        </div>
      ) : (
        <>
          <div className="pair">
            <div className="stat">
              <span>{ui.statCertCount}</span>
              <strong dir="ltr">{formatNumber(lang, parsed.data.certificates.length)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statFormat}</span>
              <strong dir="ltr">{parsed.data.format.toUpperCase()}</strong>
            </div>
            <div className="stat">
              <span>{ui.statStatus}</span>
              <strong>{activeCert ? statusLabel(activeCert.status, ui) : '—'}</strong>
            </div>
            <div className="stat">
              <span>{ui.statDaysRemaining}</span>
              <strong dir="ltr">
                {activeCert ? formatNumber(lang, activeCert.daysRemaining) : '—'}
              </strong>
            </div>
          </div>

          {parsed.data.certificates.length > 1 && (
            <div className="panel stack">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconLink size={18} aria-hidden />
                {ui.chainHeading}
              </h2>
              <div className="chips">
                {parsed.data.certificates.map((cert) => (
                  <button
                    key={cert.index}
                    type="button"
                    className={cert.index === activeIndex ? 'btn primary' : 'btn'}
                    aria-pressed={cert.index === activeIndex}
                    onClick={() => setSelectedIndex(cert.index)}
                  >
                    #{cert.index + 1}: {cert.subject.cn || cert.subject.o || ui.unnamedCert}
                  </button>
                ))}
              </div>
              {parsed.data.chainLinks.length > 0 && (
                <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                  {parsed.data.chainLinks.map((link) => (
                    <li key={`${link.childIndex}-${link.issuerIndex}`}>
                      {formatTemplate(link.linked ? ui.chainLinkOk : ui.chainLinkBroken, {
                        child: link.childIndex + 1,
                        issuer: link.issuerIndex + 1,
                      })}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeCert && (
            <>
              <div className="panel stack">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconShieldCheck size={18} aria-hidden />
                    {ui.summaryHeading}
                  </h2>
                  <span className="meta" dir="ltr">v{activeCert.version} · {activeCert.rawSizeBytes} B</span>
                </div>

                {activeCert.warnings.length > 0 && (
                  <div className="stack" style={{ gap: '0.35rem' }} role="status">
                    {activeCert.warnings.map((w) => (
                      <div key={w} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <IconAlertTriangle size={16} aria-hidden />
                        <span>{warningLabel(w, ui)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="stack" style={{ gap: '0.3rem' }}>
                  <strong>{ui.validityTimelineLabel}</strong>
                  <svg
                    role="img"
                    aria-label={formatTemplate(ui.validityTimelineAria, { pct: timelinePct })}
                    viewBox="0 0 400 28"
                    style={{ width: '100%', maxWidth: '34rem', height: '28px' }}
                  >
                    <rect x="0" y="8" width="400" height="12" rx="6" fill="var(--surface-2, #e2e8f0)" />
                    <rect
                      x="0"
                      y="8"
                      width={Math.max(4, (timelinePct / 100) * 400)}
                      height="12"
                      rx="6"
                      fill={
                        activeCert.status === 'expired'
                          ? '#dc2626'
                          : activeCert.status === 'expiring-soon'
                            ? '#d97706'
                            : '#16a34a'
                      }
                    />
                  </svg>
                  <div className="row" style={{ justifyContent: 'space-between', maxWidth: '34rem', fontSize: '0.82rem' }}>
                    <span dir="ltr">{activeCert.notBefore}</span>
                    <span dir="ltr">{activeCert.notAfter}</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <tbody>
                      <tr>
                        <th>{ui.fieldSubject}</th>
                        <td dir="ltr">{activeCert.subject.formatted || '—'}</td>
                      </tr>
                      <tr>
                        <th>{ui.fieldIssuer}</th>
                        <td dir="ltr">{activeCert.issuer.formatted || '—'}</td>
                      </tr>
                      <tr>
                        <th>{ui.fieldSerial}</th>
                        <td><code dir="ltr">{activeCert.serialNumberHex}</code></td>
                      </tr>
                      <tr>
                        <th>{ui.fieldSigAlg}</th>
                        <td dir="ltr">{activeCert.signatureAlgorithm}</td>
                      </tr>
                      <tr>
                        <th>{ui.fieldPublicKey}</th>
                        <td dir="ltr">
                          {activeCert.publicKey.algorithm}
                          {activeCert.publicKey.keySizeBits ? ` (${activeCert.publicKey.keySizeBits} bits)` : ''}
                          {activeCert.publicKey.curveName ? ` — ${activeCert.publicKey.curveName}` : ''}
                        </td>
                      </tr>
                      <tr>
                        <th>{ui.fieldSha256}</th>
                        <td><code dir="ltr" style={{ wordBreak: 'break-all' }}>{activeCert.sha256Fingerprint}</code></td>
                      </tr>
                      <tr>
                        <th>{ui.fieldSha1}</th>
                        <td><code dir="ltr" style={{ wordBreak: 'break-all' }}>{activeCert.sha1Fingerprint}</code></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="panel stack">
                <h2>{ui.sanHeading}</h2>
                {activeCert.san.length === 0 ? (
                  <p className="meta">{ui.noSanText}</p>
                ) : (
                  <div className="chips">
                    {activeCert.san.map((entry, idx) => (
                      <code key={`${entry.type}-${entry.value}-${idx}`} className="output" dir="ltr" style={{ padding: '0.2rem 0.5rem' }}>
                        {entry.type}:{entry.value}
                      </code>
                    ))}
                  </div>
                )}

                {activeCert.extensions.length > 0 && (
                  <div style={{ overflowX: 'auto' }}>
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colExtName}</th>
                          <th>{ui.colExtOid}</th>
                          <th>{ui.colExtCritical}</th>
                          <th>{ui.colExtSummary}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeCert.extensions.map((ext) => (
                          <tr key={ext.oid}>
                            <td>{ext.name}</td>
                            <td><code dir="ltr">{ext.oid}</code></td>
                            <td>{ext.critical ? ui.yesLabel : ui.noLabel}</td>
                            <td dir="ltr">{ext.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="panel stack">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2>{ui.exportHeading}</h2>
                  <div className="chips">
                    <button
                      type="button"
                      className={exportFormat === 'text' ? 'btn primary' : 'btn'}
                      aria-pressed={exportFormat === 'text'}
                      onClick={() => setExportFormat('text')}
                    >
                      {ui.exportTextBtn}
                    </button>
                    <button
                      type="button"
                      className={exportFormat === 'json' ? 'btn primary' : 'btn'}
                      aria-pressed={exportFormat === 'json'}
                      onClick={() => setExportFormat('json')}
                    >
                      {ui.exportJsonBtn}
                    </button>
                  </div>
                </div>
                <pre dir="ltr" style={{ maxHeight: '18rem', overflow: 'auto' }}>
                  <code>{exportContent}</code>
                </pre>
                <div className="actions">
                  <Copy common={common} text={exportContent} />
                  <Download
                    common={common}
                    text={exportContent}
                    name={exportFormat === 'json' ? 'certificate-chain.json' : 'certificate-summary.txt'}
                  />
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
