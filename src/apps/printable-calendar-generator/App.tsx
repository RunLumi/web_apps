import { useMemo, useState } from 'react';
import { IconDownload } from '@tabler/icons-react';
import { localeDefaults } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildMonthGrid,
  isValidYear,
  MAX_YEAR,
  MIN_YEAR,
  type CalendarLayout,
  type Orientation,
  type PaperSize,
  type WeekStart,
} from './calendar';
import { buildPdfFilename, generateCalendarPdf } from './pdf';

const FALLBACK_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const FALLBACK_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getLocalizedCalendarLabels(localeCode: string): {
  monthNames: string[];
  weekdayNames: string[];
} {
  try {
    const monthFormatter = new Intl.DateTimeFormat(localeCode, {
      month: 'long',
      timeZone: 'UTC',
    });
    const weekdayFormatter = new Intl.DateTimeFormat(localeCode, {
      weekday: 'short',
      timeZone: 'UTC',
    });

    const monthNames = Array.from({ length: 12 }, (_, idx) =>
      monthFormatter.format(new Date(Date.UTC(2026, idx, 15))),
    );
    // 2026-01-04 is Sunday (dow 0) .. 2026-01-10 is Saturday (dow 6).
    const weekdayNames = Array.from({ length: 7 }, (_, dow) =>
      weekdayFormatter.format(new Date(Date.UTC(2026, 0, 4 + dow))),
    );
    return { monthNames, weekdayNames };
  } catch {
    return { monthNames: FALLBACK_MONTHS, weekdayNames: FALLBACK_WEEKDAYS };
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [layout, setLayout] = useState<CalendarLayout>('monthly');
  const [yearInput, setYearInput] = useState('2026');
  const [month, setMonth] = useState(12);
  const [paperSize, setPaperSize] = useState<PaperSize>(() => localeDefaults(lang).paper);
  const [orientation, setOrientation] = useState<Orientation>('landscape');
  const [weekStart, setWeekStart] = useState<WeekStart>(1);
  const [showIsoWeeks, setShowIsoWeeks] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [customTitle, setCustomTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const localeCode = getLocale(lang).code;
  const { monthNames, weekdayNames } = useMemo(
    () => getLocalizedCalendarLabels(localeCode),
    [localeCode],
  );

  const parsedYear = Number(yearInput);
  const yearValid = yearInput.trim() !== '' && isValidYear(parsedYear);
  const previewMonth = layout === 'yearly' ? 1 : month;

  const previewGrid = useMemo(() => {
    if (!yearValid) return null;
    return buildMonthGrid(parsedYear, previewMonth, weekStart);
  }, [yearValid, parsedYear, previewMonth, weekStart]);

  const orderedWeekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekdayNames[(weekStart + i) % 7]),
    [weekdayNames, weekStart],
  );

  const trimmedTitle = customTitle.trim();
  const previewHeading = previewGrid
    ? `${monthNames[previewGrid.month - 1]} ${previewGrid.year}`
    : '';

  const metaSummary = [
    layout === 'yearly' ? ui.pageYearly : ui.pageSingle,
    paperSize === 'A4' ? ui.paperA4 : ui.paperLetter,
    orientation === 'landscape' ? ui.orientationLandscape : ui.orientationPortrait,
  ].join(' · ');

  async function handleDownload() {
    if (!yearValid || generating) return;
    setPdfError('');
    setGenerating(true);
    try {
      const bytes = await generateCalendarPdf({
        layout,
        year: parsedYear,
        month,
        paperSize,
        orientation,
        weekStart,
        showIsoWeeks,
        includeNotes,
        customTitle: trimmedTitle || undefined,
        monthNames,
        weekdayNames,
        weekLabel: ui.weekShort,
        notesLabel: ui.notes,
      });

      const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = buildPdfFilename(layout, parsedYear, month);
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
    } catch {
      setPdfError(ui.errorPdf);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="split">
      <div className="stack">
        <div className="pair">
          <label>
            {ui.layout}
            <select
              value={layout}
              onChange={(e) => {
                setLayout(e.target.value as CalendarLayout);
                setPdfError('');
              }}
            >
              <option value="monthly">{ui.layoutMonthly}</option>
              <option value="yearly">{ui.layoutYearly}</option>
            </select>
          </label>

          <label>
            {ui.year}
            <input
              type="number"
              min={MIN_YEAR}
              max={MAX_YEAR}
              step={1}
              value={yearInput}
              onChange={(e) => {
                setYearInput(e.target.value);
                setPdfError('');
              }}
            />
          </label>
        </div>

        {layout === 'monthly' && (
          <label>
            {ui.month}
            <select
              value={month}
              onChange={(e) => {
                setMonth(Number(e.target.value));
                setPdfError('');
              }}
            >
              {monthNames.map((name, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="pair">
          <label>
            {ui.paperSize}
            <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSize)}>
              <option value="A4">{ui.paperA4}</option>
              <option value="Letter">{ui.paperLetter}</option>
            </select>
          </label>

          <label>
            {ui.orientation}
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as Orientation)}
            >
              <option value="landscape">{ui.orientationLandscape}</option>
              <option value="portrait">{ui.orientationPortrait}</option>
            </select>
          </label>
        </div>

        <label>
          {ui.weekStart}
          <select
            value={weekStart}
            onChange={(e) => setWeekStart(Number(e.target.value) as WeekStart)}
          >
            <option value={1}>{ui.monday}</option>
            <option value={0}>{ui.sunday}</option>
          </select>
        </label>

        <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showIsoWeeks}
            onChange={(e) => setShowIsoWeeks(e.target.checked)}
          />
          <span>{ui.showIsoWeeks}</span>
        </label>

        <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={includeNotes}
            onChange={(e) => setIncludeNotes(e.target.checked)}
          />
          <span>{ui.includeNotes}</span>
        </label>

        <label>
          {ui.customTitle}
          <input
            type="text"
            maxLength={80}
            placeholder={ui.customTitlePlaceholder}
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
          />
        </label>
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.preview}</h2>

        {!yearValid || !previewGrid ? (
          <p role="alert">{ui.errorYear}</p>
        ) : (
          <>
            <div>
              {trimmedTitle && <div className="meta">{trimmedTitle}</div>}
              <strong>{previewHeading}</strong>
            </div>

            {layout === 'yearly' && <p className="meta">{ui.yearlyPreviewNote}</p>}

            <div className="table-scroll">
              <table aria-label={previewHeading}>
                <thead>
                  <tr>
                    {showIsoWeeks && (
                      <th scope="col" style={{ textAlign: 'center', width: '3rem' }}>
                        {ui.weekShort}
                      </th>
                    )}
                    {orderedWeekdays.map((dayName, idx) => (
                      <th key={idx} scope="col" style={{ textAlign: 'center' }}>
                        {dayName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewGrid.weeks.map((week, rowIdx) => (
                    <tr key={rowIdx}>
                      {showIsoWeeks && (
                        <th
                          scope="row"
                          style={{
                            textAlign: 'center',
                            opacity: 0.72,
                            fontWeight: 500,
                          }}
                        >
                          {week.isoWeek}
                        </th>
                      )}
                      {week.cells.map((cell, colIdx) => (
                        <td
                          key={colIdx}
                          style={{
                            verticalAlign: 'top',
                            height: '2.75rem',
                            minWidth: '2.25rem',
                            backgroundColor: cell.isWeekend
                              ? 'rgba(128, 128, 128, 0.08)'
                              : undefined,
                            fontWeight: cell.day !== null ? 600 : undefined,
                          }}
                        >
                          {cell.day ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {layout === 'monthly' && includeNotes && (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.notes}</span>
                <div style={{ borderBottom: '1px solid currentColor', opacity: 0.2, height: '0.9rem' }} />
                <div style={{ borderBottom: '1px solid currentColor', opacity: 0.2, height: '0.9rem' }} />
                <div style={{ borderBottom: '1px solid currentColor', opacity: 0.2, height: '0.9rem' }} />
              </div>
            )}

            <p className="meta">{metaSummary}</p>

            {pdfError && <p role="alert">{pdfError}</p>}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={generating}
                onClick={handleDownload}
              >
                <IconDownload size={18} aria-hidden />
                {generating ? ui.generating : `${common.download} .pdf`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
