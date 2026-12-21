import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconContrast,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconSun,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  FAVICON_PRESETS,
  ICON_SIZE_CHECKLIST,
  MAX_DOMAIN_LENGTH,
  MAX_MONOGRAM_LENGTH,
  MAX_SHORT_NAME_LENGTH,
  MAX_SITE_NAME_LENGTH,
  MAX_TITLE_LENGTH,
  auditFaviconContrast,
  buildFaviconSvg,
  createDefaultConfig,
  formatSvgByteSize,
  generateFaviconHtml,
  generateWebManifest,
  invertColorForDark,
  sanitizeDomain,
  svgToDataUri,
  validateDomain,
  validateHexColor,
  validateIconFile,
  type BrowserSurfaceId,
  type ContrastGrade,
  type FaviconConfig,
  type IconShape,
  type IconSizeSpec,
  type IconSymbol,
  type ManifestDisplay,
  type PresetKey,
  type SurfaceAuditRow,
  type ThemeMode,
  type UploadValidationResult,
} from './favicon';

type SourceMode = 'builder' | 'upload';

type UploadedIcon = {
  dataUrl: string;
  name: string;
};

type ColorFieldKey = 'lightBg' | 'lightFg' | 'darkBg' | 'darkFg' | 'themeColor';

function formatNumber(lang: AppProps['lang'], value: number, digits = 2): string {
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return value.toFixed(digits);
  }
}

function formatInteger(lang: AppProps['lang'], value: number): string {
  try {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value);
  } catch {
    return String(Math.round(value));
  }
}

function getSurfaceLabel(ui: Record<string, string>, id: BrowserSurfaceId): string {
  switch (id) {
    case 'chrome_light_active':
      return ui.surfChromeLightActive;
    case 'chrome_light_inactive':
      return ui.surfChromeLightInactive;
    case 'chrome_dark_active':
      return ui.surfChromeDarkActive;
    case 'chrome_dark_inactive':
      return ui.surfChromeDarkInactive;
    case 'safari_light':
      return ui.surfSafariLight;
    case 'safari_dark':
      return ui.surfSafariDark;
    case 'firefox_light':
      return ui.surfFirefoxLight;
    case 'firefox_dark':
      return ui.surfFirefoxDark;
    case 'bookmarks_light':
      return ui.surfBookmarksLight;
    case 'bookmarks_dark':
      return ui.surfBookmarksDark;
    case 'google_serp':
      return ui.surfGoogleSerp;
  }
}

function getGradeLabel(ui: Record<string, string>, grade: ContrastGrade): string {
  switch (grade) {
    case 'aaa':
      return ui.gradeAaa;
    case 'aa':
      return ui.gradeAa;
    case 'aa_large':
      return ui.gradeAaLarge;
    case 'low':
      return ui.gradeLow;
    case 'vanishes':
      return ui.gradeVanishes;
  }
}

function getGradeStyle(grade: ContrastGrade): CSSProperties {
  switch (grade) {
    case 'aaa':
      return {
        background: 'rgba(22, 163, 74, 0.16)',
        color: '#15803d',
        border: '1px solid rgba(22, 163, 74, 0.35)',
      };
    case 'aa':
      return {
        background: 'rgba(37, 99, 235, 0.14)',
        color: '#1d4ed8',
        border: '1px solid rgba(37, 99, 235, 0.32)',
      };
    case 'aa_large':
      return {
        background: 'rgba(217, 119, 6, 0.16)',
        color: '#b45309',
        border: '1px solid rgba(217, 119, 6, 0.35)',
      };
    case 'low':
      return {
        background: 'rgba(234, 88, 12, 0.16)',
        color: '#c2410c',
        border: '1px solid rgba(234, 88, 12, 0.35)',
      };
    case 'vanishes':
      return {
        background: 'rgba(220, 38, 38, 0.16)',
        color: '#b91c1c',
        border: '1px solid rgba(220, 38, 38, 0.4)',
      };
  }
}

function getNoteLabel(ui: Record<string, string>, code: SurfaceAuditRow['noteCode']): string {
  switch (code) {
    case 'ok_high':
      return ui.noteOkHigh;
    case 'ok_good':
      return ui.noteOkGood;
    case 'ok_shape_only':
      return ui.noteOkShapeOnly;
    case 'low_surface':
      return ui.noteLowSurface;
    case 'low_inner':
      return ui.noteLowInner;
    case 'vanishes_surface':
      return ui.noteVanishesSurface;
    case 'vanishes_inner':
      return ui.noteVanishesInner;
  }
}

function getSizeSurfaceLabel(ui: Record<string, string>, key: IconSizeSpec['surfaceKey']): string {
  switch (key) {
    case 'tab':
      return ui.sizeTab;
    case 'retina_tab':
      return ui.sizeRetinaTab;
    case 'windows_site':
      return ui.sizeWindowsSite;
    case 'apple_touch':
      return ui.sizeAppleTouch;
    case 'android_192':
      return ui.sizeAndroid192;
    case 'android_512':
      return ui.sizeAndroid512;
  }
}

function getUploadErrorMessage(
  ui: Record<string, string>,
  code: Extract<UploadValidationResult, { ok: false }>['code'],
): string {
  switch (code) {
    case 'empty_file':
      return ui.uploadErrEmpty;
    case 'unsupported_type':
      return ui.uploadErrType;
    case 'file_too_large':
      return ui.uploadErrSize;
  }
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function renderImageToPngBlob(src: string, size: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas_unavailable'));
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('blob_failed'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = src;
  });
}

function TinyPlaceholderIcon({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: 14,
        height: 14,
        borderRadius: 3,
        background: color,
        opacity: 0.45,
        flexShrink: 0,
      }}
    />
  );
}

function FaviconImg({
  src,
  alt,
  size,
  radius = 0,
}: {
  src: string;
  alt: string;
  size: number;
  radius?: number | string;
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        borderRadius: radius,
        display: 'block',
        flexShrink: 0,
      }}
    />
  );
}

function ColorInputRow({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error: string | null;
  onChange: (next: string) => void;
}) {
  const validHex = validateHexColor(value);
  const pickerHex = validHex.ok ? validHex.value : '#1d4ed8';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
      <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>{label}</label>
      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', minWidth: 0 }}>
        <input
          type="color"
          aria-label={label}
          value={pickerHex}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: 38,
            height: 36,
            padding: 2,
            borderRadius: 6,
            border: '1px solid var(--border, #cbd5e1)',
            background: 'transparent',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
        <input
          type="text"
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={7}
          spellCheck={false}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        />
      </div>
      {error && (
        <span
          role="alert"
          style={{ color: '#b91c1c', fontSize: '0.78rem', fontWeight: 500 }}
        >
          {error}
        </span>
      )}
    </div>
  );
}

function ChromeMockup({
  mode,
  iconSrc,
  alt,
  tabTitle,
  inactiveTitle,
  newTabLabel,
  closeLabel,
  pinnedLabel,
  modeLabel,
}: {
  mode: ThemeMode;
  iconSrc: string;
  alt: string;
  tabTitle: string;
  inactiveTitle: string;
  newTabLabel: string;
  closeLabel: string;
  pinnedLabel: string;
  modeLabel: string;
}) {
  const isDark = mode === 'dark';
  const stripBg = isDark ? '#202124' : '#dee1e6';
  const activeBg = isDark ? '#35363a' : '#ffffff';
  const textMain = isDark ? '#e8eaed' : '#202124';
  const textMuted = isDark ? '#bdc1c6' : '#3c4043';
  const divider = isDark ? '#3c4043' : '#c7ccd4';

  return (
    <div
      style={{
        borderRadius: 10,
        overflow: 'hidden',
        border: `1px solid ${isDark ? '#3c4043' : '#cbd5e1'}`,
        background: stripBg,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.3rem 0.65rem',
          fontSize: '0.72rem',
          color: textMuted,
          borderBottom: `1px solid ${divider}`,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
          {isDark ? <IconMoon size={13} aria-hidden /> : <IconSun size={13} aria-hidden />}
          {modeLabel}
        </span>
        <span style={{ display: 'inline-flex', gap: 5 }} aria-hidden="true">
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ff5f57' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#febc2e' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#28c840' }} />
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 2,
          padding: '0.45rem 0.45rem 0',
          minWidth: 0,
        }}
      >
        {/* Pinned tab */}
        <div
          title={pinnedLabel}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 34,
            height: 32,
            borderRadius: '8px 8px 0 0',
            background: stripBg,
            borderInlineEnd: `1px solid ${divider}`,
            flexShrink: 0,
          }}
        >
          <FaviconImg src={iconSrc} alt={alt} size={16} />
        </div>

        {/* Active tab */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            height: 32,
            padding: '0 10px',
            borderRadius: '8px 8px 0 0',
            background: activeBg,
            color: textMain,
            fontSize: '0.78rem',
            fontWeight: 500,
            flex: '1 1 55%',
            minWidth: 0,
          }}
        >
          <FaviconImg src={iconSrc} alt={alt} size={16} />
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
              flex: 1,
            }}
          >
            {tabTitle}
          </span>
          <IconX size={13} aria-label={closeLabel} style={{ opacity: 0.7, flexShrink: 0 }} />
        </div>

        {/* Inactive tab */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            height: 32,
            padding: '0 8px',
            borderRadius: '8px 8px 0 0',
            background: stripBg,
            color: textMuted,
            fontSize: '0.76rem',
            flex: '1 1 40%',
            minWidth: 0,
          }}
        >
          <FaviconImg src={iconSrc} alt={alt} size={16} />
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
              flex: 1,
            }}
          >
            {inactiveTitle}
          </span>
        </div>

        <span
          aria-label={newTabLabel}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 28,
            color: textMuted,
            fontSize: '1rem',
            flexShrink: 0,
          }}
        >
          +
        </span>
      </div>

      {/* Omnibox strip */}
      <div
        style={{
          background: activeBg,
          height: 8,
          borderTop: 'none',
        }}
        aria-hidden="true"
      />
    </div>
  );
}

function SafariMockup({
  mode,
  iconSrc,
  alt,
  tabTitle,
  inactiveTitle,
}: {
  mode: ThemeMode;
  iconSrc: string;
  alt: string;
  tabTitle: string;
  inactiveTitle: string;
}) {
  const isDark = mode === 'dark';
  const barBg = isDark ? '#28282b' : '#f5f5f7';
  const activeBg = isDark ? '#3a3a3d' : '#ffffff';
  const textMain = isDark ? '#f5f5f7' : '#1d1d1f';
  const textMuted = isDark ? '#a1a1a6' : '#6e6e73';
  const border = isDark ? '#424245' : '#d2d2d7';

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 6,
        padding: 6,
        borderRadius: 10,
        background: barBg,
        border: `1px solid ${border}`,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: '6px 8px',
          borderRadius: 7,
          background: activeBg,
          color: textMain,
          fontSize: '0.76rem',
          fontWeight: 500,
          boxShadow: isDark ? 'none' : '0 1px 2px rgba(0,0,0,0.06)',
          minWidth: 0,
        }}
      >
        <FaviconImg src={iconSrc} alt={alt} size={15} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {tabTitle}
        </span>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: '6px 8px',
          borderRadius: 7,
          background: 'transparent',
          color: textMuted,
          fontSize: '0.75rem',
          minWidth: 0,
        }}
      >
        <TinyPlaceholderIcon color={textMuted} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {inactiveTitle}
        </span>
      </div>
    </div>
  );
}

function FirefoxMockup({
  mode,
  iconSrc,
  alt,
  tabTitle,
  inactiveTitle,
}: {
  mode: ThemeMode;
  iconSrc: string;
  alt: string;
  tabTitle: string;
  inactiveTitle: string;
}) {
  const isDark = mode === 'dark';
  const stripBg = isDark ? '#1c1b22' : '#e6e6eb';
  const activeBg = isDark ? '#2b2a33' : '#f9f9fb';
  const accent = isDark ? '#80ebff' : '#0061e0';
  const textMain = isDark ? '#fbfbfe' : '#15141a';
  const textMuted = isDark ? '#cfcfd8' : '#5b5b66';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: 5,
        borderRadius: 10,
        background: stripBg,
        border: `1px solid ${isDark ? '#3a3944' : '#d2d2d9'}`,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          padding: '6px 10px',
          borderRadius: 6,
          background: activeBg,
          borderTop: `2px solid ${accent}`,
          color: textMain,
          fontSize: '0.76rem',
          fontWeight: 500,
          flex: '1 1 58%',
          minWidth: 0,
        }}
      >
        <FaviconImg src={iconSrc} alt={alt} size={16} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {tabTitle}
        </span>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 8px',
          color: textMuted,
          fontSize: '0.74rem',
          flex: '1 1 42%',
          minWidth: 0,
        }}
      >
        <FaviconImg src={iconSrc} alt={alt} size={16} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {inactiveTitle}
        </span>
      </div>
    </div>
  );
}

function BookmarksBarMockup({
  mode,
  iconSrc,
  alt,
  siteLabel,
  docsLabel,
  analyticsLabel,
  designLabel,
}: {
  mode: ThemeMode;
  iconSrc: string;
  alt: string;
  siteLabel: string;
  docsLabel: string;
  analyticsLabel: string;
  designLabel: string;
}) {
  const isDark = mode === 'dark';
  const bg = isDark ? '#292a2d' : '#f1f3f4';
  const text = isDark ? '#e8eaed' : '#202124';
  const border = isDark ? '#3c4043' : '#dadce0';
  const pillColor = isDark ? '#8ab4f8' : '#5f6368';

  const items = [
    { label: siteLabel, active: true },
    { label: docsLabel, active: false },
    { label: analyticsLabel, active: false },
    { label: designLabel, active: false },
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.65rem',
        padding: '0.48rem 0.7rem',
        borderRadius: 8,
        background: bg,
        border: `1px solid ${border}`,
        color: text,
        fontSize: '0.76rem',
        minWidth: 0,
      }}
    >
      {items.map((item) => (
        <span
          key={item.label}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontWeight: item.active ? 600 : 400,
          }}
        >
          {item.active ? (
            <FaviconImg src={iconSrc} alt={alt} size={16} />
          ) : (
            <TinyPlaceholderIcon color={pillColor} />
          )}
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

function MobileMaskMockup({
  mode,
  iconSrc,
  alt,
  shortName,
  iosLabel,
  androidLabel,
}: {
  mode: ThemeMode;
  iconSrc: string;
  alt: string;
  shortName: string;
  iosLabel: string;
  androidLabel: string;
}) {
  const isDark = mode === 'dark';
  const wallpaper = isDark
    ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #312e81 100%)'
    : 'linear-gradient(135deg, #dbeafe 0%, #e0e7ff 55%, #fce7f3 100%)';
  const labelColor = isDark ? '#f8fafc' : '#0f172a';
  const tileBg = isDark ? 'rgba(15, 23, 42, 0.4)' : 'rgba(255, 255, 255, 0.72)';

  return (
    <div
      style={{
        background: wallpaper,
        borderRadius: 14,
        padding: '1rem 0.85rem',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '0.85rem',
        border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 16,
            overflow: 'hidden',
            background: tileBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 6px 16px rgba(15, 23, 42, 0.18)',
          }}
        >
          <FaviconImg src={iconSrc} alt={alt} size={68} radius={16} />
        </div>
        <span style={{ fontSize: '0.74rem', fontWeight: 600, color: labelColor }}>{shortName}</span>
        <span style={{ fontSize: '0.68rem', opacity: 0.75, color: labelColor }}>{iosLabel}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            overflow: 'hidden',
            background: tileBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 6px 16px rgba(15, 23, 42, 0.18)',
          }}
        >
          <FaviconImg src={iconSrc} alt={alt} size={68} radius="50%" />
        </div>
        <span style={{ fontSize: '0.74rem', fontWeight: 600, color: labelColor }}>{shortName}</span>
        <span style={{ fontSize: '0.68rem', opacity: 0.75, color: labelColor }}>{androidLabel}</span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [sourceMode, setSourceMode] = useState<SourceMode>('builder');
  const [config, setConfig] = useState<FaviconConfig>(() => createDefaultConfig());

  const [hexInputs, setHexInputs] = useState<Record<ColorFieldKey, string>>({
    lightBg: '#1d4ed8',
    lightFg: '#ffffff',
    darkBg: '#60a5fa',
    darkFg: '#0f172a',
    themeColor: '#1d4ed8',
  });

  const [uploadedLight, setUploadedLight] = useState<UploadedIcon | null>(null);
  const [uploadedDark, setUploadedDark] = useState<UploadedIcon | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pngError, setPngError] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const lightFileInputRef = useRef<HTMLInputElement | null>(null);
  const darkFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPngError(null);
  }, [config, sourceMode, uploadedLight, uploadedDark]);

  const colorErrors = useMemo(() => {
    const map: Record<ColorFieldKey, string | null> = {
      lightBg: null,
      lightFg: null,
      darkBg: null,
      darkFg: null,
      themeColor: null,
    };
    const prefixMap: Record<ColorFieldKey, string> = {
      lightBg: ui.errLightBgPrefix,
      lightFg: ui.errLightFgPrefix,
      darkBg: ui.errDarkBgPrefix,
      darkFg: ui.errDarkFgPrefix,
      themeColor: ui.errThemeColorPrefix,
    };
    (Object.keys(hexInputs) as ColorFieldKey[]).forEach((key) => {
      const res = validateHexColor(hexInputs[key]);
      if (!res.ok) {
        const body = res.code === 'empty' ? ui.errHexEmpty : ui.errHexInvalid;
        map[key] = `${prefixMap[key]} ${body}`;
      }
    });
    return map;
  }, [hexInputs, ui]);

  const domainError = useMemo(() => {
    const res = validateDomain(config.domain);
    if (res.ok) return null;
    if (res.code === 'empty') return ui.errDomainEmpty;
    if (res.code === 'too_long') return ui.errDomainLong;
    return ui.errDomainInvalid;
  }, [config.domain, ui]);

  const updateColor = (key: ColorFieldKey, raw: string) => {
    setHexInputs((prev) => ({ ...prev, [key]: raw }));
    const res = validateHexColor(raw);
    if (res.ok) {
      setConfig((prev) => ({ ...prev, [key]: res.value }));
    }
  };

  const applyPreset = (key: PresetKey) => {
    const preset = FAVICON_PRESETS[key];
    setSourceMode('builder');
    setConfig((prev) => {
      const next = { ...prev, ...preset };
      setHexInputs({
        lightBg: next.lightBg,
        lightFg: next.lightFg,
        darkBg: next.darkBg,
        darkFg: next.darkFg,
        themeColor: next.themeColor,
      });
      return next;
    });
  };

  const handleInvertForDark = () => {
    const nextDarkBg = invertColorForDark(config.lightBg);
    const nextDarkFg = invertColorForDark(config.lightFg);
    setConfig((prev) => ({ ...prev, darkBg: nextDarkBg, darkFg: nextDarkFg }));
    setHexInputs((prev) => ({ ...prev, darkBg: nextDarkBg, darkFg: nextDarkFg }));
  };

  const handleReset = () => {
    const fresh = createDefaultConfig();
    setSourceMode('builder');
    setConfig(fresh);
    setHexInputs({
      lightBg: fresh.lightBg,
      lightFg: fresh.lightFg,
      darkBg: fresh.darkBg,
      darkFg: fresh.darkFg,
      themeColor: fresh.themeColor,
    });
    setUploadedLight(null);
    setUploadedDark(null);
    setUploadError(null);
    setPngError(null);
  };

  const handleUpload = (mode: ThemeMode, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadError(null);
    const check = validateIconFile(file.name, file.type, file.size);
    if (!check.ok) {
      setUploadError(getUploadErrorMessage(ui, check.code));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setUploadError(ui.uploadErrRead);
        return;
      }
      const nextIcon: UploadedIcon = { dataUrl: result, name: file.name };
      if (mode === 'light') {
        setUploadedLight(nextIcon);
      } else {
        setUploadedDark(nextIcon);
      }
    };
    reader.onerror = () => setUploadError(ui.uploadErrRead);
    reader.readAsDataURL(file);
  };

  const adaptiveSvg = useMemo(() => buildFaviconSvg(config, 'adaptive'), [config]);
  const lightSvg = useMemo(() => buildFaviconSvg(config, 'light'), [config]);
  const darkSvg = useMemo(() => buildFaviconSvg(config, 'dark'), [config]);

  const lightSvgUri = useMemo(() => svgToDataUri(lightSvg), [lightSvg]);
  const darkSvgUri = useMemo(() => svgToDataUri(darkSvg), [darkSvg]);
  const svgByteSize = useMemo(() => formatSvgByteSize(adaptiveSvg), [adaptiveSvg]);

  const activeLightSrc =
    sourceMode === 'upload' && uploadedLight ? uploadedLight.dataUrl : lightSvgUri;
  const activeDarkSrc =
    sourceMode === 'upload' && uploadedDark
      ? uploadedDark.dataUrl
      : sourceMode === 'upload' && uploadedLight
        ? uploadedLight.dataUrl
        : darkSvgUri;

  const audit = useMemo(() => auditFaviconContrast(config), [config]);
  const htmlPack = useMemo(() => generateFaviconHtml(config), [config]);
  const manifestJson = useMemo(() => generateWebManifest(config), [config]);
  const safeDomain = useMemo(() => sanitizeDomain(config.domain), [config.domain]);
  const displayTabTitle = config.tabTitle.trim() || config.siteName.trim() || safeDomain;
  const displayShortName = config.shortName.trim() || config.siteName.trim() || safeDomain;

  const handleDownloadSvg = () => {
    const blob = new Blob([adaptiveSvg], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, 'favicon.svg');
  };

  const handleDownloadManifest = () => {
    const blob = new Blob([manifestJson], { type: 'application/manifest+json;charset=utf-8' });
    triggerBlobDownload(blob, 'site.webmanifest');
  };

  const handleDownloadPng = async (spec: IconSizeSpec, variant: ThemeMode) => {
    const key = `${spec.size}-${variant}`;
    setExportingKey(key);
    setPngError(null);
    try {
      const src = variant === 'light' ? activeLightSrc : activeDarkSrc;
      const blob = await renderImageToPngBlob(src, spec.size);
      const suffix = variant === 'dark' ? '-dark' : '';
      const fileName =
        spec.fileName === 'apple-touch-icon.png' && variant === 'light'
          ? 'apple-touch-icon.png'
          : `favicon-${spec.size}x${spec.size}${suffix}.png`;
      triggerBlobDownload(blob, fileName);
    } catch {
      setPngError(ui.pngExportFailed);
    } finally {
      setExportingKey(null);
    }
  };

  const presetItems: { key: PresetKey; label: string }[] = [
    { key: 'adaptive_badge', label: ui.presetAdaptive },
    { key: 'monogram', label: ui.presetMonogram },
    { key: 'geometric_mark', label: ui.presetGeometric },
    { key: 'dark_trap', label: ui.presetDarkTrap },
  ];

  const shapeOptions: { value: IconShape; label: string }[] = [
    { value: 'circle', label: ui.shapeCircle },
    { value: 'rounded', label: ui.shapeRounded },
    { value: 'square', label: ui.shapeSquare },
    { value: 'none', label: ui.shapeNone },
  ];

  const symbolOptions: { value: IconSymbol; label: string }[] = [
    { value: 'monogram', label: ui.symbolMonogram },
    { value: 'geometric', label: ui.symbolGeometric },
    { value: 'spark', label: ui.symbolSpark },
    { value: 'shield', label: ui.symbolShield },
    { value: 'bars', label: ui.symbolBars },
    { value: 'orbit', label: ui.symbolOrbit },
  ];

  const displayOptions: { value: ManifestDisplay; label: string }[] = [
    { value: 'standalone', label: ui.displayStandalone },
    { value: 'minimal-ui', label: ui.displayMinimalUi },
    { value: 'browser', label: ui.displayBrowser },
  ];

  const statusTone = audit.vanishingDark || audit.vanishingLight
    ? 'danger'
    : audit.warningCount > 0
      ? 'warn'
      : 'ok';

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* KPI stats strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel" style={{ padding: '0.75rem 0.9rem' }}>
          <span className="meta">{ui.statScoreLabel}</span>
          <div className="stat" style={{ fontSize: '1.45rem', marginTop: '0.15rem' }}>
            {formatInteger(lang, audit.legibilityScore)}
            <span style={{ fontSize: '0.85rem', opacity: 0.65 }}>{ui.unitOutOf100}</span>
          </div>
        </div>
        <div className="panel" style={{ padding: '0.75rem 0.9rem' }}>
          <span className="meta">{ui.statLightMinLabel}</span>
          <div className="stat" style={{ fontSize: '1.45rem', marginTop: '0.15rem' }}>
            {formatNumber(lang, audit.lightMinRatio)}
            {ui.unitRatioSuffix}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.75rem 0.9rem' }}>
          <span className="meta">{ui.statDarkMinLabel}</span>
          <div className="stat" style={{ fontSize: '1.45rem', marginTop: '0.15rem' }}>
            {formatNumber(lang, audit.darkMinRatio)}
            {ui.unitRatioSuffix}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.75rem 0.9rem' }}>
          <span className="meta">{ui.statPassingLabel}</span>
          <div className="stat" style={{ fontSize: '1.45rem', marginTop: '0.15rem' }}>
            {formatInteger(lang, audit.passingCount)}/{formatInteger(lang, audit.rows.length)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.75rem 0.9rem' }}>
          <span className="meta">{ui.statSvgSizeLabel}</span>
          <div className="stat" style={{ fontSize: '1.45rem', marginTop: '0.15rem' }}>
            {formatInteger(lang, svgByteSize)} {ui.unitBytes}
          </div>
        </div>
      </div>

      {/* Live contrast warning / status banner */}
      {statusTone === 'danger' ? (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.6rem',
            padding: '0.75rem 0.95rem',
            borderColor: 'rgba(220, 38, 38, 0.45)',
            background: 'rgba(220, 38, 38, 0.08)',
            color: '#b91c1c',
            fontWeight: 600,
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            {audit.vanishingDark ? ui.alertVanishingDark : ui.alertVanishingLight}
          </span>
        </div>
      ) : statusTone === 'warn' ? (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.6rem',
            padding: '0.75rem 0.95rem',
            borderColor: 'rgba(217, 119, 6, 0.45)',
            background: 'rgba(217, 119, 6, 0.08)',
            color: '#b45309',
            fontWeight: 600,
          }}
        >
          <IconInfoCircle size={20} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{ui.alertLowContrast}</span>
        </div>
      ) : (
        <div
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.7rem 0.95rem',
            borderColor: 'rgba(22, 163, 74, 0.35)',
            background: 'rgba(22, 163, 74, 0.08)',
            color: '#15803d',
            fontWeight: 600,
          }}
        >
          <IconCheck size={19} aria-hidden style={{ flexShrink: 0 }} />
          <span>{ui.alertAllPassing}</span>
        </div>
      )}

      {/* Main split: Controls | Multi-browser Light & Dark Preview */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left: Studio Controls */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconPalette size={19} aria-hidden />
                {ui.sourceSectionHeading}
              </h2>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetDefaultsBtn}
              </button>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={sourceMode === 'builder' ? 'btn primary' : 'btn'}
                onClick={() => setSourceMode('builder')}
              >
                <IconAdjustments size={16} aria-hidden />
                {ui.modeBuilder}
              </button>
              <button
                type="button"
                className={sourceMode === 'upload' ? 'btn primary' : 'btn'}
                onClick={() => setSourceMode('upload')}
              >
                <IconUpload size={16} aria-hidden />
                {ui.modeUpload}
              </button>
            </div>

            {sourceMode === 'builder' ? (
              <div className="stack" style={{ gap: '0.85rem' }}>
                <div>
                  <span className="meta" style={{ display: 'block', marginBottom: '0.35rem' }}>
                    {ui.presetsHeading}
                  </span>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    {presetItems.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        className="btn"
                        onClick={() => applyPreset(preset.key)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pair" style={{ gap: '0.75rem' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.shapeLabel}</span>
                    <select
                      value={config.shape}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, shape: e.target.value as IconShape }))
                      }
                    >
                      {shapeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.symbolLabel}</span>
                    <select
                      value={config.symbol}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, symbol: e.target.value as IconSymbol }))
                      }
                    >
                      {symbolOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {config.symbol === 'monogram' && (
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.monogramLabel}</span>
                    <input
                      type="text"
                      value={config.monogram}
                      placeholder={ui.monogramPlaceholder}
                      maxLength={MAX_MONOGRAM_LENGTH}
                      onChange={(e) => setConfig((prev) => ({ ...prev, monogram: e.target.value }))}
                    />
                  </label>
                )}

                <div
                  style={{
                    borderTop: '1px solid var(--border, #e2e8f0)',
                    paddingTop: '0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                    }}
                  >
                    <IconSun size={16} aria-hidden />
                    {ui.lightThemeHeading}
                  </span>
                  <div className="pair" style={{ gap: '0.75rem' }}>
                    {config.shape !== 'none' && (
                      <ColorInputRow
                        label={ui.bgColorLabel}
                        value={hexInputs.lightBg}
                        error={colorErrors.lightBg}
                        onChange={(v) => updateColor('lightBg', v)}
                      />
                    )}
                    <ColorInputRow
                      label={ui.fgColorLabel}
                      value={hexInputs.lightFg}
                      error={colorErrors.lightFg}
                      onChange={(v) => updateColor('lightFg', v)}
                    />
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--border, #e2e8f0)',
                    paddingTop: '0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                      }}
                    >
                      <IconMoon size={16} aria-hidden />
                      {ui.darkThemeHeading}
                    </span>
                    <button type="button" className="btn" onClick={handleInvertForDark}>
                      <IconContrast size={15} aria-hidden />
                      {ui.invertForDarkBtn}
                    </button>
                  </div>
                  <div className="pair" style={{ gap: '0.75rem' }}>
                    {config.shape !== 'none' && (
                      <ColorInputRow
                        label={ui.bgColorLabel}
                        value={hexInputs.darkBg}
                        error={colorErrors.darkBg}
                        onChange={(v) => updateColor('darkBg', v)}
                      />
                    )}
                    <ColorInputRow
                      label={ui.fgColorLabel}
                      value={hexInputs.darkFg}
                      error={colorErrors.darkFg}
                      onChange={(v) => updateColor('darkFg', v)}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.85rem' }}>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.uploadHint}
                </p>
                <div className="pair" style={{ gap: '0.75rem' }}>
                  <div className="panel" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: '0.86rem' }}>
                      <IconSun size={15} aria-hidden />
                      {ui.uploadLightLabel}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <FaviconImg src={activeLightSrc} alt={ui.previewAltLight} size={36} />
                      <input
                        ref={lightFileInputRef}
                        type="file"
                        accept=".png,.svg,.ico,.webp,image/png,image/svg+xml,image/x-icon,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => handleUpload('light', e)}
                      />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => lightFileInputRef.current?.click()}
                      >
                        <IconUpload size={15} aria-hidden />
                        {ui.uploadChooseBtn}
                      </button>
                    </div>
                    {uploadedLight && (
                      <div className="row" style={{ gap: '0.4rem' }}>
                        <span className="meta" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {uploadedLight.name}
                        </span>
                        <button type="button" className="btn" onClick={() => setUploadedLight(null)}>
                          <IconX size={14} aria-hidden />
                          {ui.uploadRemoveBtn}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="panel" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: '0.86rem' }}>
                      <IconMoon size={15} aria-hidden />
                      {ui.uploadDarkLabel}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <FaviconImg src={activeDarkSrc} alt={ui.previewAltDark} size={36} />
                      <input
                        ref={darkFileInputRef}
                        type="file"
                        accept=".png,.svg,.ico,.webp,image/png,image/svg+xml,image/x-icon,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => handleUpload('dark', e)}
                      />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => darkFileInputRef.current?.click()}
                      >
                        <IconUpload size={15} aria-hidden />
                        {ui.uploadChooseBtn}
                      </button>
                    </div>
                    {uploadedDark && (
                      <div className="row" style={{ gap: '0.4rem' }}>
                        <span className="meta" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {uploadedDark.name}
                        </span>
                        <button type="button" className="btn" onClick={() => setUploadedDark(null)}>
                          <IconX size={14} aria-hidden />
                          {ui.uploadRemoveBtn}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {uploadError && (
                  <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600, fontSize: '0.84rem' }}>
                    {uploadError}
                  </p>
                )}

                <p className="meta" style={{ margin: 0 }}>
                  {ui.uploadFallbackNotice}
                </p>
              </div>
            )}
          </section>

          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.metaHeading}</h2>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.siteNameLabel}</span>
                <input
                  type="text"
                  value={config.siteName}
                  placeholder={ui.siteNamePlaceholder}
                  maxLength={MAX_SITE_NAME_LENGTH}
                  onChange={(e) => setConfig((prev) => ({ ...prev, siteName: e.target.value }))}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.shortNameLabel}</span>
                <input
                  type="text"
                  value={config.shortName}
                  placeholder={ui.shortNamePlaceholder}
                  maxLength={MAX_SHORT_NAME_LENGTH}
                  onChange={(e) => setConfig((prev) => ({ ...prev, shortName: e.target.value }))}
                />
              </label>
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.domainLabel}</span>
              <input
                type="text"
                dir="ltr"
                value={config.domain}
                placeholder={ui.domainPlaceholder}
                maxLength={MAX_DOMAIN_LENGTH}
                onChange={(e) => setConfig((prev) => ({ ...prev, domain: e.target.value }))}
              />
              {domainError && (
                <span role="alert" style={{ color: '#b91c1c', fontSize: '0.78rem', fontWeight: 500 }}>
                  {domainError}
                </span>
              )}
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.tabTitleLabel}</span>
              <input
                type="text"
                value={config.tabTitle}
                placeholder={ui.tabTitlePlaceholder}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(e) => setConfig((prev) => ({ ...prev, tabTitle: e.target.value }))}
              />
            </label>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <ColorInputRow
                label={ui.themeColorLabel}
                value={hexInputs.themeColor}
                error={colorErrors.themeColor}
                onChange={(v) => updateColor('themeColor', v)}
              />
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ui.manifestDisplayLabel}</span>
                <select
                  value={config.manifestDisplay}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      manifestDisplay: e.target.value as ManifestDisplay,
                    }))
                  }
                >
                  {displayOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        </div>

        {/* Right: Side-by-Side Light & Dark Browser Mockups */}
        <section className="panel stack" style={{ gap: '1.1rem', minWidth: 0 }}>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconEye size={19} aria-hidden />
            {ui.mockupsHeading}
          </h2>

          {/* 1. Chrome Desktop */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
              <IconDeviceDesktop size={16} aria-hidden />
              {ui.chromeSectionTitle}
            </span>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <ChromeMockup
                mode="light"
                iconSrc={activeLightSrc}
                alt={ui.previewAltLight}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
                newTabLabel={ui.newTabBtnLabel}
                closeLabel={ui.closeTabLabel}
                pinnedLabel={ui.pinnedLabel}
                modeLabel={ui.lightColumnLabel}
              />
              <ChromeMockup
                mode="dark"
                iconSrc={activeDarkSrc}
                alt={ui.previewAltDark}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
                newTabLabel={ui.newTabBtnLabel}
                closeLabel={ui.closeTabLabel}
                pinnedLabel={ui.pinnedLabel}
                modeLabel={ui.darkColumnLabel}
              />
            </div>
          </div>

          {/* 2. Safari Desktop */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>{ui.safariSectionTitle}</span>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <SafariMockup
                mode="light"
                iconSrc={activeLightSrc}
                alt={ui.previewAltLight}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
              />
              <SafariMockup
                mode="dark"
                iconSrc={activeDarkSrc}
                alt={ui.previewAltDark}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
              />
            </div>
          </div>

          {/* 3. Firefox Desktop */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>{ui.firefoxSectionTitle}</span>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <FirefoxMockup
                mode="light"
                iconSrc={activeLightSrc}
                alt={ui.previewAltLight}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
              />
              <FirefoxMockup
                mode="dark"
                iconSrc={activeDarkSrc}
                alt={ui.previewAltDark}
                tabTitle={displayTabTitle}
                inactiveTitle={ui.inactiveTabSampleTitle}
              />
            </div>
          </div>

          {/* 4. Bookmarks Bar */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>{ui.bookmarksSectionTitle}</span>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <BookmarksBarMockup
                mode="light"
                iconSrc={activeLightSrc}
                alt={ui.previewAltLight}
                siteLabel={displayShortName}
                docsLabel={ui.bookmarkDocs}
                analyticsLabel={ui.bookmarkAnalytics}
                designLabel={ui.bookmarkDesign}
              />
              <BookmarksBarMockup
                mode="dark"
                iconSrc={activeDarkSrc}
                alt={ui.previewAltDark}
                siteLabel={displayShortName}
                docsLabel={ui.bookmarkDocs}
                analyticsLabel={ui.bookmarkAnalytics}
                designLabel={ui.bookmarkDesign}
              />
            </div>
          </div>

          {/* 5. Mobile Home Screen */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
              <IconDeviceMobile size={16} aria-hidden />
              {ui.mobileSectionTitle}
            </span>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <MobileMaskMockup
                mode="light"
                iconSrc={activeLightSrc}
                alt={ui.previewAltLight}
                shortName={displayShortName}
                iosLabel={ui.iosLabel}
                androidLabel={ui.androidLabel}
              />
              <MobileMaskMockup
                mode="dark"
                iconSrc={activeDarkSrc}
                alt={ui.previewAltDark}
                shortName={displayShortName}
                iosLabel={ui.iosLabel}
                androidLabel={ui.androidLabel}
              />
            </div>
          </div>

          {/* 6. Google Search Result Snippet */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>{ui.serpSectionTitle}</span>
            <div
              style={{
                background: '#ffffff',
                color: '#202124',
                borderRadius: 10,
                border: '1px solid #dadce0',
                padding: '0.9rem 1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: '1px solid #dadce0',
                    background: '#f1f3f4',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  <FaviconImg src={activeLightSrc} alt={ui.previewAltLight} size={22} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 500, color: '#202124', lineHeight: 1.2 }}>
                    {config.siteName.trim() || safeDomain}
                  </div>
                  <div
                    dir="ltr"
                    style={{
                      fontSize: '0.75rem',
                      color: '#4d5156',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    https://{safeDomain} › {ui.serpBreadcrumbPath}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '1.05rem', color: '#1a0dab', fontWeight: 500, marginBottom: '0.2rem' }}>
                {displayTabTitle}
              </div>
              <p style={{ margin: 0, fontSize: '0.83rem', color: '#4d5156', lineHeight: 1.45 }}>
                {ui.serpSnippetText}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Contrast & Legibility Audit Table */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
          <IconContrast size={19} aria-hidden />
          {ui.auditHeading}
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colSurface}</th>
                <th>{ui.colMode}</th>
                <th>{ui.colChromeHex}</th>
                <th>{ui.colSurfaceRatio}</th>
                <th>{ui.colInnerRatio}</th>
                <th>{ui.colStatus}</th>
                <th>{ui.colNote}</th>
              </tr>
            </thead>
            <tbody>
              {audit.rows.map((row) => (
                <tr key={row.surface.id}>
                  <td style={{ fontWeight: 500 }}>{getSurfaceLabel(ui, row.surface.id)}</td>
                  <td>{row.surface.mode === 'light' ? ui.modeLightTag : ui.modeDarkTag}</td>
                  <td>
                    <span
                      dir="ltr"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: row.surface.bgHex,
                          border: '1px solid rgba(100,116,139,0.45)',
                          display: 'inline-block',
                        }}
                      />
                      {row.surface.bgHex}
                    </span>
                  </td>
                  <td>
                    <span dir="ltr">
                      {formatNumber(lang, row.surfaceRatio)}
                      {ui.unitRatioSuffix}
                    </span>
                  </td>
                  <td>
                    <span dir="ltr">
                      {row.innerRatio === null
                        ? ui.notApplicable
                        : `${formatNumber(lang, row.innerRatio)}${ui.unitRatioSuffix}`}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.16rem 0.5rem',
                        borderRadius: 999,
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        ...getGradeStyle(row.grade),
                      }}
                    >
                      {getGradeLabel(ui, row.grade)}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.83rem' }}>{getNoteLabel(ui, row.noteCode)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Multi-size Icon Checklist & PNG Exports */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
          <IconPhoto size={19} aria-hidden />
          {ui.sizesHeading}
        </h2>

        {pngError && (
          <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
            {pngError}
          </p>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.75rem',
          }}
        >
          {ICON_SIZE_CHECKLIST.map((spec) => {
            const previewSize = Math.min(spec.size, 64);
            return (
              <div
                key={spec.size}
                className="panel"
                style={{
                  padding: '0.8rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div className="row" style={{ gap: '0.4rem' }}>
                  <strong dir="ltr">
                    {spec.size}×{spec.size} {ui.unitPx}
                  </strong>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.12rem 0.45rem',
                      borderRadius: 999,
                      background: spec.required
                        ? 'rgba(37, 99, 235, 0.12)'
                        : 'rgba(100, 116, 139, 0.15)',
                      color: spec.required ? '#1d4ed8' : '#475569',
                    }}
                  >
                    {spec.required ? ui.badgeRequired : ui.badgeOptional}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div
                    style={{
                      padding: 6,
                      borderRadius: 8,
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <FaviconImg src={activeLightSrc} alt={ui.previewAltLight} size={previewSize} />
                  </div>
                  <div
                    style={{
                      padding: 6,
                      borderRadius: 8,
                      background: '#202124',
                      border: '1px solid #3c4043',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <FaviconImg src={activeDarkSrc} alt={ui.previewAltDark} size={previewSize} />
                  </div>
                </div>

                <div className="meta" style={{ fontSize: '0.8rem' }}>
                  {getSizeSurfaceLabel(ui, spec.surfaceKey)}
                </div>

                {spec.exportPng && (
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn primary"
                      disabled={exportingKey === `${spec.size}-light`}
                      onClick={() => void handleDownloadPng(spec, 'light')}
                    >
                      <IconDownload size={15} aria-hidden />
                      {ui.pngExportLightLabel}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={exportingKey === `${spec.size}-dark`}
                      onClick={() => void handleDownloadPng(spec, 'dark')}
                    >
                      <IconDownload size={15} aria-hidden />
                      {ui.pngExportDarkLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Code Exports Panel */}
      <section className="panel stack" style={{ gap: '1.1rem' }}>
        <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
          <IconCode size={19} aria-hidden />
          {ui.exportsHeading}
        </h2>

        {/* Adaptive SVG */}
        <div className="stack" style={{ gap: '0.45rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.exportSvgHeading}</strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={adaptiveSvg} common={common}>
                {ui.copySvgBtn}
              </Copy>
              <button type="button" className="btn primary" onClick={handleDownloadSvg}>
                <IconDownload size={16} aria-hidden />
                {ui.downloadSvgBtn}
              </button>
            </div>
          </div>
          <pre
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              maxWidth: '100%',
              padding: '0.75rem',
              borderRadius: 8,
              background: 'rgba(15, 23, 42, 0.05)',
              border: '1px solid var(--border, #cbd5e1)',
              fontSize: '0.79rem',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
            }}
          >
            <code className="output" dir="ltr">
              {adaptiveSvg}
            </code>
          </pre>
        </div>

        {/* HTML link pack */}
        <div className="stack" style={{ gap: '0.45rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.exportHtmlHeading}</strong>
            <Copy text={htmlPack} common={common}>
              {ui.copyHtmlBtn}
            </Copy>
          </div>
          <pre
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              maxWidth: '100%',
              padding: '0.75rem',
              borderRadius: 8,
              background: 'rgba(15, 23, 42, 0.05)',
              border: '1px solid var(--border, #cbd5e1)',
              fontSize: '0.79rem',
              whiteSpace: 'pre',
            }}
          >
            <code className="output" dir="ltr">
              {htmlPack}
            </code>
          </pre>
        </div>

        {/* Webmanifest JSON */}
        <div className="stack" style={{ gap: '0.45rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.exportManifestHeading}</strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={manifestJson} common={common}>
                {ui.copyManifestBtn}
              </Copy>
              <button type="button" className="btn primary" onClick={handleDownloadManifest}>
                <IconDownload size={16} aria-hidden />
                {ui.downloadManifestBtn}
              </button>
            </div>
          </div>
          <pre
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              maxWidth: '100%',
              padding: '0.75rem',
              borderRadius: 8,
              background: 'rgba(15, 23, 42, 0.05)',
              border: '1px solid var(--border, #cbd5e1)',
              fontSize: '0.79rem',
              whiteSpace: 'pre',
            }}
          >
            <code className="output" dir="ltr">
              {manifestJson}
            </code>
          </pre>
        </div>
      </section>
    </div>
  );
}
