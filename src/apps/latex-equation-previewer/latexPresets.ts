export type PresetCategoryId =
  | 'calculus'
  | 'linear-algebra'
  | 'probability'
  | 'physics'
  | 'ml'
  | 'number-theory';

export type LatexPreset = {
  id: string;
  labelKey: string;
  category: PresetCategoryId;
  latex: string;
  displayMode: boolean;
};

export type SymbolGroupId =
  | 'structures'
  | 'calculus'
  | 'matrices'
  | 'greek'
  | 'arrows'
  | 'sets';

export type SymbolItem = {
  id: string;
  display: string;
  snippet: string;
  /** Offset from the start of the snippet where the caret should land. */
  cursorOffset?: number;
};

export type SymbolGroup = {
  id: SymbolGroupId;
  labelKey: string;
  items: readonly SymbolItem[];
};

export type BgPresetId = 'transparent' | 'light' | 'dark' | 'paper' | 'custom';

export type BgPresetSpec = {
  id: BgPresetId;
  labelKey: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  transparent: boolean;
};

export type ExportStyleOptions = {
  displayMode: boolean;
  scale: number;
  padding: number;
  bgPreset: BgPresetId;
  textColor: string;
  bgColor: string;
  showCaption: boolean;
};

export type ValidationErrorKey =
  | 'errEmptyLatex'
  | 'errTooLong'
  | 'errScaleRange'
  | 'errPaddingRange'
  | 'errTextColor'
  | 'errBgColor';

export type LintIssueCode =
  | 'unclosed-brace'
  | 'extra-brace'
  | 'unmatched-left'
  | 'unmatched-right'
  | 'unclosed-env'
  | 'mismatched-env'
  | 'extra-end'
  | 'odd-dollar';

export type LintIssue = {
  code: LintIssueCode;
  line: number;
  col: number;
  detail: string;
};

export type LatexStats = {
  chars: number;
  lines: number;
  commands: number;
  braces: number;
};

export type SvgCardInput = {
  latex: string;
  displayMode: boolean;
  scale: number;
  padding: number;
  textColor: string;
  bgColor: string;
  transparent: boolean;
  showCaption?: boolean;
  ariaLabel?: string;
};

export const BOUNDS = {
  maxLatexLength: 8000,
  minScale: 1,
  maxScale: 3,
  scaleStep: 0.25,
  minPadding: 8,
  maxPadding: 64,
  paddingStep: 4,
  baseFontSizePx: 22,
  maxFilenameLength: 64,
} as const;

export const PRESET_CATEGORY_ORDER: readonly PresetCategoryId[] = [
  'calculus',
  'linear-algebra',
  'probability',
  'physics',
  'ml',
  'number-theory',
];

export const PRESET_CATEGORY_LABEL_KEYS: Record<PresetCategoryId, string> = {
  calculus: 'catCalculus',
  'linear-algebra': 'catLinearAlgebra',
  probability: 'catProbability',
  physics: 'catPhysics',
  ml: 'catMl',
  'number-theory': 'catNumberTheory',
};

export const BG_PRESET_ORDER: readonly BgPresetId[] = [
  'transparent',
  'light',
  'dark',
  'paper',
  'custom',
];

export const BG_PRESETS: Record<BgPresetId, BgPresetSpec> = {
  transparent: {
    id: 'transparent',
    labelKey: 'bgTransparent',
    bgColor: '#ffffff',
    textColor: '#18181b',
    borderColor: '#cbd5e1',
    transparent: true,
  },
  light: {
    id: 'light',
    labelKey: 'bgLight',
    bgColor: '#ffffff',
    textColor: '#0f172a',
    borderColor: '#e2e8f0',
    transparent: false,
  },
  dark: {
    id: 'dark',
    labelKey: 'bgDark',
    bgColor: '#0f172a',
    textColor: '#f8fafc',
    borderColor: '#334155',
    transparent: false,
  },
  paper: {
    id: 'paper',
    labelKey: 'bgPaper',
    bgColor: '#fbf7ee',
    textColor: '#292524',
    borderColor: '#e2d9c5',
    transparent: false,
  },
  custom: {
    id: 'custom',
    labelKey: 'bgCustom',
    bgColor: '#eef2ff',
    textColor: '#1e1b4b',
    borderColor: '#c7d2fe',
    transparent: false,
  },
};

export const DEFAULT_STYLE: ExportStyleOptions = {
  displayMode: true,
  scale: 1.5,
  padding: 32,
  bgPreset: 'paper',
  textColor: BG_PRESETS.paper.textColor,
  bgColor: BG_PRESETS.paper.bgColor,
  showCaption: true,
};

/** 24 curated classic equations across 6 mathematical & scientific disciplines. */
export const LATEX_PRESETS: readonly LatexPreset[] = [
  // Calculus (4)
  {
    id: 'gaussian-integral',
    labelKey: 'presetGaussianIntegral',
    category: 'calculus',
    latex: '\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}',
    displayMode: true,
  },
  {
    id: 'taylor-series',
    labelKey: 'presetTaylorSeries',
    category: 'calculus',
    latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x - a)^n',
    displayMode: true,
  },
  {
    id: 'ftc',
    labelKey: 'presetFtc',
    category: 'calculus',
    latex: '\\int_{a}^{b} f\'(x)\\,dx = f(b) - f(a)',
    displayMode: true,
  },
  {
    id: 'integration-by-parts',
    labelKey: 'presetIntegrationByParts',
    category: 'calculus',
    latex: '\\int u\\,dv = uv - \\int v\\,du',
    displayMode: true,
  },

  // Linear Algebra (4)
  {
    id: 'quadratic-formula',
    labelKey: 'presetQuadraticFormula',
    category: 'linear-algebra',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    displayMode: true,
  },
  {
    id: 'matrix-determinant',
    labelKey: 'presetMatrixDeterminant',
    category: 'linear-algebra',
    latex: '\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} = ad - bc',
    displayMode: true,
  },
  {
    id: 'eigenvalue-eq',
    labelKey: 'presetEigenvalueEq',
    category: 'linear-algebra',
    latex: 'A\\mathbf{v} = \\lambda\\mathbf{v}, \\quad \\det(A - \\lambda I) = 0',
    displayMode: true,
  },
  {
    id: 'svd',
    labelKey: 'presetSvd',
    category: 'linear-algebra',
    latex: 'A = U \\Sigma V^{\\mathsf{T}}',
    displayMode: true,
  },

  // Probability & Stats (4)
  {
    id: 'bayes-theorem',
    labelKey: 'presetBayesTheorem',
    category: 'probability',
    latex: 'P(A \\mid B) = \\frac{P(B \\mid A)\\,P(A)}{P(B)}',
    displayMode: true,
  },
  {
    id: 'normal-pdf',
    labelKey: 'presetNormalPdf',
    category: 'probability',
    latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} \\exp\\!\\left(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\right)',
    displayMode: true,
  },
  {
    id: 'variance-def',
    labelKey: 'presetVarianceDef',
    category: 'probability',
    latex: '\\operatorname{Var}(X) = \\mathbb{E}[X^2] - \\bigl(\\mathbb{E}[X]\\bigr)^2',
    displayMode: true,
  },
  {
    id: 'shannon-entropy',
    labelKey: 'presetShannonEntropy',
    category: 'probability',
    latex: 'H(X) = -\\sum_{i=1}^{n} P(x_i)\\log_2 P(x_i)',
    displayMode: true,
  },

  // Physics (4)
  {
    id: 'mass-energy',
    labelKey: 'presetMassEnergy',
    category: 'physics',
    latex: 'E^2 = (pc)^2 + (mc^2)^2',
    displayMode: true,
  },
  {
    id: 'schrodinger',
    labelKey: 'presetSchrodinger',
    category: 'physics',
    latex: 'i\\hbar \\frac{\\partial}{\\partial t}\\Psi(\\mathbf{r}, t) = \\hat{H}\\Psi(\\mathbf{r}, t)',
    displayMode: true,
  },
  {
    id: 'maxwell-faraday',
    labelKey: 'presetMaxwellFaraday',
    category: 'physics',
    latex: '\\nabla \\times \\mathbf{E} = -\\frac{\\partial \\mathbf{B}}{\\partial t}',
    displayMode: true,
  },
  {
    id: 'navier-stokes',
    labelKey: 'presetNavierStokes',
    category: 'physics',
    latex: '\\rho\\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + \\mathbf{u}\\cdot\\nabla\\mathbf{u}\\right) = -\\nabla p + \\mu\\nabla^2\\mathbf{u} + \\mathbf{f}',
    displayMode: true,
  },

  // Machine Learning (4)
  {
    id: 'attention',
    labelKey: 'presetAttention',
    category: 'ml',
    latex: '\\operatorname{Attention}(Q, K, V) = \\operatorname{softmax}\\!\\left(\\frac{QK^{\\mathsf{T}}}{\\sqrt{d_k}}\\right)V',
    displayMode: true,
  },
  {
    id: 'softmax',
    labelKey: 'presetSoftmax',
    category: 'ml',
    latex: '\\sigma(\\mathbf{z})_i = \\frac{e^{z_i}}{\\sum_{j=1}^{K} e^{z_j}}',
    displayMode: true,
  },
  {
    id: 'cross-entropy',
    labelKey: 'presetCrossEntropy',
    category: 'ml',
    latex: '\\mathcal{L} = -\\frac{1}{N}\\sum_{i=1}^{N}\\left[y_i\\log(\\hat{y}_i) + (1 - y_i)\\log(1 - \\hat{y}_i)\\right]',
    displayMode: true,
  },
  {
    id: 'adam-update',
    labelKey: 'presetAdamUpdate',
    category: 'ml',
    latex: '\\theta_t = \\theta_{t-1} - \\eta \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\varepsilon}',
    displayMode: true,
  },

  // Number Theory (4)
  {
    id: 'euler-identity',
    labelKey: 'presetEulerIdentity',
    category: 'number-theory',
    latex: 'e^{i\\pi} + 1 = 0',
    displayMode: true,
  },
  {
    id: 'basel-problem',
    labelKey: 'presetBaselProblem',
    category: 'number-theory',
    latex: '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}',
    displayMode: true,
  },
  {
    id: 'fermat-last',
    labelKey: 'presetFermatLast',
    category: 'number-theory',
    latex: 'x^n + y^n \\neq z^n \\quad \\forall\\, n \\in \\mathbb{Z}_{>2}',
    displayMode: true,
  },
  {
    id: 'euler-product',
    labelKey: 'presetEulerProduct',
    category: 'number-theory',
    latex: '\\zeta(s) = \\sum_{n=1}^{\\infty} \\frac{1}{n^s} = \\prod_{p\\text{ prime}} \\frac{1}{1 - p^{-s}}',
    displayMode: true,
  },
];

export const DEFAULT_PRESET_ID = 'euler-identity';

export function getPresetById(id: string): LatexPreset {
  return LATEX_PRESETS.find((p) => p.id === id) ?? LATEX_PRESETS[0];
}

export const SYMBOL_GROUPS: readonly SymbolGroup[] = [
  {
    id: 'structures',
    labelKey: 'symStructures',
    items: [
      { id: 'frac', display: 'a/b', snippet: '\\frac{}{}', cursorOffset: 6 },
      { id: 'sqrt', display: '√x', snippet: '\\sqrt{}', cursorOffset: 6 },
      { id: 'nroot', display: 'ⁿ√x', snippet: '\\sqrt[n]{}', cursorOffset: 9 },
      { id: 'sup', display: 'xⁿ', snippet: '^{}', cursorOffset: 2 },
      { id: 'sub', display: 'xᵢ', snippet: '_{}', cursorOffset: 2 },
      { id: 'binom', display: '(n k)', snippet: '\\binom{n}{k}', cursorOffset: 7 },
    ],
  },
  {
    id: 'calculus',
    labelKey: 'symCalculus',
    items: [
      { id: 'int', display: '∫', snippet: '\\int_{a}^{b} ', cursorOffset: 6 },
      { id: 'iint', display: '∬', snippet: '\\iint_{D} ', cursorOffset: 7 },
      { id: 'sum', display: '∑', snippet: '\\sum_{i=1}^{n} ', cursorOffset: 6 },
      { id: 'prod', display: '∏', snippet: '\\prod_{i=1}^{n} ', cursorOffset: 7 },
      { id: 'lim', display: 'lim', snippet: '\\lim_{x \\to \\infty} ', cursorOffset: 10 },
      { id: 'pderiv', display: '∂/∂x', snippet: '\\frac{\\partial }{\\partial x}', cursorOffset: 15 },
    ],
  },
  {
    id: 'matrices',
    labelKey: 'symMatrices',
    items: [
      {
        id: 'pmatrix',
        display: '(matrix)',
        snippet: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
        cursorOffset: 16,
      },
      {
        id: 'bmatrix',
        display: '[matrix]',
        snippet: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
        cursorOffset: 16,
      },
      {
        id: 'cases',
        display: '{cases',
        snippet: '\\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}',
        cursorOffset: 14,
      },
      {
        id: 'aligned',
        display: 'align',
        snippet: '\\begin{aligned} a &= b + c \\\\ d &= e + f \\end{aligned}',
        cursorOffset: 16,
      },
    ],
  },
  {
    id: 'greek',
    labelKey: 'symGreek',
    items: [
      { id: 'alpha', display: 'α', snippet: '\\alpha' },
      { id: 'beta', display: 'β', snippet: '\\beta' },
      { id: 'gamma', display: 'γ', snippet: '\\gamma' },
      { id: 'delta', display: 'δ', snippet: '\\delta' },
      { id: 'varepsilon', display: 'ε', snippet: '\\varepsilon' },
      { id: 'theta', display: 'θ', snippet: '\\theta' },
      { id: 'lambda', display: 'λ', snippet: '\\lambda' },
      { id: 'mu', display: 'μ', snippet: '\\mu' },
      { id: 'pi', display: 'π', snippet: '\\pi' },
      { id: 'sigma', display: 'σ', snippet: '\\sigma' },
      { id: 'phi', display: 'φ', snippet: '\\phi' },
      { id: 'omega', display: 'ω', snippet: '\\omega' },
      { id: 'Delta', display: 'Δ', snippet: '\\Delta' },
      { id: 'Sigma', display: 'Σ', snippet: '\\Sigma' },
      { id: 'Omega', display: 'Ω', snippet: '\\Omega' },
    ],
  },
  {
    id: 'arrows',
    labelKey: 'symArrows',
    items: [
      { id: 'to', display: '→', snippet: '\\to ' },
      { id: 'Rightarrow', display: '⇒', snippet: '\\Rightarrow ' },
      { id: 'Leftrightarrow', display: '⇔', snippet: '\\Leftrightarrow ' },
      { id: 'mapsto', display: '↦', snippet: '\\mapsto ' },
      { id: 'approx', display: '≈', snippet: '\\approx ' },
      { id: 'equiv', display: '≡', snippet: '\\equiv ' },
      { id: 'neq', display: '≠', snippet: '\\neq ' },
      { id: 'leq', display: '≤', snippet: '\\leq ' },
      { id: 'geq', display: '≥', snippet: '\\geq ' },
    ],
  },
  {
    id: 'sets',
    labelKey: 'symSets',
    items: [
      { id: 'in', display: '∈', snippet: '\\in ' },
      { id: 'notin', display: '∉', snippet: '\\notin ' },
      { id: 'subset', display: '⊂', snippet: '\\subset ' },
      { id: 'cup', display: '∪', snippet: '\\cup ' },
      { id: 'cap', display: '∩', snippet: '\\cap ' },
      { id: 'forall', display: '∀', snippet: '\\forall ' },
      { id: 'exists', display: '∃', snippet: '\\exists ' },
      { id: 'infty', display: '∞', snippet: '\\infty' },
      { id: 'bbR', display: 'ℝ', snippet: '\\mathbb{R}' },
      { id: 'bbZ', display: 'ℤ', snippet: '\\mathbb{Z}' },
      { id: 'cdot', display: '·', snippet: '\\cdot ' },
      { id: 'times', display: '×', snippet: '\\times ' },
      { id: 'pm', display: '±', snippet: '\\pm ' },
      { id: 'nabla', display: '∇', snippet: '\\nabla ' },
      { id: 'partial', display: '∂', snippet: '\\partial ' },
    ],
  },
];

export function insertAtCursor(
  source: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string,
  cursorOffset?: number,
): { text: string; caret: number } {
  const start = Math.max(0, Math.min(source.length, selectionStart));
  const end = Math.max(start, Math.min(source.length, selectionEnd));
  const text = source.slice(0, start) + snippet + source.slice(end);
  const offset =
    typeof cursorOffset === 'number' && cursorOffset >= 0 && cursorOffset <= snippet.length
      ? cursorOffset
      : snippet.length;
  return { text, caret: start + offset };
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return isValidHexColor(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function validateOptions(latex: string, opts: ExportStyleOptions): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (latex.trim().length === 0) {
    errors.push('errEmptyLatex');
  } else if (latex.length > BOUNDS.maxLatexLength) {
    errors.push('errTooLong');
  }
  if (!Number.isFinite(opts.scale) || opts.scale < BOUNDS.minScale || opts.scale > BOUNDS.maxScale) {
    errors.push('errScaleRange');
  }
  if (
    !Number.isFinite(opts.padding) ||
    opts.padding < BOUNDS.minPadding ||
    opts.padding > BOUNDS.maxPadding
  ) {
    errors.push('errPaddingRange');
  }
  if (!isValidHexColor(opts.textColor)) {
    errors.push('errTextColor');
  }
  if (opts.bgPreset !== 'transparent' && !isValidHexColor(opts.bgColor)) {
    errors.push('errBgColor');
  }
  return errors;
}

/**
 * Pure structural LaTeX linter checking escaped-safe braces, `\left`/`\right`,
 * `\begin{env}`/`\end{env}` nesting, and unescaped `$` parity.
 */
export function lintLatex(latex: string): LintIssue[] {
  const issues: LintIssue[] = [];
  const braceStack: Array<{ line: number; col: number }> = [];
  const envStack: Array<{ name: string; line: number; col: number }> = [];
  let leftDepth = 0;
  let lastLeftPos: { line: number; col: number } = { line: 1, col: 1 };
  let dollarCount = 0;
  let lastDollarPos: { line: number; col: number } = { line: 1, col: 1 };

  let line = 1;
  let col = 1;
  let i = 0;

  while (i < latex.length) {
    const ch = latex[i];

    // Skip LaTeX comments to end of line
    if (ch === '%') {
      while (i < latex.length && latex[i] !== '\n') {
        i += 1;
        col += 1;
      }
      continue;
    }

    if (ch === '\n') {
      line += 1;
      col = 1;
      i += 1;
      continue;
    }

    if (ch === '\\') {
      const cmdStartLine = line;
      const cmdStartCol = col;
      const next = latex[i + 1];
      if (next === undefined) break;

      // Single non-letter escape (e.g. \{, \}, \\, \$, \%, \,)
      if (!/[a-zA-Z]/.test(next)) {
        i += 2;
        col += 2;
        continue;
      }

      let j = i + 1;
      while (j < latex.length && /[a-zA-Z]/.test(latex[j])) j += 1;
      const cmd = latex.slice(i + 1, j);
      col += j - i;
      i = j;

      if (cmd === 'left') {
        leftDepth += 1;
        lastLeftPos = { line: cmdStartLine, col: cmdStartCol };
      } else if (cmd === 'right') {
        if (leftDepth === 0) {
          issues.push({
            code: 'unmatched-right',
            line: cmdStartLine,
            col: cmdStartCol,
            detail: '\\right',
          });
        } else {
          leftDepth -= 1;
        }
      } else if (cmd === 'begin' || cmd === 'end') {
        const rest = latex.slice(i);
        const m = /^\s*\{([a-zA-Z0-9*]+)\}/.exec(rest);
        if (m) {
          const envName = m[1];
          const consumed = m[0];
          for (let k = 0; k < consumed.length; k += 1) {
            if (consumed[k] === '\n') {
              line += 1;
              col = 1;
            } else {
              col += 1;
            }
          }
          i += consumed.length;

          if (cmd === 'begin') {
            envStack.push({ name: envName, line: cmdStartLine, col: cmdStartCol });
          } else if (envStack.length === 0) {
            issues.push({
              code: 'extra-end',
              line: cmdStartLine,
              col: cmdStartCol,
              detail: envName,
            });
          } else {
            const top = envStack.pop()!;
            if (top.name !== envName) {
              issues.push({
                code: 'mismatched-env',
                line: cmdStartLine,
                col: cmdStartCol,
                detail: `${top.name} ≠ ${envName}`,
              });
            }
          }
        }
      }
      continue;
    }

    if (ch === '{') {
      braceStack.push({ line, col });
    } else if (ch === '}') {
      if (braceStack.length === 0) {
        issues.push({ code: 'extra-brace', line, col, detail: '}' });
      } else {
        braceStack.pop();
      }
    } else if (ch === '$') {
      dollarCount += 1;
      lastDollarPos = { line, col };
    }

    i += 1;
    col += 1;
  }

  for (const pos of braceStack) {
    issues.push({ code: 'unclosed-brace', line: pos.line, col: pos.col, detail: '{' });
  }
  for (const env of envStack) {
    issues.push({ code: 'unclosed-env', line: env.line, col: env.col, detail: env.name });
  }
  if (leftDepth > 0) {
    issues.push({
      code: 'unmatched-left',
      line: lastLeftPos.line,
      col: lastLeftPos.col,
      detail: '\\left',
    });
  }
  if (dollarCount % 2 !== 0) {
    issues.push({
      code: 'odd-dollar',
      line: lastDollarPos.line,
      col: lastDollarPos.col,
      detail: '$',
    });
  }

  return issues;
}

export function wrapMarkdown(latex: string, displayMode: boolean): string {
  const trimmed = latex.trim();
  if (!trimmed) return '';
  if (displayMode) {
    return `$$\n${trimmed}\n$$`;
  }
  const singleLine = trimmed.replace(/\s*\n\s*/g, ' ');
  return `$${singleLine}$`;
}

export function buildTexDocument(latex: string, displayMode: boolean, title?: string): string {
  const trimmed = latex.trim();
  if (!trimmed) return '';
  const safeTitle = title ? title.replace(/[\r\n%]/g, ' ').trim() : '';
  const headerComment = safeTitle ? `% ${safeTitle}\n` : '';
  const body = displayMode ? `\\[\n${trimmed}\n\\]` : `$${trimmed.replace(/\s*\n\s*/g, ' ')}$`;
  return [
    headerComment + '\\documentclass[12pt]{article}',
    '\\usepackage{amsmath,amssymb,mathtools}',
    '\\pagestyle{empty}',
    '\\begin{document}',
    body,
    '\\end{document}',
    '',
  ].join('\n');
}

export function countLatexStats(latex: string): LatexStats {
  if (!latex) return { chars: 0, lines: 0, commands: 0, braces: 0 };
  const commands = (latex.match(/\\[a-zA-Z]+/g) ?? []).length;
  const braces = (latex.match(/[{}]/g) ?? []).length;
  return {
    chars: latex.length,
    lines: latex.split('\n').length,
    commands,
    braces,
  };
}

export function sanitizeFilename(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BOUNDS.maxFilenameLength);
  return cleaned || 'equation';
}

export function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const UNICODE_COMMAND_MAP: ReadonlyArray<[string, string]> = [
  ['\\infty', '∞'],
  ['\\int', '∫'],
  ['\\iint', '∬'],
  ['\\iiint', '∭'],
  ['\\oint', '∮'],
  ['\\sum', '∑'],
  ['\\prod', '∏'],
  ['\\sqrt', '√'],
  ['\\pm', '±'],
  ['\\mp', '∓'],
  ['\\times', '×'],
  ['\\div', '÷'],
  ['\\cdot', '·'],
  ['\\neq', '≠'],
  ['\\ne', '≠'],
  ['\\leq', '≤'],
  ['\\le', '≤'],
  ['\\geq', '≥'],
  ['\\ge', '≥'],
  ['\\approx', '≈'],
  ['\\equiv', '≡'],
  ['\\sim', '∼'],
  ['\\propto', '∝'],
  ['\\Rightarrow', '⇒'],
  ['\\Leftarrow', '⇐'],
  ['\\Leftrightarrow', '⇔'],
  ['\\rightarrow', '→'],
  ['\\leftarrow', '←'],
  ['\\mapsto', '↦'],
  ['\\to', '→'],
  ['\\forall', '∀'],
  ['\\exists', '∃'],
  ['\\notin', '∉'],
  ['\\in', '∈'],
  ['\\subset', '⊂'],
  ['\\subseteq', '⊆'],
  ['\\cup', '∪'],
  ['\\cap', '∩'],
  ['\\emptyset', '∅'],
  ['\\nabla', '∇'],
  ['\\partial', '∂'],
  ['\\hbar', 'ℏ'],
  ['\\ell', 'ℓ'],
  ['\\mid', '|'],
  ['\\ldots', '…'],
  ['\\cdots', '⋯'],
  ['\\dots', '…'],
  ['\\alpha', 'α'],
  ['\\beta', 'β'],
  ['\\gamma', 'γ'],
  ['\\delta', 'δ'],
  ['\\varepsilon', 'ε'],
  ['\\epsilon', 'ϵ'],
  ['\\zeta', 'ζ'],
  ['\\eta', 'η'],
  ['\\theta', 'θ'],
  ['\\kappa', 'κ'],
  ['\\lambda', 'λ'],
  ['\\mu', 'μ'],
  ['\\nu', 'ν'],
  ['\\xi', 'ξ'],
  ['\\pi', 'π'],
  ['\\rho', 'ρ'],
  ['\\sigma', 'σ'],
  ['\\tau', 'τ'],
  ['\\phi', 'φ'],
  ['\\varphi', 'φ'],
  ['\\chi', 'χ'],
  ['\\psi', 'ψ'],
  ['\\omega', 'ω'],
  ['\\Gamma', 'Γ'],
  ['\\Delta', 'Δ'],
  ['\\Theta', 'Θ'],
  ['\\Lambda', 'Λ'],
  ['\\Xi', 'Ξ'],
  ['\\Pi', 'Π'],
  ['\\Sigma', 'Σ'],
  ['\\Phi', 'Φ'],
  ['\\Psi', 'Ψ'],
  ['\\Omega', 'Ω'],
  ['\\mathbb{R}', 'ℝ'],
  ['\\mathbb{Z}', 'ℤ'],
  ['\\mathbb{N}', 'ℕ'],
  ['\\mathbb{Q}', 'ℚ'],
  ['\\mathbb{C}', 'ℂ'],
  ['\\mathbb{E}', '𝔼'],
  ['\\mathsf{T}', 'ᵀ'],
  ['\\quad', '  '],
  ['\\qquad', '    '],
  ['\\left', ''],
  ['\\right', ''],
  ['\\bigl', ''],
  ['\\bigr', ''],
  ['\\!', ''],
  ['\\,', ' '],
  ['\\;', ' '],
  ['\\:', ' '],
];

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

/**
 * Converts common LaTeX commands into readable Unicode math text for safe,
 * dependency-free SVG/Canvas export cards when webfonts cannot be embedded.
 */
export function latexToReadableUnicode(latex: string): string {
  let out = latex.trim();
  if (!out) return '';

  // Flatten \frac{a}{b} -> (a)/(b) (up to 3 passes for nested fractions)
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num: string, den: string) => {
      const n = num.trim();
      const d = den.trim();
      const nStr = n.length <= 2 ? n : `(${n})`;
      const dStr = d.length <= 2 ? d : `(${d})`;
      return `${nStr}/${dStr}`;
    });
    if (next === out) break;
    out = next;
  }

  // Unwrap styling wrappers (up to 2 passes)
  for (let pass = 0; pass < 2; pass += 1) {
    const next = out.replace(/\\(operatorname|mathbf|mathcal|mathrm|text|hat|bar|vec)\{([^{}]+)\}/g, '$2');
    if (next === out) break;
    out = next;
  }

  // Replace environment markers cleanly
  out = out.replace(/\\begin\{[a-zA-Z0-9*]+\}/g, '[ ');
  out = out.replace(/\\end\{[a-zA-Z0-9*]+\}/g, ' ]');
  out = out.replace(/\\\\/g, '\n');

  // Replace known commands (boundary-safe for alphabetic commands)
  for (const [cmd, glyph] of UNICODE_COMMAND_MAP) {
    if (/^\\[a-zA-Z]+$/.test(cmd)) {
      const re = new RegExp(`\\\\${cmd.slice(1)}(?![a-zA-Z])`, 'g');
      out = out.replace(re, glyph);
    } else {
      out = out.replaceAll(cmd, glyph);
    }
  }

  // Convert single-char numeric/common superscripts
  out = out.replace(/\^([0-9n])/g, (_, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);
  out = out.replace(/\^\{([0-9+\-=()ni]+)\}/g, (_, group: string) =>
    group
      .split('')
      .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
      .join(''),
  );

  // Clean stray spaces
  out = out
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

  return out;
}

export function wrapMathLines(text: string, maxCharsPerLine: number): string[] {
  const safeMax = Math.max(16, Math.min(80, Math.floor(maxCharsPerLine)));
  const rawLines = text.split('\n');
  const wrapped: string[] = [];

  for (const raw of rawLines) {
    if (raw.length <= safeMax) {
      wrapped.push(raw);
      continue;
    }
    const words = raw.split(' ');
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= safeMax) {
        current += ' ' + word;
      } else {
        wrapped.push(current);
        current = word;
      }
    }
    if (current) wrapped.push(current);
  }

  return wrapped.length > 0 ? wrapped : [''];
}

export type CardLayout = {
  width: number;
  height: number;
  fontSize: number;
  lineHeight: number;
  captionFontSize: number;
  padding: number;
  mathLines: string[];
  captionText: string;
};

export function computeCardLayout(input: SvgCardInput): CardLayout {
  const scale = Number.isFinite(input.scale)
    ? Math.max(BOUNDS.minScale, Math.min(BOUNDS.maxScale, input.scale))
    : DEFAULT_STYLE.scale;
  const padding = Number.isFinite(input.padding)
    ? Math.max(BOUNDS.minPadding, Math.min(BOUNDS.maxPadding, input.padding))
    : DEFAULT_STYLE.padding;

  const fontSize = Math.round(BOUNDS.baseFontSizePx * scale);
  const lineHeight = Math.round(fontSize * 1.48);
  const captionFontSize = Math.max(11, Math.round(12 * Math.min(1.5, scale)));

  const readable = latexToReadableUnicode(input.latex);
  const mathLines = wrapMathLines(readable, input.displayMode ? 48 : 64);

  const lengths: number[] = mathLines.map((line) => line.length);
  const longestMathChars = lengths.reduce((acc, n) => Math.max(acc, n), 1);
  const mathTextWidth = Math.round(longestMathChars * fontSize * 0.56);

  const rawCaption = input.showCaption ? input.latex.trim().replace(/\s+/g, ' ') : '';
  const captionText = rawCaption.length > 84 ? `${rawCaption.slice(0, 81)}...` : rawCaption;
  const captionWidth = captionText ? Math.round(captionText.length * captionFontSize * 0.6) : 0;

  const innerWidth = Math.max(260, mathTextWidth, captionWidth);
  const width = Math.min(1600, innerWidth + padding * 2);

  const mathBlockHeight = mathLines.length * lineHeight;
  const captionBlockHeight = captionText ? captionFontSize + 18 : 0;
  const height = Math.max(110, padding * 2 + mathBlockHeight + captionBlockHeight);

  return {
    width,
    height,
    fontSize,
    lineHeight,
    captionFontSize,
    padding,
    mathLines,
    captionText,
  };
}

/**
 * Generates a pure-TS, XML-safe, self-contained styled SVG math card with zero
 * embedded HTML foreign objects, zero SVG title elements, and zero external deps.
 */
export function buildStyledSvgCard(input: SvgCardInput): string {
  const layout = computeCardLayout(input);
  const textColor = normalizeHexColor(input.textColor, DEFAULT_STYLE.textColor);
  const bgColor = normalizeHexColor(input.bgColor, DEFAULT_STYLE.bgColor);
  const ariaLabel = escapeXml(input.ariaLabel || 'LaTeX equation card');
  const radius = Math.min(20, Math.max(8, Math.round(layout.padding * 0.45)));

  const bgRect = input.transparent
    ? ''
    : `<rect x="0.5" y="0.5" width="${layout.width - 1}" height="${layout.height - 1}" rx="${radius}" fill="${bgColor}" stroke="${textColor}" stroke-opacity="0.14" stroke-width="1"/>`;

  const mathStartY =
    layout.padding + Math.round(layout.fontSize * 0.96);

  const mathNodes = layout.mathLines
    .map((line, idx) => {
      const y = mathStartY + idx * layout.lineHeight;
      const x = input.displayMode ? Math.round(layout.width / 2) : layout.padding;
      const anchor = input.displayMode ? 'middle' : 'start';
      return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="'Cambria Math','STIX Two Math','Latin Modern Math','Times New Roman',Georgia,serif" font-size="${layout.fontSize}" fill="${textColor}">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const captionNode = layout.captionText
    ? `<text x="${input.displayMode ? Math.round(layout.width / 2) : layout.padding}" y="${layout.height - layout.padding}" text-anchor="${input.displayMode ? 'middle' : 'start'}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="${layout.captionFontSize}" fill="${textColor}" fill-opacity="0.58">${escapeXml(layout.captionText)}</text>`
    : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${ariaLabel}" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">`,
    bgRect ? `  ${bgRect}` : '',
    `  ${mathNodes}`,
    captionNode ? `  ${captionNode}` : '',
    '</svg>',
    '',
  ]
    .filter(Boolean)
    .join('\n');
}
