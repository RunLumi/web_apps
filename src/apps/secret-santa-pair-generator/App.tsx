import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconCopy,
  IconDice5,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLink,
  IconLock,
  IconLockOpen,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  DEFAULT_EXCLUSIONS,
  DEFAULT_PARTICIPANTS,
  DEFAULT_SEED_TEXT,
  buildCsvExport,
  buildInviteMessage,
  buildJsonExport,
  decryptRevealLink,
  encryptAssignments,
  extractCycleIndexChains,
  extractRevealHashFromUrl,
  parseParticipantLines,
  solveSecretSanta,
  type Assignment,
  type DrawMode,
  type DrawSuccess,
  type EncryptedLinkRecord,
  type EventDetails,
  type ExclusionRule,
  type Participant,
  type RevealPayload,
} from './secretSanta';

type TabId = 'organizer' | 'reveal';

type CopyFeedback = {
  id: string;
  state: 'copied' | 'failed';
  fallbackText?: string;
} | null;

const CYCLE_COLORS: readonly string[] = [
  '#059669',
  '#b91c1c',
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#0d9488',
];

function tpl(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, val] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(val));
  }
  return out;
}

function defaultEventFromUi(ui: Record<string, string>): EventDetails {
  return {
    title: ui.defaultEventTitle ?? '',
    budget: ui.defaultEventBudget ?? '',
    date: ui.defaultEventDate ?? '',
    location: ui.defaultEventLocation ?? '',
    notes: ui.defaultEventNotes ?? '',
  };
}

function randomSeedString(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return String(buf[0] % 1_000_000);
  }
  return String(Date.now() % 1_000_000);
}

function buildFullRevealUrl(fragment: string): string {
  if (typeof window === 'undefined') return fragment;
  return `${window.location.origin}${window.location.pathname}${fragment}`;
}

function shortenFragment(fragment: string): string {
  if (fragment.length <= 44) return fragment;
  return `${fragment.slice(0, 26)}…${fragment.slice(-12)}`;
}

function shortenLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

function CycleDiagramSvg({
  assignments,
  showSpoilers,
  ui,
}: {
  assignments: readonly Assignment[];
  showSpoilers: boolean;
  ui: Record<string, string>;
}) {
  const chains = useMemo(() => extractCycleIndexChains(assignments), [assignments]);
  const cols = chains.length <= 1 ? 1 : chains.length <= 4 ? 2 : 3;
  const rows = Math.ceil(chains.length / cols);
  const cellW = cols === 1 ? 320 : 210;
  const cellH = cols === 1 ? 230 : 190;
  const width = cols * cellW;
  const height = rows * cellH;

  const ariaLabel = tpl(ui.cycleDiagramAria, {
    count: assignments.length,
    cycles: chains.length,
  });

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        maxWidth: cols === 1 ? '360px' : '100%',
        height: 'auto',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
      }}
    >
      <defs>
        {CYCLE_COLORS.map((color, idx) => (
          <marker
            key={color}
            id={`ss-arrow-${idx}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={color} />
          </marker>
        ))}
      </defs>

      {chains.map((chain, cIdx) => {
        const col = cIdx % cols;
        const row = Math.floor(cIdx / cols);
        const cx = col * cellW + cellW / 2;
        const cy = row * cellH + cellH / 2;
        const k = chain.length;
        const radius = cols === 1 ? (k > 14 ? 86 : 74) : 58;
        const nodeR = k > 20 ? 9 : k > 10 ? 12 : cols === 1 ? 18 : 14;
        const colorIdx = cIdx % CYCLE_COLORS.length;
        const color = CYCLE_COLORS[colorIdx];

        const coords = chain.map((_, i) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * i) / k;
          return {
            x: cx + radius * Math.cos(angle),
            y: cy + radius * Math.sin(angle),
          };
        });

        return (
          <g key={`cycle-${cIdx}`}>
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={color}
              strokeOpacity={0.14}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />

            {coords.map((pt, i) => {
              const next = coords[(i + 1) % k];
              const dx = next.x - pt.x;
              const dy = next.y - pt.y;
              const dist = Math.hypot(dx, dy) || 1;
              const padStart = nodeR + 2;
              const padEnd = nodeR + 5;
              const x1 = pt.x + (dx / dist) * padStart;
              const y1 = pt.y + (dy / dist) * padStart;
              const x2 = next.x - (dx / dist) * padEnd;
              const y2 = next.y - (dy / dist) * padEnd;
              return (
                <line
                  key={`edge-${cIdx}-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={color}
                  strokeWidth={k > 16 ? 1.2 : 1.8}
                  strokeOpacity={0.82}
                  markerEnd={`url(#ss-arrow-${colorIdx})`}
                />
              );
            })}

            {chain.map((memberIdx, i) => {
              const pt = coords[i];
              const rawLabel = showSpoilers
                ? shortenLabel(assignments[memberIdx].giverName, k > 10 ? 5 : 8)
                : String(memberIdx + 1);
              return (
                <g key={`node-${cIdx}-${i}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={nodeR}
                    fill={color}
                    fillOpacity={0.14}
                    stroke={color}
                    strokeWidth={1.8}
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 3.5}
                    textAnchor="middle"
                    fontSize={showSpoilers ? (k > 10 ? 8.5 : 9.5) : k > 14 ? 8.5 : 10.5}
                    fontWeight={700}
                    fill="currentColor"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {rawLabel}
                  </text>
                </g>
              );
            })}

            <text
              x={cx}
              y={cy + 4}
              textAnchor="middle"
              fontSize={cols === 1 ? 12 : 10.5}
              fontWeight={600}
              fill={color}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              ×{k}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function GiftBoxIllustration({
  unwrapped,
  ariaLabel,
}: {
  unwrapped: boolean;
  ariaLabel: string;
}) {
  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="0 0 180 150"
      style={{
        width: '160px',
        height: '134px',
        display: 'block',
        margin: '0 auto',
        overflow: 'visible',
        direction: 'ltr',
      }}
    >
      {/* Shadow */}
      <ellipse cx="90" cy="134" rx="56" ry="9" fill="currentColor" fillOpacity={0.12} />

      {/* Sparkles when unwrapped */}
      <g
        style={{
          opacity: unwrapped ? 1 : 0,
          transform: unwrapped ? 'translateY(-6px) scale(1)' : 'translateY(12px) scale(0.6)',
          transformOrigin: '90px 55px',
          transition: 'opacity 360ms ease, transform 420ms cubic-bezier(0.2, 0.9, 0.3, 1.2)',
        }}
      >
        <circle cx="42" cy="40" r="3.5" fill="#f59e0b" />
        <circle cx="139" cy="36" r="4" fill="#10b981" />
        <circle cx="62" cy="22" r="2.8" fill="#ef4444" />
        <circle cx="119" cy="20" r="3" fill="#f59e0b" />
        <path d="M90 12 L93 20 L101 23 L93 26 L90 34 L87 26 L79 23 L87 20 Z" fill="#f59e0b" />
      </g>

      {/* Box Body */}
      <rect x="40" y="70" width="100" height="62" rx="8" fill="#b91c1c" />
      <rect x="40" y="70" width="100" height="10" fill="#7f1d1d" fillOpacity={0.28} />
      <rect x="81" y="70" width="18" height="62" fill="#f59e0b" />

      {/* Animated Lid + Bow */}
      <g
        style={{
          transform: unwrapped ? 'translate(18px, -30px) rotate(14deg)' : 'translate(0px, 0px) rotate(0deg)',
          transformOrigin: '140px 68px',
          transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="34" y="54" width="112" height="20" rx="6" fill="#dc2626" />
        <rect x="81" y="54" width="18" height="20" fill="#fbbf24" />
        {/* Bow Loops */}
        <path
          d="M90 54 C74 36, 52 38, 62 54 Z"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M90 54 C106 36, 128 38, 118 54 Z"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <circle cx="90" cy="52" r="6" fill="#fbbf24" />
      </g>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const idCounterRef = useRef(20);
  const nextId = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  };

  const [activeTab, setActiveTab] = useState<TabId>('organizer');

  // Organizer state
  const [participants, setParticipants] = useState<Participant[]>(DEFAULT_PARTICIPANTS);
  const [exclusions, setExclusions] = useState<ExclusionRule[]>(DEFAULT_EXCLUSIONS);
  const [newName, setNewName] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const [exFromId, setExFromId] = useState(DEFAULT_PARTICIPANTS[0].id);
  const [exToId, setExToId] = useState(DEFAULT_PARTICIPANTS[1].id);
  const [exBidirectional, setExBidirectional] = useState(true);
  const [exError, setExError] = useState<string | null>(null);

  const [drawMode, setDrawMode] = useState<DrawMode>('csprng');
  const [seedInput, setSeedInput] = useState(DEFAULT_SEED_TEXT);
  const [allowTwoCycles, setAllowTwoCycles] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [eventDetails, setEventDetails] = useState<EventDetails>(() => defaultEventFromUi(ui));

  const [drawError, setDrawError] = useState<string | null>(null);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [drawResult, setDrawResult] = useState<DrawSuccess | null>(null);
  const [encryptedLinks, setEncryptedLinks] = useState<EncryptedLinkRecord[]>([]);
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);

  // Reveal tab state
  const [revealInput, setRevealInput] = useState('');
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealedPayload, setRevealedPayload] = useState<RevealPayload | null>(null);
  const [isGiftUnwrapped, setIsGiftUnwrapped] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const participantById = useMemo(() => {
    const map = new Map<string, Participant>();
    for (const p of participants) {
      map.set(p.id, p);
    }
    return map;
  }, [participants]);

  const linksByGiverId = useMemo(() => {
    const map = new Map<string, string>();
    for (const rec of encryptedLinks) {
      map.set(rec.giverId, buildFullRevealUrl(rec.fragment));
    }
    return map;
  }, [encryptedLinks]);

  const runDecrypt = async (raw: string) => {
    setRevealError(null);
    setRevealedPayload(null);
    setIsGiftUnwrapped(false);
    setIsDecrypting(true);
    try {
      const res = await decryptRevealLink(raw);
      if (!res.ok) {
        setRevealError(ui[res.errorCode] ?? ui.errDecryptFailed);
        return;
      }
      setRevealedPayload(res.payload);
    } finally {
      setIsDecrypting(false);
    }
  };

  // Auto-detect #reveal=...#... hash on load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const detected = extractRevealHashFromUrl(window.location.hash);
    if (detected) {
      setActiveTab('reveal');
      setRevealInput(detected);
      void runDecrypt(detected);
    }
  }, []);

  // Keep copy confirmation badge crisp and ephemeral
  useEffect(() => {
    if (!copyFeedback || copyFeedback.state !== 'copied') return;
    const timer = setTimeout(() => setCopyFeedback(null), 2000);
    return () => clearTimeout(timer);
  }, [copyFeedback]);

  // Keep exclusion dropdown IDs valid when participants change
  useEffect(() => {
    if (participants.length === 0) return;
    if (!participants.some((p) => p.id === exFromId)) {
      setExFromId(participants[0].id);
    }
    if (!participants.some((p) => p.id === exToId)) {
      const fallback = participants.find((p) => p.id !== exFromId) ?? participants[0];
      setExToId(fallback.id);
    }
  }, [participants, exFromId, exToId]);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyFeedback({ id, state: 'copied' });
    } catch {
      setCopyFeedback({ id, state: 'failed', fallbackText: value });
    }
  };

  const handleAddParticipant = () => {
    const trimmed = newName.trim().slice(0, BOUNDS.maxNameLength);
    setDrawError(null);
    if (!trimmed) {
      setDrawError(ui.errEmptyParticipantName);
      return;
    }
    if (participants.length >= BOUNDS.maxParticipants) {
      setDrawError(ui.errTooManyParticipants);
      return;
    }
    if (participants.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setDrawError(tpl(ui.errDuplicateParticipantName, { name: trimmed }));
      return;
    }
    setParticipants((prev) => [...prev, { id: nextId('p'), name: trimmed }]);
    setNewName('');
  };

  const handleRemoveParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    setExclusions((prev) => prev.filter((r) => r.fromId !== id && r.toId !== id));
    setDrawResult(null);
    setEncryptedLinks([]);
  };

  const handleBulkApply = (replace: boolean) => {
    const parsed = parseParticipantLines(bulkText);
    if (replace) {
      const nextList: Participant[] = parsed.names.map((name) => ({
        id: nextId('p'),
        name,
      }));
      setParticipants(nextList);
      setExclusions([]);
      setDrawResult(null);
      setEncryptedLinks([]);
      const note = tpl(ui.bulkPasteNotice, {
        added: nextList.length,
        duplicates: parsed.duplicates.length,
      });
      setBulkNotice(
        parsed.truncatedCount > 0
          ? `${note} ${tpl(ui.bulkPasteTruncated, { count: parsed.truncatedCount })}`
          : note,
      );
      return;
    }

    const existingLower = new Set(participants.map((p) => p.name.toLowerCase()));
    const available = Math.max(0, BOUNDS.maxParticipants - participants.length);
    const additions: Participant[] = [];
    let dupCount = parsed.duplicates.length;
    let extraCount = parsed.truncatedCount;

    for (const name of parsed.names) {
      if (existingLower.has(name.toLowerCase())) {
        dupCount += 1;
        continue;
      }
      if (additions.length >= available) {
        extraCount += 1;
        continue;
      }
      existingLower.add(name.toLowerCase());
      additions.push({ id: nextId('p'), name });
    }

    if (additions.length > 0) {
      setParticipants((prev) => [...prev, ...additions]);
      setDrawResult(null);
      setEncryptedLinks([]);
    }
    const note = tpl(ui.bulkPasteNotice, { added: additions.length, duplicates: dupCount });
    setBulkNotice(
      extraCount > 0
        ? `${note} ${tpl(ui.bulkPasteTruncated, { count: extraCount })}`
        : note,
    );
  };

  const handleAddExclusion = () => {
    setExError(null);
    if (!exFromId || !exToId || exFromId === exToId) {
      setExError(ui.exclusionsSamePersonError);
      return;
    }
    const exists = exclusions.some((r) => {
      const samePair = r.fromId === exFromId && r.toId === exToId;
      const revPair = r.fromId === exToId && r.toId === exFromId;
      if (samePair && (r.bidirectional === exBidirectional || r.bidirectional)) return true;
      if (revPair && (r.bidirectional || exBidirectional)) return true;
      return false;
    });
    if (exists) {
      setExError(ui.exclusionsDuplicateError);
      return;
    }
    if (exclusions.length >= BOUNDS.maxExclusions) return;
    setExclusions((prev) => [
      ...prev,
      { id: nextId('ex'), fromId: exFromId, toId: exToId, bidirectional: exBidirectional },
    ]);
  };

  const handleDrawAndEncrypt = async () => {
    setDrawError(null);
    setShowSpoilers(false);

    const solved = solveSecretSanta({
      participants,
      exclusions,
      allowTwoCycles,
      mode: drawMode,
      seed: seedInput,
    });

    if (!solved.ok) {
      const rawMsg = ui[solved.errorCode] ?? ui.errImpossibleConstraints;
      const msg = solved.participantName
        ? tpl(rawMsg, { name: solved.participantName })
        : rawMsg;
      setDrawError(msg);
      setDrawResult(null);
      setEncryptedLinks([]);
      return;
    }

    setIsEncrypting(true);
    try {
      const links = await encryptAssignments(solved.assignments, eventDetails);
      setDrawResult(solved);
      setEncryptedLinks(links);
    } catch {
      const unavailable =
        typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle;
      setDrawError(unavailable ? ui.errCryptoUnavailable : ui.errEncryptFailed);
      setDrawResult(null);
      setEncryptedLinks([]);
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleResetSample = () => {
    setParticipants(DEFAULT_PARTICIPANTS);
    setExclusions(DEFAULT_EXCLUSIONS);
    setExFromId(DEFAULT_PARTICIPANTS[0].id);
    setExToId(DEFAULT_PARTICIPANTS[1].id);
    setExBidirectional(true);
    setDrawMode('csprng');
    setSeedInput(DEFAULT_SEED_TEXT);
    setAllowTwoCycles(false);
    setEventDetails(defaultEventFromUi(ui));
    setDrawResult(null);
    setEncryptedLinks([]);
    setDrawError(null);
    setExError(null);
    setBulkNotice(null);
    setShowSpoilers(false);
  };

  const handlePreviewLink = (fragment: string) => {
    setActiveTab('reveal');
    setRevealInput(fragment);
    void runDecrypt(fragment);
  };

  const csvContent = useMemo(() => {
    if (!drawResult) return '';
    return buildCsvExport(
      drawResult.assignments,
      eventDetails,
      {
        giver: ui.csvHeaderGiver,
        receiver: ui.csvHeaderReceiver,
        event: ui.csvHeaderEvent,
        budget: ui.csvHeaderBudget,
        date: ui.csvHeaderDate,
        location: ui.csvHeaderLocation,
        link: ui.csvHeaderLink,
      },
      linksByGiverId,
      true,
    );
  }, [drawResult, eventDetails, ui, linksByGiverId]);

  const jsonContent = useMemo(() => {
    if (!drawResult) return '';
    return buildJsonExport({
      event: eventDetails,
      mode: drawMode,
      seedUsed: drawResult.seedUsed,
      allowTwoCycles,
      cycleLengths: drawResult.cycleLengths,
      assignments: drawResult.assignments,
      exclusions,
      linksByGiverId,
    });
  }, [drawResult, eventDetails, drawMode, allowTwoCycles, exclusions, linksByGiverId]);

  const summaryText = useMemo(() => {
    if (!drawResult) return '';
    return drawResult.assignments
      .map((a) => `${a.giverName} → ${a.receiverName}`)
      .join('\n');
  }, [drawResult]);

  return (
    <div className="stack" dir={dir}>
      {/* Mode Switcher + Privacy Banner */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div role="tablist" aria-label={ui.settingsHeading} className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'organizer'}
              className={`btn ${activeTab === 'organizer' ? 'primary' : ''}`}
              onClick={() => setActiveTab('organizer')}
            >
              <IconDice5 size={17} aria-hidden="true" />
              {ui.tabOrganizer}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reveal'}
              className={`btn ${activeTab === 'reveal' ? 'primary' : ''}`}
              onClick={() => setActiveTab('reveal')}
            >
              <IconLockOpen size={17} aria-hidden="true" />
              {ui.tabReveal}
            </button>
          </div>

          <div
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.35rem 0.65rem',
              borderRadius: '999px',
              border: '1px solid rgba(5, 150, 105, 0.35)',
              background: 'rgba(5, 150, 105, 0.08)',
              fontSize: '0.82rem',
            }}
          >
            <IconShieldLock size={15} aria-hidden="true" style={{ color: '#059669', flexShrink: 0 }} />
            <span>
              <strong>{ui.privacyBannerTitle}</strong>
            </span>
          </div>
        </div>
        <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
          {ui.privacyBannerText}
        </p>
      </section>

      {activeTab === 'organizer' ? (
        <div className="split">
          {/* LEFT COLUMN: Configuration */}
          <div className="stack">
            {/* Participants */}
            <section className="panel stack">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.participantsHeading}</h2>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {tpl(ui.participantCountLabel, {
                    count: participants.length,
                    max: BOUNDS.maxParticipants,
                  })}
                </span>
              </div>

              <div className="row" style={{ gap: '0.5rem', alignItems: 'stretch' }}>
                <input
                  id={`${uid}-new-name`}
                  type="text"
                  maxLength={BOUNDS.maxNameLength}
                  value={newName}
                  placeholder={ui.participantInputPlaceholder}
                  aria-label={ui.participantInputPlaceholder}
                  style={{ flex: 1, minWidth: 0 }}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddParticipant();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleAddParticipant}
                  disabled={participants.length >= BOUNDS.maxParticipants}
                >
                  <IconPlus size={16} aria-hidden="true" />
                  {ui.addParticipantBtn}
                </button>
              </div>

              <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setShowBulkPaste((v) => !v);
                    setBulkNotice(null);
                  }}
                >
                  {showBulkPaste ? ui.hideBulkPaste : ui.toggleBulkPaste}
                </button>
                {participants.length > 0 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setParticipants([]);
                      setExclusions([]);
                      setDrawResult(null);
                      setEncryptedLinks([]);
                    }}
                  >
                    <IconTrash size={15} aria-hidden="true" />
                    {ui.clearParticipantsBtn}
                  </button>
                )}
              </div>

              {showBulkPaste && (
                <div
                  className="stack"
                  style={{
                    gap: '0.5rem',
                    padding: '0.75rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.28))',
                  }}
                >
                  <textarea
                    rows={4}
                    value={bulkText}
                    placeholder={ui.bulkPastePlaceholder}
                    aria-label={ui.bulkPastePlaceholder}
                    onChange={(e) => setBulkText(e.target.value)}
                  />
                  <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn primary" onClick={() => handleBulkApply(true)}>
                      {ui.bulkPasteApplyBtn}
                    </button>
                    <button type="button" className="btn" onClick={() => handleBulkApply(false)}>
                      {ui.bulkPasteAppendBtn}
                    </button>
                  </div>
                  {bulkNotice && (
                    <p className="meta" role="status" style={{ margin: 0 }}>
                      {bulkNotice}
                    </p>
                  )}
                </div>
              )}

              {participants.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {participants.map((p, idx) => (
                    <span
                      key={p.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.45rem 0.3rem 0.65rem',
                        borderRadius: '999px',
                        border: '1px solid var(--border, rgba(125,125,125,0.3))',
                        fontSize: '0.9rem',
                        maxWidth: '100%',
                      }}
                    >
                      <span
                        className="meta"
                        style={{ fontSize: '0.76rem', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {idx + 1}.
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </span>
                      <button
                        type="button"
                        aria-label={tpl(ui.removeParticipantAria, { name: p.name })}
                        onClick={() => handleRemoveParticipant(p.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          opacity: 0.7,
                          cursor: 'pointer',
                          padding: '0.15rem',
                        }}
                      >
                        <IconTrash size={14} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Exclusion Rules */}
            <section className="panel stack">
              <div className="stack" style={{ gap: '0.2rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.exclusionsHeading}</h2>
                <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
                  {ui.exclusionsHelper}
                </p>
              </div>

              {participants.length >= 2 && (
                <div className="stack" style={{ gap: '0.55rem' }}>
                  <div className="pair">
                    <label htmlFor={`${uid}-ex-from`}>
                      <span>{ui.exclusionFromLabel}</span>
                      <select
                        id={`${uid}-ex-from`}
                        value={exFromId}
                        onChange={(e) => setExFromId(e.target.value)}
                      >
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label htmlFor={`${uid}-ex-to`}>
                      <span>{ui.exclusionToLabel}</span>
                      <select
                        id={`${uid}-ex-to`}
                        value={exToId}
                        onChange={(e) => setExToId(e.target.value)}
                      >
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className={`btn ${exBidirectional ? 'primary' : ''}`}
                        aria-pressed={exBidirectional}
                        onClick={() => setExBidirectional(true)}
                      >
                        {ui.exclusionBidirectional}
                      </button>
                      <button
                        type="button"
                        className={`btn ${!exBidirectional ? 'primary' : ''}`}
                        aria-pressed={!exBidirectional}
                        onClick={() => setExBidirectional(false)}
                      >
                        {ui.exclusionDirectional}
                      </button>
                    </div>
                    <button type="button" className="btn" onClick={handleAddExclusion}>
                      <IconPlus size={15} aria-hidden="true" />
                      {ui.addExclusionBtn}
                    </button>
                  </div>
                </div>
              )}

              {exError && (
                <p role="alert" style={{ margin: 0, color: '#dc2626', fontSize: '0.88rem' }}>
                  {exError}
                </p>
              )}

              {exclusions.length === 0 ? (
                <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
                  {ui.noExclusionsText}
                </p>
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.4rem' }}>
                  {exclusions.map((rule) => {
                    const fromName = participantById.get(rule.fromId)?.name ?? '';
                    const toName = participantById.get(rule.toId)?.name ?? '';
                    return (
                      <li
                        key={rule.id}
                        className="row"
                        style={{
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.65rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border, rgba(125,125,125,0.26))',
                        }}
                      >
                        <span style={{ fontSize: '0.92rem' }}>
                          <strong>{fromName}</strong>{' '}
                          <span className="meta" aria-hidden="true">
                            {rule.bidirectional ? '↔' : '→'}
                          </span>{' '}
                          <strong>{toName}</strong>{' '}
                          <span className="meta" style={{ fontSize: '0.78rem' }}>
                            ({rule.bidirectional ? ui.exclusionBidirectional : ui.exclusionDirectional})
                          </span>
                        </span>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeExclusionAria}
                          style={{ padding: '0.25rem 0.45rem' }}
                          onClick={() => setExclusions((prev) => prev.filter((r) => r.id !== rule.id))}
                        >
                          <IconTrash size={14} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Draw Settings & Event Details */}
            <section className="panel stack">
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.settingsHeading}</h2>

              <label htmlFor={`${uid}-mode`}>
                <span>{ui.drawModeLabel}</span>
                <select
                  id={`${uid}-mode`}
                  value={drawMode}
                  onChange={(e) => setDrawMode(e.target.value as DrawMode)}
                >
                  <option value="csprng">{ui.modeCsprng}</option>
                  <option value="seeded">{ui.modeSeeded}</option>
                </select>
              </label>

              {drawMode === 'seeded' && (
                <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <label htmlFor={`${uid}-seed`} style={{ flex: 1, minWidth: '160px' }}>
                    <span>{ui.seedLabel}</span>
                    <input
                      id={`${uid}-seed`}
                      type="text"
                      value={seedInput}
                      placeholder={ui.seedPlaceholder}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      onChange={(e) => setSeedInput(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSeedInput(randomSeedString())}
                  >
                    <IconRefresh size={15} aria-hidden="true" />
                    {ui.randomSeedBtn}
                  </button>
                </div>
              )}

              <label
                htmlFor={`${uid}-two-cycles`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.55rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  id={`${uid}-two-cycles`}
                  type="checkbox"
                  checked={allowTwoCycles}
                  onChange={(e) => setAllowTwoCycles(e.target.checked)}
                  style={{ marginTop: '0.2rem', width: 'auto' }}
                />
                <span>
                  <strong>{ui.allowTwoCyclesLabel}</strong>
                  <span className="meta" style={{ display: 'block', fontSize: '0.84rem' }}>
                    {participants.length === 2 && !allowTwoCycles
                      ? ui.allowTwoCyclesTwoPeopleWarn
                      : ui.allowTwoCyclesHint}
                  </span>
                </span>
              </label>

              {/* Event details collapsible */}
              <div
                style={{
                  borderTop: '1px solid var(--border, rgba(125,125,125,0.22))',
                  paddingTop: '0.75rem',
                }}
              >
                <button
                  type="button"
                  className="btn"
                  aria-expanded={showEventDetails}
                  onClick={() => setShowEventDetails((v) => !v)}
                  style={{ width: '100%', justifyContent: 'space-between' }}
                >
                  <span>{ui.eventDetailsToggle}</span>
                  <IconInfoCircle size={16} aria-hidden="true" />
                </button>

                {showEventDetails && (
                  <div className="stack" style={{ marginTop: '0.75rem', gap: '0.6rem' }}>
                    <label htmlFor={`${uid}-ev-title`}>
                      <span>{ui.eventTitleLabel}</span>
                      <input
                        id={`${uid}-ev-title`}
                        type="text"
                        maxLength={BOUNDS.maxEventFieldLength}
                        value={eventDetails.title}
                        onChange={(e) =>
                          setEventDetails((prev) => ({ ...prev, title: e.target.value }))
                        }
                      />
                    </label>
                    <div className="pair">
                      <label htmlFor={`${uid}-ev-budget`}>
                        <span>{ui.eventBudgetLabel}</span>
                        <input
                          id={`${uid}-ev-budget`}
                          type="text"
                          maxLength={BOUNDS.maxEventFieldLength}
                          value={eventDetails.budget}
                          onChange={(e) =>
                            setEventDetails((prev) => ({ ...prev, budget: e.target.value }))
                          }
                        />
                      </label>
                      <label htmlFor={`${uid}-ev-date`}>
                        <span>{ui.eventDateLabel}</span>
                        <input
                          id={`${uid}-ev-date`}
                          type="text"
                          maxLength={BOUNDS.maxEventFieldLength}
                          value={eventDetails.date}
                          onChange={(e) =>
                            setEventDetails((prev) => ({ ...prev, date: e.target.value }))
                          }
                        />
                      </label>
                    </div>
                    <label htmlFor={`${uid}-ev-loc`}>
                      <span>{ui.eventLocationLabel}</span>
                      <input
                        id={`${uid}-ev-loc`}
                        type="text"
                        maxLength={BOUNDS.maxEventFieldLength}
                        value={eventDetails.location}
                        onChange={(e) =>
                          setEventDetails((prev) => ({ ...prev, location: e.target.value }))
                        }
                      />
                    </label>
                    <label htmlFor={`${uid}-ev-notes`}>
                      <span>{ui.eventNotesLabel}</span>
                      <textarea
                        id={`${uid}-ev-notes`}
                        rows={2}
                        maxLength={BOUNDS.maxNoteLength}
                        value={eventDetails.notes}
                        onChange={(e) =>
                          setEventDetails((prev) => ({ ...prev, notes: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isEncrypting}
                  onClick={() => void handleDrawAndEncrypt()}
                  style={{ flex: 1, minWidth: '180px' }}
                >
                  <IconSparkles size={17} aria-hidden="true" />
                  {isEncrypting
                    ? ui.encryptingLabel
                    : drawResult
                      ? ui.redrawBtn
                      : ui.drawBtn}
                </button>
                <button type="button" className="btn" onClick={handleResetSample}>
                  <IconRefresh size={16} aria-hidden="true" />
                  {ui.resetSampleBtn}
                </button>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Results & Encrypted Reveal Links */}
          <div className="stack">
            {drawError && (
              <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
                <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                  <IconAlertTriangle size={18} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0 }} />
                  <strong>{ui.fixErrorsTitle}</strong>
                </div>
                <p style={{ margin: '0.45rem 0 0' }}>{drawError}</p>
              </div>
            )}

            {!drawResult ? (
              <section
                className="panel stack"
                style={{
                  alignItems: 'center',
                  textAlign: 'center',
                  padding: '2.25rem 1.25rem',
                  gap: '0.75rem',
                }}
              >
                <IconDice5 size={42} aria-hidden="true" style={{ opacity: 0.45 }} />
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{ui.emptyResultsTitle}</h2>
                <p className="meta" style={{ margin: 0, maxWidth: '42ch' }}>
                  {ui.emptyResultsBody}
                </p>
              </section>
            ) : (
              <>
                {/* Stats */}
                <section className="panel stack">
                  <div className="pair" style={{ gap: '0.65rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.statPairsLabel}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {drawResult.assignments.length}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statCyclesLabel}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                        {drawResult.cycleLengths.join(' + ')}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statTwoCyclesLabel}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {drawResult.twoCycleCount}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statEncryptionLabel}</span>
                      <strong style={{ fontSize: '0.95rem', direction: 'ltr' }}>
                        {ui.statEncryptionValue}
                      </strong>
                    </div>
                  </div>

                  <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    {drawResult.isSingleCycle && (
                      <span
                        className="meta"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          color: '#059669',
                          fontWeight: 600,
                        }}
                      >
                        <IconCircleCheck size={15} aria-hidden="true" />
                        {ui.singleCycleBadge}
                      </span>
                    )}
                    {drawResult.seedUsed !== null && (
                      <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                        {tpl(ui.seedUsedLabel, { seed: drawResult.seedUsed })}
                      </span>
                    )}
                  </div>
                </section>

                {/* Anonymous Cycle Ring Map */}
                <section className="panel stack" style={{ gap: '0.5rem' }}>
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.cycleDiagramHeading}</h2>
                    <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
                      {showSpoilers ? ui.cycleDiagramSpoilersNote : ui.cycleDiagramNote}
                    </p>
                  </div>
                  <CycleDiagramSvg
                    assignments={drawResult.assignments}
                    showSpoilers={showSpoilers}
                    ui={ui}
                  />
                </section>

                {/* Per-participant Encrypted Links */}
                <section className="panel stack">
                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconLock size={18} aria-hidden="true" />
                      {ui.linksHeading}
                    </h2>
                    <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
                      {ui.linksSubtitle}
                    </p>
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colGiver}</th>
                          <th>{ui.colLink}</th>
                          <th>{ui.colActions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {encryptedLinks.map((rec) => {
                          const fullUrl = buildFullRevealUrl(rec.fragment);
                          const inviteMsg = buildInviteMessage(ui.inviteTemplate, {
                            giver: rec.giverName,
                            event: eventDetails.title,
                            budget: eventDetails.budget,
                            date: eventDetails.date,
                            location: eventDetails.location,
                            link: fullUrl,
                          });
                          const linkCopyId = `link-${rec.giverId}`;
                          const inviteCopyId = `invite-${rec.giverId}`;
                          const linkCopied =
                            copyFeedback?.id === linkCopyId && copyFeedback.state === 'copied';
                          const inviteCopied =
                            copyFeedback?.id === inviteCopyId && copyFeedback.state === 'copied';

                          return (
                            <tr key={rec.giverId}>
                              <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                                {rec.giverName}
                              </td>
                              <td>
                                <code
                                  className="output"
                                  dir="ltr"
                                  style={{
                                    display: 'inline-block',
                                    maxWidth: '190px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    fontSize: '0.76rem',
                                    padding: '0.2rem 0.4rem',
                                  }}
                                >
                                  {shortenFragment(rec.fragment)}
                                </code>
                              </td>
                              <td>
                                <div className="actions" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                                    onClick={() => void copyText(linkCopyId, fullUrl)}
                                  >
                                    {linkCopied ? (
                                      <IconCheck size={14} aria-hidden="true" />
                                    ) : (
                                      <IconLink size={14} aria-hidden="true" />
                                    )}
                                    {linkCopied ? ui.copiedShort : ui.copyLinkBtn}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                                    onClick={() => void copyText(inviteCopyId, inviteMsg)}
                                  >
                                    {inviteCopied ? (
                                      <IconCheck size={14} aria-hidden="true" />
                                    ) : (
                                      <IconCopy size={14} aria-hidden="true" />
                                    )}
                                    {inviteCopied ? ui.copiedShort : ui.copyInviteBtn}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn"
                                    style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                                    onClick={() => handlePreviewLink(rec.fragment)}
                                  >
                                    <IconLockOpen size={14} aria-hidden="true" />
                                    {ui.previewRevealBtn}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {copyFeedback?.state === 'failed' && copyFeedback.fallbackText && (
                    <label>
                      {common.copyManually}
                      <textarea
                        readOnly
                        rows={3}
                        value={copyFeedback.fallbackText}
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                  )}
                </section>

                {/* Spoiler Drawer (Hidden by default) */}
                <section className="panel stack">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div className="stack" style={{ gap: '0.15rem' }}>
                      <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.spoilerSectionHeading}</h2>
                      <p className="meta" style={{ margin: 0, fontSize: '0.83rem' }}>
                        {ui.spoilerHiddenHint}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn"
                      aria-expanded={showSpoilers}
                      onClick={() => setShowSpoilers((v) => !v)}
                    >
                      {showSpoilers ? (
                        <IconEyeOff size={16} aria-hidden="true" />
                      ) : (
                        <IconEye size={16} aria-hidden="true" />
                      )}
                      {showSpoilers ? ui.hideSpoilersBtn : ui.showSpoilersBtn}
                    </button>
                  </div>

                  {showSpoilers && (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>{ui.colGiver}</th>
                            <th>{ui.spoilerReceiverCol}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {drawResult.assignments.map((a) => (
                            <tr key={a.giverId}>
                              <td>{a.giverName}</td>
                              <td>
                                <strong>{a.receiverName}</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Organizer Backups */}
                <section className="panel stack">
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconDownload size={17} aria-hidden="true" />
                      {ui.backupHeading}
                    </h2>
                    <p className="meta" style={{ margin: 0, fontSize: '0.83rem' }}>
                      {ui.backupNote}
                    </p>
                  </div>
                  <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Download
                      common={common}
                      text={csvContent}
                      name="secret-santa-backup.csv"
                      type="text/csv"
                    />
                    <Download
                      common={common}
                      text={jsonContent}
                      name="secret-santa-backup.json"
                      type="application/json"
                    />
                    <Copy text={summaryText} common={common}>
                      {ui.copySummaryBtn}
                    </Copy>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      ) : (
        /* PARTICIPANT REVEAL TAB */
        <div className="stack">
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{ui.revealHeading}</h2>
              <p className="meta" style={{ margin: 0, fontSize: '0.9rem' }}>
                {ui.revealSubtitle}
              </p>
            </div>

            <label htmlFor={`${uid}-reveal-input`}>
              <span>{ui.revealInputLabel}</span>
              <textarea
                id={`${uid}-reveal-input`}
                rows={3}
                dir="ltr"
                value={revealInput}
                placeholder={ui.revealInputPlaceholder}
                style={{ fontFamily: 'monospace', fontSize: '0.84rem' }}
                onChange={(e) => setRevealInput(e.target.value)}
              />
            </label>

            <div className="actions" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={isDecrypting || !revealInput.trim()}
                onClick={() => void runDecrypt(revealInput)}
              >
                <IconLockOpen size={17} aria-hidden="true" />
                {ui.decryptBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRevealInput('');
                  setRevealError(null);
                  setRevealedPayload(null);
                  setIsGiftUnwrapped(false);
                }}
              >
                {ui.clearRevealBtn}
              </button>
            </div>

            {revealError && (
              <div role="alert" className="panel" style={{ borderColor: '#dc2626' }}>
                <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                  <IconAlertTriangle size={18} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0 }} />
                  <span>{revealError}</span>
                </div>
              </div>
            )}
          </section>

          {revealedPayload && (
            <section
              className="panel stack"
              style={{
                alignItems: 'center',
                textAlign: 'center',
                padding: '2rem 1.25rem',
                borderColor: isGiftUnwrapped ? 'rgba(5, 150, 105, 0.5)' : 'rgba(220, 38, 38, 0.35)',
                background: isGiftUnwrapped
                  ? 'linear-gradient(180deg, rgba(5,150,105,0.06), transparent 60%)'
                  : 'linear-gradient(180deg, rgba(220,38,38,0.05), transparent 60%)',
                gap: '1rem',
              }}
            >
              <span
                className="meta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.28rem 0.65rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(5, 150, 105, 0.35)',
                  color: '#059669',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <IconShieldLock size={14} aria-hidden="true" />
                {ui.verifiedBadge}
              </span>

              <GiftBoxIllustration
                unwrapped={isGiftUnwrapped}
                ariaLabel={isGiftUnwrapped ? ui.giftOpenedSvgAria : ui.giftSvgAria}
              />

              <h2 style={{ margin: 0, fontSize: '1.35rem' }}>
                {tpl(ui.revealGreeting, { name: revealedPayload.g })}
              </h2>

              {!isGiftUnwrapped ? (
                <>
                  <p className="meta" style={{ margin: 0, maxWidth: '40ch' }}>
                    {ui.revealWrappedPrompt}
                  </p>
                  <button
                    type="button"
                    className="btn primary"
                    style={{ fontSize: '1.02rem', padding: '0.75rem 1.5rem' }}
                    onClick={() => setIsGiftUnwrapped(true)}
                  >
                    <IconSparkles size={18} aria-hidden="true" />
                    {ui.unwrapBtn}
                  </button>
                </>
              ) : (
                <div className="stack" style={{ width: '100%', maxWidth: '420px', gap: '0.85rem', alignItems: 'center' }}>
                  <div
                    style={{
                      width: '100%',
                      padding: '1.15rem 1rem',
                      borderRadius: '0.85rem',
                      border: '2px solid rgba(5, 150, 105, 0.45)',
                      background: 'rgba(5, 150, 105, 0.08)',
                    }}
                  >
                    <span className="meta" style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                      {ui.revealLabel}
                    </span>
                    <strong style={{ fontSize: '1.85rem', letterSpacing: '-0.01em' }}>
                      {revealedPayload.r}
                    </strong>
                  </div>

                  {(revealedPayload.t ||
                    revealedPayload.b ||
                    revealedPayload.d ||
                    revealedPayload.l ||
                    revealedPayload.n) && (
                    <div
                      className="stack"
                      style={{
                        width: '100%',
                        textAlign: 'start',
                        gap: '0.4rem',
                        padding: '0.85rem 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border, rgba(125,125,125,0.28))',
                        fontSize: '0.9rem',
                      }}
                    >
                      <strong>{ui.revealEventMetaHeading}</strong>
                      {revealedPayload.t && (
                        <div>
                          <span className="meta">{ui.eventTitleLabel}: </span>
                          {revealedPayload.t}
                        </div>
                      )}
                      {revealedPayload.b && (
                        <div>
                          <span className="meta">{ui.eventBudgetLabel}: </span>
                          {revealedPayload.b}
                        </div>
                      )}
                      {revealedPayload.d && (
                        <div>
                          <span className="meta">{ui.eventDateLabel}: </span>
                          {revealedPayload.d}
                        </div>
                      )}
                      {revealedPayload.l && (
                        <div>
                          <span className="meta">{ui.eventLocationLabel}: </span>
                          {revealedPayload.l}
                        </div>
                      )}
                      {revealedPayload.n && (
                        <div>
                          <span className="meta">{ui.eventNotesLabel}: </span>
                          {revealedPayload.n}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn"
                    onClick={() => setIsGiftUnwrapped(false)}
                  >
                    <IconLock size={15} aria-hidden="true" />
                    {ui.hideMatchBtn}
                  </button>
                </div>
              )}

              <p className="meta" style={{ margin: 0, fontSize: '0.8rem', maxWidth: '46ch' }}>
                {ui.revealLocalNote}
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
