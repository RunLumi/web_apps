import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLayoutGrid,
  IconLock,
  IconLockOpen,
  IconPalette,
  IconPrinter,
  IconRefresh,
  IconScissors,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import { ECC_RECOVERY_PERCENT, type QrMatrix } from './qr';
import {
  buildQrModulesPath,
  buildSheetSvg,
  CARD_ECC_LEVELS,
  CARD_TEMPLATE_IDS,
  DEFAULT_ACCENT_SWATCHES,
  DEFAULT_CARD_HEIGHT,
  DEFAULT_CARD_WIDTH,
  DEFAULT_TENT_WIDTH,
  DEFAULT_WIFI_INPUT,
  evaluateWifiCard,
  getCardHeaderSpacing,
  getLayoutCount,
  isValidHexColor,
  normalizeHexColor,
  PRINT_LAYOUT_IDS,
  sanitizeFilenameSegment,
  TEMPLATE_PALETTES,
  WIFI_AUTH_TYPES,
  wrapSvgText,
  type CardEccLevel,
  type CardLabels,
  type CardTemplateId,
  type PasswordStrengthLevel,
  type PrintLayoutId,
  type WifiAuth,
  type WifiCardDesign,
  type WifiNetworkInput,
  type WifiValidationErrorCode,
  type WifiWarningCode,
} from './wifiCard';

const TEMPLATE_LABEL_KEYS: Record<CardTemplateId, string> = {
  minimal: 'tplMinimal',
  cafe: 'tplCafe',
  hotel: 'tplHotel',
  dark: 'tplDark',
  tent: 'tplTent',
};

const LAYOUT_LABEL_KEYS: Record<PrintLayoutId, string> = {
  single: 'layoutSingle',
  half: 'layoutHalf',
  quad: 'layoutQuad',
};

const AUTH_LABEL_KEYS: Record<WifiAuth, string> = {
  WPA: 'authWpa',
  WEP: 'authWep',
  nopass: 'authNopass',
};

const ECC_LABEL_KEYS: Record<CardEccLevel, string> = {
  M: 'eccM',
  Q: 'eccQ',
  H: 'eccH',
};

const STRENGTH_LABEL_KEYS: Record<PasswordStrengthLevel, string> = {
  open: 'strengthOpen',
  weak: 'strengthWeak',
  fair: 'strengthFair',
  good: 'strengthGood',
  strong: 'strengthStrong',
};

const STRENGTH_COLORS: Record<PasswordStrengthLevel, string> = {
  open: '#64748b',
  weak: '#dc2626',
  fair: '#d97706',
  good: '#0284c7',
  strong: '#059669',
};

const ERROR_LABEL_KEYS: Record<WifiValidationErrorCode, string> = {
  'empty-ssid': 'errEmptySsid',
  'empty-password': 'errEmptyPassword',
  'payload-too-long': 'errPayloadTooLong',
};

const WARNING_LABEL_KEYS: Record<WifiWarningCode, string> = {
  'ssid-over-32-bytes': 'warnSsidLong',
  'wpa-too-short': 'warnWpaShort',
  'wpa-too-long': 'warnWpaLong',
  'wep-invalid-length': 'warnWepLength',
  'open-network-warning': 'warnOpen',
  'hidden-network-note': 'warnHidden',
};

type CardFaceProps = {
  x: number;
  y: number;
  w: number;
  h: number;
  matrix: QrMatrix;
  input: WifiNetworkInput;
  design: WifiCardDesign;
  labels: CardLabels;
  compact?: boolean;
};

function CardFaceSvg({
  x,
  y,
  w,
  h,
  matrix,
  input,
  design,
  labels,
  compact = false,
}: CardFaceProps): ReactNode {
  const palette = TEMPLATE_PALETTES[design.template];
  const accent = normalizeHexColor(design.accentColor, palette.defaultAccent);
  const pad = compact ? 18 : 28;
  const innerW = w - pad * 2;
  const cx = x + w / 2;

  let cursorY = y + (compact ? 30 : 48);
  const iconBadgeR = compact ? 16 : 22;
  const iconCenterY = cursorY + iconBadgeR - 4;
  cursorY += iconBadgeR * 2 + (compact ? 8 : 14);

  const headerSpacing = getCardHeaderSpacing(compact);
  const venueText = design.venue.trim();
  const venueY = cursorY;
  if (venueText) {
    cursorY += headerSpacing.venueToHeading;
  }

  const headingLines = wrapSvgText(design.heading, compact ? 22 : 24, 2);
  const headingStartY = cursorY;
  cursorY +=
    headingLines.length > 0
      ? (headingLines.length - 1) * headerSpacing.headingLineStep + headerSpacing.headingToQr
      : headerSpacing.emptyHeadingToQr;

  const showSsidRow = design.showSsid;
  const showPwdRow = design.showPassword;
  const credentialRows = (showSsidRow ? 1 : 0) + (showPwdRow ? 1 : 0);
  const rowH = compact ? 38 : 48;
  const credentialH = credentialRows > 0 ? credentialRows * rowH + (compact ? 12 : 16) : 0;
  const footerLines = wrapSvgText(design.footer, compact ? 36 : 42, 2);
  const footerH =
    footerLines.length > 0 ? footerLines.length * (compact ? 14 : 18) + (compact ? 14 : 20) : 12;
  const bottomReserve = credentialH + footerH + (compact ? 14 : 22);
  const availQrH = Math.max(96, y + h - bottomReserve - cursorY);
  const qrBoxSize = Math.min(innerW - (compact ? 24 : 44), availQrH, compact ? 184 : 268);

  const qrBoxX = cx - qrBoxSize / 2;
  const qrBoxY = cursorY;
  const quietModules = 4;
  const totalUnits = matrix.size + quietModules * 2;
  const innerQrPad = compact ? 8 : 12;
  const drawSize = qrBoxSize - innerQrPad * 2;
  const moduleSize = drawSize / totalUnits;
  const qrOriginX = qrBoxX + innerQrPad + quietModules * moduleSize;
  const qrOriginY = qrBoxY + innerQrPad + quietModules * moduleSize;

  const qrPath = buildQrModulesPath(matrix, qrOriginX, qrOriginY, moduleSize, design.roundedModules);

  const credY = qrBoxY + qrBoxSize + (compact ? 12 : 18);
  const panelH = credentialRows * rowH;
  const footerStartY = credY + (credentialRows > 0 ? panelH + (compact ? 12 : 16) : 0) + (compact ? 6 : 8);

  const displaySsid = input.ssid.length > 28 ? input.ssid.slice(0, 27) + '…' : input.ssid;
  const pwdDisplay =
    input.auth === 'nopass'
      ? labels.openLabel
      : input.password.length > 28
        ? input.password.slice(0, 27) + '…'
        : input.password;

  const iconScale = compact ? 0.78 : 1;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={compact ? 10 : 16}
        fill={palette.bg}
        stroke={palette.border}
        strokeWidth={1.2}
      />

      {design.template === 'hotel' && (
        <>
          <rect
            x={x + 12}
            y={y + 12}
            width={w - 24}
            height={h - 24}
            rx={10}
            fill="none"
            stroke={accent}
            strokeWidth={1.2}
            strokeOpacity={0.7}
          />
          <line x1={cx - 42} y1={y + 24} x2={cx + 42} y2={y + 24} stroke={accent} strokeWidth={1.5} />
        </>
      )}

      {design.template === 'cafe' && (
        <>
          <rect x={x} y={y} width={w} height={10} rx={4} fill={accent} />
          <rect
            x={x + 12}
            y={y + 18}
            width={w - 24}
            height={h - 30}
            rx={12}
            fill="none"
            stroke={palette.divider}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        </>
      )}

      {design.template === 'minimal' && (
        <line
          x1={x + pad}
          y1={y + (compact ? 14 : 20)}
          x2={x + w - pad}
          y2={y + (compact ? 14 : 20)}
          stroke={accent}
          strokeWidth={3}
        />
      )}

      {design.template === 'dark' && (
        <rect x={x + 1} y={y + 1} width={w - 2} height={6} rx={3} fill={accent} />
      )}

      {design.template === 'tent' && (
        <rect
          x={x + 14}
          y={y + 14}
          width={w - 28}
          height={h - 28}
          rx={8}
          fill="none"
          stroke={accent}
          strokeWidth={1}
          strokeOpacity={0.35}
        />
      )}

      <circle
        cx={cx}
        cy={iconCenterY}
        r={iconBadgeR}
        fill={accent}
        fillOpacity={palette.darkSurface ? 0.2 : 0.1}
        stroke={accent}
        strokeOpacity={0.3}
        strokeWidth={1}
      />

      <g
        transform={`translate(${cx},${iconCenterY - 2}) scale(${iconScale})`}
        fill="none"
        stroke={accent}
        strokeWidth={2.4}
        strokeLinecap="round"
      >
        <path d="M-15 -6 A22 22 0 0 1 15 -6" />
        <path d="M-10 -0.5 A14.5 14.5 0 0 1 10 -0.5" />
        <path d="M-5 5 A7 7 0 0 1 5 5" />
        <circle cx={0} cy={10.5} r={2} fill={accent} stroke="none" />
      </g>

      {venueText && (
        <text
          x={cx}
          y={venueY}
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={compact ? 10 : 12}
          fontWeight={700}
          letterSpacing={1.8}
          fill={accent}
        >
          {venueText.toUpperCase().slice(0, 38)}
        </text>
      )}

      {headingLines.map((line, i) => (
        <text
          key={`h-${i}`}
          x={cx}
          y={headingStartY + i * headerSpacing.headingLineStep}
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={compact ? 20 : 28}
          fontWeight={800}
          fill={palette.text}
        >
          {line}
        </text>
      ))}

      <rect
        x={qrBoxX}
        y={qrBoxY}
        width={qrBoxSize}
        height={qrBoxSize}
        rx={compact ? 10 : 14}
        fill={palette.qrPanelBg}
        stroke={palette.darkSurface ? '#e2e8f0' : palette.border}
        strokeWidth={1}
      />
      <path d={qrPath} fill={palette.qrFg} />

      {credentialRows > 0 && (
        <g>
          <rect
            x={x + pad}
            y={credY}
            width={innerW}
            height={panelH}
            rx={compact ? 8 : 10}
            fill={palette.pillBg}
            stroke={palette.pillBorder}
            strokeWidth={1}
          />

          {showSsidRow && (
            <g>
              <text
                x={x + pad + 14}
                y={credY + (compact ? 15 : 18)}
                fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                fontSize={compact ? 9 : 10}
                fontWeight={700}
                letterSpacing={0.8}
                fill={palette.muted}
              >
                {labels.networkLabel.toUpperCase()}
              </text>
              {input.hidden && (
                <text
                  x={x + pad + innerW - 14}
                  y={credY + (compact ? 15 : 18)}
                  textAnchor="end"
                  fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                  fontSize={compact ? 8.5 : 9.5}
                  fontWeight={700}
                  fill={accent}
                >
                  {labels.hiddenBadge}
                </text>
              )}
              <text
                x={x + pad + 14}
                y={credY + (compact ? 30 : 37)}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                fontSize={compact ? 12 : 14.5}
                fontWeight={700}
                fill={palette.text}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {displaySsid}
              </text>
            </g>
          )}

          {showSsidRow && showPwdRow && (
            <line
              x1={x + pad + 12}
              y1={credY + rowH}
              x2={x + pad + innerW - 12}
              y2={credY + rowH}
              stroke={palette.divider}
              strokeWidth={1}
            />
          )}

          {showPwdRow && (
            <g>
              <text
                x={x + pad + 14}
                y={credY + (showSsidRow ? rowH : 0) + (compact ? 15 : 18)}
                fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                fontSize={compact ? 9 : 10}
                fontWeight={700}
                letterSpacing={0.8}
                fill={palette.muted}
              >
                {labels.passwordLabel.toUpperCase()}
              </text>
              <text
                x={x + pad + 14}
                y={credY + (showSsidRow ? rowH : 0) + (compact ? 30 : 37)}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                fontSize={compact ? 12 : 14.5}
                fontWeight={700}
                fill={input.auth === 'nopass' ? accent : palette.text}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {pwdDisplay}
              </text>
            </g>
          )}
        </g>
      )}

      {footerLines.map((line, i) => (
        <text
          key={`f-${i}`}
          x={cx}
          y={footerStartY + i * (compact ? 14 : 18)}
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize={compact ? 10.5 : 12.5}
          fill={palette.muted}
        >
          {line}
        </text>
      ))}
    </g>
  );
}

function CutGuideRect({
  x,
  y,
  w,
  h,
  label,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}): ReactNode {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke="#94a3b8"
        strokeWidth={1}
        strokeDasharray="6 5"
      />
      {label && (
        <text
          x={x + 8}
          y={y - 5}
          fontFamily="system-ui, sans-serif"
          fontSize={9}
          fontWeight={600}
          fill="#64748b"
        >
          {label}
        </text>
      )}
    </g>
  );
}

function LiveCardSheetSvg({
  matrix,
  input,
  design,
  labels,
}: {
  matrix: QrMatrix;
  input: WifiNetworkInput;
  design: WifiCardDesign;
  labels: CardLabels;
}): ReactNode {
  const margin = design.showCutGuides ? 18 : 0;

  if (design.template === 'tent') {
    const faceW = DEFAULT_TENT_WIDTH;
    const faceH = 460;
    const totalW = faceW + margin * 2;
    const totalH = faceH * 2 + margin * 2;
    const foldY = margin + faceH;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${totalW} ${totalH}`}
        role="img"
        aria-label={labels.scanToJoinAria}
        className="wifi-card-svg"
      >
        <rect width={totalW} height={totalH} fill="#ffffff" />
        <g transform={`rotate(180 ${margin + faceW / 2} ${margin + faceH / 2})`}>
          <CardFaceSvg
            x={margin}
            y={margin}
            w={faceW}
            h={faceH}
            matrix={matrix}
            input={input}
            design={design}
            labels={labels}
            compact
          />
        </g>
        <CardFaceSvg
          x={margin}
          y={foldY}
          w={faceW}
          h={faceH}
          matrix={matrix}
          input={input}
          design={design}
          labels={labels}
          compact
        />
        {design.showCutGuides && (
          <g>
            <CutGuideRect
              x={margin - 4}
              y={margin - 4}
              w={faceW + 8}
              h={faceH * 2 + 8}
              label={labels.cutHereLabel}
            />
            <line
              x1={margin - 12}
              y1={foldY}
              x2={margin + faceW + 12}
              y2={foldY}
              stroke="#0f766e"
              strokeWidth={1.4}
              strokeDasharray="8 5"
            />
            <rect
              x={margin + faceW / 2 - 48}
              y={foldY - 9}
              width={96}
              height={18}
              rx={9}
              fill="#ffffff"
              stroke="#0f766e"
              strokeWidth={1}
            />
            <text
              x={margin + faceW / 2}
              y={foldY + 3.5}
              textAnchor="middle"
              fontFamily="system-ui, sans-serif"
              fontSize={9}
              fontWeight={700}
              fill="#0f766e"
            >
              {labels.foldHereLabel}
            </text>
          </g>
        )}
      </svg>
    );
  }

  if (design.layout === 'single') {
    const totalW = DEFAULT_CARD_WIDTH + margin * 2;
    const totalH = DEFAULT_CARD_HEIGHT + margin * 2;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${totalW} ${totalH}`}
        role="img"
        aria-label={labels.scanToJoinAria}
        className="wifi-card-svg"
      >
        <rect width={totalW} height={totalH} fill="#ffffff" />
        <CardFaceSvg
          x={margin}
          y={margin}
          w={DEFAULT_CARD_WIDTH}
          h={DEFAULT_CARD_HEIGHT}
          matrix={matrix}
          input={input}
          design={design}
          labels={labels}
        />
        {design.showCutGuides && (
          <CutGuideRect
            x={margin - 5}
            y={margin - 5}
            w={DEFAULT_CARD_WIDTH + 10}
            h={DEFAULT_CARD_HEIGHT + 10}
            label={labels.cutHereLabel}
          />
        )}
      </svg>
    );
  }

  const sheetW = 840;
  const sheetH = 1188;
  const pad = 28;
  const gap = 24;

  if (design.layout === 'half') {
    const cardW = (sheetW - pad * 2 - gap) / 2;
    const cardH = 560;
    const startY = (sheetH - cardH) / 2;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${sheetW} ${sheetH}`}
        role="img"
        aria-label={labels.scanToJoinAria}
        className="wifi-card-svg wifi-sheet-svg"
      >
        <rect width={sheetW} height={sheetH} fill="#ffffff" />
        {[0, 1].map((idx) => {
          const cx = pad + idx * (cardW + gap);
          return (
            <g key={`half-${idx}`}>
              <CardFaceSvg
                x={cx}
                y={startY}
                w={cardW}
                h={cardH}
                matrix={matrix}
                input={input}
                design={design}
                labels={labels}
                compact
              />
              {design.showCutGuides && (
                <CutGuideRect x={cx - 5} y={startY - 5} w={cardW + 10} h={cardH + 10} />
              )}
            </g>
          );
        })}
        {design.showCutGuides && (
          <line
            x1={sheetW / 2}
            y1={pad}
            x2={sheetW / 2}
            y2={sheetH - pad}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="8 6"
          />
        )}
      </svg>
    );
  }

  const cardW = (sheetW - pad * 2 - gap) / 2;
  const cardH = (sheetH - pad * 2 - gap) / 2;
  const cells: { row: number; col: number }[] = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 1, col: 0 },
    { row: 1, col: 1 },
  ];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${sheetW} ${sheetH}`}
      role="img"
      aria-label={labels.scanToJoinAria}
      className="wifi-card-svg wifi-sheet-svg"
    >
      <rect width={sheetW} height={sheetH} fill="#ffffff" />
      {cells.map(({ row, col }) => {
        const cx = pad + col * (cardW + gap);
        const cy = pad + row * (cardH + gap);
        return (
          <g key={`quad-${row}-${col}`}>
            <CardFaceSvg
              x={cx}
              y={cy}
              w={cardW}
              h={cardH}
              matrix={matrix}
              input={input}
              design={design}
              labels={labels}
              compact
            />
            {design.showCutGuides && (
              <CutGuideRect x={cx - 4} y={cy - 4} w={cardW + 8} h={cardH + 8} />
            )}
          </g>
        );
      })}
      {design.showCutGuides && (
        <g>
          <line
            x1={sheetW / 2}
            y1={pad / 2}
            x2={sheetW / 2}
            y2={sheetH - pad / 2}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="8 6"
          />
          <line
            x1={pad / 2}
            y1={sheetH / 2}
            x2={sheetW - pad / 2}
            y2={sheetH / 2}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="8 6"
          />
        </g>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const idPrefix = useId();

  const makeDefaultDesign = (): WifiCardDesign => ({
    template: 'minimal',
    layout: 'single',
    heading: ui.headingDefault,
    venue: ui.venueDefault,
    footer: ui.footerDefault,
    accentColor: TEMPLATE_PALETTES.minimal.defaultAccent,
    showPassword: true,
    showSsid: true,
    roundedModules: true,
    showCutGuides: true,
  });

  const [input, setInput] = useState<WifiNetworkInput>(DEFAULT_WIFI_INPUT);
  const [design, setDesign] = useState<WifiCardDesign>(makeDefaultDesign);
  const [accentHexInput, setAccentHexInput] = useState(TEMPLATE_PALETTES.minimal.defaultAccent);
  const [revealPassword, setRevealPassword] = useState(true);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    setExportError(null);
  }, [input, design]);

  const evaluation = useMemo(() => evaluateWifiCard(input), [input]);

  const labels = useMemo<CardLabels>(
    () => ({
      networkLabel: ui.cardNetworkLabel,
      passwordLabel: ui.cardPasswordLabel,
      openLabel: ui.cardOpenValue,
      hiddenBadge: ui.cardHiddenBadge,
      foldHereLabel: ui.cardFoldHere,
      cutHereLabel: ui.cardCutHere,
      scanToJoinAria: `${ui.cardAriaPrefix} ${input.ssid || ui.ssidLabel}`,
    }),
    [ui, input.ssid],
  );

  const svgMarkup = useMemo(() => {
    if (!evaluation.matrix) return '';
    return buildSheetSvg({
      matrix: evaluation.matrix,
      input,
      design,
      labels,
    });
  }, [evaluation.matrix, input, design, labels]);

  const effectiveLayout: PrintLayoutId = design.template === 'tent' ? 'single' : design.layout;
  const cardsPerSheet = getLayoutCount(effectiveLayout);

  const handleTemplateSelect = (template: CardTemplateId) => {
    const nextAccent = TEMPLATE_PALETTES[template].defaultAccent;
    setDesign((prev) => ({
      ...prev,
      template,
      accentColor: nextAccent,
      layout: template === 'tent' ? 'single' : prev.layout,
    }));
    setAccentHexInput(nextAccent);
  };

  const handleAccentColorChange = (hex: string) => {
    setAccentHexInput(hex);
    if (isValidHexColor(hex)) {
      setDesign((prev) => ({ ...prev, accentColor: hex.trim().toLowerCase() }));
    }
  };

  const handleReset = () => {
    setInput(DEFAULT_WIFI_INPUT);
    const nextDesign = makeDefaultDesign();
    setDesign(nextDesign);
    setAccentHexInput(nextDesign.accentColor);
    setRevealPassword(true);
    setExportError(null);
  };

  const baseFileName = `wifi-card-${sanitizeFilenameSegment(input.ssid)}-${design.template}${
    effectiveLayout === 'single' ? '' : `-${effectiveLayout}`
  }`;

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `${baseFileName}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  };

  const handleDownloadPng = async () => {
    if (!svgMarkup || exportingPng) return;
    setExportError(null);
    setExportingPng(true);
    let svgUrl = '';
    try {
      const viewBoxMatch = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svgMarkup);
      const vbW = viewBoxMatch ? Number(viewBoxMatch[1]) : 456;
      const vbH = viewBoxMatch ? Number(viewBoxMatch[2]) : 630;
      const scale = effectiveLayout === 'single' && design.template !== 'tent' ? 3 : 2;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vbW * scale);
      canvas.height = Math.round(vbH * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no-context');

      const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      svgUrl = URL.createObjectURL(blob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve();
        };
        img.onerror = () => reject(new Error('img-load-failed'));
        img.src = svgUrl;
      });

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), 'image/png'),
      );
      if (!pngBlob) throw new Error('png-blob-failed');

      const pngUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `${baseFileName}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(pngUrl), 15000);
    } catch {
      setExportError(ui.exportPngError);
    } finally {
      if (svgUrl) URL.revokeObjectURL(svgUrl);
      setExportingPng(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const strengthColor = STRENGTH_COLORS[evaluation.strength.level];
  const strengthFillPct = evaluation.strength.score * 25;

  return (
    <div className="wifi-maker-root stack" dir={dir}>
      <style>{`
        .wifi-maker-root .wifi-control-section {
          display: grid;
          gap: 0.75rem;
        }
        .wifi-maker-root .wifi-section-head {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.92rem;
          font-weight: 700;
          letter-spacing: 0.01em;
          margin: 0;
        }
        .wifi-maker-root .wifi-field {
          display: grid;
          gap: 0.35rem;
          font-size: 0.875rem;
        }
        .wifi-maker-root .wifi-field > span {
          font-weight: 600;
        }
        .wifi-maker-root .wifi-input-row {
          display: flex;
          gap: 0.4rem;
          align-items: center;
        }
        .wifi-maker-root .wifi-input-row input {
          flex: 1 1 auto;
          min-width: 0;
        }
        .wifi-maker-root .wifi-pwd-toggle {
          flex: 0 0 auto;
          padding: 0.45rem 0.65rem;
        }
        .wifi-maker-root .wifi-strength {
          display: grid;
          gap: 0.3rem;
        }
        .wifi-maker-root .wifi-strength-track {
          height: 6px;
          border-radius: 999px;
          background: color-mix(in srgb, currentColor 12%, transparent);
          overflow: hidden;
        }
        .wifi-maker-root .wifi-strength-bar {
          height: 100%;
          border-radius: 999px;
          transition: width 180ms ease;
        }
        .wifi-maker-root .wifi-templates {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
          gap: 0.45rem;
        }
        .wifi-maker-root .wifi-tpl-btn {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.5rem 0.65rem;
          border-radius: 0.6rem;
          border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
          background: transparent;
          color: inherit;
          font: inherit;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          text-align: start;
          transition: border-color 150ms ease, background 150ms ease;
        }
        .wifi-maker-root .wifi-tpl-btn[aria-pressed="true"] {
          border-color: var(--accent, #0f766e);
          background: color-mix(in srgb, var(--accent, #0f766e) 12%, transparent);
        }
        .wifi-maker-root .wifi-tpl-swatch {
          width: 16px;
          height: 16px;
          border-radius: 4px;
          flex: 0 0 16px;
          border: 1px solid rgba(15, 23, 42, 0.25);
        }
        .wifi-maker-root .wifi-swatches {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
          align-items: center;
        }
        .wifi-maker-root .wifi-swatch {
          width: 24px;
          height: 24px;
          border-radius: 999px;
          border: 2px solid transparent;
          cursor: pointer;
          padding: 0;
        }
        .wifi-maker-root .wifi-swatch[aria-pressed="true"] {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .wifi-maker-root .wifi-color-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          align-items: center;
        }
        .wifi-maker-root .wifi-color-picker {
          width: 40px;
          height: 36px;
          padding: 2px;
          border-radius: 0.45rem;
          cursor: pointer;
        }
        .wifi-maker-root .wifi-hex-input {
          width: 7.5rem;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .wifi-maker-root .wifi-check {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          font-size: 0.86rem;
          cursor: pointer;
        }
        .wifi-maker-root .wifi-check input[type="checkbox"] {
          width: 1rem;
          height: 1rem;
          flex: 0 0 auto;
        }
        .wifi-maker-root .wifi-seg {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
        }
        .wifi-maker-root .wifi-seg button {
          flex: 1 1 auto;
          min-width: max-content;
        }
        .wifi-maker-root .wifi-seg button[aria-pressed="true"] {
          background: var(--accent, #0f766e);
          color: #ffffff;
          border-color: var(--accent, #0f766e);
        }
        .wifi-maker-root .wifi-alert {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
          padding: 0.65rem 0.75rem;
          border-radius: 0.6rem;
          font-size: 0.84rem;
          line-height: 1.45;
        }
        .wifi-maker-root .wifi-alert-error {
          background: color-mix(in srgb, #dc2626 11%, transparent);
          border: 1px solid color-mix(in srgb, #dc2626 35%, transparent);
        }
        .wifi-maker-root .wifi-alert-warn {
          background: color-mix(in srgb, #d97706 11%, transparent);
          border: 1px solid color-mix(in srgb, #d97706 32%, transparent);
        }
        .wifi-maker-root .wifi-alert-info {
          background: color-mix(in srgb, #0284c7 10%, transparent);
          border: 1px solid color-mix(in srgb, #0284c7 26%, transparent);
        }
        .wifi-maker-root .wifi-preview-stage {
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 1rem;
          border-radius: 0.85rem;
          background: repeating-conic-gradient(
            color-mix(in srgb, currentColor 5%, transparent) 0% 25%,
            transparent 0% 50%
          ) 50% / 18px 18px;
          border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
          min-height: 360px;
          overflow: hidden;
        }
        .wifi-maker-root .wifi-card-svg {
          display: block;
          width: 100%;
          max-width: 390px;
          height: auto;
          box-shadow: 0 14px 34px rgba(15, 23, 42, 0.14);
          border-radius: 8px;
          background: #ffffff;
        }
        .wifi-maker-root .wifi-sheet-svg {
          max-width: 480px;
        }
        .wifi-maker-root .wifi-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
          gap: 0.55rem;
        }
        .wifi-maker-root .wifi-payload-box {
          margin: 0;
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-all;
        }
        .wifi-maker-root .wifi-privacy {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.8rem;
          opacity: 0.82;
        }

        @media print {
          @page {
            margin: 8mm;
          }
          body * {
            visibility: hidden !important;
          }
          .wifi-print-area,
          .wifi-print-area * {
            visibility: visible !important;
          }
          .wifi-print-area {
            position: fixed !important;
            inset: 0 !important;
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
            background: #ffffff !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            z-index: 99999 !important;
          }
          .wifi-print-area .wifi-card-svg {
            max-width: 100% !important;
            max-height: 96vh !important;
            width: auto !important;
            height: auto !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          .wifi-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="split">
        {/* Controls Column */}
        <div className="stack wifi-no-print">
          {/* Network Settings */}
          <section className="panel wifi-control-section" aria-labelledby={`${idPrefix}-net`}>
            <h2 id={`${idPrefix}-net`} className="wifi-section-head">
              {input.auth === 'nopass' ? (
                <IconLockOpen size={18} aria-hidden="true" />
              ) : (
                <IconLock size={18} aria-hidden="true" />
              )}
              <span>{ui.sectionNetwork}</span>
            </h2>

            <label className="wifi-field">
              <span>{ui.ssidLabel}</span>
              <input
                type="text"
                dir="ltr"
                value={input.ssid}
                placeholder={ui.ssidPlaceholder}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setInput((prev) => ({ ...prev, ssid: e.target.value }))}
              />
            </label>

            <label className="wifi-field">
              <span>{ui.securityLabel}</span>
              <select
                value={input.auth}
                onChange={(e) => setInput((prev) => ({ ...prev, auth: e.target.value as WifiAuth }))}
              >
                {WIFI_AUTH_TYPES.map((auth) => (
                  <option key={auth} value={auth}>
                    {ui[AUTH_LABEL_KEYS[auth]]}
                  </option>
                ))}
              </select>
            </label>

            {input.auth !== 'nopass' && (
              <div className="wifi-field">
                <label htmlFor={`${idPrefix}-pwd`}>
                  <strong>{ui.passwordLabel}</strong>
                </label>
                <div className="wifi-input-row">
                  <input
                    id={`${idPrefix}-pwd`}
                    type={revealPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={input.password}
                    placeholder={ui.passwordPlaceholder}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => setInput((prev) => ({ ...prev, password: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn wifi-pwd-toggle"
                    aria-label={revealPassword ? ui.hidePasswordInput : ui.showPasswordInput}
                    title={revealPassword ? ui.hidePasswordInput : ui.showPasswordInput}
                    onClick={() => setRevealPassword((prev) => !prev)}
                  >
                    {revealPassword ? (
                      <IconEyeOff size={18} aria-hidden="true" />
                    ) : (
                      <IconEye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="wifi-strength">
                  <div className="row meta">
                    <span>
                      {ui.strengthLabel}:{' '}
                      <strong style={{ color: strengthColor }}>
                        {ui[STRENGTH_LABEL_KEYS[evaluation.strength.level]]}
                      </strong>
                    </span>
                    {evaluation.strength.entropyBits > 0 && (
                      <span>
                        ~{formatNumber(lang, evaluation.strength.entropyBits)} {ui.entropySuffix}
                      </span>
                    )}
                  </div>
                  <div className="wifi-strength-track" aria-hidden="true">
                    <div
                      className="wifi-strength-bar"
                      style={{
                        width: `${strengthFillPct}%`,
                        background: strengthColor,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            <label className="wifi-check">
              <input
                type="checkbox"
                checked={input.hidden}
                onChange={(e) => setInput((prev) => ({ ...prev, hidden: e.target.checked }))}
              />
              <span>{ui.hiddenLabel}</span>
            </label>

            {evaluation.errors.map((code) => (
              <div key={code} className="wifi-alert wifi-alert-error" role="alert">
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui[ERROR_LABEL_KEYS[code]]}</span>
              </div>
            ))}

            {evaluation.warnings.map((code) => (
              <div key={code} className="wifi-alert wifi-alert-warn">
                <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui[WARNING_LABEL_KEYS[code]]}</span>
              </div>
            ))}

            <div className="wifi-privacy">
              <IconSparkles size={15} aria-hidden="true" />
              <span>{ui.privacyNote}</span>
            </div>
          </section>

          {/* Design & Copy */}
          <section className="panel wifi-control-section" aria-labelledby={`${idPrefix}-design`}>
            <h2 id={`${idPrefix}-design`} className="wifi-section-head">
              <IconPalette size={18} aria-hidden="true" />
              <span>{ui.sectionDesign}</span>
            </h2>

            <div className="wifi-field">
              <span>{ui.templateLabel}</span>
              <div className="wifi-templates" role="group" aria-label={ui.templateLabel}>
                {CARD_TEMPLATE_IDS.map((tpl) => {
                  const palette = TEMPLATE_PALETTES[tpl];
                  const active = design.template === tpl;
                  return (
                    <button
                      key={tpl}
                      type="button"
                      className="wifi-tpl-btn"
                      aria-pressed={active}
                      onClick={() => handleTemplateSelect(tpl)}
                    >
                      <span
                        className="wifi-tpl-swatch"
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
              {design.template === 'tent' && (
                <div className="wifi-alert wifi-alert-info">
                  <IconScissors size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{ui.tplTentNote}</span>
                </div>
              )}
            </div>

            <div className="pair">
              <label className="wifi-field">
                <span>{ui.headingLabel}</span>
                <input
                  type="text"
                  value={design.heading}
                  maxLength={60}
                  onChange={(e) => setDesign((prev) => ({ ...prev, heading: e.target.value }))}
                />
              </label>

              <label className="wifi-field">
                <span>{ui.venueLabel}</span>
                <input
                  type="text"
                  value={design.venue}
                  maxLength={48}
                  onChange={(e) => setDesign((prev) => ({ ...prev, venue: e.target.value }))}
                />
              </label>
            </div>

            <label className="wifi-field">
              <span>{ui.footerLabel}</span>
              <input
                type="text"
                value={design.footer}
                maxLength={100}
                onChange={(e) => setDesign((prev) => ({ ...prev, footer: e.target.value }))}
              />
            </label>

            <div className="wifi-field">
              <span>{ui.accentLabel}</span>
              <div className="wifi-color-row">
                <input
                  type="color"
                  className="wifi-color-picker"
                  aria-label={ui.accentLabel}
                  value={design.accentColor}
                  onChange={(e) => handleAccentColorChange(e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  className="wifi-hex-input"
                  aria-label={ui.accentHexAria}
                  value={accentHexInput}
                  maxLength={7}
                  onChange={(e) => handleAccentColorChange(e.target.value)}
                />
                <div className="wifi-swatches" role="group" aria-label={ui.accentSwatchesLabel}>
                  {DEFAULT_ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      className="wifi-swatch"
                      aria-label={swatch}
                      aria-pressed={design.accentColor.toLowerCase() === swatch}
                      style={{ background: swatch }}
                      onClick={() => handleAccentColorChange(swatch)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <label className="wifi-check">
              <input
                type="checkbox"
                checked={design.showSsid}
                onChange={(e) => setDesign((prev) => ({ ...prev, showSsid: e.target.checked }))}
              />
              <span>{ui.toggleShowSsidCard}</span>
            </label>

            <label className="wifi-check">
              <input
                type="checkbox"
                checked={design.showPassword}
                onChange={(e) =>
                  setDesign((prev) => ({ ...prev, showPassword: e.target.checked }))
                }
              />
              <span>{ui.toggleShowPasswordCard}</span>
            </label>
          </section>

          {/* QR & Print Options */}
          <section className="panel wifi-control-section" aria-labelledby={`${idPrefix}-print`}>
            <h2 id={`${idPrefix}-print`} className="wifi-section-head">
              <IconAdjustments size={18} aria-hidden="true" />
              <span>{ui.sectionPrint}</span>
            </h2>

            <div className="wifi-field">
              <span>{ui.eccLabel}</span>
              <div className="wifi-seg" role="group" aria-label={ui.eccLabel}>
                {CARD_ECC_LEVELS.map((ecc) => (
                  <button
                    key={ecc}
                    type="button"
                    className="btn"
                    aria-pressed={input.ecc === ecc}
                    onClick={() => setInput((prev) => ({ ...prev, ecc }))}
                  >
                    {ui[ECC_LABEL_KEYS[ecc]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="wifi-field">
              <span>
                <IconLayoutGrid size={15} aria-hidden="true" style={{ verticalAlign: '-2px' }} />{' '}
                {ui.layoutLabel}
              </span>
              <div className="wifi-seg" role="group" aria-label={ui.layoutLabel}>
                {PRINT_LAYOUT_IDS.map((layout) => (
                  <button
                    key={layout}
                    type="button"
                    className="btn"
                    disabled={design.template === 'tent' && layout !== 'single'}
                    aria-pressed={effectiveLayout === layout}
                    onClick={() => setDesign((prev) => ({ ...prev, layout }))}
                  >
                    {ui[LAYOUT_LABEL_KEYS[layout]]}
                  </button>
                ))}
              </div>
              {design.template === 'tent' && <p className="meta">{ui.layoutTentLocked}</p>}
            </div>

            <label className="wifi-check">
              <input
                type="checkbox"
                checked={design.roundedModules}
                onChange={(e) =>
                  setDesign((prev) => ({ ...prev, roundedModules: e.target.checked }))
                }
              />
              <span>{ui.toggleRoundedModules}</span>
            </label>

            <label className="wifi-check">
              <input
                type="checkbox"
                checked={design.showCutGuides}
                onChange={(e) =>
                  setDesign((prev) => ({ ...prev, showCutGuides: e.target.checked }))
                }
              />
              <span>{ui.toggleCutGuides}</span>
            </label>

            <div className="actions">
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={17} aria-hidden="true" />
                {ui.btnResetDefaults} ({common.reset})
              </button>
            </div>
          </section>
        </div>

        {/* Preview & Export Column */}
        <div className="stack">
          <section className="panel wifi-control-section" aria-labelledby={`${idPrefix}-preview`}>
            <div className="row wifi-no-print">
              <h2 id={`${idPrefix}-preview`} className="wifi-section-head">
                <span>{ui.sectionPreview}</span>
              </h2>
              <span className="meta">
                {ui.sheetBadgePrefix} {ui[LAYOUT_LABEL_KEYS[effectiveLayout]]}
              </span>
            </div>

            <div className="wifi-preview-stage wifi-print-area">
              {evaluation.matrix ? (
                <LiveCardSheetSvg
                  matrix={evaluation.matrix}
                  input={input}
                  design={design}
                  labels={labels}
                />
              ) : (
                <div className="stack" style={{ textAlign: 'center', maxWidth: 320 }}>
                  <strong>{ui.previewEmptyTitle}</strong>
                  <p className="meta">{ui.previewEmptyBody}</p>
                </div>
              )}
            </div>

            {exportError && (
              <div className="wifi-alert wifi-alert-error wifi-no-print" role="alert">
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{exportError}</span>
              </div>
            )}

            <div className="actions wifi-no-print">
              <button
                type="button"
                className="btn primary"
                disabled={!evaluation.valid}
                onClick={handlePrint}
              >
                <IconPrinter size={18} aria-hidden="true" />
                {ui.btnPrint}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!evaluation.valid}
                onClick={handleDownloadSvg}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.btnDownloadSvg}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!evaluation.valid || exportingPng}
                onClick={handleDownloadPng}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.btnDownloadPng}
              </button>
              <Copy text={evaluation.payload} common={common}>
                {ui.btnCopyUri}
              </Copy>
            </div>
          </section>

          {/* Raw Payload & QR Matrix Inspector */}
          <section
            className="panel wifi-control-section wifi-no-print"
            aria-labelledby={`${idPrefix}-payload`}
          >
            <h2 id={`${idPrefix}-payload`} className="wifi-section-head">
              <span>{ui.sectionPayload}</span>
            </h2>

            <div className="wifi-field">
              <span className="meta">{ui.payloadCopyLabel}</span>
              <pre className="output wifi-payload-box" dir="ltr">
                {evaluation.payload || '—'}
              </pre>
            </div>

            {evaluation.matrix && (
              <div className="wifi-stats-grid">
                <div className="stat">
                  <span className="meta">{ui.statVersion}</span>
                  <strong>V{evaluation.matrix.version}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statModules}</span>
                  <strong>
                    {evaluation.matrix.size}×{evaluation.matrix.size}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statBytes}</span>
                  <strong>
                    {formatNumber(lang, evaluation.byteLength)}/{formatNumber(lang, evaluation.maxBytes)}{' '}
                    {ui.bytesUnit}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statMask}</span>
                  <strong>#{evaluation.matrix.mask}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statEcc}</span>
                  <strong>{formatPercent(lang, ECC_RECOVERY_PERCENT[input.ecc] / 100)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSheetCards}</span>
                  <strong>{formatNumber(lang, cardsPerSheet)}</strong>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
