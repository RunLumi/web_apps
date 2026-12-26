export type RotationAngle = 0 | 90 | 180 | 270;

export type RotationTarget = 'all' | 'odd' | 'even' | 'range';

export const LARGE_PDF_BYTES = 50 * 1024 * 1024;

export type RangeParseErrorCode =
  | 'empty'
  | 'invalidSyntax'
  | 'outOfRange'
  | 'emptySelection'
  | 'invalidTotalPages';

export interface RangeParseError {
  code: RangeParseErrorCode;
  token?: string;
  page?: number;
  totalPages?: number;
}

export type RangeParseResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: RangeParseError };

export type RotationOperationResult =
  | { ok: true; deltas: RotationAngle[] }
  | { ok: false; error: RangeParseError };

export interface RotationSummary {
  totalPages: number;
  modifiedCount: number;
  effectiveAngles: RotationAngle[];
  changedPages: number[];
}

/**
 * Normalizes any rotation angle (positive, negative, or multi-turn) modulo 360
 * to one of {0, 90, 180, 270}.
 */
export function normalizeRotation(angle: number): RotationAngle {
  if (!Number.isFinite(angle)) return 0;
  const snapped = Math.round(angle / 90) * 90;
  const mod = ((snapped % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * Returns true if the PDF file exceeds the 50 MB local-processing warning threshold.
 */
export function isLargePdfFile(sizeBytes: number): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes > LARGE_PDF_BYTES;
}

/**
 * Creates a fresh zero-initialized rotation delta array of length totalPages.
 */
export function createInitialDeltas(totalPages: number): RotationAngle[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  return Array.from({ length: totalPages }, (): RotationAngle => 0);
}

/**
 * Alias for resetting all page rotation deltas back to 0°.
 */
export function resetAllDeltas(totalPages: number): RotationAngle[] {
  return createInitialDeltas(totalPages);
}

function addIfInRange(
  set: Set<number>,
  page: number,
  totalPages: number,
): RangeParseError | null {
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    return { code: 'outOfRange', page, totalPages };
  }
  set.add(page);
  return null;
}

/**
 * Resolves a bulk rotation target ('all', 'odd', 'even', or 'range') into
 * sorted, unique 1-based page numbers within [1, totalPages].
 */
export function parseTargetPages(
  target: RotationTarget,
  totalPages: number,
  rangeExpression = '',
): RangeParseResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return {
      ok: false,
      error: { code: 'invalidTotalPages', totalPages },
    };
  }

  if (target === 'all') {
    return {
      ok: true,
      pages: Array.from({ length: totalPages }, (_, i) => i + 1),
    };
  }

  if (target === 'odd') {
    const pages: number[] = [];
    for (let p = 1; p <= totalPages; p += 2) pages.push(p);
    return { ok: true, pages };
  }

  if (target === 'even') {
    const pages: number[] = [];
    for (let p = 2; p <= totalPages; p += 2) pages.push(p);
    if (pages.length === 0) {
      return { ok: false, error: { code: 'emptySelection', totalPages } };
    }
    return { ok: true, pages };
  }

  // CJK input methods type full-width digits and marks; NFKC on all input would also read ¹ or ① as 1.
  const trimmed = rangeExpression.replace(/[\uFF01-\uFF64]/g, (char) => char.normalize('NFKC')).trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'empty', totalPages } };
  }

  const tokens = trimmed.split(/[,;、]+/);
  const pageSet = new Set<number>();

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) continue;

    const lower = token.toLowerCase();
    if (lower === 'all') {
      for (let p = 1; p <= totalPages; p++) pageSet.add(p);
      continue;
    }
    if (lower === 'odd') {
      for (let p = 1; p <= totalPages; p += 2) pageSet.add(p);
      continue;
    }
    if (lower === 'even') {
      for (let p = 2; p <= totalPages; p += 2) pageSet.add(p);
      continue;
    }
    if (lower === 'first') {
      pageSet.add(1);
      continue;
    }
    if (lower === 'last') {
      pageSet.add(totalPages);
      continue;
    }

    if (/^\d+$/.test(token)) {
      const value = Number(token);
      const err = addIfInRange(pageSet, value, totalPages);
      if (err) return { ok: false, error: { ...err, token } };
      continue;
    }

    const rangeMatch = /^(\d+)\s*[-–—~〜−]\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (!Number.isInteger(start) || start < 1 || start > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: start, token, totalPages },
        };
      }
      if (!Number.isInteger(end) || end < 1 || end > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: end, token, totalPages },
        };
      }
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p++) pageSet.add(p);
      continue;
    }

    return {
      ok: false,
      error: { code: 'invalidSyntax', token, totalPages },
    };
  }

  if (pageSet.size === 0) {
    return { ok: false, error: { code: 'emptySelection', totalPages } };
  }

  return {
    ok: true,
    pages: Array.from(pageSet).sort((a, b) => a - b),
  };
}

/**
 * Immutably adds a rotation delta (e.g. -90, 90, 180) to a single 1-based page.
 */
export function rotatePageDelta(
  deltas: readonly RotationAngle[],
  page1Based: number,
  delta: number,
): RotationAngle[] {
  const next = deltas.slice();
  if (!Number.isInteger(page1Based) || page1Based < 1 || page1Based > next.length) {
    return next;
  }
  const index = page1Based - 1;
  next[index] = normalizeRotation(next[index] + delta);
  return next;
}

/**
 * Immutably resets a single 1-based page's rotation delta back to 0°.
 */
export function resetPageDelta(
  deltas: readonly RotationAngle[],
  page1Based: number,
): RotationAngle[] {
  const next = deltas.slice();
  if (!Number.isInteger(page1Based) || page1Based < 1 || page1Based > next.length) {
    return next;
  }
  next[page1Based - 1] = 0;
  return next;
}

/**
 * Immutably applies a rotation delta to all pages matched by a target selector.
 */
export function applyBulkRotation(
  deltas: readonly RotationAngle[],
  target: RotationTarget,
  delta: number,
  rangeExpression = '',
): RotationOperationResult {
  const parsed = parseTargetPages(target, deltas.length, rangeExpression);
  if (!parsed.ok) return parsed;

  const next = deltas.slice();
  for (const page of parsed.pages) {
    const index = page - 1;
    next[index] = normalizeRotation(next[index] + delta);
  }
  return { ok: true, deltas: next };
}

/**
 * Computes the final orientation angle after adding a delta to an existing page angle.
 */
export function getEffectiveAngle(existingRotation: number, delta: number): RotationAngle {
  return normalizeRotation(normalizeRotation(existingRotation) + normalizeRotation(delta));
}

/**
 * Formats a normalized delta for compact UI display (270° shows as -90° CCW).
 */
export function formatSignedDelta(delta: number): string {
  const norm = normalizeRotation(delta);
  if (norm === 0) return '0°';
  if (norm === 270) return '-90°';
  return `+${norm}°`;
}

/**
 * Computes modified page count, changed 1-based page list, and final effective angles.
 */
export function computeRotationSummary(
  existingRotations: readonly number[],
  deltas: readonly RotationAngle[],
): RotationSummary {
  const totalPages = deltas.length;
  const effectiveAngles: RotationAngle[] = [];
  const changedPages: number[] = [];

  for (let i = 0; i < totalPages; i++) {
    const existing = existingRotations[i] ?? 0;
    const delta = normalizeRotation(deltas[i]);
    effectiveAngles.push(getEffectiveAngle(existing, delta));
    if (delta !== 0) {
      changedPages.push(i + 1);
    }
  }

  return {
    totalPages,
    modifiedCount: changedPages.length,
    effectiveAngles,
    changedPages,
  };
}

/**
 * Builds a safe output filename for the rotated PDF (e.g. "report.pdf" -> "report-rotated.pdf").
 */
export function buildRotatedPdfFilename(originalName: string): string {
  const baseName = originalName.split(/[/\\]/).pop() ?? '';
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const sanitized = withoutExt
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\.+$/g, '')
    .trim();
  const safeStem = sanitized || 'document';
  return `${safeStem}-rotated.pdf`;
}
