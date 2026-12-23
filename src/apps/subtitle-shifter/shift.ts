import { formatNumber } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';
import { clipText } from '../../lib/text.ts';

const stamp = /^(\d{2,4}):([0-5]\d):([0-5]\d)[,.](\d{3})$/;

export interface SyncPoint {
  source: string;
  target: string;
}

export interface DriftParams {
  source1: number;
  target1: number;
  source2: number;
  target2: number;
  scale: number;
  startOffsetMs: number;
  endOffsetMs: number;
}

export function parseTimestamp(s: string): number {
  const m = stamp.exec(s.trim());
  if (!m) throw Error('timestamp');
  return ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4];
}

// Flags each drift timestamp (source 1, target 1, source 2, target 2) that does not parse.
export function malformedStamps(values: string[]): boolean[] {
  return values.map((value) => {
    try {
      parseTimestamp(value);
      return false;
    } catch {
      return true;
    }
  });
}

function parseCueTimestamp(s: string): number {
  const m = stamp.exec(s);
  if (!m) throw Error('format');
  return ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4];
}

export function formatTimestamp(t: number): string {
  const pad = (v: number) => String(Math.floor(v)).padStart(2, '0');
  return (
    pad(t / 3600000) +
    ':' +
    pad((t / 60000) % 60) +
    ':' +
    pad((t / 1000) % 60) +
    ',' +
    String(t % 1000).padStart(3, '0')
  );
}

// Speed factor for the drift summary, with the locale's decimal separator (1,0400 in German).
export function formatSpeedFactor(lang: LocaleId, scale: number): string {
  return formatNumber(lang, scale, { minimumFractionDigits: 4, maximumFractionDigits: 4 }) + '×';
}

export function resolveDrift(a: SyncPoint, b: SyncPoint): DriftParams {
  const source1 = parseTimestamp(a.source);
  const target1 = parseTimestamp(a.target);
  const source2 = parseTimestamp(b.source);
  const target2 = parseTimestamp(b.target);
  const sourceSpan = source2 - source1;
  const targetSpan = target2 - target1;
  if (sourceSpan <= 0 || targetSpan <= 0) throw Error('syncOrder');
  const scale = targetSpan / sourceSpan;
  if (!Number.isFinite(scale) || scale < 0.5 || scale > 2.0) throw Error('syncRange');
  return {
    source1,
    target1,
    source2,
    target2,
    scale,
    startOffsetMs: target1 - source1,
    endOffsetMs: target2 - source2,
  };
}

function remap(s: string, mapTime: (ms: number) => number) {
  if (s.length > 1e6 || new TextEncoder().encode(s).length > 1e6) throw Error('size');
  const out: string[] = [];
  const changes: { id: string; before: string; after: string | null }[] = [];
  let position = 0;
  let removed = 0;
  for (const block of s
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n(?:[ \t]*\n)+/)) {
    const lines = block.split('\n');
    position++;
    const id = /^\d+\s*$/.test(lines[0]) ? lines.shift()!.trim() : String(position);
    const timing = /^(\S+)\s+-->\s+(\S+)(.*)$/.exec(lines.shift()?.trim() || '');
    if (!timing || !lines.length || lines.some((line) => line.includes('-->'))) throw Error('format');
    const rawStart = parseCueTimestamp(timing[1]);
    const rawEnd = parseCueTimestamp(timing[2]);
    // Zero-length cues are valid SRT and are shifted like any other; only reversed cues are malformed.
    if (rawEnd < rawStart) throw Error('format');
    const start = mapTime(rawStart);
    const end = mapTime(rawEnd);
    if (!Number.isInteger(start) || !Number.isInteger(end)) throw Error('format');
    // Every removed cue must be listed, or clipped (changes minus removed) goes negative.
    if (start < 0 || end <= 0) {
      changes.push({
        id,
        before: timing[1] + ' – ' + timing[2],
        after: end <= 0 ? null : formatTimestamp(0) + ' – ' + formatTimestamp(end),
      });
    }
    if (end <= 0) {
      removed++;
      continue;
    }
    out.push(
      [
        String(out.length + 1),
        formatTimestamp(Math.max(0, start)) + ' --> ' + formatTimestamp(end) + timing[3],
        ...lines,
      ].join('\r\n'),
    );
  }
  return {
    changes,
    clipped: changes.length - removed,
    removed,
    count: out.length,
    preview: clipText(out.slice(0, 3).join('\n\n'), 1200),
    text: out.length ? out.join('\r\n\r\n') + '\r\n' : '',
  };
}

export function shift(s: string, offset: number) {
  if (!Number.isInteger(offset) || Math.abs(offset) > 86400000) throw Error('offset');
  return remap(s, (ms) => ms + offset);
}

export function drift(s: string, a: SyncPoint, b: SyncPoint) {
  const params = resolveDrift(a, b);
  const sourceSpan = params.source2 - params.source1;
  const targetSpan = params.target2 - params.target1;
  // Anchor math stays exact at source1 and source2 without cumulative rounding drift.
  const result = remap(s, (ms) =>
    Math.round(params.target1 + ((ms - params.source1) * targetSpan) / sourceSpan),
  );
  return {
    ...result,
    scale: params.scale,
    startOffsetMs: params.startOffsetMs,
    endOffsetMs: params.endOffsetMs,
  };
}
