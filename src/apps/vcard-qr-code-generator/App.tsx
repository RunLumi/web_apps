import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconAt,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLink,
  IconMapPin,
  IconPalette,
  IconPhone,
  IconRefresh,
  IconSparkles,
  IconWorld,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_QUIET_ZONE,
  ECC_LEVELS,
  ECC_RECOVERY_PERCENT,
  type ErrorCorrectionLevel,
  type QrMatrix,
} from './qr';
import {
  buildContactCardSvg,
  buildQrModulesPath,
  buildStandaloneQrSvg,
  CARD_TEMPLATE_IDS,
  collectCardInfoLines,
  DEFAULT_ACCENT_SWATCHES,
  DEFAULT_CARD_DESIGN,
  DEFAULT_CARD_HEIGHT,
  DEFAULT_CARD_WIDTH,
  DEFAULT_VCARD_INPUT,
  evaluateVCard,
  isValidHexColor,
  normalizeHexColor,
  sanitizeFilenameSegment,
  TEMPLATE_PALETTES,
  VCARD_VERSIONS,
  wrapSvgText,
  type CardTemplateId,
  type ExportTarget,
  type VCardCardDesign,
  type VCardCardLabels,
  type VCardContactInput,
  type VCardValidationErrorCode,
  type VCardVersion,
  type VCardWarningCode,
} from './vcard';

const TEMPLATE_LABEL_KEYS: Record<CardTemplateId, string> = {
  minimal: 'tplMinimal',
  obsidian: 'tplObsidian',
  ocean: 'tplOcean',
  sand: 'tplSand',
  emerald: 'tplEmerald',
};

const ECC_LABEL_KEYS: Record<ErrorCorrectionLevel, string> = {
  L: 'eccL',
  M: 'eccM',
  Q: 'eccQ',
  H: 'eccH',
};

const VERSION_LABEL_KEYS: Record<VCardVersion, string> = {
  '3.0': 'version30',
  '4.0': 'version40',
};

const ERROR_LABEL_KEYS: Record<VCardValidationErrorCode, string> = {
  'empty-name': 'errEmptyName',
  'invalid-email-work': 'errInvalidEmailWork',
  'invalid-email-personal': 'errInvalidEmailPersonal',
  'invalid-url': 'errInvalidUrl',
  'invalid-phone-mobile': 'errInvalidPhoneMobile',
  'invalid-phone-work': 'errInvalidPhoneWork',
  'invalid-phone-home': 'errInvalidPhoneHome',
  'invalid-birthday': 'errInvalidBirthday',
  'payload-too-long': 'errPayloadTooLong',
};

const BLANK_VCARD_INPUT: VCardContactInput = {
  version: '3.0',
  foldLines: true,
  prefix: '',
  firstName: '',
  lastName: '',
  suffix: '',
  displayName: '',
  org: '',
  title: '',
  phoneMobile: '',
  phoneWork: '',
  phoneHome: '',
  emailWork: '',
  emailPersonal: '',
  website: '',
  street: '',
  city: '',
  region: '',
  postalCode: '',
  country: '',
  birthday: '',
  linkedin: '',
  github: '',
  xHandle: '',
  note: '',
  ecc: 'M',
};

function ContactCardPreviewSvg({
  matrix,
  input,
  design,
  labels,
  fullName,
  initials,
}: {
  matrix: QrMatrix;
  input: VCardContactInput;
  design: VCardCardDesign;
  labels: VCardCardLabels;
  fullName: string;
  initials: string;
}): ReactNode {
  const w = DEFAULT_CARD_WIDTH;
  const h = DEFAULT_CARD_HEIGHT;
  const palette = TEMPLATE_PALETTES[design.template];
  const accent = normalizeHexColor(design.accentColor, palette.defaultAccent);
  const titleText = input.title.trim();
  const orgText = input.org.trim();
  const infoLines = collectCardInfoLines(input, design);

  const pad = 34;
  const qrSize = 204;
  const qrX = w - pad - qrSize;
  const qrY = 74;
  const innerQrPad = 10;
  const quietModules = DEFAULT_QUIET_ZONE;
  const totalUnits = matrix.size + quietModules * 2;
  const moduleSize = (qrSize - innerQrPad * 2) / totalUnits;
  const qrOriginX = qrX + innerQrPad + quietModules * moduleSize;
  const qrOriginY = qrY + innerQrPad + quietModules * moduleSize;
  const qrPath = buildQrModulesPath(
    matrix,
    qrOriginX,
    qrOriginY,
    moduleSize,
    design.roundedModules,
  );

  const leftW = qrX - pad - 24;
  const nameLines = wrapSvgText(fullName, 20, 2);
  let cursorY = 128;
  const nameYPositions: number[] = [];
  for (let i = 0; i < nameLines.length; i++) {
    nameYPositions.push(cursorY);
    cursorY += 35;
  }

  const titleLines = design.showCompany && titleText ? wrapSvgText(titleText, 36, 1) : [];
  const titleY = cursorY - 4;
  if (titleLines.length > 0) {
    cursorY += 22;
  }

  const dividerY = Math.max(cursorY + 6, 198);
  const badgeX = pad;
  const badgeY = 40;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={labels.cardAria}
      className="vc-card-svg"
    >
      <rect
        x={1}
        y={1}
        width={w - 2}
        height={h - 2}
        rx={20}
        fill={palette.bg}
        stroke={palette.border}
        strokeWidth={1.5}
      />

      {design.template === 'minimal' && (
        <rect x={0} y={0} width={10} height={h} rx={5} fill={accent} />
      )}

      {design.template === 'obsidian' && (
        <>
          <rect x={1} y={1} width={w - 2} height={7} rx={3} fill={accent} />
          <circle cx={w - 110} cy={36} r={110} fill={accent} fillOpacity={0.06} />
        </>
      )}

      {design.template === 'ocean' && (
        <>
          <rect
            x={qrX - 18}
            y={1}
            width={w - qrX + 17}
            height={h - 2}
            rx={18}
            fill={palette.surface}
          />
          <line
            x1={pad}
            y1={30}
            x2={pad + 56}
            y2={30}
            stroke={accent}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        </>
      )}

      {design.template === 'sand' && (
        <rect
          x={14}
          y={14}
          width={w - 28}
          height={h - 28}
          rx={13}
          fill="none"
          stroke={accent}
          strokeWidth={1.2}
          strokeOpacity={0.45}
        />
      )}

      {design.template === 'emerald' && (
        <>
          <rect x={1} y={1} width={12} height={h - 2} rx={5} fill={accent} />
          <line
            x1={pad}
            y1={h - 30}
            x2={qrX - 24}
            y2={h - 30}
            stroke={accent}
            strokeWidth={1.5}
            strokeOpacity={0.5}
          />
        </>
      )}

      <rect
        x={badgeX}
        y={badgeY}
        width={44}
        height={44}
        rx={11}
        fill={accent}
        fillOpacity={palette.darkSurface ? 0.2 : 0.12}
        stroke={accent}
        strokeOpacity={0.4}
        strokeWidth={1.2}
      />
      <text
        x={badgeX + 22}
        y={badgeY + 28}
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize={16}
        fontWeight={800}
        fill={accent}
      >
        {initials}
      </text>

      {design.showCompany && orgText && (
        <text
          x={badgeX + 56}
          y={badgeY + 27}
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={12}
          fontWeight={700}
          letterSpacing={1.2}
          fill={accent}
        >
          {orgText.toUpperCase().slice(0, 30)}
        </text>
      )}

      {nameLines.map((line, i) => (
        <text
          key={`nm-${i}`}
          x={pad}
          y={nameYPositions[i]}
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={30}
          fontWeight={800}
          fill={palette.text}
        >
          {line}
        </text>
      ))}

      {titleLines.map((line, i) => (
        <text
          key={`tl-${i}`}
          x={pad}
          y={titleY + i * 22}
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={14.5}
          fontWeight={500}
          fill={palette.muted}
        >
          {line}
        </text>
      ))}

      {infoLines.length > 0 && (
        <line
          x1={pad}
          y1={dividerY}
          x2={pad + Math.min(leftW, 330)}
          y2={dividerY}
          stroke={palette.divider}
          strokeWidth={1.2}
        />
      )}

      {infoLines.map((item, idx) => {
        const y = dividerY + 28 + idx * 26;
        const displayVal = item.value.length > 36 ? `${item.value.slice(0, 35)}…` : item.value;
        const isLtrData =
          item.kind === 'phone' || item.kind === 'email' || item.kind === 'website';
        return (
          <g key={`${item.kind}-${idx}`}>
            <circle cx={pad + 5} cy={y - 4.5} r={3.2} fill={accent} />
            <text
              x={pad + 18}
              y={y}
              fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
              fontSize={13}
              fontWeight={500}
              fill={palette.text}
              style={
                isLtrData
                  ? { direction: 'ltr', fontVariantNumeric: 'tabular-nums' }
                  : undefined
              }
            >
              {displayVal}
            </text>
          </g>
        );
      })}

      <rect
        x={qrX}
        y={qrY}
        width={qrSize}
        height={qrSize}
        rx={16}
        fill={palette.qrPanelBg}
        stroke={palette.darkSurface ? '#e2e8f0' : palette.border}
        strokeWidth={1.2}
      />
      <path d={qrPath} fill={palette.qrFg} />

      <text
        x={qrX + qrSize / 2}
        y={qrY + qrSize + 24}
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize={11.5}
        fontWeight={700}
        letterSpacing={0.8}
        fill={palette.muted}
      >
        {labels.scanLabel.toUpperCase().slice(0, 30)}
      </text>

      <text
        x={qrX + qrSize / 2}
        y={qrY + qrSize + 44}
        textAnchor="middle"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        fontSize={10}
        fontWeight={600}
        fill={accent}
        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
      >
        {`vCard ${input.version} · QR V${matrix.version} (${matrix.ecc})`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const idPrefix = useId();

  const [input, setInput] = useState<VCardContactInput>(DEFAULT_VCARD_INPUT);
  const [design, setDesign] = useState<VCardCardDesign>(DEFAULT_CARD_DESIGN);
  const [accentHexInput, setAccentHexInput] = useState<string>(DEFAULT_CARD_DESIGN.accentColor);
  const [exportTarget, setExportTarget] = useState<ExportTarget>('card');
  const [exportingPng, setExportingPng] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [openMoreIdentity, setOpenMoreIdentity] = useState<boolean>(false);
  const [openMorePhones, setOpenMorePhones] = useState<boolean>(false);
  const [openAddress, setOpenAddress] = useState<boolean>(true);
  const [openSocials, setOpenSocials] = useState<boolean>(false);

  useEffect(() => {
    setExportError(null);
  }, [input, design, exportTarget]);

  const socialLabels = useMemo(
    () => ({
      linkedin: ui.socialLinkedIn,
      github: ui.socialGitHub,
      x: ui.socialX,
    }),
    [ui.socialLinkedIn, ui.socialGitHub, ui.socialX],
  );

  const evaluation = useMemo(
    () => evaluateVCard(input, socialLabels),
    [input, socialLabels],
  );

  const cardLabels = useMemo<VCardCardLabels>(
    () => ({
      scanLabel: ui.cardScanLabel,
      phoneLabel: ui.cardPhoneShort,
      emailLabel: ui.cardEmailShort,
      websiteLabel: ui.cardWebShort,
      cardAria: `${ui.cardAriaPrefix} ${evaluation.fullName || ui.firstNamePlaceholder}`,
      socialLinkedIn: ui.socialLinkedIn,
      socialGitHub: ui.socialGitHub,
      socialX: ui.socialX,
    }),
    [ui, evaluation.fullName],
  );

  const cardSvgMarkup = useMemo(() => {
    if (!evaluation.matrix) return '';
    return buildContactCardSvg({
      matrix: evaluation.matrix,
      input,
      design,
      labels: cardLabels,
    });
  }, [evaluation.matrix, input, design, cardLabels]);

  const qrSvgMarkup = useMemo(() => {
    if (!evaluation.matrix) return '';
    return buildStandaloneQrSvg(evaluation.matrix, design, cardLabels.cardAria, 1024);
  }, [evaluation.matrix, design, cardLabels.cardAria]);

  const updateField = <K extends keyof VCardContactInput>(
    key: K,
    value: VCardContactInput[K],
  ) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const handleTemplateSelect = (template: CardTemplateId) => {
    const nextAccent = TEMPLATE_PALETTES[template].defaultAccent;
    setDesign((prev) => ({
      ...prev,
      template,
      accentColor: nextAccent,
    }));
    setAccentHexInput(nextAccent);
  };

  const handleAccentColorChange = (hex: string) => {
    setAccentHexInput(hex);
    if (isValidHexColor(hex)) {
      setDesign((prev) => ({ ...prev, accentColor: hex.trim().toLowerCase() }));
    }
  };

  const handleLoadSample = () => {
    setInput(DEFAULT_VCARD_INPUT);
    setDesign(DEFAULT_CARD_DESIGN);
    setAccentHexInput(DEFAULT_CARD_DESIGN.accentColor);
    setExportError(null);
  };

  const handleClearFields = () => {
    setInput((prev) => ({
      ...BLANK_VCARD_INPUT,
      version: prev.version,
      foldLines: prev.foldLines,
      ecc: prev.ecc,
    }));
    setExportError(null);
  };

  const fileSlug = sanitizeFilenameSegment(evaluation.fullName);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleDownloadVcf = () => {
    if (!evaluation.valid || !evaluation.vcard) return;
    const blob = new Blob([evaluation.vcard], { type: 'text/vcard;charset=utf-8' });
    triggerDownload(blob, `${fileSlug}.vcf`);
  };

  const handleDownloadCardSvg = () => {
    if (!cardSvgMarkup) return;
    const blob = new Blob([cardSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${fileSlug}-card-${design.template}.svg`);
  };

  const handleDownloadQrSvg = () => {
    if (!qrSvgMarkup) return;
    const blob = new Blob([qrSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${fileSlug}-qr.svg`);
  };

  const handleDownloadPng = async () => {
    const targetSvg = exportTarget === 'card' ? cardSvgMarkup : qrSvgMarkup;
    if (!targetSvg || exportingPng) return;
    setExportError(null);
    setExportingPng(true);
    let svgUrl = '';
    try {
      const targetW = exportTarget === 'card' ? DEFAULT_CARD_WIDTH * 2 : 1024;
      const targetH = exportTarget === 'card' ? DEFAULT_CARD_HEIGHT * 2 : 1024;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no-context');

      const blob = new Blob([targetSvg], { type: 'image/svg+xml;charset=utf-8' });
      svgUrl = URL.createObjectURL(blob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve();
        };
        img.onerror = () => reject(new Error('img-load-failed'));
        img.src = svgUrl;
      });

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((res) => resolve(res), 'image/png'),
      );
      if (!pngBlob) throw new Error('png-blob-failed');

      const suffix = exportTarget === 'card' ? `-card-${design.template}` : '-qr';
      triggerDownload(pngBlob, `${fileSlug}${suffix}.png`);
    } catch {
      setExportError(ui.exportPngError);
    } finally {
      if (svgUrl) URL.revokeObjectURL(svgUrl);
      setExportingPng(false);
    }
  };

  const capacityRatio =
    evaluation.maxBytes > 0 ? Math.min(1, evaluation.byteLength / evaluation.maxBytes) : 0;
  const capacityColor =
    evaluation.byteLength > evaluation.maxBytes
      ? '#dc2626'
      : evaluation.matrix && (evaluation.matrix.version >= 12 || evaluation.matrix.utilization >= 0.8)
        ? '#d97706'
        : '#0f766e';

  const warningNodes: ReactNode[] = [];
  const warnings: readonly VCardWarningCode[] = evaluation.warnings;
  for (const code of warnings) {
    if (code === 'dense-payload') {
      warningNodes.push(
        <div key={code} className="vc-alert vc-alert-warn">
          <IconAlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{ui.warnDensePayload}</span>
        </div>,
      );
    } else if (code === 'suggest-lower-ecc' && evaluation.suggestedEcc && evaluation.suggestedVersion) {
      const nextEcc = evaluation.suggestedEcc;
      warningNodes.push(
        <div key={code} className="vc-alert vc-alert-info">
          <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div className="vc-alert-body">
            <span>
              {ui.warnSuggestEccPrefix} {input.ecc} → {nextEcc} {ui.warnSuggestEccMiddle}{' '}
              {evaluation.suggestedVersion} {ui.warnSuggestEccSuffix}
            </span>
            <button
              type="button"
              className="btn vc-inline-btn"
              onClick={() => updateField('ecc', nextEcc)}
            >
              {ui.btnApplyEccPrefix} {nextEcc}
            </button>
          </div>
        </div>,
      );
    } else if (code === 'vcard4-compat') {
      warningNodes.push(
        <div key={code} className="vc-alert vc-alert-info">
          <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{ui.warnVcard4Compat}</span>
        </div>,
      );
    } else if (code === 'no-contact-method') {
      warningNodes.push(
        <div key={code} className="vc-alert vc-alert-info">
          <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{ui.warnNoContact}</span>
        </div>,
      );
    }
  }

  return (
    <div className="vc-root stack" dir={dir}>
      <style>{`
        .vc-root .vc-section {
          display: grid;
          gap: 0.75rem;
        }
        .vc-root .vc-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          flex-wrap: wrap;
        }
        .vc-root .vc-title {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.94rem;
          font-weight: 700;
          margin: 0;
        }
        .vc-root .vc-field {
          display: grid;
          gap: 0.3rem;
          font-size: 0.86rem;
        }
        .vc-root .vc-field > span {
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
        }
        .vc-root .vc-field input,
        .vc-root .vc-field select,
        .vc-root .vc-field textarea {
          width: 100%;
          min-width: 0;
        }
        .vc-root .vc-field textarea {
          min-height: 68px;
          resize: vertical;
        }
        .vc-root .vc-disclosure {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.35rem 0.65rem;
          border-radius: 0.5rem;
          border: 1px dashed color-mix(in srgb, currentColor 22%, transparent);
          background: transparent;
          color: inherit;
          font: inherit;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          width: fit-content;
        }
        .vc-root .vc-disclosure:hover {
          border-color: var(--accent, #0f766e);
        }
        .vc-root .vc-subgrid {
          display: grid;
          gap: 0.65rem;
          padding-top: 0.25rem;
        }
        .vc-root .vc-templates {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
          gap: 0.45rem;
        }
        .vc-root .vc-tpl-btn {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.5rem 0.6rem;
          border-radius: 0.6rem;
          border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
          background: transparent;
          color: inherit;
          font: inherit;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          text-align: start;
        }
        .vc-root .vc-tpl-btn[aria-pressed="true"] {
          border-color: var(--accent, #0f766e);
          background: color-mix(in srgb, var(--accent, #0f766e) 12%, transparent);
        }
        .vc-root .vc-tpl-swatch {
          width: 18px;
          height: 18px;
          border-radius: 4px;
          flex: 0 0 18px;
          border: 1px solid rgba(15, 23, 42, 0.25);
        }
        .vc-root .vc-color-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          align-items: center;
        }
        .vc-root .vc-color-picker {
          width: 40px;
          height: 36px;
          padding: 2px;
          border-radius: 0.45rem;
          cursor: pointer;
        }
        .vc-root .vc-hex-input {
          width: 7.2rem;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .vc-root .vc-swatches {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
          align-items: center;
        }
        .vc-root .vc-swatch {
          width: 24px;
          height: 24px;
          border-radius: 999px;
          border: 2px solid transparent;
          cursor: pointer;
          padding: 0;
        }
        .vc-root .vc-swatch[aria-pressed="true"] {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .vc-root .vc-seg {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }
        .vc-root .vc-seg button {
          flex: 1 1 auto;
          min-width: max-content;
          font-size: 0.82rem;
        }
        .vc-root .vc-seg button[aria-pressed="true"] {
          background: var(--accent, #0f766e);
          color: #ffffff;
          border-color: var(--accent, #0f766e);
        }
        .vc-root .vc-checks-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
          gap: 0.45rem;
        }
        .vc-root .vc-check {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.84rem;
          cursor: pointer;
        }
        .vc-root .vc-check input[type="checkbox"] {
          width: 1rem;
          height: 1rem;
          flex: 0 0 auto;
        }
        .vc-root .vc-meter {
          display: grid;
          gap: 0.35rem;
        }
        .vc-root .vc-meter-track {
          height: 8px;
          border-radius: 999px;
          background: color-mix(in srgb, currentColor 12%, transparent);
          overflow: hidden;
        }
        .vc-root .vc-meter-bar {
          height: 100%;
          border-radius: 999px;
          transition: width 180ms ease, background 180ms ease;
        }
        .vc-root .vc-alert {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
          padding: 0.6rem 0.75rem;
          border-radius: 0.6rem;
          font-size: 0.83rem;
          line-height: 1.45;
        }
        .vc-root .vc-alert-body {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
          justify-content: space-between;
          flex: 1 1 auto;
        }
        .vc-root .vc-inline-btn {
          padding: 0.28rem 0.65rem;
          font-size: 0.78rem;
          min-height: 0;
        }
        .vc-root .vc-alert-error {
          background: color-mix(in srgb, #dc2626 11%, transparent);
          border: 1px solid color-mix(in srgb, #dc2626 35%, transparent);
        }
        .vc-root .vc-alert-warn {
          background: color-mix(in srgb, #d97706 11%, transparent);
          border: 1px solid color-mix(in srgb, #d97706 34%, transparent);
        }
        .vc-root .vc-alert-info {
          background: color-mix(in srgb, #0284c7 10%, transparent);
          border: 1px solid color-mix(in srgb, #0284c7 26%, transparent);
        }
        .vc-root .vc-preview-stage {
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 1.15rem;
          border-radius: 0.9rem;
          background: repeating-conic-gradient(
            color-mix(in srgb, currentColor 5%, transparent) 0% 25%,
            transparent 0% 50%
          ) 50% / 18px 18px;
          border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
          min-height: 240px;
          overflow: hidden;
        }
        .vc-root .vc-card-svg {
          display: block;
          width: 100%;
          max-width: 580px;
          height: auto;
          border-radius: 16px;
          box-shadow: 0 18px 36px rgba(15, 23, 42, 0.16);
        }
        .vc-root .vc-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
          gap: 0.5rem;
        }
        .vc-root .vc-payload-box {
          margin: 0;
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 0.78rem;
        }
        .vc-root .vc-privacy {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.8rem;
          opacity: 0.82;
        }
        .vc-root .vc-export-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
        }
      `}</style>

      <div className="split">
        {/* Controls Column */}
        <div className="stack">
          {/* Identity & Role */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-id`}>
            <div className="vc-section-head">
              <h2 id={`${idPrefix}-id`} className="vc-title">
                <IconLink size={18} aria-hidden="true" />
                <span>{ui.sectionIdentity}</span>
              </h2>
              <div className="actions">
                <button type="button" className="btn vc-inline-btn" onClick={handleLoadSample}>
                  <IconRefresh size={14} aria-hidden="true" />
                  {ui.btnResetSample}
                </button>
                <button type="button" className="btn vc-inline-btn" onClick={handleClearFields}>
                  {ui.btnClearFields}
                </button>
              </div>
            </div>

            <div className="pair">
              <label className="vc-field">
                <span>{ui.firstNameLabel}</span>
                <input
                  type="text"
                  value={input.firstName}
                  placeholder={ui.firstNamePlaceholder}
                  autoComplete="given-name"
                  onChange={(e) => updateField('firstName', e.target.value)}
                />
              </label>
              <label className="vc-field">
                <span>{ui.lastNameLabel}</span>
                <input
                  type="text"
                  value={input.lastName}
                  placeholder={ui.lastNamePlaceholder}
                  autoComplete="family-name"
                  onChange={(e) => updateField('lastName', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label className="vc-field">
                <span>{ui.orgLabel}</span>
                <input
                  type="text"
                  value={input.org}
                  placeholder={ui.orgPlaceholder}
                  autoComplete="organization"
                  onChange={(e) => updateField('org', e.target.value)}
                />
              </label>
              <label className="vc-field">
                <span>{ui.titleLabel}</span>
                <input
                  type="text"
                  value={input.title}
                  placeholder={ui.titlePlaceholder}
                  autoComplete="organization-title"
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </label>
            </div>

            <button
              type="button"
              className="vc-disclosure"
              aria-expanded={openMoreIdentity}
              onClick={() => setOpenMoreIdentity((v) => !v)}
            >
              {openMoreIdentity ? (
                <IconEyeOff size={14} aria-hidden="true" />
              ) : (
                <IconEye size={14} aria-hidden="true" />
              )}
              <span>
                {ui.toggleMoreIdentity} ({openMoreIdentity ? ui.hideDetails : ui.showDetails})
              </span>
            </button>

            {openMoreIdentity && (
              <div className="vc-subgrid">
                <div className="pair">
                  <label className="vc-field">
                    <span>{ui.prefixLabel}</span>
                    <input
                      type="text"
                      value={input.prefix}
                      placeholder={ui.prefixPlaceholder}
                      onChange={(e) => updateField('prefix', e.target.value)}
                    />
                  </label>
                  <label className="vc-field">
                    <span>{ui.suffixLabel}</span>
                    <input
                      type="text"
                      value={input.suffix}
                      placeholder={ui.suffixPlaceholder}
                      onChange={(e) => updateField('suffix', e.target.value)}
                    />
                  </label>
                </div>
                <label className="vc-field">
                  <span>{ui.displayNameLabel}</span>
                  <input
                    type="text"
                    value={input.displayName}
                    placeholder={ui.displayNamePlaceholder}
                    onChange={(e) => updateField('displayName', e.target.value)}
                  />
                </label>
              </div>
            )}
          </section>

          {/* Phone, Email & Website */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-contact`}>
            <h2 id={`${idPrefix}-contact`} className="vc-title">
              <IconPhone size={18} aria-hidden="true" />
              <span>{ui.sectionContact}</span>
            </h2>

            <div className="pair">
              <label className="vc-field">
                <span>
                  <IconPhone size={14} aria-hidden="true" />
                  {ui.phoneMobileLabel}
                </span>
                <input
                  type="tel"
                  dir="ltr"
                  value={input.phoneMobile}
                  placeholder={ui.phoneMobilePlaceholder}
                  onChange={(e) => updateField('phoneMobile', e.target.value)}
                />
              </label>
              <label className="vc-field">
                <span>
                  <IconAt size={14} aria-hidden="true" />
                  {ui.emailWorkLabel}
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={input.emailWork}
                  placeholder={ui.emailWorkPlaceholder}
                  onChange={(e) => updateField('emailWork', e.target.value)}
                />
              </label>
            </div>

            <label className="vc-field">
              <span>
                <IconWorld size={14} aria-hidden="true" />
                {ui.websiteLabel}
              </span>
              <input
                type="url"
                dir="ltr"
                value={input.website}
                placeholder={ui.websitePlaceholder}
                onChange={(e) => updateField('website', e.target.value)}
              />
            </label>

            <button
              type="button"
              className="vc-disclosure"
              aria-expanded={openMorePhones}
              onClick={() => setOpenMorePhones((v) => !v)}
            >
              {openMorePhones ? (
                <IconEyeOff size={14} aria-hidden="true" />
              ) : (
                <IconEye size={14} aria-hidden="true" />
              )}
              <span>
                {ui.toggleMorePhones} ({openMorePhones ? ui.hideDetails : ui.showDetails})
              </span>
            </button>

            {openMorePhones && (
              <div className="vc-subgrid">
                <div className="pair">
                  <label className="vc-field">
                    <span>{ui.phoneWorkLabel}</span>
                    <input
                      type="tel"
                      dir="ltr"
                      value={input.phoneWork}
                      placeholder={ui.phoneWorkPlaceholder}
                      onChange={(e) => updateField('phoneWork', e.target.value)}
                    />
                  </label>
                  <label className="vc-field">
                    <span>{ui.phoneHomeLabel}</span>
                    <input
                      type="tel"
                      dir="ltr"
                      value={input.phoneHome}
                      placeholder={ui.phoneHomePlaceholder}
                      onChange={(e) => updateField('phoneHome', e.target.value)}
                    />
                  </label>
                </div>
                <label className="vc-field">
                  <span>{ui.emailPersonalLabel}</span>
                  <input
                    type="email"
                    dir="ltr"
                    value={input.emailPersonal}
                    placeholder={ui.emailPersonalPlaceholder}
                    onChange={(e) => updateField('emailPersonal', e.target.value)}
                  />
                </label>
              </div>
            )}
          </section>

          {/* Address, Birthday & Socials */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-extra`}>
            <h2 id={`${idPrefix}-extra`} className="vc-title">
              <IconMapPin size={18} aria-hidden="true" />
              <span>{ui.sectionAddress}</span>
            </h2>

            <button
              type="button"
              className="vc-disclosure"
              aria-expanded={openAddress}
              onClick={() => setOpenAddress((v) => !v)}
            >
              {openAddress ? (
                <IconEyeOff size={14} aria-hidden="true" />
              ) : (
                <IconEye size={14} aria-hidden="true" />
              )}
              <span>
                {ui.toggleAddress} ({openAddress ? ui.hideDetails : ui.showDetails})
              </span>
            </button>

            {openAddress && (
              <div className="vc-subgrid">
                <label className="vc-field">
                  <span>{ui.streetLabel}</span>
                  <input
                    type="text"
                    value={input.street}
                    placeholder={ui.streetPlaceholder}
                    onChange={(e) => updateField('street', e.target.value)}
                  />
                </label>
                <div className="pair">
                  <label className="vc-field">
                    <span>{ui.cityLabel}</span>
                    <input
                      type="text"
                      value={input.city}
                      placeholder={ui.cityPlaceholder}
                      onChange={(e) => updateField('city', e.target.value)}
                    />
                  </label>
                  <label className="vc-field">
                    <span>{ui.regionLabel}</span>
                    <input
                      type="text"
                      value={input.region}
                      placeholder={ui.regionPlaceholder}
                      onChange={(e) => updateField('region', e.target.value)}
                    />
                  </label>
                </div>
                <div className="pair">
                  <label className="vc-field">
                    <span>{ui.postalLabel}</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={input.postalCode}
                      placeholder={ui.postalPlaceholder}
                      onChange={(e) => updateField('postalCode', e.target.value)}
                    />
                  </label>
                  <label className="vc-field">
                    <span>{ui.countryLabel}</span>
                    <input
                      type="text"
                      value={input.country}
                      placeholder={ui.countryPlaceholder}
                      onChange={(e) => updateField('country', e.target.value)}
                    />
                  </label>
                </div>
                <label className="vc-field">
                  <span>{ui.birthdayLabel}</span>
                  <input
                    type="date"
                    dir="ltr"
                    value={input.birthday}
                    onChange={(e) => updateField('birthday', e.target.value)}
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              className="vc-disclosure"
              aria-expanded={openSocials}
              onClick={() => setOpenSocials((v) => !v)}
            >
              {openSocials ? (
                <IconEyeOff size={14} aria-hidden="true" />
              ) : (
                <IconEye size={14} aria-hidden="true" />
              )}
              <span>
                {ui.toggleSocials} ({openSocials ? ui.hideDetails : ui.showDetails})
              </span>
            </button>

            {openSocials && (
              <div className="vc-subgrid">
                <label className="vc-field">
                  <span>{ui.linkedinLabel}</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={input.linkedin}
                    placeholder={ui.linkedinPlaceholder}
                    onChange={(e) => updateField('linkedin', e.target.value)}
                  />
                </label>
                <div className="pair">
                  <label className="vc-field">
                    <span>{ui.githubLabel}</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={input.github}
                      placeholder={ui.githubPlaceholder}
                      onChange={(e) => updateField('github', e.target.value)}
                    />
                  </label>
                  <label className="vc-field">
                    <span>{ui.xLabel}</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={input.xHandle}
                      placeholder={ui.xPlaceholder}
                      onChange={(e) => updateField('xHandle', e.target.value)}
                    />
                  </label>
                </div>
                <label className="vc-field">
                  <span>{ui.noteLabel}</span>
                  <textarea
                    value={input.note}
                    maxLength={220}
                    placeholder={ui.notePlaceholder}
                    onChange={(e) => updateField('note', e.target.value)}
                  />
                </label>
              </div>
            )}
          </section>

          {/* vCard Standard & QR Capacity */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-format`}>
            <h2 id={`${idPrefix}-format`} className="vc-title">
              <IconAdjustments size={18} aria-hidden="true" />
              <span>{ui.sectionFormat}</span>
            </h2>

            <div className="vc-field">
              <span>{ui.versionLabel}</span>
              <select
                value={input.version}
                onChange={(e) => updateField('version', e.target.value as VCardVersion)}
              >
                {VCARD_VERSIONS.map((ver) => (
                  <option key={ver} value={ver}>
                    {ui[VERSION_LABEL_KEYS[ver]]}
                  </option>
                ))}
              </select>
            </div>

            <label className="vc-check">
              <input
                type="checkbox"
                checked={input.foldLines}
                onChange={(e) => updateField('foldLines', e.target.checked)}
              />
              <span>{ui.foldLinesLabel}</span>
            </label>

            <div className="vc-field">
              <span>{ui.eccLabel}</span>
              <div className="vc-seg" role="group" aria-label={ui.eccLabel}>
                {ECC_LEVELS.map((ecc) => (
                  <button
                    key={ecc}
                    type="button"
                    className="btn"
                    aria-pressed={input.ecc === ecc}
                    onClick={() => updateField('ecc', ecc)}
                  >
                    {ui[ECC_LABEL_KEYS[ecc]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="vc-meter">
              <div className="row meta">
                <span>
                  {evaluation.byteLength > evaluation.maxBytes
                    ? ui.capacityOverLabel
                    : ui.capacityLabel}
                </span>
                <strong style={{ color: capacityColor, fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, evaluation.byteLength)} /{' '}
                  {formatNumber(lang, evaluation.maxBytes)} {ui.bytesUnit}
                </strong>
              </div>
              <div className="vc-meter-track" aria-hidden="true">
                <div
                  className="vc-meter-bar"
                  style={{
                    width: `${Math.round(capacityRatio * 100)}%`,
                    background: capacityColor,
                  }}
                />
              </div>
            </div>

            {evaluation.errors.map((code) => (
              <div key={code} className="vc-alert vc-alert-error" role="alert">
                <IconAlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui[ERROR_LABEL_KEYS[code]]}</span>
              </div>
            ))}

            {warningNodes}

            <div className="vc-privacy">
              <IconSparkles size={15} aria-hidden="true" />
              <span>{ui.privacyNote}</span>
            </div>
          </section>
        </div>

        {/* Preview, Design & Export Column */}
        <div className="stack">
          {/* Live Card Preview */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-preview`}>
            <div className="vc-section-head">
              <h2 id={`${idPrefix}-preview`} className="vc-title">
                <span>{ui.sectionPreview}</span>
              </h2>
              <span className="meta">
                {input.foldLines ? ui.foldedNoteOn : ui.foldedNoteOff}
              </span>
            </div>

            <div className="vc-preview-stage">
              {evaluation.matrix ? (
                <ContactCardPreviewSvg
                  matrix={evaluation.matrix}
                  input={input}
                  design={design}
                  labels={cardLabels}
                  fullName={evaluation.fullName}
                  initials={evaluation.initials}
                />
              ) : (
                <div className="stack" style={{ textAlign: 'center', maxWidth: 340 }}>
                  <strong>{ui.previewEmptyTitle}</strong>
                  <p className="meta">{ui.previewEmptyBody}</p>
                </div>
              )}
            </div>

            {exportError && (
              <div className="vc-alert vc-alert-error" role="alert">
                <IconAlertTriangle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{exportError}</span>
              </div>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!evaluation.valid}
                onClick={handleDownloadVcf}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.btnDownloadVcf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!evaluation.valid}
                onClick={handleDownloadCardSvg}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.btnDownloadCardSvg}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!evaluation.valid}
                onClick={handleDownloadQrSvg}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.btnDownloadQrSvg}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!evaluation.valid || exportingPng}
                onClick={handleDownloadPng}
              >
                <IconDownload size={18} aria-hidden="true" />
                {exportingPng ? ui.exportingLabel : ui.btnDownloadCardPng}
              </button>
              <Copy text={evaluation.valid ? evaluation.vcard : ''} common={common}>
                {ui.btnCopyVcard}
              </Copy>
            </div>

            <div className="vc-export-row">
              <span className="meta">{ui.exportTargetLabel}</span>
              <div className="vc-seg" role="group" aria-label={ui.exportTargetLabel}>
                <button
                  type="button"
                  className="btn vc-inline-btn"
                  aria-pressed={exportTarget === 'card'}
                  onClick={() => setExportTarget('card')}
                >
                  {ui.targetCard}
                </button>
                <button
                  type="button"
                  className="btn vc-inline-btn"
                  aria-pressed={exportTarget === 'qr'}
                  onClick={() => setExportTarget('qr')}
                >
                  {ui.targetQr}
                </button>
              </div>
            </div>
          </section>

          {/* Card Design Studio */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-design`}>
            <h2 id={`${idPrefix}-design`} className="vc-title">
              <IconPalette size={18} aria-hidden="true" />
              <span>{ui.sectionDesign}</span>
            </h2>

            <div className="vc-field">
              <span>{ui.templateLabel}</span>
              <div className="vc-templates" role="group" aria-label={ui.templateLabel}>
                {CARD_TEMPLATE_IDS.map((tpl) => {
                  const palette = TEMPLATE_PALETTES[tpl];
                  const active = design.template === tpl;
                  return (
                    <button
                      key={tpl}
                      type="button"
                      className="vc-tpl-btn"
                      aria-pressed={active}
                      onClick={() => handleTemplateSelect(tpl)}
                    >
                      <span
                        className="vc-tpl-swatch"
                        style={{
                          background: `linear-gradient(135deg, ${palette.bg} 50%, ${palette.defaultAccent} 50%)`,
                        }}
                        aria-hidden="true"
                      />
                      <span>{ui[TEMPLATE_LABEL_KEYS[tpl]]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <div className="vc-field">
                <span>{ui.accentLabel}</span>
                <div className="vc-color-row">
                  <input
                    type="color"
                    className="vc-color-picker"
                    aria-label={ui.accentLabel}
                    value={design.accentColor}
                    onChange={(e) => handleAccentColorChange(e.target.value)}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    className="vc-hex-input"
                    aria-label={ui.accentHexAria}
                    value={accentHexInput}
                    maxLength={7}
                    onChange={(e) => handleAccentColorChange(e.target.value)}
                  />
                  <div className="vc-swatches" role="group" aria-label={ui.accentSwatchesLabel}>
                    {DEFAULT_ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        className="vc-swatch"
                        aria-label={swatch}
                        aria-pressed={design.accentColor.toLowerCase() === swatch}
                        style={{ background: swatch }}
                        onClick={() => handleAccentColorChange(swatch)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="vc-field">
                <span>{ui.moduleShapeLabel}</span>
                <div className="vc-seg" role="group" aria-label={ui.moduleShapeLabel}>
                  <button
                    type="button"
                    className="btn"
                    aria-pressed={design.roundedModules}
                    onClick={() => setDesign((prev) => ({ ...prev, roundedModules: true }))}
                  >
                    {ui.shapeRounded}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    aria-pressed={!design.roundedModules}
                    onClick={() => setDesign((prev) => ({ ...prev, roundedModules: false }))}
                  >
                    {ui.shapeSquare}
                  </button>
                </div>
              </div>
            </div>

            <div className="vc-field">
              <span>{ui.cardFieldsLabel}</span>
              <div className="vc-checks-grid">
                <label className="vc-check">
                  <input
                    type="checkbox"
                    checked={design.showCompany}
                    onChange={(e) =>
                      setDesign((prev) => ({ ...prev, showCompany: e.target.checked }))
                    }
                  />
                  <span>{ui.toggleCompany}</span>
                </label>
                <label className="vc-check">
                  <input
                    type="checkbox"
                    checked={design.showPhone}
                    onChange={(e) =>
                      setDesign((prev) => ({ ...prev, showPhone: e.target.checked }))
                    }
                  />
                  <span>{ui.togglePhone}</span>
                </label>
                <label className="vc-check">
                  <input
                    type="checkbox"
                    checked={design.showEmail}
                    onChange={(e) =>
                      setDesign((prev) => ({ ...prev, showEmail: e.target.checked }))
                    }
                  />
                  <span>{ui.toggleEmail}</span>
                </label>
                <label className="vc-check">
                  <input
                    type="checkbox"
                    checked={design.showWebsite}
                    onChange={(e) =>
                      setDesign((prev) => ({ ...prev, showWebsite: e.target.checked }))
                    }
                  />
                  <span>{ui.toggleWebsite}</span>
                </label>
                <label className="vc-check">
                  <input
                    type="checkbox"
                    checked={design.showLocation}
                    onChange={(e) =>
                      setDesign((prev) => ({ ...prev, showLocation: e.target.checked }))
                    }
                  />
                  <span>{ui.toggleLocation}</span>
                </label>
              </div>
            </div>
          </section>

          {/* Raw vCard & Matrix Inspector */}
          <section className="panel vc-section" aria-labelledby={`${idPrefix}-raw`}>
            <div className="vc-section-head">
              <h2 id={`${idPrefix}-raw`} className="vc-title">
                <span>{ui.sectionPayload}</span>
              </h2>
              <button type="button" className="btn vc-inline-btn" onClick={handleLoadSample}>
                <IconRefresh size={14} aria-hidden="true" />
                {common.reset}
              </button>
            </div>

            <div className="vc-field">
              <span className="meta">{ui.rawPayloadHint}</span>
              <pre className="output vc-payload-box" dir="ltr">
                {evaluation.vcard || '—'}
              </pre>
            </div>

            {evaluation.matrix && (
              <div className="vc-stats-grid">
                <div className="stat">
                  <span className="meta">{ui.statVersion}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    V{evaluation.matrix.version}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statModules}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {evaluation.matrix.size}×{evaluation.matrix.size}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statBytes}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, evaluation.byteLength)}/{formatNumber(lang, evaluation.matrix.capacityBytes)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statMask}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    #{evaluation.matrix.mask}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statEcc}</span>
                  <strong>
                    {input.ecc} · {formatPercent(lang, ECC_RECOVERY_PERCENT[input.ecc] / 100)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statStandard}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    vCard {input.version}
                  </strong>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
