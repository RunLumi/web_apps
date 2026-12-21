import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconContrast,
  IconCopy,
  IconDownload,
  IconFileText,
  IconInfoCircle,
  IconLayoutGrid,
  IconLink,
  IconPalette,
  IconPhone,
  IconPhoto,
  IconRefresh,
  IconShieldCheck,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_BACKGROUND,
  DEFAULT_FOREGROUND,
  DEFAULT_LOGO_SIZE_RATIO,
  DEFAULT_QUIET_ZONE,
  DEFAULT_URL,
  ECC_LEVELS,
  ECC_RECOVERY_PERCENT,
  MAX_LOGO_SIZE_BYTES,
  MAX_QUIET_ZONE,
  MIN_QUIET_ZONE,
  PNG_RESOLUTIONS,
  analyzeContrast,
  buildEmailPayload,
  buildQrSvgMarkup,
  buildQrSvgParts,
  buildSmsPayload,
  buildTextPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWifiPayload,
  computeLogoCutout,
  encodeQr,
  normalizeHexColor,
  type ErrorCorrectionLevel,
  type EyeStyle,
  type ModuleStyle,
  type PayloadMode,
  type PayloadResult,
  type PngResolution,
  type QrErrorCode,
  type QrMatrix,
  type QrRenderOptions,
  type WifiAuth,
} from './qr';

const ALLOWED_LOGO_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

const PAYLOAD_MODES: readonly PayloadMode[] = [
  'url',
  'text',
  'wifi',
  'email',
  'sms',
  'vcard',
];

const MODULE_STYLES: readonly ModuleStyle[] = ['square', 'rounded', 'dots'];
const EYE_STYLES: readonly EyeStyle[] = ['square', 'rounded', 'circle'];

const SAMPLE_TEXT = 'RunLumi QR — ISO/IEC 18004';
const SAMPLE_WIFI = {
  ssid: 'RunLumi-Guest',
  password: 'FastOfflineQR2026',
  auth: 'WPA' as WifiAuth,
  hidden: false,
};
const SAMPLE_EMAIL = {
  to: 'hello@runlumi.app',
  subject: 'QR Inquiry',
  body: 'Hi, I scanned your static QR code.',
};
const SAMPLE_SMS = {
  phone: '+84 912 345 678',
  message: 'Hello from a static QR code!',
};
const SAMPLE_VCARD = {
  firstName: 'Minh',
  lastName: 'Nguyen',
  org: 'RunLumi Labs',
  phone: '+84 912 345 678',
  email: 'minh@runlumi.app',
  url: DEFAULT_URL,
};

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : '',
  );
}

function getModeLabel(mode: PayloadMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'url':
      return ui.modeUrl;
    case 'text':
      return ui.modeText;
    case 'wifi':
      return ui.modeWifi;
    case 'email':
      return ui.modeEmail;
    case 'sms':
      return ui.modeSms;
    case 'vcard':
      return ui.modeVcard;
  }
}

function getModeIcon(mode: PayloadMode) {
  switch (mode) {
    case 'url':
      return IconLink;
    case 'text':
      return IconFileText;
    case 'wifi':
      return IconShieldCheck;
    case 'email':
      return IconFileText;
    case 'sms':
      return IconPhone;
    case 'vcard':
      return IconLayoutGrid;
  }
}

function getModuleStyleLabel(
  style: ModuleStyle,
  ui: Record<string, string>,
): string {
  switch (style) {
    case 'square':
      return ui.moduleSquare;
    case 'rounded':
      return ui.moduleRounded;
    case 'dots':
      return ui.moduleDots;
  }
}

function getEyeStyleLabel(style: EyeStyle, ui: Record<string, string>): string {
  switch (style) {
    case 'square':
      return ui.eyeSquare;
    case 'rounded':
      return ui.eyeRounded;
    case 'circle':
      return ui.eyeCircle;
  }
}

function getEccOptionLabel(
  ecc: ErrorCorrectionLevel,
  ui: Record<string, string>,
): string {
  switch (ecc) {
    case 'L':
      return ui.eccOptionL;
    case 'M':
      return ui.eccOptionM;
    case 'Q':
      return ui.eccOptionQ;
    case 'H':
      return ui.eccOptionH;
  }
}

function getErrorMessage(
  code: QrErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
  extra?: { byteLength?: number; maxBytes?: number },
): string {
  switch (code) {
    case 'empty-payload':
      return ui.errorEmptyPayload;
    case 'payload-too-long':
      return fillTemplate(ui.errorPayloadTooLong, {
        bytes: formatNumber(lang, extra?.byteLength ?? 0),
        max: formatNumber(lang, extra?.maxBytes ?? 0),
      });
    case 'invalid-url':
      return ui.errorInvalidUrl;
    case 'invalid-url-scheme':
      return ui.errorInvalidUrlScheme;
    case 'empty-wifi-ssid':
      return ui.errorEmptyWifiSsid;
    case 'empty-wifi-password':
      return ui.errorEmptyWifiPassword;
    case 'invalid-email':
      return ui.errorInvalidEmail;
    case 'invalid-phone':
      return ui.errorInvalidPhone;
    case 'empty-vcard-name':
      return ui.errorEmptyVcardName;
    case 'invalid-vcard-email':
      return ui.errorInvalidVcardEmail;
    case 'invalid-vcard-url':
      return ui.errorInvalidVcardUrl;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function renderSvgToPngBlob(
  svgMarkup: string,
  pixelSize: number,
  transparentBg: boolean,
  backgroundHex: string,
  crisp: boolean,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const svgBlob = new Blob([svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const objectUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.imageSmoothingEnabled = !crisp;
        if (!transparentBg) {
          ctx.fillStyle = backgroundHex;
          ctx.fillRect(0, 0, pixelSize, pixelSize);
        }
        ctx.drawImage(img, 0, 0, pixelSize, pixelSize);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(objectUrl);
          resolve(blob);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

function QrPreviewSvg({
  matrix,
  options,
  ariaLabel,
}: {
  matrix: QrMatrix;
  options: QrRenderOptions;
  ariaLabel: string;
}) {
  const parts = useMemo(
    () => buildQrSvgParts(matrix, options),
    [matrix, options],
  );
  const checkerStyle = options.transparentBg
    ? {
        backgroundImage:
          'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        backgroundColor: '#f9fafb',
      }
    : { backgroundColor: parts.background };

  const crisp =
    options.moduleStyle === 'square' && options.eyeStyle === 'square';
  const vb = parts.viewBoxSize;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0.75rem',
        borderRadius: '0.75rem',
        border: '1px solid var(--border, rgba(128,128,128,0.28))',
        width: '100%',
        maxWidth: '22rem',
        margin: '0 auto',
        ...checkerStyle,
      }}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${vb} ${vb}`}
        shapeRendering={crisp ? 'crispEdges' : 'geometricPrecision'}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          aspectRatio: '1 / 1',
        }}
      >
        {!options.transparentBg && (
          <rect width={vb} height={vb} fill={parts.background} />
        )}
        {parts.finderPaths.map((eye, idx) => (
          <g key={`eye-${idx}`}>
            <path d={eye.ringPath} fill={parts.foreground} fillRule="evenodd" />
            <path d={eye.corePath} fill={parts.foreground} />
          </g>
        ))}
        {parts.modulesPath && (
          <path d={parts.modulesPath} fill={parts.foreground} />
        )}
        {parts.cutout && options.logoDataUrl && (
          <>
            {!options.transparentBg && (
              <rect
                x={parts.cutout.startMod + parts.quietZone + 0.15}
                y={parts.cutout.startMod + parts.quietZone + 0.15}
                width={parts.cutout.spanMods - 0.3}
                height={parts.cutout.spanMods - 0.3}
                rx={0.7}
                fill={parts.background}
              />
            )}
            <image
              href={options.logoDataUrl}
              x={parts.cutout.startMod + parts.quietZone + 0.45}
              y={parts.cutout.startMod + parts.quietZone + 0.45}
              width={Math.max(1, parts.cutout.spanMods - 0.9)}
              height={Math.max(1, parts.cutout.spanMods - 0.9)}
              preserveAspectRatio="xMidYMid meet"
            />
          </>
        )}
      </svg>
    </div>
  );
}

function CapacityBarSvg({
  utilization,
  ariaLabel,
  summaryText,
}: {
  utilization: number;
  ariaLabel: string;
  summaryText: string;
}) {
  const pct = Math.max(0, Math.min(1, utilization));
  const barWidth = 320;
  const fillWidth = Math.round(barWidth * pct);
  const fillColor =
    pct >= 0.9 ? '#dc2626' : pct >= 0.72 ? '#d97706' : '#0d9488';

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="0 0 320 44"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <text
        x="0"
        y="15"
        fontSize="12"
        fontWeight="600"
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {summaryText}
      </text>
      <rect
        x="0"
        y="24"
        width={barWidth}
        height="14"
        rx="7"
        fill="rgba(148, 163, 184, 0.28)"
      />
      {fillWidth > 0 && (
        <rect
          x="0"
          y="24"
          width={fillWidth}
          height="14"
          rx="7"
          fill={fillColor}
        />
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<PayloadMode>('url');

  // Payload fields
  const [urlValue, setUrlValue] = useState<string>(DEFAULT_URL);
  const [textValue, setTextValue] = useState<string>(SAMPLE_TEXT);
  const [wifiSsid, setWifiSsid] = useState<string>(SAMPLE_WIFI.ssid);
  const [wifiPassword, setWifiPassword] = useState<string>(SAMPLE_WIFI.password);
  const [wifiAuth, setWifiAuth] = useState<WifiAuth>(SAMPLE_WIFI.auth);
  const [wifiHidden, setWifiHidden] = useState<boolean>(SAMPLE_WIFI.hidden);
  const [emailTo, setEmailTo] = useState<string>(SAMPLE_EMAIL.to);
  const [emailSubject, setEmailSubject] = useState<string>(SAMPLE_EMAIL.subject);
  const [emailBody, setEmailBody] = useState<string>(SAMPLE_EMAIL.body);
  const [smsPhone, setSmsPhone] = useState<string>(SAMPLE_SMS.phone);
  const [smsMessage, setSmsMessage] = useState<string>(SAMPLE_SMS.message);
  const [vcardFirst, setVcardFirst] = useState<string>(SAMPLE_VCARD.firstName);
  const [vcardLast, setVcardLast] = useState<string>(SAMPLE_VCARD.lastName);
  const [vcardOrg, setVcardOrg] = useState<string>(SAMPLE_VCARD.org);
  const [vcardPhone, setVcardPhone] = useState<string>(SAMPLE_VCARD.phone);
  const [vcardEmail, setVcardEmail] = useState<string>(SAMPLE_VCARD.email);
  const [vcardUrl, setVcardUrl] = useState<string>(SAMPLE_VCARD.url);

  // Design & QR parameters
  const [moduleStyle, setModuleStyle] = useState<ModuleStyle>('square');
  const [eyeStyle, setEyeStyle] = useState<EyeStyle>('square');
  const [ecc, setEcc] = useState<ErrorCorrectionLevel>('M');
  const [quietZone, setQuietZone] = useState<number>(DEFAULT_QUIET_ZONE);
  const [foreground, setForeground] = useState<string>(DEFAULT_FOREGROUND);
  const [background, setBackground] = useState<string>(DEFAULT_BACKGROUND);
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoSizePct, setLogoSizePct] = useState<number>(
    Math.round(DEFAULT_LOGO_SIZE_RATIO * 100),
  );
  const [logoError, setLogoError] = useState<string>('');
  const [pngSize, setPngSize] = useState<PngResolution>(1024);
  const [pngStatus, setPngStatus] = useState<
    'idle' | 'copied' | 'fallback' | 'error'
  >('idle');

  useEffect(() => {
    if (pngStatus !== 'copied' && pngStatus !== 'fallback') return;
    const id = setTimeout(() => setPngStatus('idle'), 2600);
    return () => clearTimeout(id);
  }, [pngStatus]);

  const payloadResult: PayloadResult = useMemo(() => {
    switch (mode) {
      case 'url':
        return buildUrlPayload(urlValue);
      case 'text':
        return buildTextPayload(textValue);
      case 'wifi':
        return buildWifiPayload({
          ssid: wifiSsid,
          password: wifiPassword,
          auth: wifiAuth,
          hidden: wifiHidden,
        });
      case 'email':
        return buildEmailPayload({
          to: emailTo,
          subject: emailSubject,
          body: emailBody,
        });
      case 'sms':
        return buildSmsPayload({ phone: smsPhone, message: smsMessage });
      case 'vcard':
        return buildVCardPayload({
          firstName: vcardFirst,
          lastName: vcardLast,
          org: vcardOrg,
          phone: vcardPhone,
          email: vcardEmail,
          url: vcardUrl,
        });
    }
  }, [
    mode,
    urlValue,
    textValue,
    wifiSsid,
    wifiPassword,
    wifiAuth,
    wifiHidden,
    emailTo,
    emailSubject,
    emailBody,
    smsPhone,
    smsMessage,
    vcardFirst,
    vcardLast,
    vcardOrg,
    vcardPhone,
    vcardEmail,
    vcardUrl,
  ]);

  const encodeResult = useMemo(() => {
    if (!payloadResult.ok) return null;
    return encodeQr(payloadResult.payload, ecc);
  }, [payloadResult, ecc]);

  const matrix: QrMatrix | null =
    encodeResult && encodeResult.ok ? encodeResult.matrix : null;

  const renderOptions: QrRenderOptions = useMemo(
    () => ({
      moduleStyle,
      eyeStyle,
      foreground,
      background,
      transparentBg,
      quietZone,
      logoDataUrl,
      logoSizeRatio: logoSizePct / 100,
    }),
    [
      moduleStyle,
      eyeStyle,
      foreground,
      background,
      transparentBg,
      quietZone,
      logoDataUrl,
      logoSizePct,
    ],
  );

  const svgMarkup = useMemo(() => {
    if (!matrix) return '';
    return buildQrSvgMarkup(matrix, renderOptions, pngSize);
  }, [matrix, renderOptions, pngSize]);

  const contrast = useMemo(
    () => analyzeContrast(foreground, background),
    [foreground, background],
  );

  const cutoutInfo = useMemo(() => {
    if (!matrix || !logoDataUrl) return null;
    return computeLogoCutout(matrix, logoSizePct / 100);
  }, [matrix, logoDataUrl, logoSizePct]);

  const errorText = useMemo(() => {
    if (!payloadResult.ok) {
      return getErrorMessage(payloadResult.error, ui, lang);
    }
    if (encodeResult && !encodeResult.ok) {
      return getErrorMessage(encodeResult.error, ui, lang, {
        byteLength: encodeResult.byteLength,
        maxBytes: encodeResult.maxBytes,
      });
    }
    return '';
  }, [payloadResult, encodeResult, ui, lang]);

  const contrastMessage = useMemo(() => {
    switch (contrast.status) {
      case 'excellent':
        return ui.contrastExcellent;
      case 'good':
        return ui.contrastGood;
      case 'low':
        return ui.contrastLow;
      case 'inverted':
        return ui.contrastInverted;
    }
  }, [contrast.status, ui]);

  const handleLoadSample = () => {
    switch (mode) {
      case 'url':
        setUrlValue(DEFAULT_URL);
        break;
      case 'text':
        setTextValue(SAMPLE_TEXT);
        break;
      case 'wifi':
        setWifiSsid(SAMPLE_WIFI.ssid);
        setWifiPassword(SAMPLE_WIFI.password);
        setWifiAuth(SAMPLE_WIFI.auth);
        setWifiHidden(SAMPLE_WIFI.hidden);
        break;
      case 'email':
        setEmailTo(SAMPLE_EMAIL.to);
        setEmailSubject(SAMPLE_EMAIL.subject);
        setEmailBody(SAMPLE_EMAIL.body);
        break;
      case 'sms':
        setSmsPhone(SAMPLE_SMS.phone);
        setSmsMessage(SAMPLE_SMS.message);
        break;
      case 'vcard':
        setVcardFirst(SAMPLE_VCARD.firstName);
        setVcardLast(SAMPLE_VCARD.lastName);
        setVcardOrg(SAMPLE_VCARD.org);
        setVcardPhone(SAMPLE_VCARD.phone);
        setVcardEmail(SAMPLE_VCARD.email);
        setVcardUrl(SAMPLE_VCARD.url);
        break;
    }
  };

  const handleClearFields = () => {
    switch (mode) {
      case 'url':
        setUrlValue('');
        break;
      case 'text':
        setTextValue('');
        break;
      case 'wifi':
        setWifiSsid('');
        setWifiPassword('');
        setWifiHidden(false);
        break;
      case 'email':
        setEmailTo('');
        setEmailSubject('');
        setEmailBody('');
        break;
      case 'sms':
        setSmsPhone('');
        setSmsMessage('');
        break;
      case 'vcard':
        setVcardFirst('');
        setVcardLast('');
        setVcardOrg('');
        setVcardPhone('');
        setVcardEmail('');
        setVcardUrl('');
        break;
    }
  };

  const handleLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLogoError('');
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setLogoError(ui.logoInvalidType);
      return;
    }
    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setLogoError(ui.logoFileTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadSvg = () => {
    if (!matrix || !svgMarkup) return;
    const filename = fillTemplate(ui.svgFilename, {
      mode,
      version: matrix.version,
    });
    triggerBlobDownload(
      new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }),
      filename,
    );
  };

  const handleDownloadPng = async () => {
    if (!matrix || !svgMarkup) return;
    setPngStatus('idle');
    const crisp = moduleStyle === 'square' && eyeStyle === 'square';
    const blob = await renderSvgToPngBlob(
      svgMarkup,
      pngSize,
      transparentBg,
      normalizeHexColor(background) ?? DEFAULT_BACKGROUND,
      crisp,
    );
    if (!blob) {
      setPngStatus('error');
      return;
    }
    const filename = fillTemplate(ui.pngFilename, {
      mode,
      version: matrix.version,
      size: pngSize,
    });
    triggerBlobDownload(blob, filename);
  };

  const handleCopyPng = async () => {
    if (!matrix || !svgMarkup) return;
    setPngStatus('idle');
    const crisp = moduleStyle === 'square' && eyeStyle === 'square';
    const blob = await renderSvgToPngBlob(
      svgMarkup,
      pngSize,
      transparentBg,
      normalizeHexColor(background) ?? DEFAULT_BACKGROUND,
      crisp,
    );
    if (!blob) {
      setPngStatus('error');
      return;
    }
    try {
      if (
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.write === 'function'
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        setPngStatus('copied');
        return;
      }
    } catch {
      // Fall through to download fallback
    }
    const filename = fillTemplate(ui.pngFilename, {
      mode,
      version: matrix.version,
      size: pngSize,
    });
    triggerBlobDownload(blob, filename);
    setPngStatus('fallback');
  };

  const formattedRatio = formatNumber(lang, contrast.ratio, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const contrastBorder =
    contrast.status === 'inverted' || contrast.status === 'low'
      ? '1px solid #d97706'
      : '1px solid #0d9488';

  const modeLabel = getModeLabel(mode, ui);

  return (
    <div className="stack" dir={dir}>
      <p
        className="meta"
        style={{
          margin: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
        }}
      >
        <IconInfoCircle size={16} aria-hidden />
        <span>{ui.privacyNote}</span>
      </p>

      <div className="split">
        {/* Left panel: Payload builder + Styling */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconSparkles size={18} aria-hidden />
              {ui.payloadHeading}
            </h2>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="plain"
                onClick={handleLoadSample}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <IconRefresh size={14} aria-hidden />
                {ui.loadSample}
              </button>
              <button
                type="button"
                className="plain"
                onClick={handleClearFields}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <IconTrash size={14} aria-hidden />
                {ui.clearFields}
              </button>
            </div>
          </div>

          {/* Payload mode tabs */}
          <div
            role="tablist"
            aria-label={ui.modeLabel}
            className="actions"
            style={{ gap: '0.35rem', flexWrap: 'wrap' }}
          >
            {PAYLOAD_MODES.map((m) => {
              const Icon = getModeIcon(m);
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setMode(m)}
                >
                  <Icon size={15} aria-hidden />
                  {getModeLabel(m, ui)}
                </button>
              );
            })}
          </div>

          {/* Dynamic payload form */}
          {mode === 'url' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="qr-url">{ui.urlLabel}</label>
              <input
                id="qr-url"
                type="url"
                dir="ltr"
                autoComplete="off"
                placeholder={ui.urlPlaceholder}
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
              />
              <span className="meta">{ui.urlHint}</span>
            </div>
          )}

          {mode === 'text' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="qr-text">{ui.textLabel}</label>
              <textarea
                id="qr-text"
                rows={4}
                placeholder={ui.textPlaceholder}
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
              />
            </div>
          )}

          {mode === 'wifi' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-wifi-ssid">{ui.wifiSsidLabel}</label>
                <input
                  id="qr-wifi-ssid"
                  type="text"
                  autoComplete="off"
                  placeholder={ui.wifiSsidPlaceholder}
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                />
              </div>
              <div className="pair">
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-wifi-auth">{ui.wifiAuthLabel}</label>
                  <select
                    id="qr-wifi-auth"
                    value={wifiAuth}
                    onChange={(e) => setWifiAuth(e.target.value as WifiAuth)}
                  >
                    <option value="WPA">{ui.wifiAuthWpa}</option>
                    <option value="WEP">{ui.wifiAuthWep}</option>
                    <option value="nopass">{ui.wifiAuthNone}</option>
                  </select>
                </div>
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-wifi-pass">{ui.wifiPasswordLabel}</label>
                  <input
                    id="qr-wifi-pass"
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    disabled={wifiAuth === 'nopass'}
                    placeholder={ui.wifiPasswordPlaceholder}
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                  />
                </div>
              </div>
              <label
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.5rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={wifiHidden}
                  onChange={(e) => setWifiHidden(e.target.checked)}
                />
                <span>{ui.wifiHiddenLabel}</span>
              </label>
            </div>
          )}

          {mode === 'email' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-email-to">{ui.emailToLabel}</label>
                <input
                  id="qr-email-to"
                  type="email"
                  dir="ltr"
                  placeholder={ui.emailToPlaceholder}
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                />
              </div>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-email-subject">{ui.emailSubjectLabel}</label>
                <input
                  id="qr-email-subject"
                  type="text"
                  placeholder={ui.emailSubjectPlaceholder}
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-email-body">{ui.emailBodyLabel}</label>
                <textarea
                  id="qr-email-body"
                  rows={3}
                  placeholder={ui.emailBodyPlaceholder}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                />
              </div>
            </div>
          )}

          {mode === 'sms' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-sms-phone">{ui.smsPhoneLabel}</label>
                <input
                  id="qr-sms-phone"
                  type="tel"
                  dir="ltr"
                  placeholder={ui.smsPhonePlaceholder}
                  value={smsPhone}
                  onChange={(e) => setSmsPhone(e.target.value)}
                />
              </div>
              <div className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor="qr-sms-message">{ui.smsMessageLabel}</label>
                <textarea
                  id="qr-sms-message"
                  rows={3}
                  placeholder={ui.smsMessagePlaceholder}
                  value={smsMessage}
                  onChange={(e) => setSmsMessage(e.target.value)}
                />
              </div>
            </div>
          )}

          {mode === 'vcard' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="pair">
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-first">{ui.vcardFirstLabel}</label>
                  <input
                    id="qr-vcard-first"
                    type="text"
                    placeholder={ui.vcardFirstPlaceholder}
                    value={vcardFirst}
                    onChange={(e) => setVcardFirst(e.target.value)}
                  />
                </div>
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-last">{ui.vcardLastLabel}</label>
                  <input
                    id="qr-vcard-last"
                    type="text"
                    placeholder={ui.vcardLastPlaceholder}
                    value={vcardLast}
                    onChange={(e) => setVcardLast(e.target.value)}
                  />
                </div>
              </div>
              <div className="pair">
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-org">{ui.vcardOrgLabel}</label>
                  <input
                    id="qr-vcard-org"
                    type="text"
                    placeholder={ui.vcardOrgPlaceholder}
                    value={vcardOrg}
                    onChange={(e) => setVcardOrg(e.target.value)}
                  />
                </div>
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-phone">{ui.vcardPhoneLabel}</label>
                  <input
                    id="qr-vcard-phone"
                    type="tel"
                    dir="ltr"
                    placeholder={ui.vcardPhonePlaceholder}
                    value={vcardPhone}
                    onChange={(e) => setVcardPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="pair">
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-email">{ui.vcardEmailLabel}</label>
                  <input
                    id="qr-vcard-email"
                    type="email"
                    dir="ltr"
                    placeholder={ui.vcardEmailPlaceholder}
                    value={vcardEmail}
                    onChange={(e) => setVcardEmail(e.target.value)}
                  />
                </div>
                <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <label htmlFor="qr-vcard-url">{ui.vcardUrlLabel}</label>
                  <input
                    id="qr-vcard-url"
                    type="url"
                    dir="ltr"
                    placeholder={ui.vcardUrlPlaceholder}
                    value={vcardUrl}
                    onChange={(e) => setVcardUrl(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Validation alert */}
          {errorText && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.65rem 0.75rem',
                borderRadius: '0.5rem',
                border: '1px solid #dc2626',
                background: 'rgba(220, 38, 38, 0.08)',
                color: '#991b1b',
                fontSize: '0.92rem',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{errorText}</span>
            </div>
          )}

          {/* Styling & Error Correction */}
          <div
            className="stack"
            style={{
              gap: '0.7rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--border, rgba(128,128,128,0.22))',
            }}
          >
            <h2
              style={{
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconAdjustments size={18} aria-hidden />
              {ui.styleHeading}
            </h2>

            <div className="pair">
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label htmlFor="qr-module-style">{ui.moduleStyleLabel}</label>
                <select
                  id="qr-module-style"
                  value={moduleStyle}
                  onChange={(e) => setModuleStyle(e.target.value as ModuleStyle)}
                >
                  {MODULE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {getModuleStyleLabel(s, ui)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label htmlFor="qr-eye-style">{ui.eyeStyleLabel}</label>
                <select
                  id="qr-eye-style"
                  value={eyeStyle}
                  onChange={(e) => setEyeStyle(e.target.value as EyeStyle)}
                >
                  {EYE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {getEyeStyleLabel(s, ui)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <label htmlFor="qr-ecc">{ui.eccLabel}</label>
              <select
                id="qr-ecc"
                value={ecc}
                onChange={(e) => setEcc(e.target.value as ErrorCorrectionLevel)}
              >
                {ECC_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {getEccOptionLabel(level, ui)}
                  </option>
                ))}
              </select>
            </div>

            <Range
              label={ui.quietZoneLabel}
              value={quietZone}
              min={MIN_QUIET_ZONE}
              max={MAX_QUIET_ZONE}
              step={1}
              unit={` ${ui.modulesUnit}`}
              onChange={setQuietZone}
            />

            {/* Colors */}
            <div className="pair">
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label
                  htmlFor="qr-fg"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <IconPalette size={14} aria-hidden />
                  {ui.fgColorLabel}
                </label>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <input
                    id="qr-fg"
                    type="color"
                    value={normalizeHexColor(foreground) ?? DEFAULT_FOREGROUND}
                    onChange={(e) => setForeground(e.target.value.toUpperCase())}
                    style={{
                      width: '2.5rem',
                      height: '2.25rem',
                      padding: '0.15rem',
                    }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.fgColorLabel}
                    value={foreground}
                    onChange={(e) => setForeground(e.target.value)}
                    style={{ minWidth: 0, flex: 1 }}
                  />
                </div>
              </div>
              <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <label htmlFor="qr-bg">{ui.bgColorLabel}</label>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <input
                    id="qr-bg"
                    type="color"
                    disabled={transparentBg}
                    value={normalizeHexColor(background) ?? DEFAULT_BACKGROUND}
                    onChange={(e) => setBackground(e.target.value.toUpperCase())}
                    style={{
                      width: '2.5rem',
                      height: '2.25rem',
                      padding: '0.15rem',
                    }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    disabled={transparentBg}
                    aria-label={ui.bgColorLabel}
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    style={{ minWidth: 0, flex: 1 }}
                  />
                </div>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <label
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.5rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                />
                <span>{ui.transparentBgLabel}</span>
              </label>
              <button
                type="button"
                className="plain"
                onClick={() => {
                  setForeground(DEFAULT_FOREGROUND);
                  setBackground(DEFAULT_BACKGROUND);
                  setTransparentBg(false);
                }}
              >
                {ui.resetColors}
              </button>
            </div>

            {/* Contrast meter */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.55rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.5rem',
                border: contrastBorder,
                background:
                  contrast.status === 'inverted' || contrast.status === 'low'
                    ? 'rgba(217, 119, 6, 0.08)'
                    : 'rgba(13, 148, 136, 0.08)',
                fontSize: '0.9rem',
              }}
            >
              {contrast.status === 'inverted' || contrast.status === 'low' ? (
                <IconAlertTriangle
                  size={18}
                  aria-hidden
                  style={{ flexShrink: 0, marginTop: '0.1rem' }}
                />
              ) : (
                <IconContrast
                  size={18}
                  aria-hidden
                  style={{ flexShrink: 0, marginTop: '0.1rem' }}
                />
              )}
              <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.contrastLabel} · {ui.contrastRatioLabel} {formattedRatio}:1
                </strong>
                <span>{contrastMessage}</span>
                {transparentBg && <span className="meta">{ui.transparentHint}</span>}
              </div>
            </div>

            {/* Optional centered logo upload */}
            <div
              className="stack"
              style={{
                gap: '0.45rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border, rgba(128,128,128,0.18))',
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <IconPhoto size={16} aria-hidden />
                {ui.logoLabel}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoChange}
                style={{ display: 'none' }}
              />
              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={16} aria-hidden />
                  {ui.logoUploadBtn}
                </button>
                {logoDataUrl && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setLogoDataUrl(null);
                      setLogoError('');
                    }}
                  >
                    <IconX size={16} aria-hidden />
                    {ui.logoRemoveBtn}
                  </button>
                )}
              </div>
              <span className="meta">{ui.logoHint}</span>
              {logoError && (
                <p role="alert" className="meta" style={{ margin: 0, color: '#b91c1c' }}>
                  {logoError}
                </p>
              )}
              {logoDataUrl && (
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <Range
                    label={ui.logoSizeLabel}
                    value={logoSizePct}
                    min={12}
                    max={26}
                    step={1}
                    unit="%"
                    onChange={setLogoSizePct}
                  />
                  {cutoutInfo && ecc !== 'H' && (
                    <div
                      className="row"
                      style={{
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                        padding: '0.55rem 0.7rem',
                        borderRadius: '0.5rem',
                        border: '1px solid #d97706',
                        background: 'rgba(217, 119, 6, 0.08)',
                        fontSize: '0.88rem',
                      }}
                    >
                      <span style={{ flex: '1 1 12rem' }}>
                        {fillTemplate(ui.logoEccSuggest, {
                          pct: formatPercent(lang, cutoutInfo.occludedRatio),
                        })}
                      </span>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setEcc('H')}
                      >
                        <IconCircleCheck size={15} aria-hidden />
                        {ui.logoSwitchToH}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right panel: Live preview, Telemetry, Capacity bar, Exports */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>

          {matrix ? (
            <>
              <QrPreviewSvg
                matrix={matrix}
                options={renderOptions}
                ariaLabel={fillTemplate(ui.previewAriaLabel, {
                  mode: modeLabel,
                  version: formatNumber(lang, matrix.version),
                  size: formatNumber(lang, matrix.size),
                })}
              />

              {/* Matrix telemetry stats */}
              <div className="pair">
                <div className="stat">
                  <span>{ui.telemetryVersion}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, matrix.version)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.telemetryDimensions}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, matrix.size)}×{formatNumber(lang, matrix.size)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.telemetryEcc}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {matrix.ecc} ({ECC_RECOVERY_PERCENT[matrix.ecc]}%)
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.telemetryMask}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    #{formatNumber(lang, matrix.mask)}
                  </strong>
                  <span className="meta">
                    {fillTemplate(ui.telemetryPenalty, {
                      score: formatNumber(lang, matrix.penalty),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span>{ui.telemetryCapacity}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, matrix.byteLength)} /{' '}
                    {formatNumber(lang, matrix.capacityBytes)} {ui.bytesUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.telemetryCodewords}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fillTemplate(ui.telemetryCodewordsValue, {
                      data: formatNumber(lang, matrix.dataCodewords),
                      ec: formatNumber(lang, matrix.ecCodewords),
                    })}
                  </strong>
                </div>
              </div>

              {/* Capacity utilization bar */}
              <div className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.capacityHeading}
                </span>
                <CapacityBarSvg
                  utilization={matrix.utilization}
                  ariaLabel={fillTemplate(ui.capacityAriaLabel, {
                    bytes: formatNumber(lang, matrix.byteLength),
                    capacity: formatNumber(lang, matrix.capacityBytes),
                    percent: formatPercent(lang, matrix.utilization),
                  })}
                  summaryText={fillTemplate(ui.capacitySummary, {
                    bytes: formatNumber(lang, matrix.byteLength),
                    capacity: formatNumber(lang, matrix.capacityBytes),
                    percent: formatPercent(lang, matrix.utilization),
                    version: formatNumber(lang, matrix.version),
                  })}
                />
              </div>

              {/* Export & Copy controls */}
              <div
                className="stack"
                style={{
                  gap: '0.55rem',
                  paddingTop: '0.65rem',
                  borderTop: '1px solid var(--border, rgba(128,128,128,0.22))',
                }}
              >
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>{ui.exportHeading}</span>
                  <div
                    className="actions"
                    role="group"
                    aria-label={ui.pngSizeLabel}
                    style={{ gap: '0.3rem' }}
                  >
                    {PNG_RESOLUTIONS.map((res) => (
                      <button
                        key={res}
                        type="button"
                        className={pngSize === res ? 'btn primary' : 'btn'}
                        onClick={() => setPngSize(res)}
                      >
                        {formatNumber(lang, res)} {ui.pxUnit}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={handleDownloadSvg}
                  >
                    <IconDownload size={17} aria-hidden />
                    {ui.downloadSvg}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={handleDownloadPng}
                  >
                    <IconDownload size={17} aria-hidden />
                    {fillTemplate(ui.downloadPng, {
                      size: formatNumber(lang, pngSize),
                    })}
                  </button>
                  <Copy text={svgMarkup} common={common}>
                    {ui.copySvg}
                  </Copy>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleCopyPng}
                  >
                    {pngStatus === 'copied' ? (
                      <IconCheck size={17} aria-hidden />
                    ) : (
                      <IconCopy size={17} aria-hidden />
                    )}
                    {pngStatus === 'copied' ? ui.copiedPng : ui.copyPng}
                  </button>
                </div>

                {pngStatus === 'fallback' && (
                  <p className="meta" role="status" style={{ margin: 0 }}>
                    {ui.copyPngFallback}
                  </p>
                )}
                {pngStatus === 'error' && (
                  <p
                    className="meta"
                    role="alert"
                    style={{ margin: 0, color: '#b91c1c' }}
                  >
                    {ui.pngError}
                  </p>
                )}
              </div>

              {/* Encoded static payload readout */}
              {payloadResult.ok && (
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {ui.encodedPayloadLabel}
                  </span>
                  <pre
                    dir="ltr"
                    className="output"
                    style={{
                      margin: 0,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      fontSize: '0.82rem',
                      maxHeight: '8.5rem',
                      overflowY: 'auto',
                    }}
                  >
                    {payloadResult.payload}
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div
              style={{
                padding: '2.5rem 1rem',
                textAlign: 'center',
                borderRadius: '0.75rem',
                border: '1px dashed var(--border, rgba(128,128,128,0.35))',
              }}
            >
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyPreview}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
