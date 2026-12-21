import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type ReactNode,
} from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconClipboard,
  IconCopy,
  IconEye,
  IconInfoCircle,
  IconLink,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconShieldCheck,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BARCODE_FORMATS,
  buildHistoryText,
  createScanEntry,
  dedupeAndAppendScan,
  DEMO_SCAN_PRESETS,
  exportHistoryCsv,
  exportHistoryJson,
  MAX_PAYLOAD_LENGTH,
  parseBarcodePayload,
  SUPPORTED_IMAGE_MIME_TYPES,
  validateImageFile,
  type BarcodeFormat,
  type Gs1RegionCode,
  type ImageValidationError,
  type ParseErrorCode,
  type ParsedResult,
  type PayloadKind,
  type RiskFlag,
  type ScanEntry,
  type ScanSource,
} from './barcodeParse';

type InputTab = 'image' | 'webcam' | 'payload';
type FacingMode = 'environment' | 'user';

type DetectedBarcodeLike = {
  rawValue?: string;
  format?: string;
};

type BarcodeDetectorLike = {
  detect(source: ImageBitmapSource): Promise<DetectedBarcodeLike[]>;
};

type BarcodeDetectorConstructorLike = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

type ImagePreviewState = {
  url: string;
  name: string;
  size: number;
  width: number;
  height: number;
  source: 'image' | 'paste';
  file: File;
};

type TorchTrackCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
};

type TorchConstraintSet = MediaTrackConstraintSet & {
  torch?: boolean;
};

const FORMAT_UI_KEYS: Record<BarcodeFormat, string> = {
  qr_code: 'fmtQrCode',
  ean_13: 'fmtEan13',
  ean_8: 'fmtEan8',
  upc_a: 'fmtUpcA',
  upc_e: 'fmtUpcE',
  code_128: 'fmtCode128',
  code_39: 'fmtCode39',
  code_93: 'fmtCode93',
  codabar: 'fmtCodabar',
  itf: 'fmtItf',
  data_matrix: 'fmtDataMatrix',
  aztec: 'fmtAztec',
  pdf417: 'fmtPdf417',
  unknown: 'fmtUnknown',
};

const KIND_UI_KEYS: Record<PayloadKind, string> = {
  url: 'kindUrl',
  wifi: 'kindWifi',
  vcard: 'kindVcard',
  email: 'kindEmail',
  sms: 'kindSms',
  phone: 'kindPhone',
  geo: 'kindGeo',
  event: 'kindEvent',
  gs1_gtin: 'kindGtin',
  text: 'kindText',
};

const SOURCE_UI_KEYS: Record<ScanSource, string> = {
  webcam: 'srcWebcam',
  image: 'srcImage',
  paste: 'srcPaste',
  manual: 'srcManual',
  demo: 'srcDemo',
};

const FLAG_UI_KEYS: Record<RiskFlag, string> = {
  insecure_http: 'flagInsecureHttp',
  user_info_in_url: 'flagUserInfo',
  ip_host_url: 'flagIpHost',
  non_standard_port: 'flagNonStandardPort',
  punycode_host: 'flagPunycode',
  open_wifi: 'flagOpenWifi',
  invalid_check_digit: 'flagInvalidCheckDigit',
  control_chars: 'flagControlChars',
};

const REGION_UI_KEYS: Record<Gs1RegionCode, string> = {
  isbn: 'gs1Isbn',
  issn: 'gs1Issn',
  us_ca: 'gs1UsCa',
  fr: 'gs1Fr',
  de: 'gs1De',
  jp: 'gs1Jp',
  uk: 'gs1Uk',
  cn: 'gs1Cn',
  kr: 'gs1Kr',
  vn: 'gs1Vn',
  au: 'gs1Au',
  in_store: 'gs1InStore',
  other: 'gs1Other',
};

const IMAGE_ERROR_UI_KEYS: Record<ImageValidationError, string> = {
  'empty-file': 'errEmptyFile',
  'unsupported-image': 'errUnsupportedImage',
  'image-too-large': 'errImageTooLarge',
};

const PARSE_ERROR_UI_KEYS: Record<ParseErrorCode, string> = {
  'empty-payload': 'errEmptyPayload',
  'payload-too-long': 'errPayloadTooLong',
};

const SELECTABLE_FORMATS: readonly BarcodeFormat[] = BARCODE_FORMATS.filter(
  (fmt) => fmt !== 'unknown',
);

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

function getBarcodeDetectorCtor(): BarcodeDetectorConstructorLike | null {
  if (typeof window === 'undefined') return null;
  if (!('BarcodeDetector' in window)) return null;
  const candidate = (window as unknown as Record<string, unknown>).BarcodeDetector;
  if (typeof candidate === 'function') {
    return candidate as BarcodeDetectorConstructorLike;
  }
  return null;
}

function buildEntryId(counterRef: { current: number }): string {
  counterRef.current += 1;
  return `scan-${Date.now()}-${counterRef.current}`;
}

function formatTimeOnly(lang: AppProps['lang'], timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(11, 19);
  }
}

function KeyValueRow({
  label,
  value,
  ltr = false,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  ltr?: boolean;
  mono?: boolean;
}) {
  return (
    <div
      className="row"
      style={{
        alignItems: 'flex-start',
        gap: '0.75rem',
        padding: '0.45rem 0',
        borderBottom: '1px solid var(--border, rgba(128,128,128,0.2))',
        flexWrap: 'wrap',
      }}
    >
      <span className="meta" style={{ minWidth: '8rem', fontWeight: 600 }}>
        {label}
      </span>
      <span
        style={{
          flex: '1 1 12rem',
          minWidth: 0,
          wordBreak: 'break-word',
          direction: ltr ? 'ltr' : undefined,
          textAlign: ltr ? 'left' : undefined,
          fontFamily: mono ? 'var(--font-mono, monospace)' : undefined,
          fontVariantNumeric: mono ? 'tabular-nums' : undefined,
        }}
      >
        {value}
      </span>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const counterRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanningFrameRef = useRef<boolean>(false);
  const previewUrlRef = useRef<string>('');
  const detectorRef = useRef<BarcodeDetectorLike | null>(null);

  const [activeTab, setActiveTab] = useState<InputTab>('image');
  const [detectorSupported, setDetectorSupported] = useState<boolean>(false);
  const [supportedFormats, setSupportedFormats] = useState<string[]>([]);

  const [dragActive, setDragActive] = useState<boolean>(false);
  const [imagePreview, setImagePreview] = useState<ImagePreviewState | null>(null);
  const [imageError, setImageError] = useState<string>('');
  const [imageNotice, setImageNotice] = useState<string>('');

  const [webcamRunning, setWebcamRunning] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchEnabled, setTorchEnabled] = useState<boolean>(false);
  const [webcamError, setWebcamError] = useState<string>('');
  const [webcamNotice, setWebcamNotice] = useState<string>('');

  const [manualFormat, setManualFormat] = useState<string>('auto');
  const [manualPayload, setManualPayload] = useState<string>('');
  const [payloadError, setPayloadError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');

  const [showWifiPassword, setShowWifiPassword] = useState<boolean>(false);
  const [dedupeEnabled, setDedupeEnabled] = useState<boolean>(true);
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [activeEntry, setActiveEntry] = useState<ScanEntry | null>(null);
  const [activeInferred, setActiveInferred] = useState<boolean>(false);
  const [activeFieldCount, setActiveFieldCount] = useState<number>(0);
  const [copiedRowId, setCopiedRowId] = useState<string>('');

  const dedupeRef = useRef<boolean>(dedupeEnabled);
  useEffect(() => {
    dedupeRef.current = dedupeEnabled;
  }, [dedupeEnabled]);

  const historyRef = useRef<ScanEntry[]>(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    let cancelled = false;
    const ctor = getBarcodeDetectorCtor();
    if (!ctor) {
      setDetectorSupported(false);
      setSupportedFormats([]);
      return;
    }
    setDetectorSupported(true);
    if (typeof ctor.getSupportedFormats === 'function') {
      ctor
        .getSupportedFormats()
        .then((formats) => {
          if (cancelled) return;
          setSupportedFormats(Array.isArray(formats) ? formats : []);
          try {
            detectorRef.current = formats.length > 0 ? new ctor({ formats }) : new ctor();
          } catch {
            detectorRef.current = new ctor();
          }
        })
        .catch(() => {
          if (cancelled) return;
          try {
            detectorRef.current = new ctor();
          } catch {
            setDetectorSupported(false);
          }
        });
    } else {
      try {
        detectorRef.current = new ctor();
      } catch {
        setDetectorSupported(false);
      }
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const stopWebcam = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    scanningFrameRef.current = false;
    const currentStream = streamRef.current;
    if (currentStream) {
      for (const track of currentStream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.srcObject = null;
    }
    setWebcamRunning(false);
    setTorchEnabled(false);
    setTorchSupported(false);
  }, []);

  useEffect(() => {
    return () => {
      stopWebcam();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = '';
      }
    };
  }, [stopWebcam]);

  const recordParsedResult = useCallback(
    (result: ParsedResult, source: ScanSource, selectEntry = true): boolean => {
      const entry = createScanEntry(result, source, buildEntryId(counterRef));
      const updated = dedupeAndAppendScan(historyRef.current, entry, dedupeRef.current);
      historyRef.current = updated.items;
      setHistory(updated.items);
      if (selectEntry) {
        setActiveEntry(entry);
        setActiveInferred(result.inferredFormat);
        setActiveFieldCount(result.fieldCount);
        setShowWifiPassword(false);
      }
      if (updated.duplicate) {
        setStatusNotice(ui.duplicateSkippedStatus);
      }
      return updated.duplicate;
    },
    [ui.duplicateSkippedStatus],
  );

  const decodeImageFile = useCallback(
    async (file: File, source: 'image' | 'paste') => {
      setImageError('');
      setImageNotice('');
      setStatusNotice('');

      const validation = validateImageFile({
        type: file.type,
        size: file.size,
        name: file.name,
      });
      if (!validation.ok) {
        setImageError(ui[IMAGE_ERROR_UI_KEYS[validation.error]] ?? validation.error);
        return;
      }

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = '';
      }
      const nextUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextUrl;

      let width = 0;
      let height = 0;
      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(file);
        width = bitmap.width;
        height = bitmap.height;
      } catch {
        setImageError(ui.scanImageError);
        URL.revokeObjectURL(nextUrl);
        previewUrlRef.current = '';
        setImagePreview(null);
        return;
      }

      setImagePreview({
        url: nextUrl,
        name: file.name || 'clipboard-image',
        size: file.size,
        width,
        height,
        source,
        file,
      });

      const ctor = getBarcodeDetectorCtor();
      const detector = detectorRef.current ?? (ctor ? new ctor() : null);
      if (!detector) {
        bitmap.close();
        setImageNotice(ui.decodeRequiresDetector);
        return;
      }
      detectorRef.current = detector;

      try {
        const detections = await detector.detect(bitmap);
        bitmap.close();
        if (!detections || detections.length === 0) {
          setImageNotice(ui.noBarcodeInImage);
          return;
        }
        let decodedCount = 0;
        for (const item of detections) {
          const rawVal = typeof item.rawValue === 'string' ? item.rawValue : '';
          if (!rawVal) continue;
          const parsed = parseBarcodePayload(rawVal, item.format);
          if (parsed.ok) {
            recordParsedResult(parsed, source, decodedCount === 0);
            decodedCount += 1;
          }
        }
        if (decodedCount === 0) {
          setImageNotice(ui.noBarcodeInImage);
        }
      } catch {
        bitmap.close();
        setImageError(ui.scanImageError);
      }
    },
    [recordParsedResult, ui],
  );

  const handleFileChange = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      void decodeImageFile(files[0], 'image');
    },
    [decodeImageFile],
  );

  const handleDrop = useCallback(
    (e: ReactDragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        setActiveTab('image');
        void decodeImageFile(files[0], 'image');
      }
    },
    [decodeImageFile],
  );

  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            setActiveTab('image');
            void decodeImageFile(file, 'paste');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [decodeImageFile]);

  const handleClearImage = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    }
    setImagePreview(null);
    setImageError('');
    setImageNotice('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const startWebcam = useCallback(
    async (mode: FacingMode) => {
      setWebcamError('');
      setWebcamNotice('');
      setStatusNotice('');
      stopWebcam();

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setWebcamError(ui.webcamUnavailableError);
        return;
      }

      const ctor = getBarcodeDetectorCtor();
      if (!ctor) {
        setWebcamError(ui.webcamDetectorRequired);
        return;
      }
      if (!detectorRef.current) {
        detectorRef.current = new ctor();
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play();
        }

        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
          const caps = videoTrack.getCapabilities() as TorchTrackCapabilities;
          setTorchSupported(Boolean('torch' in caps && caps.torch));
        } else {
          setTorchSupported(false);
        }

        setWebcamRunning(true);
        const facingLabel = mode === 'environment' ? ui.webcamFacingRear : ui.webcamFacingFront;
        setWebcamNotice(formatTemplate(ui.webcamActiveStatus, { facing: facingLabel }));

        scanTimerRef.current = window.setInterval(() => {
          const activeVideo = videoRef.current;
          const activeDetector = detectorRef.current;
          if (
            !activeVideo ||
            !activeDetector ||
            scanningFrameRef.current ||
            activeVideo.readyState < 2
          ) {
            return;
          }
          scanningFrameRef.current = true;
          activeDetector
            .detect(activeVideo)
            .then((detections) => {
              if (!detections || detections.length === 0) return;
              let hits = 0;
              for (const item of detections) {
                const rawVal = typeof item.rawValue === 'string' ? item.rawValue : '';
                if (!rawVal) continue;
                const parsed = parseBarcodePayload(rawVal, item.format);
                if (parsed.ok) {
                  recordParsedResult(parsed, 'webcam', hits === 0);
                  hits += 1;
                }
              }
              if (hits > 0) {
                setWebcamNotice(formatTemplate(ui.lastWebcamHit, { count: hits }));
              }
            })
            .catch(() => {
              // ignore transient frame decoding errors while video plays
            })
            .finally(() => {
              scanningFrameRef.current = false;
            });
        }, 350);
      } catch (err) {
        stopWebcam();
        if (err && typeof err === 'object' && 'name' in err && err.name === 'NotAllowedError') {
          setWebcamError(ui.webcamPermissionError);
        } else {
          setWebcamError(ui.webcamUnavailableError);
        }
      }
    },
    [recordParsedResult, stopWebcam, ui],
  );

  const handleFlipCamera = useCallback(() => {
    const nextMode: FacingMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (webcamRunning) {
      void startWebcam(nextMode);
    }
  }, [facingMode, startWebcam, webcamRunning]);

  const handleToggleTorch = useCallback(async () => {
    const currentStream = streamRef.current;
    if (!currentStream) return;
    const [track] = currentStream.getVideoTracks();
    if (!track || !torchSupported) {
      setWebcamNotice(ui.torchUnsupported);
      return;
    }
    const nextTorch = !torchEnabled;
    try {
      const constraint: TorchConstraintSet = { torch: nextTorch };
      await track.applyConstraints({ advanced: [constraint] });
      setTorchEnabled(nextTorch);
    } catch {
      setWebcamNotice(ui.torchUnsupported);
    }
  }, [torchEnabled, torchSupported, ui.torchUnsupported]);

  const handleTabSwitch = useCallback(
    (nextTab: InputTab) => {
      if (nextTab !== 'webcam' && webcamRunning) {
        stopWebcam();
      }
      setActiveTab(nextTab);
    },
    [stopWebcam, webcamRunning],
  );

  const handleInspectManual = useCallback(() => {
    setPayloadError('');
    setStatusNotice('');
    const result = parseBarcodePayload(manualPayload, manualFormat);
    if (!result.ok) {
      setPayloadError(ui[PARSE_ERROR_UI_KEYS[result.error]] ?? result.error);
      return;
    }
    recordParsedResult(result, 'manual', true);
  }, [manualFormat, manualPayload, recordParsedResult, ui]);

  const handleLoadDemos = useCallback(() => {
    setPayloadError('');
    setImageError('');
    setWebcamError('');
    const newEntries: ScanEntry[] = [];
    const baseTime = Date.now();
    for (let i = 0; i < DEMO_SCAN_PRESETS.length; i++) {
      const preset = DEMO_SCAN_PRESETS[i];
      const parsed = parseBarcodePayload(preset.raw, preset.format);
      if (parsed.ok) {
        newEntries.push(
          createScanEntry(
            parsed,
            'demo',
            buildEntryId(counterRef),
            baseTime - (DEMO_SCAN_PRESETS.length - 1 - i) * 1000,
          ),
        );
      }
    }
    const reversed = [...newEntries].reverse();
    let nextItems = historyRef.current;
    for (let i = reversed.length - 1; i >= 0; i--) {
      nextItems = dedupeAndAppendScan(nextItems, reversed[i], dedupeRef.current).items;
    }
    historyRef.current = nextItems;
    setHistory(nextItems);
    if (reversed.length > 0) {
      const showcase = reversed.find((entry) => entry.kind === 'gs1_gtin') ?? reversed[0];
      setActiveEntry(showcase);
      setActiveInferred(false);
      const reparsed = parseBarcodePayload(showcase.raw, showcase.format);
      setActiveFieldCount(reparsed.ok ? reparsed.fieldCount : 0);
      setShowWifiPassword(false);
      setManualPayload(showcase.raw);
      setManualFormat(showcase.format);
      setStatusNotice(formatTemplate(ui.demoLoadedStatus, { count: reversed.length }));
    }
  }, [ui.demoLoadedStatus]);

  const handleCopyRow = useCallback(async (entry: ScanEntry) => {
    try {
      await navigator.clipboard.writeText(entry.raw);
      setCopiedRowId(entry.id);
      window.setTimeout(() => {
        setCopiedRowId((curr) => (curr === entry.id ? '' : curr));
      }, 1800);
    } catch {
      // clipboard blocked — user can inspect & use manual Copy control
    }
  }, []);

  const csvExport = useMemo(() => exportHistoryCsv(history), [history]);
  const jsonExport = useMemo(() => exportHistoryJson(history), [history]);
  const textExport = useMemo(() => buildHistoryText(history), [history]);

  const integrityText = useMemo(() => {
    if (!activeEntry) return '—';
    if (activeEntry.checkDigitValid === true) return ui.checkValid;
    if (activeEntry.checkDigitValid === false) return ui.checkInvalid;
    if (activeEntry.flags.length > 0) {
      return formatTemplate(ui.statusWarn, { count: activeEntry.flags.length });
    }
    return ui.checkNa;
  }, [activeEntry, ui.checkInvalid, ui.checkNa, ui.checkValid, ui.statusWarn]);

  const renderStructuredDetails = (entry: ScanEntry): ReactNode => {
    const p = entry.parsed;
    switch (p.kind) {
      case 'url':
        return (
          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconLink size={16} aria-hidden="true" />
              <span>{ui.urlSafetyNote}</span>
            </div>
            <div>
              <KeyValueRow label={ui.fieldProtocol} value={p.protocol.toUpperCase()} ltr mono />
              <KeyValueRow label={ui.fieldHost} value={p.host} ltr mono />
              {p.port && <KeyValueRow label={ui.fieldPort} value={p.port} ltr mono />}
              <KeyValueRow label={ui.fieldPath} value={p.pathname || '/'} ltr mono />
              {p.hash && <KeyValueRow label={ui.fieldHash} value={p.hash} ltr mono />}
            </div>
            {p.params.length > 0 && (
              <div className="stack" style={{ gap: '0.35rem', marginTop: '0.35rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>{ui.fieldQueryParams}</strong>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.fieldParamKey}</th>
                        <th>{ui.fieldParamValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.params.map((param, idx) => (
                        <tr key={`${param.key}-${idx}`}>
                          <td style={{ direction: 'ltr', fontFamily: 'var(--font-mono, monospace)' }}>
                            {param.key}
                          </td>
                          <td
                            style={{
                              direction: 'ltr',
                              fontFamily: 'var(--font-mono, monospace)',
                              wordBreak: 'break-all',
                            }}
                          >
                            {param.value || ui.emptyValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );

      case 'wifi':
        return (
          <div>
            <KeyValueRow label={ui.fieldSsid} value={p.ssid || ui.emptyValue} ltr mono />
            <KeyValueRow label={ui.fieldAuth} value={p.auth} ltr mono />
            <KeyValueRow
              label={ui.fieldPassword}
              value={
                <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <code className="output" style={{ direction: 'ltr', padding: '0.15rem 0.4rem' }}>
                    {p.password
                      ? showWifiPassword
                        ? p.password
                        : '•'.repeat(Math.min(Math.max(p.password.length, 6), 16))
                      : ui.emptyValue}
                  </code>
                  {p.password && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '0.25rem 0.6rem', fontSize: '0.85rem' }}
                        onClick={() => setShowWifiPassword((prev) => !prev)}
                      >
                        <IconEye size={15} aria-hidden="true" />
                        {showWifiPassword ? ui.hidePassword : ui.showPassword}
                      </button>
                      <Copy text={p.password} common={common} />
                    </>
                  )}
                </div>
              }
            />
            <KeyValueRow label={ui.fieldHidden} value={p.hidden ? ui.boolYes : ui.boolNo} />
            {p.identity && <KeyValueRow label={ui.fieldIdentity} value={p.identity} ltr mono />}
            {p.phase2 && <KeyValueRow label={ui.fieldPhase2} value={p.phase2} ltr mono />}
          </div>
        );

      case 'vcard':
        return (
          <div>
            {p.version && <KeyValueRow label={ui.fieldVersion} value={p.version} ltr mono />}
            <KeyValueRow label={ui.fieldFullName} value={p.fullName || ui.emptyValue} />
            {p.org && <KeyValueRow label={ui.fieldOrg} value={p.org} />}
            {p.title && <KeyValueRow label={ui.fieldTitle} value={p.title} />}
            {p.phones.length > 0 && (
              <KeyValueRow label={ui.fieldPhones} value={p.phones.join(', ')} ltr mono />
            )}
            {p.emails.length > 0 && (
              <KeyValueRow label={ui.fieldEmails} value={p.emails.join(', ')} ltr mono />
            )}
            {p.urls.length > 0 && (
              <KeyValueRow label={ui.fieldUrls} value={p.urls.join(', ')} ltr mono />
            )}
            {p.address && <KeyValueRow label={ui.fieldAddress} value={p.address} />}
            {p.note && <KeyValueRow label={ui.fieldNote} value={p.note} />}
          </div>
        );

      case 'email':
        return (
          <div>
            <KeyValueRow
              label={ui.fieldTo}
              value={p.to.length > 0 ? p.to.join(', ') : ui.emptyValue}
              ltr
              mono
            />
            {p.cc.length > 0 && <KeyValueRow label={ui.fieldCc} value={p.cc.join(', ')} ltr mono />}
            {p.bcc.length > 0 && (
              <KeyValueRow label={ui.fieldBcc} value={p.bcc.join(', ')} ltr mono />
            )}
            {p.subject && <KeyValueRow label={ui.fieldSubject} value={p.subject} />}
            {p.body && <KeyValueRow label={ui.fieldBody} value={p.body} />}
          </div>
        );

      case 'sms':
        return (
          <div>
            <KeyValueRow
              label={ui.fieldRecipients}
              value={p.recipients.length > 0 ? p.recipients.join(', ') : ui.emptyValue}
              ltr
              mono
            />
            {p.body && <KeyValueRow label={ui.fieldBody} value={p.body} />}
          </div>
        );

      case 'phone':
        return <KeyValueRow label={ui.fieldNumber} value={p.number} ltr mono />;

      case 'geo':
        return (
          <div>
            <KeyValueRow
              label={ui.fieldLatitude}
              value={formatNumber(lang, p.latitude, { maximumFractionDigits: 6 })}
              ltr
              mono
            />
            <KeyValueRow
              label={ui.fieldLongitude}
              value={formatNumber(lang, p.longitude, { maximumFractionDigits: 6 })}
              ltr
              mono
            />
            {p.altitude !== null && (
              <KeyValueRow
                label={ui.fieldAltitude}
                value={formatNumber(lang, p.altitude, { maximumFractionDigits: 2 })}
                ltr
                mono
              />
            )}
            {p.query && <KeyValueRow label={ui.fieldGeoQuery} value={p.query} />}
          </div>
        );

      case 'event':
        return (
          <div>
            <KeyValueRow label={ui.fieldSummary} value={p.summary || ui.emptyValue} />
            {p.start && <KeyValueRow label={ui.fieldStart} value={p.start} ltr mono />}
            {p.end && <KeyValueRow label={ui.fieldEnd} value={p.end} ltr mono />}
            {p.location && <KeyValueRow label={ui.fieldLocation} value={p.location} />}
            {p.organizer && <KeyValueRow label={ui.fieldOrganizer} value={p.organizer} ltr mono />}
            {p.description && <KeyValueRow label={ui.fieldDescription} value={p.description} />}
            {p.uid && <KeyValueRow label={ui.fieldUid} value={p.uid} ltr mono />}
          </div>
        );

      case 'gs1_gtin':
        return (
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div>
              <KeyValueRow label={ui.fieldStandard} value={p.standard} ltr mono />
              <KeyValueRow label={ui.fieldDigits} value={p.digits} ltr mono />
              <KeyValueRow label={ui.fieldPrefix} value={p.prefix} ltr mono />
              <KeyValueRow label={ui.fieldRegion} value={ui[REGION_UI_KEYS[p.regionCode]]} />
              {p.upcEquivalent && (
                <KeyValueRow label={ui.fieldUpcEquiv} value={p.upcEquivalent} ltr mono />
              )}
              <KeyValueRow
                label={ui.fieldWeightedSum}
                value={formatNumber(lang, p.weightedSum)}
                ltr
                mono
              />
              <KeyValueRow
                label={ui.fieldExpectedDigit}
                value={formatNumber(lang, p.expectedCheckDigit)}
                ltr
                mono
              />
              <KeyValueRow
                label={ui.fieldActualDigit}
                value={
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontWeight: 700,
                      color: p.valid ? 'var(--ok, #059669)' : 'var(--err, #dc2626)',
                    }}
                  >
                    {p.valid ? (
                      <IconCircleCheck size={16} aria-hidden="true" />
                    ) : (
                      <IconAlertTriangle size={16} aria-hidden="true" />
                    )}
                    {formatNumber(lang, p.actualCheckDigit)} ({p.valid ? ui.checkValid : ui.checkInvalid})
                  </span>
                }
                ltr
                mono
              />
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.gtinBreakdownTitle}</strong>
              <div className="table-scroll">
                <table style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <thead>
                    <tr>
                      <th>{ui.colPos}</th>
                      <th>{ui.colDigit}</th>
                      <th>{ui.colWeight}</th>
                      <th>{ui.colProduct}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.breakdown.map((row) => (
                      <tr key={row.position}>
                        <td style={{ direction: 'ltr' }}>{row.position}</td>
                        <td style={{ direction: 'ltr', fontWeight: 600 }}>{row.digit}</td>
                        <td style={{ direction: 'ltr' }}>×{row.weight}</td>
                        <td style={{ direction: 'ltr', fontWeight: 600 }}>{row.product}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'text':
        return (
          <div>
            <KeyValueRow label={ui.fieldLines} value={formatNumber(lang, p.lineCount)} mono />
            <KeyValueRow label={ui.fieldChars} value={formatNumber(lang, p.charCount)} mono />
          </div>
        );
    }
  };

  return (
    <div className="stack" dir={dir} style={{ gap: '1rem' }}>
      <div className="panel stack" style={{ gap: '0.6rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {detectorSupported ? (
              <IconCircleCheck size={18} aria-hidden="true" style={{ color: 'var(--ok, #059669)' }} />
            ) : (
              <IconInfoCircle size={18} aria-hidden="true" />
            )}
            <strong>{detectorSupported ? ui.detectorReady : ui.detectorMissingTitle}</strong>
            {detectorSupported && supportedFormats.length > 0 && (
              <span className="meta">
                {formatTemplate(ui.detectorReadyFormats, {
                  count: formatNumber(lang, supportedFormats.length),
                })}
              </span>
            )}
          </div>
          <span
            className="meta"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <IconShieldCheck size={16} aria-hidden="true" />
            {ui.privacyBadge}
          </span>
        </div>
        {!detectorSupported && <p className="meta" style={{ margin: 0 }}>{ui.detectorMissingBody}</p>}
      </div>

      <div className="split">
        {/* Left: Input & Scanner */}
        <div className="panel stack" style={{ gap: '1rem' }}>
          <div className="actions" role="tablist" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'image'}
              className={`btn ${activeTab === 'image' ? 'primary' : ''}`}
              onClick={() => handleTabSwitch('image')}
            >
              <IconUpload size={17} aria-hidden="true" />
              {ui.tabImage}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'webcam'}
              className={`btn ${activeTab === 'webcam' ? 'primary' : ''}`}
              onClick={() => handleTabSwitch('webcam')}
            >
              <IconEye size={17} aria-hidden="true" />
              {ui.tabWebcam}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'payload'}
              className={`btn ${activeTab === 'payload' ? 'primary' : ''}`}
              onClick={() => handleTabSwitch('payload')}
            >
              <IconClipboard size={17} aria-hidden="true" />
              {ui.tabPayload}
            </button>
          </div>

          {activeTab === 'image' && (
            <div className="stack" style={{ gap: '0.8rem' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept={SUPPORTED_IMAGE_MIME_TYPES.join(',')}
                style={{ display: 'none' }}
                onChange={(e) => handleFileChange(e.target.files)}
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                style={{
                  border: `2px dashed ${dragActive ? 'var(--accent, #2563eb)' : 'var(--border, rgba(128,128,128,0.4))'}`,
                  borderRadius: '0.75rem',
                  padding: '1.5rem 1rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: dragActive ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                }}
              >
                <div className="stack" style={{ gap: '0.4rem', alignItems: 'center' }}>
                  <IconUpload size={28} aria-hidden="true" />
                  <strong>{ui.dropTitle}</strong>
                  <span className="meta">{ui.dropHint}</span>
                </div>
              </div>

              <p className="meta" style={{ margin: 0 }}>{ui.pasteHint}</p>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={17} aria-hidden="true" />
                  {ui.chooseImageBtn}
                </button>
                <button type="button" className="btn" onClick={handleLoadDemos}>
                  <IconSparkles size={17} aria-hidden="true" />
                  {ui.loadDemoBtn}
                </button>
                {imagePreview && (
                  <>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void decodeImageFile(imagePreview.file, imagePreview.source)}
                    >
                      <IconRefresh size={17} aria-hidden="true" />
                      {ui.rescanImageBtn}
                    </button>
                    <button type="button" className="btn" onClick={handleClearImage}>
                      <IconTrash size={17} aria-hidden="true" />
                      {ui.clearImageBtn}
                    </button>
                  </>
                )}
              </div>

              {imageError && (
                <div className="panel" role="alert" style={{ borderColor: 'var(--err, #dc2626)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconAlertTriangle size={17} aria-hidden="true" />
                    {imageError}
                  </span>
                </div>
              )}

              {imageNotice && (
                <div className="panel" role="status">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconInfoCircle size={17} aria-hidden="true" />
                    {imageNotice}
                  </span>
                </div>
              )}

              {imagePreview && (
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <div
                    style={{
                      position: 'relative',
                      borderRadius: '0.6rem',
                      overflow: 'hidden',
                      background: 'rgba(128,128,128,0.1)',
                      textAlign: 'center',
                    }}
                  >
                    <img
                      src={imagePreview.url}
                      alt={imagePreview.name}
                      style={{ maxWidth: '100%', maxHeight: '260px', objectFit: 'contain', display: 'inline-block' }}
                    />
                  </div>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.imageMeta, {
                      name: imagePreview.name,
                      size: formatBytes(lang, imagePreview.size),
                      width: formatNumber(lang, imagePreview.width),
                      height: formatNumber(lang, imagePreview.height),
                    })}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'webcam' && (
            <div className="stack" style={{ gap: '0.8rem' }}>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '4 / 3',
                  borderRadius: '0.75rem',
                  overflow: 'hidden',
                  background: '#0f172a',
                }}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <svg
                  viewBox="0 0 320 240"
                  role="img"
                  aria-label={ui.reticleAria}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                  }}
                >
                  <path
                    d="M72 90 V62 H104 M216 62 H248 V90 M248 150 V178 H216 M104 178 H72 V150"
                    fill="none"
                    stroke={webcamRunning ? '#34d399' : '#94a3b8'}
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  {webcamRunning && (
                    <line
                      x1="82"
                      y1="120"
                      x2="238"
                      y2="120"
                      stroke="#34d399"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                      opacity="0.85"
                    />
                  )}
                </svg>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {!webcamRunning ? (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => void startWebcam(facingMode)}
                  >
                    <IconPlayerPlay size={17} aria-hidden="true" />
                    {ui.startWebcam}
                  </button>
                ) : (
                  <button type="button" className="btn primary" onClick={stopWebcam}>
                    <IconPlayerStop size={17} aria-hidden="true" />
                    {ui.stopWebcam}
                  </button>
                )}
                <button type="button" className="btn" onClick={handleFlipCamera}>
                  <IconRefresh size={17} aria-hidden="true" />
                  {ui.flipCamera}
                </button>
                {webcamRunning && (
                  <button
                    type="button"
                    className="btn"
                    disabled={!torchSupported}
                    onClick={() => void handleToggleTorch()}
                  >
                    <IconSparkles size={17} aria-hidden="true" />
                    {torchEnabled ? ui.torchOff : ui.torchOn}
                  </button>
                )}
                <button type="button" className="btn" onClick={handleLoadDemos}>
                  <IconSparkles size={17} aria-hidden="true" />
                  {ui.loadDemoBtn}
                </button>
              </div>

              <p className="meta" style={{ margin: 0 }}>{ui.webcamHint}</p>

              {webcamError && (
                <div className="panel" role="alert" style={{ borderColor: 'var(--err, #dc2626)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconAlertTriangle size={17} aria-hidden="true" />
                    {webcamError}
                  </span>
                </div>
              )}

              {webcamNotice && (
                <div className="panel" role="status">
                  <span>{webcamNotice}</span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'payload' && (
            <div className="stack" style={{ gap: '0.8rem' }}>
              <label className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.formatLabel}</span>
                <select
                  value={manualFormat}
                  onChange={(e) => setManualFormat(e.target.value)}
                >
                  <option value="auto">{ui.formatAuto}</option>
                  {SELECTABLE_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {ui[FORMAT_UI_KEYS[fmt]]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.payloadLabel}</span>
                <textarea
                  rows={6}
                  maxLength={MAX_PAYLOAD_LENGTH + 1}
                  value={manualPayload}
                  placeholder={ui.payloadPlaceholder}
                  onChange={(e) => setManualPayload(e.target.value)}
                  style={{ direction: 'ltr', fontFamily: 'var(--font-mono, monospace)' }}
                />
              </label>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn primary" onClick={handleInspectManual}>
                  <IconEye size={17} aria-hidden="true" />
                  {ui.inspectBtn}
                </button>
                <button type="button" className="btn" onClick={handleLoadDemos}>
                  <IconSparkles size={17} aria-hidden="true" />
                  {ui.loadDemoBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setManualPayload('');
                    setPayloadError('');
                    setStatusNotice('');
                  }}
                >
                  <IconTrash size={17} aria-hidden="true" />
                  {ui.clearInputBtn}
                </button>
              </div>

              {payloadError && (
                <div className="panel" role="alert" style={{ borderColor: 'var(--err, #dc2626)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconAlertTriangle size={17} aria-hidden="true" />
                    {payloadError}
                  </span>
                </div>
              )}
            </div>
          )}

          {statusNotice && (
            <div className="meta" role="status" style={{ fontWeight: 500 }}>
              {statusNotice}
            </div>
          )}
        </div>

        {/* Right: Forensic Payload Inspector */}
        <div className="panel stack" style={{ gap: '0.9rem' }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{ui.inspectorTitle}</h2>
            {activeEntry && (
              <span className="meta">
                {formatTemplate(ui.fieldsCountLabel, { count: formatNumber(lang, activeFieldCount) })}
              </span>
            )}
          </div>

          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statType}</span>
              <strong>{activeEntry ? ui[KIND_UI_KEYS[activeEntry.kind]] : '—'}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFormat}</span>
              <strong>
                {activeEntry ? ui[FORMAT_UI_KEYS[activeEntry.format]] : '—'}
                {activeEntry && (
                  <span className="meta" style={{ fontWeight: 400, marginInlineStart: '0.35rem' }}>
                    ({activeInferred ? ui.inferredTag : ui.detectedTag})
                  </span>
                )}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statSize}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {activeEntry
                  ? `${formatNumber(lang, activeEntry.byteLength)} ${ui.bytesUnit}`
                  : '—'}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCheck}</span>
              <strong>{integrityText}</strong>
            </div>
          </div>

          {!activeEntry ? (
            <div className="panel stack" style={{ gap: '0.55rem', alignItems: 'flex-start' }}>
              <strong>{ui.emptyInspectorTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>{ui.emptyInspectorBody}</p>
              <button type="button" className="btn primary" onClick={handleLoadDemos}>
                <IconSparkles size={17} aria-hidden="true" />
                {ui.loadDemoBtn}
              </button>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.9rem' }}>
              {renderStructuredDetails(activeEntry)}

              <div className="stack" style={{ gap: '0.4rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>{ui.flagsTitle}</strong>
                {activeEntry.flags.length === 0 ? (
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      color: 'var(--ok, #059669)',
                    }}
                  >
                    <IconCircleCheck size={16} aria-hidden="true" />
                    {ui.noFlags}
                  </span>
                ) : (
                  <ul className="stack" style={{ margin: 0, paddingInlineStart: '1.1rem', gap: '0.3rem' }}>
                    {activeEntry.flags.map((flag) => (
                      <li key={flag} style={{ color: 'var(--warn, #b45309)' }}>
                        {ui[FLAG_UI_KEYS[flag]]}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <div
                  className="row"
                  style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                >
                  <strong style={{ fontSize: '0.9rem' }}>{ui.rawPayloadTitle}</strong>
                  <Copy text={activeEntry.raw} common={common} />
                </div>
                <code
                  className="output"
                  style={{
                    direction: 'ltr',
                    textAlign: 'left',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                    display: 'block',
                  }}
                >
                  {activeEntry.raw}
                </code>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: In-Memory Session Scan History */}
      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <IconTable size={19} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{ui.historyTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.historyCountLabel, { count: formatNumber(lang, history.length) })}
            </span>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={dedupeEnabled}
              onChange={(e) => setDedupeEnabled(e.target.checked)}
            />
            <span>{ui.dedupeToggle}</span>
          </label>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={textExport} common={common}>
            {ui.copyAllBtn}
          </Copy>
          <Download
            common={common}
            text={history.length > 0 ? csvExport : ''}
            name="qr-barcode-scans.csv"
            type="text/csv"
          />
          <Download
            common={common}
            text={history.length > 0 ? jsonExport : ''}
            name="qr-barcode-scans.json"
            type="application/json"
          />
          <button
            type="button"
            className="btn"
            disabled={history.length === 0}
            onClick={() => {
              historyRef.current = [];
              setHistory([]);
              setActiveEntry(null);
              setStatusNotice('');
            }}
          >
            <IconTrash size={17} aria-hidden="true" />
            {ui.clearHistoryBtn}
          </button>
        </div>

        {history.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>{ui.historyEmpty}</p>
        ) : (
          <div className="table-scroll">
            <table style={{ fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th>{ui.colTime}</th>
                  <th>{ui.colSource}</th>
                  <th>{ui.colFormat}</th>
                  <th>{ui.colType}</th>
                  <th>{ui.colSummary}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => {
                  const isActive = activeEntry?.id === entry.id;
                  const statusLabel =
                    entry.checkDigitValid === false
                      ? ui.statusInvalid
                      : entry.flags.length > 0
                        ? formatTemplate(ui.statusWarn, { count: entry.flags.length })
                        : ui.statusOk;
                  return (
                    <tr
                      key={entry.id}
                      style={{
                        background: isActive ? 'rgba(37, 99, 235, 0.07)' : undefined,
                      }}
                    >
                      <td style={{ whiteSpace: 'nowrap', direction: 'ltr' }}>
                        {formatTimeOnly(lang, entry.timestamp)}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{ui[SOURCE_UI_KEYS[entry.source]]}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{ui[FORMAT_UI_KEYS[entry.format]]}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{ui[KIND_UI_KEYS[entry.kind]]}</td>
                      <td
                        style={{
                          maxWidth: '18rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          direction: 'ltr',
                        }}
                      >
                        {entry.summary}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{statusLabel}</td>
                      <td>
                        <div className="actions" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                            onClick={() => {
                              setActiveEntry(entry);
                              setActiveInferred(false);
                              const reparsed = parseBarcodePayload(entry.raw, entry.format);
                              setActiveFieldCount(reparsed.ok ? reparsed.fieldCount : 0);
                              setShowWifiPassword(false);
                            }}
                          >
                            <IconEye size={14} aria-hidden="true" />
                            {ui.inspectRowBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                            aria-label={common.copy}
                            onClick={() => void handleCopyRow(entry)}
                          >
                            {copiedRowId === entry.id ? (
                              <IconCheck size={14} aria-hidden="true" />
                            ) : (
                              <IconCopy size={14} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
