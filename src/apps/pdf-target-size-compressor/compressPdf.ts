export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PAGES_PROCESS = 100;
export const MAX_CANVAS_SIDE = 4096;
export const MAX_CANVAS_PIXELS = 12_000_000;

export const DPI_LADDER = [200, 160, 144, 120, 96, 72] as const;
export type DpiStep = (typeof DPI_LADDER)[number];

export const MAX_JPEG_QUALITY = 0.92;
export const MIN_QUALITY_FLOOR = 0.25;
export const DEFAULT_MIN_QUALITY = 0.35;
export const MAX_SEARCH_ATTEMPTS = 14;

export const MIN_CUSTOM_TARGET_KB = 25;
export const MAX_CUSTOM_TARGET_MB = 100;

export const DEFAULT_SAMPLE_FILENAME = 'sample-4-page-portfolio.pdf';

export type ColorMode = 'color' | 'grayscale';
export type TargetUnit = 'kb' | 'mb';
export type CompressionPhase =
  | 'initial'
  | 'binary-search'
  | 'dpi-step'
  | 'grayscale-fallback'
  | 'floor';

export type FeasibilityLevel = 'easy' | 'moderate' | 'tight' | 'extreme';

export type TargetPreset = {
  id: string;
  label: string;
  bytes: number;
  value: number;
  unit: TargetUnit;
};

/**
 * Decimal SI byte presets (1 KB = 1,000 B, 1 MB = 1,000,000 B).
 * Keeping targets in SI bytes guarantees compressed files stay strictly below
 * both decimal upload limits and binary MiB limits (1 MiB = 1,048,576 B).
 */
export const PRESET_TARGETS: readonly TargetPreset[] = [
  { id: '250kb', label: '250 KB', bytes: 250_000, value: 250, unit: 'kb' },
  { id: '500kb', label: '500 KB', bytes: 500_000, value: 500, unit: 'kb' },
  { id: '1mb', label: '1 MB', bytes: 1_000_000, value: 1, unit: 'mb' },
  { id: '2mb', label: '2 MB', bytes: 2_000_000, value: 2, unit: 'mb' },
  { id: '5mb', label: '5 MB', bytes: 5_000_000, value: 5, unit: 'mb' },
  { id: '10mb', label: '10 MB', bytes: 10_000_000, value: 10, unit: 'mb' },
];

export type TargetParseResult = {
  bytes: number;
  error: 'invalid' | 'tooSmall' | 'tooLarge' | null;
};

export function parseTargetBytes(value: number, unit: TargetUnit): TargetParseResult {
  if (!Number.isFinite(value) || value <= 0) {
    return { bytes: 0, error: 'invalid' };
  }
  const bytes = Math.round(unit === 'mb' ? value * 1_000_000 : value * 1_000);
  const minBytes = MIN_CUSTOM_TARGET_KB * 1_000;
  const maxBytes = MAX_CUSTOM_TARGET_MB * 1_000_000;
  if (bytes < minBytes) {
    return { bytes: 0, error: 'tooSmall' };
  }
  if (bytes > maxBytes) {
    return { bytes: 0, error: 'tooLarge' };
  }
  return { bytes, error: null };
}

export type PageRangeResult = {
  pages: number[];
  error: 'empty' | 'syntax' | 'range' | null;
  badToken: string;
};

export function parsePageRange(input: string, totalPages: number): PageRangeResult {
  const maxPages = Math.max(0, Math.floor(totalPages));
  if (maxPages === 0) {
    return { pages: [], error: 'empty', badToken: '' };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      pages: Array.from({ length: maxPages }, (_, idx) => idx + 1),
      error: null,
      badToken: '',
    };
  }

  const selected = new Set<number>();
  const parts = trimmed.split(',');
  for (const rawPart of parts) {
    const token = rawPart.trim();
    if (!token) {
      return { pages: [], error: 'syntax', badToken: rawPart || ',' };
    }
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        return { pages: [], error: 'range', badToken: token };
      }
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p += 1) {
        selected.add(p);
      }
      continue;
    }

    if (/^\d+$/.test(token)) {
      const pageNum = Number(token);
      if (pageNum < 1 || pageNum > maxPages) {
        return { pages: [], error: 'range', badToken: token };
      }
      selected.add(pageNum);
      continue;
    }

    return { pages: [], error: 'syntax', badToken: token };
  }

  const pages = [...selected].sort((a, b) => a - b);
  if (pages.length === 0) {
    return { pages: [], error: 'empty', badToken: '' };
  }
  return { pages, error: null, badToken: '' };
}

export function formatPageSelectionLabel(pages: readonly number[]): string {
  if (pages.length === 0) return '';
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    ranges.push(start === prev ? String(start) : `${start}-${prev}`);
    start = cur;
    prev = cur;
  }
  ranges.push(start === prev ? String(start) : `${start}-${prev}`);
  return ranges.join(', ');
}

function formatTargetSlug(targetBytes: number): string {
  if (targetBytes >= 1_000_000) {
    const mb = targetBytes / 1_000_000;
    const label = Number.isInteger(mb) ? String(mb) : mb.toFixed(1).replace('.', 'p');
    return `${label}mb`;
  }
  return `${Math.round(targetBytes / 1_000)}kb`;
}

export function sanitizeOutputFilename(
  originalName: string,
  targetBytes: number,
  colorMode: ColorMode,
): string {
  const withoutExt = (originalName || 'document.pdf')
    .replace(/\.pdf$/i, '')
    .trim();
  const safeBase = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 64);
  const base = safeBase || 'document';
  const modeSuffix = colorMode === 'grayscale' ? '-gray' : '';
  return `${base}-under-${formatTargetSlug(targetBytes)}${modeSuffix}.pdf`;
}

export type CanvasDimensions = {
  widthPx: number;
  heightPx: number;
  scale: number;
};

export function computeCanvasDimensions(
  widthPt: number,
  heightPt: number,
  dpi: number,
): CanvasDimensions {
  const safeW = Math.max(1, widthPt);
  const safeH = Math.max(1, heightPt);
  const safeDpi = Math.max(36, Math.min(300, dpi));
  let scale = safeDpi / 72;

  const maxSide = Math.max(safeW * scale, safeH * scale);
  if (maxSide > MAX_CANVAS_SIDE) {
    scale *= MAX_CANVAS_SIDE / maxSide;
  }

  const area = safeW * scale * (safeH * scale);
  if (area > MAX_CANVAS_PIXELS) {
    scale *= Math.sqrt(MAX_CANVAS_PIXELS / area);
  }

  return {
    widthPx: Math.max(1, Math.round(safeW * scale)),
    heightPx: Math.max(1, Math.round(safeH * scale)),
    scale,
  };
}

/**
 * Rec.709 grayscale with subtle white-point snap (>= 246 -> 255) so off-white
 * paper backgrounds turn uniform pure white and compress dramatically smaller.
 */
export function applyGrayscaleToRgba(input: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(input.length);
  for (let i = 0; i < input.length; i += 4) {
    const r = input[i];
    const g = input[i + 1];
    const b = input[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const gray = luma >= 246 ? 255 : Math.max(0, Math.min(255, Math.round(luma)));
    out[i] = gray;
    out[i + 1] = gray;
    out[i + 2] = gray;
    out[i + 3] = input[i + 3];
  }
  return out;
}

export function roundQuality(value: number): number {
  return Math.round(Math.max(MIN_QUALITY_FLOOR, Math.min(MAX_JPEG_QUALITY, value)) * 100) / 100;
}

export function clampMinQuality(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MIN_QUALITY;
  return roundQuality(Math.max(MIN_QUALITY_FLOOR, Math.min(0.85, value)));
}

export type CompressionStep = {
  dpi: DpiStep;
  quality: number;
  grayscale: boolean;
  phase: CompressionPhase;
};

export type AttemptCandidate = {
  attempt: number;
  dpi: DpiStep;
  quality: number;
  grayscale: boolean;
  outputBytes: number;
  phase: CompressionPhase;
};

export type SearchState = {
  targetBytes: number;
  minQuality: number;
  maxQuality: number;
  allowGrayscaleFallback: boolean;
  dpiIndex: number;
  lowQ: number;
  highQ: number;
  current: CompressionStep;
  attempt: number;
  maxAttempts: number;
  visitedKeys: string[];
  bestUnderTarget: AttemptCandidate | null;
  bestSmallest: AttemptCandidate | null;
};

export type PdfTargetPlan = {
  originalBytes: number;
  targetBytes: number;
  pageCount: number;
  bytesPerPageBudget: number;
  compressionRatioNeeded: number;
  alreadyUnderTarget: boolean;
  feasibility: FeasibilityLevel;
  recommendedGrayscale: boolean;
  initialStep: CompressionStep;
  initialState: SearchState;
};

function stepKey(dpi: DpiStep, quality: number, grayscale: boolean): string {
  return `${dpi}|${roundQuality(quality).toFixed(2)}|${grayscale ? 'g' : 'c'}`;
}

export function estimatePdfTargetPlan(options: {
  originalBytes: number;
  targetBytes: number;
  pageCount: number;
  colorMode: ColorMode;
  minQuality: number;
  allowGrayscaleFallback?: boolean;
  maxAttempts?: number;
}): PdfTargetPlan {
  const originalBytes = Math.max(1, Math.round(options.originalBytes));
  const targetBytes = Math.max(MIN_CUSTOM_TARGET_KB * 1_000, Math.round(options.targetBytes));
  const pageCount = Math.max(1, Math.floor(options.pageCount));
  const minQuality = clampMinQuality(options.minQuality);
  const maxQuality = MAX_JPEG_QUALITY;
  const maxAttempts = Math.max(4, Math.min(24, Math.floor(options.maxAttempts ?? MAX_SEARCH_ATTEMPTS)));
  const startGrayscale = options.colorMode === 'grayscale';
  const allowGrayscaleFallback = options.allowGrayscaleFallback ?? true;

  const bytesPerPageBudget = Math.round(targetBytes / pageCount);
  const compressionRatioNeeded = originalBytes / targetBytes;
  const alreadyUnderTarget = originalBytes <= targetBytes;

  let feasibility: FeasibilityLevel = 'easy';
  if (bytesPerPageBudget < 35_000 || compressionRatioNeeded > 8) {
    feasibility = 'extreme';
  } else if (bytesPerPageBudget < 85_000 || compressionRatioNeeded > 4) {
    feasibility = 'tight';
  } else if (bytesPerPageBudget < 180_000 || compressionRatioNeeded > 2) {
    feasibility = 'moderate';
  }

  let dpiIndex = 0;
  let initialQ = 0.86;
  if (alreadyUnderTarget) {
    dpiIndex = 0;
    initialQ = 0.88;
  } else if (bytesPerPageBudget < 35_000) {
    dpiIndex = 4; // 96 DPI
    initialQ = roundQuality(Math.max(minQuality, 0.56));
  } else if (bytesPerPageBudget < 75_000) {
    dpiIndex = 3; // 120 DPI
    initialQ = roundQuality(Math.max(minQuality, 0.66));
  } else if (bytesPerPageBudget < 140_000) {
    dpiIndex = 2; // 144 DPI
    initialQ = roundQuality(Math.max(minQuality, 0.74));
  } else if (bytesPerPageBudget < 240_000) {
    dpiIndex = 1; // 160 DPI
    initialQ = roundQuality(Math.max(minQuality, 0.80));
  } else {
    dpiIndex = 0; // 200 DPI
    initialQ = roundQuality(Math.max(minQuality, 0.86));
  }

  const clampedQ = roundQuality(Math.max(minQuality, Math.min(maxQuality, initialQ)));
  const initialStep: CompressionStep = {
    dpi: DPI_LADDER[dpiIndex],
    quality: clampedQ,
    grayscale: startGrayscale,
    phase: 'initial',
  };

  const initialState: SearchState = {
    targetBytes,
    minQuality,
    maxQuality,
    allowGrayscaleFallback,
    dpiIndex,
    lowQ: minQuality,
    highQ: maxQuality,
    current: initialStep,
    attempt: 0,
    maxAttempts,
    visitedKeys: [stepKey(initialStep.dpi, initialStep.quality, initialStep.grayscale)],
    bestUnderTarget: null,
    bestSmallest: null,
  };

  return {
    originalBytes,
    targetBytes,
    pageCount,
    bytesPerPageBudget,
    compressionRatioNeeded,
    alreadyUnderTarget,
    feasibility,
    recommendedGrayscale: feasibility === 'extreme' || bytesPerPageBudget < 45_000,
    initialStep,
    initialState,
  };
}

function isBetterUnderTarget(candidate: AttemptCandidate, currentBest: AttemptCandidate | null): boolean {
  if (!currentBest) return true;
  if (candidate.dpi !== currentBest.dpi) return candidate.dpi > currentBest.dpi;
  if (candidate.grayscale !== currentBest.grayscale) return !candidate.grayscale;
  if (Math.abs(candidate.quality - currentBest.quality) > 0.005) {
    return candidate.quality > currentBest.quality;
  }
  return candidate.outputBytes < currentBest.outputBytes;
}

export type NextStepDecision = {
  done: boolean;
  reason: 'hit-target' | 'floor-reached' | 'max-attempts' | 'continue';
  next: CompressionStep | null;
  nextState: SearchState;
};

/**
 * Pure adaptive binary-search transition function.
 * Balances the DPI ladder (200 -> 160 -> 144 -> 120 -> 96 -> 72) and JPEG quality
 * binary search (0.92 -> minQuality) plus optional grayscale ink-saver fallback
 * to find the highest-legibility PDF strictly under targetBytes.
 */
export function chooseNextCompressionStep(
  state: SearchState,
  lastOutputBytes: number,
): NextStepDecision {
  const attempt = state.attempt + 1;
  const outputBytes = Math.max(0, Math.round(lastOutputBytes));
  const candidate: AttemptCandidate = {
    attempt,
    dpi: state.current.dpi,
    quality: state.current.quality,
    grayscale: state.current.grayscale,
    outputBytes,
    phase: state.current.phase,
  };

  const withinTarget = outputBytes <= state.targetBytes;
  const bestUnderTarget =
    withinTarget && isBetterUnderTarget(candidate, state.bestUnderTarget)
      ? candidate
      : state.bestUnderTarget;
  const bestSmallest =
    !state.bestSmallest || outputBytes < state.bestSmallest.outputBytes
      ? candidate
      : state.bestSmallest;

  const visited = new Set<string>(state.visitedKeys);
  visited.add(stepKey(state.current.dpi, state.current.quality, state.current.grayscale));

  const baseNext: SearchState = {
    ...state,
    attempt,
    visitedKeys: [...visited],
    bestUnderTarget,
    bestSmallest,
  };

  if (attempt >= state.maxAttempts) {
    return {
      done: true,
      reason: bestUnderTarget ? 'hit-target' : 'max-attempts',
      next: null,
      nextState: baseNext,
    };
  }

  // Case 1: Current output fits within targetBytes.
  if (withinTarget) {
    const newLowQ = Math.max(state.lowQ, state.current.quality);
    const headroomRatio = 1 - outputBytes / state.targetBytes;

    // If there is meaningful headroom (>12%) and room to raise quality at this DPI,
    // binary-search upward to maximize visual sharpness while staying under target.
    if (headroomRatio > 0.12 && state.highQ - newLowQ >= 0.06) {
      const targetQ = roundQuality((newLowQ + state.highQ) / 2);
      const key = stepKey(state.current.dpi, targetQ, state.current.grayscale);
      if (Math.abs(targetQ - state.current.quality) >= 0.03 && !visited.has(key)) {
        const next: CompressionStep = {
          dpi: state.current.dpi,
          quality: targetQ,
          grayscale: state.current.grayscale,
          phase: 'binary-search',
        };
        visited.add(key);
        return {
          done: false,
          reason: 'continue',
          next,
          nextState: {
            ...baseNext,
            lowQ: newLowQ,
            current: next,
            visitedKeys: [...visited],
          },
        };
      }
    }

    return {
      done: true,
      reason: 'hit-target',
      next: null,
      nextState: { ...baseNext, lowQ: newLowQ },
    };
  }

  // Case 2: Current output EXCEEDS targetBytes.
  const overshootRatio = outputBytes / state.targetBytes;
  const newHighQ = Math.min(state.highQ, state.current.quality);

  // If overshoot is huge (> 2.2x) and we can drop DPI, jump straight down the ladder
  // instead of wasting attempts lowering JPEG quality at an oversized resolution.
  const shouldSkipQualitySearch = overshootRatio > 2.2 && state.dpiIndex < DPI_LADDER.length - 1;

  if (!shouldSkipQualitySearch && state.current.quality > state.lowQ + 0.025) {
    const mid = roundQuality((state.lowQ + state.current.quality) / 2);
    const candidateQ =
      Math.abs(mid - state.current.quality) < 0.03 || mid - state.lowQ < 0.025
        ? roundQuality(state.lowQ)
        : mid;
    const key = stepKey(state.current.dpi, candidateQ, state.current.grayscale);
    if (candidateQ < state.current.quality && !visited.has(key)) {
      const next: CompressionStep = {
        dpi: state.current.dpi,
        quality: candidateQ,
        grayscale: state.current.grayscale,
        phase: 'binary-search',
      };
      visited.add(key);
      return {
        done: false,
        reason: 'continue',
        next,
        nextState: {
          ...baseNext,
          highQ: newHighQ,
          current: next,
          visitedKeys: [...visited],
        },
      };
    }
  }

  // Quality exhausted (or huge overshoot): step down the DPI ladder.
  if (state.dpiIndex < DPI_LADDER.length - 1) {
    const jumpTwo = overshootRatio > 3.5 && state.dpiIndex + 2 < DPI_LADDER.length;
    const nextDpiIndex = state.dpiIndex + (jumpTwo ? 2 : 1);
    const nextDpi = DPI_LADDER[nextDpiIndex];
    const upperCap = Math.min(state.maxQuality, overshootRatio > 2.0 ? 0.72 : 0.82);
    const startQ = roundQuality(
      Math.max(state.minQuality, overshootRatio > 2.0 ? (state.minQuality + upperCap) / 2 : upperCap),
    );
    const key = stepKey(nextDpi, startQ, state.current.grayscale);
    if (!visited.has(key)) {
      const next: CompressionStep = {
        dpi: nextDpi,
        quality: startQ,
        grayscale: state.current.grayscale,
        phase: 'dpi-step',
      };
      visited.add(key);
      return {
        done: false,
        reason: 'continue',
        next,
        nextState: {
          ...baseNext,
          dpiIndex: nextDpiIndex,
          lowQ: state.minQuality,
          highQ: Math.max(state.minQuality, upperCap),
          current: next,
          visitedKeys: [...visited],
        },
      };
    }
  }

  // Last-resort grayscale ink-saver fallback if allowed and not already grayscale.
  if (!state.current.grayscale && state.allowGrayscaleFallback) {
    const fallbackDpi = DPI_LADDER[state.dpiIndex];
    const fallbackQ = roundQuality(Math.max(state.minQuality, Math.min(0.62, state.minQuality + 0.12)));
    const key = stepKey(fallbackDpi, fallbackQ, true);
    if (!visited.has(key)) {
      const next: CompressionStep = {
        dpi: fallbackDpi,
        quality: fallbackQ,
        grayscale: true,
        phase: 'grayscale-fallback',
      };
      visited.add(key);
      return {
        done: false,
        reason: 'continue',
        next,
        nextState: {
          ...baseNext,
          lowQ: state.minQuality,
          highQ: Math.max(state.minQuality, 0.70),
          current: next,
          visitedKeys: [...visited],
        },
      };
    }
  }

  // Absolute floor: try (minDpi, minQuality, grayscale) once if never visited.
  const floorDpi = DPI_LADDER[DPI_LADDER.length - 1];
  const floorGray = state.current.grayscale || state.allowGrayscaleFallback;
  const floorKey = stepKey(floorDpi, state.minQuality, floorGray);
  if (!visited.has(floorKey)) {
    const next: CompressionStep = {
      dpi: floorDpi,
      quality: state.minQuality,
      grayscale: floorGray,
      phase: 'floor',
    };
    visited.add(floorKey);
    return {
      done: false,
      reason: 'continue',
      next,
      nextState: {
        ...baseNext,
        dpiIndex: DPI_LADDER.length - 1,
        lowQ: state.minQuality,
        highQ: state.minQuality,
        current: next,
        visitedKeys: [...visited],
      },
    };
  }

  return {
    done: true,
    reason: bestUnderTarget ? 'hit-target' : 'floor-reached',
    next: null,
    nextState: baseNext,
  };
}

export type PageByteBreakdown = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  encodedBytes: number;
  shareOfOutput: number;
};

export type CompressionAttemptLog = {
  attempt: number;
  dpi: DpiStep;
  quality: number;
  grayscale: boolean;
  outputBytes: number;
  withinTarget: boolean;
  deltaFromTarget: number;
  phase: CompressionPhase;
  selected: boolean;
};

export type CompressionSummary = {
  originalBytes: number;
  outputBytes: number;
  targetBytes: number;
  deltaBytes: number;
  savingsFraction: number;
  rawSavingsFraction: number;
  withinTarget: boolean;
  headroomBytes: number;
  budgetUtilization: number;
  selectedDpi: DpiStep;
  selectedQuality: number;
  selectedGrayscale: boolean;
  pages: PageByteBreakdown[];
  attempts: CompressionAttemptLog[];
};

export function buildCompressionSummary(params: {
  originalBytes: number;
  targetBytes: number;
  selectedAttempt: AttemptCandidate;
  rawAttempts: readonly AttemptCandidate[];
  pageEncodings: readonly {
    pageNumber: number;
    widthPt: number;
    heightPt: number;
    widthPx: number;
    heightPx: number;
    encodedBytes: number;
  }[];
}): CompressionSummary {
  const originalBytes = Math.max(1, Math.round(params.originalBytes));
  const targetBytes = Math.max(1, Math.round(params.targetBytes));
  const outputBytes = Math.max(0, Math.round(params.selectedAttempt.outputBytes));
  const deltaBytes = originalBytes - outputBytes;
  const rawSavingsFraction = deltaBytes / originalBytes;
  const savingsFraction = Math.max(0, Math.min(1, rawSavingsFraction));
  const withinTarget = outputBytes <= targetBytes;
  const headroomBytes = targetBytes - outputBytes;
  const budgetUtilization = outputBytes / targetBytes;

  const encodedList: number[] = params.pageEncodings.map((p) => Math.max(0, p.encodedBytes));
  const totalEncoded = Math.max(1, encodedList.reduce((acc, v) => acc + v, 0));

  const pages: PageByteBreakdown[] = params.pageEncodings.map((p) => ({
    pageNumber: p.pageNumber,
    widthPt: p.widthPt,
    heightPt: p.heightPt,
    widthPx: p.widthPx,
    heightPx: p.heightPx,
    encodedBytes: p.encodedBytes,
    shareOfOutput: Math.max(0, p.encodedBytes) / totalEncoded,
  }));

  const attempts: CompressionAttemptLog[] = params.rawAttempts.map((a) => ({
    attempt: a.attempt,
    dpi: a.dpi,
    quality: a.quality,
    grayscale: a.grayscale,
    outputBytes: a.outputBytes,
    withinTarget: a.outputBytes <= targetBytes,
    deltaFromTarget: targetBytes - a.outputBytes,
    phase: a.phase,
    selected: a.attempt === params.selectedAttempt.attempt,
  }));

  return {
    originalBytes,
    outputBytes,
    targetBytes,
    deltaBytes,
    savingsFraction,
    rawSavingsFraction,
    withinTarget,
    headroomBytes,
    budgetUtilization,
    selectedDpi: params.selectedAttempt.dpi,
    selectedQuality: params.selectedAttempt.quality,
    selectedGrayscale: params.selectedAttempt.grayscale,
    pages,
    attempts,
  };
}
