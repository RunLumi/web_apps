import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconFileText,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconVolume,
  IconWorld,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  appendTranscriptSegment,
  BOUNDS,
  buildExportOutput,
  computeTranscriptStats,
  DICTATION_LANGUAGES,
  formatClock,
  getDictationLanguage,
  getExportMeta,
  processSpokenText,
  SAMPLE_SIMULATIONS,
  VOICE_COMMANDS,
  type CommandMode,
  type DictationLangCode,
  type DictationSegment,
  type ExportFormat,
  type VoiceCommandCategory,
} from './dictation';

type RecognitionState = 'idle' | 'listening' | 'paused';

type BrowserSpeechAlternative = {
  transcript: string;
  confidence: number;
};

type BrowserSpeechResult = {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechAlternative;
};

type BrowserSpeechResultList = {
  length: number;
  [index: number]: BrowserSpeechResult;
};

type BrowserSpeechEvent = {
  resultIndex: number;
  results: BrowserSpeechResultList;
};

type BrowserSpeechErrorEvent = {
  error: string;
  message?: string;
};

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: ((event: BrowserSpeechErrorEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, unknown>;
  const standard = win.SpeechRecognition;
  if (typeof standard === 'function') {
    return standard as BrowserSpeechRecognitionCtor;
  }
  const prefixed = win.webkitSpeechRecognition;
  if (typeof prefixed === 'function') {
    return prefixed as BrowserSpeechRecognitionCtor;
  }
  return null;
}

const CATEGORY_LABEL_KEYS: Record<VoiceCommandCategory, string> = {
  punctuation: 'refCatPunctuation',
  structure: 'refCatStructure',
  quote: 'refCatQuote',
};

const FORMAT_OPTIONS: readonly ExportFormat[] = ['txt', 'md', 'notes', 'srt'];

const FORMAT_LABEL_KEYS: Record<ExportFormat, string> = {
  txt: 'formatTxt',
  md: 'formatMd',
  notes: 'formatNotes',
  srt: 'formatSrt',
};

export default function App({ lang, ui, common }: AppProps) {
  const localeDir = getLocale(lang).dir;
  const isVi = lang === 'vi';
  const defaultDictationLang: DictationLangCode = isVi ? 'vi-VN' : 'en-US';
  const defaultCommandMode: CommandMode = isVi ? 'both' : 'both';

  const langSelectId = useId();
  const cmdModeId = useId();
  const titleInputId = useId();
  const manualPhraseId = useId();
  const transcriptId = useId();
  const exportFormatId = useId();

  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [checkedSupport, setCheckedSupport] = useState<boolean>(false);

  const [dictationLang, setDictationLang] = useState<DictationLangCode>(defaultDictationLang);
  const [commandMode, setCommandMode] = useState<CommandMode>(defaultCommandMode);
  const [smartPunctuation, setSmartPunctuation] = useState<boolean>(true);
  const [autoCapitalize, setAutoCapitalize] = useState<boolean>(true);
  const [continuous, setContinuous] = useState<boolean>(true);

  const [docTitle, setDocTitle] = useState<string>(ui.docTitleDefault);
  const [transcript, setTranscript] = useState<string>('');
  const [segments, setSegments] = useState<DictationSegment[]>([]);
  const [interimText, setInterimText] = useState<string>('');
  const [manualPhrase, setManualPhrase] = useState<string>('');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('txt');
  const [includeLogInMd, setIncludeLogInMd] = useState<boolean>(true);
  const [showRefTable, setShowRefTable] = useState<boolean>(false);

  const [recState, setRecState] = useState<RecognitionState>('idle');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [lastCommandsCount, setLastCommandsCount] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const stateRef = useRef<RecognitionState>('idle');
  const sessionStartRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const manualCursorMsRef = useRef<number>(0);
  const nextSegUidRef = useRef<number>(1);
  const errorTriggeredStopRef = useRef<boolean>(false);

  const transcriptRef = useRef<string>('');
  const segmentsRef = useRef<DictationSegment[]>([]);
  const dictationLangRef = useRef<DictationLangCode>(dictationLang);
  const smartPunctRef = useRef<boolean>(smartPunctuation);
  const autoCapRef = useRef<boolean>(autoCapitalize);
  const commandModeRef = useRef<CommandMode>(commandMode);
  const continuousRef = useRef<boolean>(continuous);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);
  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);
  useEffect(() => {
    dictationLangRef.current = dictationLang;
  }, [dictationLang]);
  useEffect(() => {
    smartPunctRef.current = smartPunctuation;
  }, [smartPunctuation]);
  useEffect(() => {
    autoCapRef.current = autoCapitalize;
  }, [autoCapitalize]);
  useEffect(() => {
    commandModeRef.current = commandMode;
  }, [commandMode]);
  useEffect(() => {
    continuousRef.current = continuous;
  }, [continuous]);
  useEffect(() => {
    stateRef.current = recState;
  }, [recState]);

  useEffect(() => {
    const ctor = getSpeechRecognitionCtor();
    setSpeechSupported(ctor !== null);
    setCheckedSupport(true);
  }, []);

  // Update recording timer while actively listening
  useEffect(() => {
    if (recState !== 'listening') return;
    if (sessionStartRef.current === null) {
      sessionStartRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      if (sessionStartRef.current !== null) {
        setElapsedMs(accumulatedMsRef.current + (Date.now() - sessionStartRef.current));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [recState]);

  const getCurrentElapsedMs = useCallback((): number => {
    if (stateRef.current === 'listening' && sessionStartRef.current !== null) {
      return accumulatedMsRef.current + (Date.now() - sessionStartRef.current);
    }
    return accumulatedMsRef.current;
  }, []);

  const commitElapsedNow = useCallback(() => {
    if (sessionStartRef.current !== null) {
      accumulatedMsRef.current += Date.now() - sessionStartRef.current;
      sessionStartRef.current = null;
    }
    setElapsedMs(accumulatedMsRef.current);
  }, []);

  const mapErrorCodeToMessage = useCallback(
    (code: NonNullable<ReturnType<typeof appendTranscriptSegment>['errorCode']>): string => {
      switch (code) {
        case 'EMPTY_PHRASE':
          return ui.errorPhraseEmpty;
        case 'PHRASE_TOO_LONG':
          return ui.errorPhraseTooLong;
        case 'TRANSCRIPT_TOO_LONG':
          return ui.errorTranscriptTooLong;
        case 'MAX_SEGMENTS':
          return ui.errorMaxSegments;
      }
    },
    [ui.errorMaxSegments, ui.errorPhraseEmpty, ui.errorPhraseTooLong, ui.errorTranscriptTooLong],
  );

  const appendPhrase = useCallback(
    (
      rawPhrase: string,
      options: { confidence?: number | null; explicitTimestampMs?: number } = {},
    ): boolean => {
      const langInfo = getDictationLanguage(dictationLangRef.current);
      const currentLiveMs = getCurrentElapsedMs();
      const timestampMs =
        options.explicitTimestampMs !== undefined
          ? options.explicitTimestampMs
          : currentLiveMs > 0
            ? currentLiveMs
            : manualCursorMsRef.current;

      const segId = `seg-${nextSegUidRef.current}-${timestampMs}`;
      const result = appendTranscriptSegment(
        transcriptRef.current,
        segmentsRef.current,
        rawPhrase,
        {
          timestampMs,
          confidence: options.confidence ?? null,
          segmentId: segId,
        },
        {
          smartPunctuation: smartPunctRef.current,
          autoCapitalize: autoCapRef.current,
          commandMode: commandModeRef.current,
          noWordSpaces: langInfo.noWordSpaces,
        },
      );

      if (!result.ok) {
        if (result.errorCode) {
          setErrorMessage(mapErrorCodeToMessage(result.errorCode));
        }
        return false;
      }

      nextSegUidRef.current += 1;
      transcriptRef.current = result.text;
      segmentsRef.current = result.segments;
      setTranscript(result.text);
      setSegments(result.segments);
      setLastCommandsCount(result.commandsApplied);
      setErrorMessage('');

      if (result.segment) {
        manualCursorMsRef.current = Math.max(
          manualCursorMsRef.current,
          timestampMs + result.segment.durationMs + 400,
        );
      }
      return true;
    },
    [getCurrentElapsedMs, mapErrorCodeToMessage],
  );

  const teardownRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      rec.onstart = null;
      rec.onend = null;
      rec.onresult = null;
      rec.onerror = null;
      try {
        rec.abort();
      } catch {
        // Ignore abort errors from inactive instances
      }
      recognitionRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      teardownRecognition();
    };
  }, [teardownRecognition]);

  const stopDictation = useCallback(() => {
    stateRef.current = 'idle';
    setRecState('idle');
    setInterimText('');
    commitElapsedNow();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }
    setStatusMessage(ui.recognitionStopped);
  }, [commitElapsedNow, ui.recognitionStopped]);

  const pauseDictation = useCallback(() => {
    stateRef.current = 'paused';
    setRecState('paused');
    setInterimText('');
    commitElapsedNow();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setStatusMessage(ui.recognitionPaused);
  }, [commitElapsedNow, ui.recognitionPaused]);

  const startDictation = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechSupported(false);
      setErrorMessage(ui.unsupportedTitle);
      return;
    }

    teardownRecognition();
    setErrorMessage('');
    errorTriggeredStopRef.current = false;

    const rec = new Ctor();
    rec.lang = dictationLangRef.current;
    rec.continuous = continuousRef.current;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      sessionStartRef.current = Date.now();
      stateRef.current = 'listening';
      setRecState('listening');
      setStatusMessage(ui.recognitionStarted);
    };

    rec.onresult = (event: BrowserSpeechEvent) => {
      const interimParts: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res[0];
        if (!alt || typeof alt.transcript !== 'string') continue;
        if (res.isFinal) {
          const conf =
            typeof alt.confidence === 'number' && alt.confidence > 0 ? alt.confidence : null;
          appendPhrase(alt.transcript, { confidence: conf });
        } else {
          interimParts.push(alt.transcript.trim());
        }
      }
      setInterimText(interimParts.join(' ').trim());
    };

    rec.onerror = (event: BrowserSpeechErrorEvent) => {
      const err = event.error;
      if (err === 'aborted') return;
      if (err === 'no-speech') {
        setStatusMessage(ui.errorNoSpeech);
        return;
      }
      errorTriggeredStopRef.current = true;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setErrorMessage(ui.errorNoMic);
      } else if (err === 'audio-capture') {
        setErrorMessage(ui.errorAudioCapture);
      } else if (err === 'network') {
        setErrorMessage(ui.errorNetwork);
      } else {
        setErrorMessage(ui.errorGeneric);
      }
      stateRef.current = 'paused';
      setRecState('paused');
      setInterimText('');
      commitElapsedNow();
    };

    rec.onend = () => {
      if (
        stateRef.current === 'listening' &&
        continuousRef.current &&
        !errorTriggeredStopRef.current
      ) {
        try {
          rec.lang = dictationLangRef.current;
          rec.start();
          return;
        } catch {
          // Fall through to pause state if restart is blocked
        }
      }
      if (stateRef.current === 'listening') {
        commitElapsedNow();
        stateRef.current = 'idle';
        setRecState('idle');
        setInterimText('');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setErrorMessage(ui.errorGeneric);
      recognitionRef.current = null;
      stateRef.current = 'idle';
      setRecState('idle');
    }
  }, [
    appendPhrase,
    commitElapsedNow,
    teardownRecognition,
    ui.errorAudioCapture,
    ui.errorGeneric,
    ui.errorNetwork,
    ui.errorNoMic,
    ui.errorNoSpeech,
    ui.recognitionStarted,
    ui.unsupportedTitle,
  ]);

  const handleLanguageChange = (nextCode: DictationLangCode) => {
    setDictationLang(nextCode);
    dictationLangRef.current = nextCode;
    if (recState === 'listening') {
      // Restart cleanly so SpeechRecognition picks up the new BCP-47 language tag
      pauseDictation();
      window.setTimeout(() => startDictation(), 120);
    }
  };

  const handleManualAppend = () => {
    const ok = appendPhrase(manualPhrase, { confidence: null });
    if (ok) {
      setManualPhrase('');
    }
  };

  const handleSimulation = (rawPhrase: string, confidence: number) => {
    const ok = appendPhrase(rawPhrase, { confidence });
    if (ok) {
      setStatusMessage('');
    }
  };

  const handleReformat = () => {
    if (!transcript.trim()) return;
    const processed = processSpokenText(transcript, {
      smartPunctuation: true,
      autoCapitalize,
      commandMode,
      previousEndedSentence: true,
      noWordSpaces: getDictationLanguage(dictationLang).noWordSpaces,
    });
    setTranscript(processed.text);
    transcriptRef.current = processed.text;
    setLastCommandsCount(processed.commandsApplied);
    setStatusMessage(ui.reformatDone);
    setErrorMessage('');
  };

  const handleDeleteSegment = (id: string) => {
    const next: DictationSegment[] = segments
      .filter((seg) => seg.id !== id)
      .map((seg, idx) => ({ ...seg, index: idx + 1 }));
    setSegments(next);
    segmentsRef.current = next;
    setStatusMessage(ui.segmentRemoved);
  };

  const handleClearAll = () => {
    stopDictation();
    setTranscript('');
    transcriptRef.current = '';
    setSegments([]);
    segmentsRef.current = [];
    setInterimText('');
    setManualPhrase('');
    setElapsedMs(0);
    accumulatedMsRef.current = 0;
    sessionStartRef.current = null;
    manualCursorMsRef.current = 0;
    setLastCommandsCount(0);
    setErrorMessage('');
    setStatusMessage(ui.clearConfirmHint);
  };

  const stats = useMemo(
    () => computeTranscriptStats(transcript, segments, elapsedMs, BOUNDS.defaultSpeakingWpm),
    [transcript, segments, elapsedMs],
  );

  const exportOutput = useMemo(
    () =>
      buildExportOutput(exportFormat, {
        title: docTitle.trim() || ui.docTitleDefault,
        text: transcript,
        segments,
        languageCode: dictationLang,
        includeLog: includeLogInMd,
        labels: {
          headingLanguage: ui.mdHeadingLanguage,
          headingTranscript: ui.mdHeadingTranscript,
          headingLog: ui.mdHeadingLog,
          wordsLabel: ui.mdWordsLabel,
          durationLabel: ui.mdDurationLabel,
          colTime: ui.colTime,
          colConfidence: ui.colConfidence,
          colText: ui.colPhrase,
          naLabel: ui.statNA,
        },
      }),
    [
      docTitle,
      dictationLang,
      exportFormat,
      includeLogInMd,
      segments,
      transcript,
      ui.colConfidence,
      ui.colPhrase,
      ui.colTime,
      ui.docTitleDefault,
      ui.mdDurationLabel,
      ui.mdHeadingLanguage,
      ui.mdHeadingLog,
      ui.mdHeadingTranscript,
      ui.mdWordsLabel,
      ui.statNA,
    ],
  );

  const exportMeta = useMemo(() => getExportMeta(exportFormat), [exportFormat]);
  const exportFileName = `${ui.exportFileStem}${exportFormat === 'notes' ? '-notes' : ''}.${exportMeta.extension}`;

  const statusLabel =
    !speechSupported && checkedSupport && recState === 'idle'
      ? ui.statusUnsupported
      : recState === 'listening'
        ? ui.statusListening
        : recState === 'paused'
          ? ui.statusPaused
          : ui.statusIdle;

  const statusBadgeStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.3rem 0.7rem',
    borderRadius: '999px',
    fontSize: '0.85rem',
    fontWeight: 600,
    backgroundColor:
      recState === 'listening'
        ? 'color-mix(in srgb, #dc2626 14%, transparent)'
        : recState === 'paused'
          ? 'color-mix(in srgb, #d97706 14%, transparent)'
          : !speechSupported && checkedSupport
            ? 'color-mix(in srgb, #d97706 12%, transparent)'
            : 'color-mix(in srgb, #16a34a 12%, transparent)',
    color:
      recState === 'listening'
        ? '#b91c1c'
        : recState === 'paused'
          ? '#b45309'
          : !speechSupported && checkedSupport
            ? '#b45309'
            : '#15803d',
  } as const;

  const simMeeting = SAMPLE_SIMULATIONS.find((s) => s.id === 'en-meeting');
  const simQuote = SAMPLE_SIMULATIONS.find((s) => s.id === 'en-quote');
  const simVi = SAMPLE_SIMULATIONS.find((s) => s.id === 'vi-note');

  const handlePrimaryToggle = () => {
    if (recState === 'listening') {
      pauseDictation();
    } else {
      startDictation();
    }
  };

  return (
    <div className="stack" style={{ direction: localeDir, gap: '1rem' }}>
      {/* Live Control Bar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
            <span style={statusBadgeStyle} role="status" aria-live="polite">
              {recState === 'listening' ? (
                <IconVolume size={16} aria-hidden="true" />
              ) : recState === 'paused' || (!speechSupported && checkedSupport) ? (
                <IconAlertTriangle size={16} aria-hidden="true" />
              ) : (
                <IconCircleCheck size={16} aria-hidden="true" />
              )}
              {statusLabel}
            </span>

            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 600,
              }}
            >
              <IconClock size={16} aria-hidden="true" />
              {formatClock(elapsedMs)}
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handlePrimaryToggle}
              disabled={!speechSupported && checkedSupport}
            >
              {recState === 'listening' ? (
                <IconPlayerPause size={18} aria-hidden="true" />
              ) : (
                <IconPlayerPlay size={18} aria-hidden="true" />
              )}
              {recState === 'listening'
                ? ui.pauseDictation
                : recState === 'paused'
                  ? ui.resumeDictation
                  : ui.startDictation}
            </button>

            <button
              type="button"
              className="btn"
              onClick={stopDictation}
              disabled={recState === 'idle'}
            >
              <IconPlayerStop size={18} aria-hidden="true" />
              {ui.stopDictation}
            </button>

            <button
              type="button"
              className="btn"
              onClick={handleClearAll}
              disabled={!transcript && segments.length === 0 && elapsedMs === 0 && !interimText}
            >
              <IconTrash size={18} aria-hidden="true" />
              {ui.clearSession}
            </button>
          </div>
        </div>

        {/* Interim live speech preview */}
        <div
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '0.5rem',
            border: '1px dashed var(--line, #d1d5db)',
            backgroundColor: 'var(--bg-soft, rgba(148, 163, 184, 0.08))',
            fontSize: '0.92rem',
            minHeight: '2.5rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.45rem',
          }}
        >
          <span className="meta" style={{ fontWeight: 600 }}>
            {ui.interimLabel}:
          </span>
          <span
            style={{
              fontStyle: interimText ? 'italic' : 'normal',
              opacity: interimText ? 1 : 0.72,
              wordBreak: 'break-word',
            }}
          >
            {interimText || (recState === 'listening' ? ui.interimPlaceholder : ui.interimInactive)}
          </span>
        </div>

        {/* Unsupported browser notice */}
        {checkedSupport && !speechSupported && (
          <div
            role="note"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '0.5rem',
              border: '1px solid color-mix(in srgb, #d97706 40%, transparent)',
              backgroundColor: 'color-mix(in srgb, #d97706 9%, transparent)',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong>{ui.unsupportedTitle}</strong>
              <span className="meta">{ui.unsupportedBody}</span>
            </div>
          </div>
        )}

        {/* Privacy honesty disclosure */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.6rem',
            padding: '0.65rem 0.85rem',
            borderRadius: '0.5rem',
            border: '1px solid color-mix(in srgb, #2563eb 28%, transparent)',
            backgroundColor: 'color-mix(in srgb, #2563eb 6%, transparent)',
            fontSize: '0.86rem',
          }}
        >
          <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div className="stack" style={{ gap: '0.15rem' }}>
            <strong>{ui.privacyTitle}</strong>
            <span className="meta">{ui.privacyBody}</span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid color-mix(in srgb, #dc2626 40%, transparent)',
              backgroundColor: 'color-mix(in srgb, #dc2626 9%, transparent)',
              color: '#b91c1c',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {!errorMessage && statusMessage && (
          <div role="status" aria-live="polite" className="meta" style={{ fontSize: '0.86rem' }}>
            {statusMessage}
          </div>
        )}
      </section>

      {/* Main Responsive Split Workspace */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left Column: Setup + Simulator + Reference */}
        <div className="stack" style={{ gap: '1rem' }}>
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.controlsHeading}
            </h2>

            <label htmlFor={langSelectId} className="stack" style={{ gap: '0.3rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.9rem', fontWeight: 500 }}>
                <IconWorld size={16} aria-hidden="true" />
                {ui.languageLabel}
              </span>
              <select
                id={langSelectId}
                value={dictationLang}
                onChange={(e) => handleLanguageChange(e.target.value as DictationLangCode)}
              >
                {DICTATION_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeLabel} — {item.code}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor={cmdModeId} className="stack" style={{ gap: '0.3rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.commandModeLabel}</span>
              <select
                id={cmdModeId}
                value={commandMode}
                onChange={(e) => setCommandMode(e.target.value as CommandMode)}
              >
                <option value="both">{ui.commandModeBoth}</option>
                <option value="en">{ui.commandModeEn}</option>
                <option value="vi">{ui.commandModeVi}</option>
              </select>
            </label>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={smartPunctuation}
                  onChange={(e) => setSmartPunctuation(e.target.checked)}
                />
                <span>{ui.smartPunctuationLabel}</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoCapitalize}
                  onChange={(e) => setAutoCapitalize(e.target.checked)}
                />
                <span>{ui.autoCapitalizeLabel}</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={continuous}
                  onChange={(e) => setContinuous(e.target.checked)}
                />
                <span>{ui.continuousLabel}</span>
              </label>
            </div>

            <label htmlFor={titleInputId} className="stack" style={{ gap: '0.3rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.docTitleLabel}</span>
              <input
                id={titleInputId}
                type="text"
                value={docTitle}
                maxLength={120}
                placeholder={ui.docTitlePlaceholder}
                onChange={(e) => setDocTitle(e.target.value)}
              />
            </label>
          </section>

          {/* Voice-Command Simulator & Manual Processor */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
              <IconSparkles size={19} aria-hidden="true" />
              {ui.simulatorHeading}
            </h2>
            <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
              {ui.simulatorHint}
            </p>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {simMeeting && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSimulation(simMeeting.rawPhrase, simMeeting.confidence)}
                >
                  {ui.simEnMeeting}
                </button>
              )}
              {simQuote && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSimulation(simQuote.rawPhrase, simQuote.confidence)}
                >
                  {ui.simEnQuote}
                </button>
              )}
              {simVi && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSimulation(simVi.rawPhrase, simVi.confidence)}
                >
                  {ui.simViNote}
                </button>
              )}
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label htmlFor={manualPhraseId} style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                {ui.manualPhraseLabel}
              </label>
              <textarea
                id={manualPhraseId}
                rows={2}
                value={manualPhrase}
                maxLength={BOUNDS.maxPhraseChars}
                placeholder={ui.manualPhrasePlaceholder}
                onChange={(e) => setManualPhrase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleManualAppend();
                  }
                }}
              />
              <div className="actions">
                <button type="button" className="btn primary" onClick={handleManualAppend}>
                  <IconSparkles size={16} aria-hidden="true" />
                  {ui.manualAppendBtn}
                </button>
              </div>
            </div>
          </section>

          {/* Spoken Punctuation Reference Table (Collapsible) */}
          <section className="panel stack" style={{ gap: '0.7rem' }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.commandRefHeading}</h2>
              <button
                type="button"
                className="btn"
                aria-expanded={showRefTable}
                onClick={() => setShowRefTable((prev) => !prev)}
              >
                {showRefTable ? ui.commandRefToggleHide : ui.commandRefToggleShow}
              </button>
            </div>

            {showRefTable && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.refSymbol}</th>
                      <th>{ui.refEnglish}</th>
                      <th>{ui.refVietnamese}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VOICE_COMMANDS.map((cmd) => (
                      <tr key={cmd.id}>
                        <td>
                          <code
                            className="output"
                            style={{
                              direction: 'ltr',
                              display: 'inline-block',
                              padding: '0.1rem 0.45rem',
                              fontWeight: 700,
                            }}
                          >
                            {cmd.tokenDisplay}
                          </code>
                          <span className="meta" style={{ display: 'block', fontSize: '0.76rem' }}>
                            {ui[CATEGORY_LABEL_KEYS[cmd.category]]}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.86rem' }}>{cmd.enPhrases.join(' / ')}</td>
                        <td style={{ fontSize: '0.86rem' }}>{cmd.viPhrases.join(' / ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Transcript + Metrics + Export + Log */}
        <div className="stack" style={{ gap: '1rem' }}>
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
            >
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
                <IconFileText size={19} aria-hidden="true" />
                {ui.transcriptHeading}
              </h2>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                {lastCommandsCount > 0 && (
                  <span
                    className="meta"
                    style={{ fontSize: '0.82rem', fontVariantNumeric: 'tabular-nums' }}
                    title={ui.lastCommandHint}
                  >
                    +{formatNumber(lang, lastCommandsCount)} {ui.commandsAppliedLabel}
                  </span>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={handleReformat}
                  disabled={!transcript.trim()}
                >
                  <IconRefresh size={16} aria-hidden="true" />
                  {ui.reformatBtn}
                </button>
                <Copy text={transcript} common={common} />
              </div>
            </div>

            <label htmlFor={transcriptId} style={{ display: 'none' }}>
              {ui.transcriptHeading}
            </label>
            <textarea
              id={transcriptId}
              rows={9}
              value={transcript}
              maxLength={BOUNDS.maxTranscriptChars}
              placeholder={ui.transcriptPlaceholder}
              onChange={(e) => {
                setTranscript(e.target.value);
                transcriptRef.current = e.target.value;
              }}
              style={{
                lineHeight: 1.65,
                fontSize: '0.98rem',
                resize: 'vertical',
                width: '100%',
              }}
            />
          </section>

          {/* Session Metrics */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.metricsHeading}</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '0.65rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.statWords}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.words)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statChars}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.characters)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSentences}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.sentences)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statEstDuration}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatClock(stats.estimatedDurationSeconds * 1000)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statRecTime}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatClock(elapsedMs)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statWpm}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {stats.liveWpm > 0 ? formatNumber(lang, stats.liveWpm) : ui.statNA}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statConfidence}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {stats.avgConfidence !== null
                    ? formatPercent(lang, stats.avgConfidence)
                    : ui.statNA}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSegments}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.segmentCount)}
                </strong>
              </div>
            </div>
          </section>

          {/* Export Output */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <Copy text={exportOutput} common={common} />
                <Download
                  common={common}
                  text={exportOutput}
                  name={exportFileName}
                  type={exportMeta.mimeType}
                />
              </div>
            </div>

            <div className="pair" style={{ alignItems: 'end', gap: '0.75rem' }}>
              <label htmlFor={exportFormatId} className="stack" style={{ gap: '0.3rem' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.exportFormatLabel}</span>
                <select
                  id={exportFormatId}
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                >
                  {FORMAT_OPTIONS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {ui[FORMAT_LABEL_KEYS[fmt]]}
                    </option>
                  ))}
                </select>
              </label>

              {exportFormat === 'md' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', paddingBottom: '0.45rem' }}>
                  <input
                    type="checkbox"
                    checked={includeLogInMd}
                    onChange={(e) => setIncludeLogInMd(e.target.checked)}
                  />
                  <span>{ui.includeLogInMd}</span>
                </label>
              )}
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta" style={{ fontSize: '0.84rem' }}>
                {ui.exportPreviewLabel}
              </span>
              {exportOutput ? (
                <pre
                  className="output"
                  style={{
                    direction: exportFormat === 'srt' || exportFormat === 'notes' ? 'ltr' : undefined,
                    margin: 0,
                    padding: '0.85rem',
                    maxHeight: '240px',
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    fontSize: '0.85rem',
                    lineHeight: 1.5,
                  }}
                >
                  {exportOutput}
                </pre>
              ) : (
                <p className="meta" style={{ margin: 0, fontSize: '0.88rem' }}>
                  {ui.exportEmpty}
                </p>
              )}
            </div>
          </section>

          {/* Timestamped Segment Log */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.logHeading}</h2>

            {segments.length === 0 ? (
              <p className="meta" style={{ margin: 0, fontSize: '0.9rem' }}>
                {ui.logEmpty}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colTime}</th>
                      <th>{ui.colConfidence}</th>
                      <th>{ui.colPhrase}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {segments.map((seg) => (
                      <tr key={seg.id}>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>{seg.index}</td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          {formatClock(seg.timestampMs)}
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          {seg.confidence !== null ? formatPercent(lang, seg.confidence) : ui.statNA}
                        </td>
                        <td style={{ minWidth: '180px', wordBreak: 'break-word' }}>
                          {seg.text.replace(/\n+/g, ' ')}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`${ui.deleteSegmentAria} #${seg.index}`}
                            onClick={() => handleDeleteSegment(seg.id)}
                            style={{ padding: '0.3rem 0.5rem' }}
                          >
                            <IconTrash size={15} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
