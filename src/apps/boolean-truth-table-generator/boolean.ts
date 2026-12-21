export const MAX_VARIABLES = 8;
export const MAX_EXPRESSION_LENGTH = 500;
export const MAX_PAREN_DEPTH = 40;

export type BooleanOperator = 'NOT' | 'AND' | 'NAND' | 'OR' | 'NOR' | 'XOR' | 'XNOR' | 'IMP' | 'IFF';
export type BinaryOperator = Exclude<BooleanOperator, 'NOT'>;
export type DisplayFormat = 'tf' | '10' | 'check';
export type Classification = 'tautology' | 'contradiction' | 'contingency';

export type BooleanErrorCode =
  | 'empty'
  | 'tooLong'
  | 'unexpectedChar'
  | 'unexpectedToken'
  | 'unbalancedParen'
  | 'missingOperand'
  | 'tooManyVariables'
  | 'maxDepth';

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: BooleanErrorCode; detail?: string; position?: number };

export type AstNode =
  | { type: 'const'; value: boolean }
  | { type: 'var'; name: string }
  | { type: 'not'; operand: AstNode }
  | { type: 'bin'; op: BinaryOperator; left: AstNode; right: AstNode };

export type TokenType =
  | 'VAR'
  | 'CONST'
  | 'NOT'
  | 'AND'
  | 'NAND'
  | 'OR'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'IMP'
  | 'IFF'
  | 'LPAREN'
  | 'RPAREN';

export type Token = {
  type: TokenType;
  value: string;
  boolValue?: boolean;
  position: number;
};

export type SubExpression = {
  id: string;
  label: string;
  node: AstNode;
};

export type TruthTableRow = {
  index: number;
  inputs: boolean[];
  subValues: boolean[];
  result: boolean;
};

export type PrimeImplicant = {
  value: number;
  mask: number;
  term: string;
  minterms: number[];
  isEssential: boolean;
};

export type QuineMcCluskeyResult = {
  expression: string;
  terms: PrimeImplicant[];
  primeImplicantCount: number;
  essentialCount: number;
  literalCount: number;
};

export type KMapCell = {
  minterm: number;
  value: boolean;
  rowIndex: number;
  colIndex: number;
  assignment: string;
};

export type KMapGroup = {
  id: number;
  term: string;
  minterms: number[];
  cells: Array<{ rowIndex: number; colIndex: number }>;
};

export type KMapData = {
  variables: string[];
  rowVarLabel: string;
  colVarLabel: string;
  rowLabels: string[];
  colLabels: string[];
  grid: KMapCell[][];
  groups: KMapGroup[];
};

export type ExpressionAnalysis = {
  raw: string;
  canonical: string;
  ast: AstNode;
  variables: string[];
  subExpressions: SubExpression[];
  rows: TruthTableRow[];
  minterms: number[];
  maxterms: number[];
  trueCount: number;
  falseCount: number;
  rowCount: number;
  classification: Classification;
  canonicalDnf: string;
  canonicalCnf: string;
  mintermNotation: string;
  maxtermNotation: string;
  minimizedSop: QuineMcCluskeyResult;
  kmap: KMapData | null;
};

export type EquivalenceRow = {
  index: number;
  inputs: boolean[];
  valueA: boolean;
  valueB: boolean;
  matches: boolean;
};

export type EquivalenceAnalysis = {
  rawA: string;
  rawB: string;
  canonicalA: string;
  canonicalB: string;
  variables: string[];
  rows: EquivalenceRow[];
  counterexamples: EquivalenceRow[];
  equivalent: boolean;
  aEntailsB: boolean;
  bEntailsA: boolean;
  rowCount: number;
};

export type TableExportInput = {
  headers: string[];
  rows: string[][];
};

const OPERATOR_SYMBOLS: Readonly<Record<BooleanOperator, string>> = {
  NOT: '¬',
  AND: '∧',
  NAND: '⊼',
  OR: '∨',
  NOR: '⊽',
  XOR: '⊕',
  XNOR: '⊙',
  IMP: '→',
  IFF: '↔',
};

const OPERATOR_PRECEDENCE: Readonly<Record<BooleanOperator, number>> = {
  IFF: 1,
  IMP: 2,
  OR: 3,
  NOR: 3,
  XOR: 4,
  XNOR: 4,
  AND: 5,
  NAND: 5,
  NOT: 6,
};

const KEYWORD_MAP: Readonly<Record<string, { type: TokenType; boolValue?: boolean }>> = {
  NOT: { type: 'NOT' },
  AND: { type: 'AND' },
  NAND: { type: 'NAND' },
  OR: { type: 'OR' },
  NOR: { type: 'NOR' },
  XOR: { type: 'XOR' },
  XNOR: { type: 'XNOR' },
  IMP: { type: 'IMP' },
  IMPLIES: { type: 'IMP' },
  IFF: { type: 'IFF' },
  TRUE: { type: 'CONST', boolValue: true },
  T: { type: 'CONST', boolValue: true },
  FALSE: { type: 'CONST', boolValue: false },
  F: { type: 'CONST', boolValue: false },
};

const MULTI_CHAR_OPS: ReadonlyArray<{ pattern: string; type: TokenType }> = [
  { pattern: '<->', type: 'IFF' },
  { pattern: '<=>', type: 'IFF' },
  { pattern: '->', type: 'IMP' },
  { pattern: '=>', type: 'IMP' },
  { pattern: '&&', type: 'AND' },
  { pattern: '||', type: 'OR' },
];

const SINGLE_CHAR_OPS: Readonly<Record<string, TokenType>> = {
  '(': 'LPAREN',
  '[': 'LPAREN',
  ')': 'RPAREN',
  ']': 'RPAREN',
  '!': 'NOT',
  '~': 'NOT',
  '¬': 'NOT',
  '&': 'AND',
  '∧': 'AND',
  '*': 'AND',
  '·': 'AND',
  '|': 'OR',
  '∨': 'OR',
  '+': 'OR',
  '^': 'XOR',
  '⊕': 'XOR',
  '⊼': 'NAND',
  '↑': 'NAND',
  '⊽': 'NOR',
  '↓': 'NOR',
  '⊙': 'XNOR',
  '→': 'IMP',
  '⊃': 'IMP',
  '↔': 'IFF',
  '≡': 'IFF',
};

function isIdentStart(ch: string): boolean {
  return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

export function tokenize(input: string): Result<Token[]> {
  if (input.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: 'tooLong', detail: String(MAX_EXPRESSION_LENGTH) };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }

    let matchedMulti = false;
    for (const op of MULTI_CHAR_OPS) {
      if (input.startsWith(op.pattern, i)) {
        tokens.push({ type: op.type, value: op.pattern, position: i });
        i += op.pattern.length;
        matchedMulti = true;
        break;
      }
    }
    if (matchedMulti) continue;

    const single = SINGLE_CHAR_OPS[ch];
    if (single) {
      tokens.push({ type: single, value: ch, position: i });
      i += 1;
      continue;
    }

    if (ch === '0' || ch === '1') {
      // Ensure multi-digit numbers like "10" or "2" aren't silently split
      const next = input[i + 1];
      if (next !== undefined && next >= '0' && next <= '9') {
        let j = i;
        while (j < input.length && input[j] >= '0' && input[j] <= '9') j += 1;
        return { ok: false, error: 'unexpectedChar', detail: input.slice(i, j), position: i };
      }
      tokens.push({ type: 'CONST', value: ch, boolValue: ch === '1', position: i });
      i += 1;
      continue;
    }

    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < input.length && isIdentPart(input[j])) j += 1;
      const raw = input.slice(i, j);
      const upper = raw.toUpperCase();
      const kw = KEYWORD_MAP[upper];
      if (kw) {
        tokens.push({ type: kw.type, value: raw, boolValue: kw.boolValue, position: i });
      } else {
        tokens.push({ type: 'VAR', value: raw, position: i });
      }
      i = j;
      continue;
    }

    return { ok: false, error: 'unexpectedChar', detail: ch, position: i };
  }

  if (tokens.length === 0) {
    return { ok: false, error: 'empty' };
  }

  return { ok: true, data: tokens };
}

export function parseExpression(input: string): Result<AstNode> {
  const lexed = tokenize(input);
  if (!lexed.ok) return lexed;
  const tokens = lexed.data;

  let pos = 0;
  let depth = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => {
    const t = tokens[pos];
    pos += 1;
    return t;
  };

  function parseIff(): Result<AstNode> {
    let leftRes = parseImp();
    if (!leftRes.ok) return leftRes;
    let left = leftRes.data;

    while (peek()?.type === 'IFF') {
      consume();
      const rightRes = parseImp();
      if (!rightRes.ok) return rightRes;
      left = { type: 'bin', op: 'IFF', left, right: rightRes.data };
    }
    return { ok: true, data: left };
  }

  function parseImp(): Result<AstNode> {
    const leftRes = parseOr();
    if (!leftRes.ok) return leftRes;

    // Right-associative: A -> B -> C parses as A -> (B -> C)
    if (peek()?.type === 'IMP') {
      consume();
      const rightRes = parseImp();
      if (!rightRes.ok) return rightRes;
      return { ok: true, data: { type: 'bin', op: 'IMP', left: leftRes.data, right: rightRes.data } };
    }
    return leftRes;
  }

  function parseOr(): Result<AstNode> {
    let leftRes = parseXor();
    if (!leftRes.ok) return leftRes;
    let left = leftRes.data;

    while (peek()?.type === 'OR' || peek()?.type === 'NOR') {
      const opTok = consume();
      const rightRes = parseXor();
      if (!rightRes.ok) return rightRes;
      left = {
        type: 'bin',
        op: opTok.type === 'OR' ? 'OR' : 'NOR',
        left,
        right: rightRes.data,
      };
    }
    return { ok: true, data: left };
  }

  function parseXor(): Result<AstNode> {
    let leftRes = parseAnd();
    if (!leftRes.ok) return leftRes;
    let left = leftRes.data;

    while (peek()?.type === 'XOR' || peek()?.type === 'XNOR') {
      const opTok = consume();
      const rightRes = parseAnd();
      if (!rightRes.ok) return rightRes;
      left = {
        type: 'bin',
        op: opTok.type === 'XOR' ? 'XOR' : 'XNOR',
        left,
        right: rightRes.data,
      };
    }
    return { ok: true, data: left };
  }

  function parseAnd(): Result<AstNode> {
    let leftRes = parseNot();
    if (!leftRes.ok) return leftRes;
    let left = leftRes.data;

    while (peek()?.type === 'AND' || peek()?.type === 'NAND') {
      const opTok = consume();
      const rightRes = parseNot();
      if (!rightRes.ok) return rightRes;
      left = {
        type: 'bin',
        op: opTok.type === 'AND' ? 'AND' : 'NAND',
        left,
        right: rightRes.data,
      };
    }
    return { ok: true, data: left };
  }

  function parseNot(): Result<AstNode> {
    const tok = peek();
    if (tok?.type === 'NOT') {
      consume();
      depth += 1;
      if (depth > MAX_PAREN_DEPTH) {
        return { ok: false, error: 'maxDepth', detail: String(MAX_PAREN_DEPTH), position: tok.position };
      }
      const operandRes = parseNot();
      depth -= 1;
      if (!operandRes.ok) return operandRes;
      return { ok: true, data: { type: 'not', operand: operandRes.data } };
    }
    return parsePrimary();
  }

  function parsePrimary(): Result<AstNode> {
    const tok = peek();
    if (!tok) {
      return { ok: false, error: 'missingOperand', position: input.length };
    }

    if (tok.type === 'CONST') {
      consume();
      return { ok: true, data: { type: 'const', value: Boolean(tok.boolValue) } };
    }

    if (tok.type === 'VAR') {
      consume();
      return { ok: true, data: { type: 'var', name: tok.value } };
    }

    if (tok.type === 'LPAREN') {
      const openTok = consume();
      depth += 1;
      if (depth > MAX_PAREN_DEPTH) {
        return { ok: false, error: 'maxDepth', detail: String(MAX_PAREN_DEPTH), position: openTok.position };
      }
      if (!peek() || peek()?.type === 'RPAREN') {
        return { ok: false, error: 'missingOperand', position: peek()?.position ?? openTok.position };
      }
      const inner = parseIff();
      depth -= 1;
      if (!inner.ok) return inner;
      const closeTok = peek();
      if (!closeTok || closeTok.type !== 'RPAREN') {
        return { ok: false, error: 'unbalancedParen', detail: openTok.value, position: openTok.position };
      }
      consume();
      return inner;
    }

    if (tok.type === 'RPAREN') {
      return { ok: false, error: 'unbalancedParen', detail: tok.value, position: tok.position };
    }

    return { ok: false, error: 'unexpectedToken', detail: tok.value, position: tok.position };
  }

  const root = parseIff();
  if (!root.ok) return root;

  const leftover = peek();
  if (leftover) {
    if (leftover.type === 'RPAREN') {
      return { ok: false, error: 'unbalancedParen', detail: leftover.value, position: leftover.position };
    }
    return { ok: false, error: 'unexpectedToken', detail: leftover.value, position: leftover.position };
  }

  return root;
}

export function collectVariables(node: AstNode): string[] {
  const vars = new Set<string>();
  function visit(n: AstNode): void {
    if (n.type === 'var') {
      vars.add(n.name);
    } else if (n.type === 'not') {
      visit(n.operand);
    } else if (n.type === 'bin') {
      visit(n.left);
      visit(n.right);
    }
  }
  visit(node);
  return sortVariables(Array.from(vars));
}

function sortVariables(vars: string[]): string[] {
  return [...vars].sort((a, b) => {
    const cmp = a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return a.localeCompare(b);
  });
}

export function evaluateAst(node: AstNode, env: Readonly<Record<string, boolean>>): boolean {
  switch (node.type) {
    case 'const':
      return node.value;
    case 'var':
      return Boolean(env[node.name]);
    case 'not':
      return !evaluateAst(node.operand, env);
    case 'bin': {
      const l = evaluateAst(node.left, env);
      const r = evaluateAst(node.right, env);
      switch (node.op) {
        case 'AND':
          return l && r;
        case 'NAND':
          return !(l && r);
        case 'OR':
          return l || r;
        case 'NOR':
          return !(l || r);
        case 'XOR':
          return l !== r;
        case 'XNOR':
          return l === r;
        case 'IMP':
          return !l || r;
        case 'IFF':
          return l === r;
      }
    }
  }
}

export function formatAst(node: AstNode, parentPrec = 0, isRightChild = false, parentOp?: BooleanOperator): string {
  switch (node.type) {
    case 'const':
      return node.value ? '1' : '0';
    case 'var':
      return node.name;
    case 'not': {
      const inner = formatAst(node.operand, OPERATOR_PRECEDENCE.NOT, false, 'NOT');
      return `${OPERATOR_SYMBOLS.NOT}${inner}`;
    }
    case 'bin': {
      const prec = OPERATOR_PRECEDENCE[node.op];
      const leftStr = formatAst(node.left, prec, false, node.op);
      const rightStr = formatAst(node.right, prec, true, node.op);
      const expr = `${leftStr} ${OPERATOR_SYMBOLS[node.op]} ${rightStr}`;
      const needsParens =
        prec < parentPrec ||
        (prec === parentPrec &&
          parentOp !== undefined &&
          (parentOp === 'NOT' ||
            (isRightChild && (parentOp === 'NAND' || parentOp === 'NOR' || parentOp === 'XNOR' || parentOp !== node.op)) ||
            (!isRightChild && parentOp === 'IMP')));
      return needsParens ? `(${expr})` : expr;
    }
  }
}

export function extractSubExpressions(root: AstNode): SubExpression[] {
  const seen = new Set<string>();
  const subs: SubExpression[] = [];
  const rootLabel = formatAst(root);

  function visit(node: AstNode): void {
    if (node.type === 'const' || node.type === 'var') return;
    if (node.type === 'not') {
      visit(node.operand);
    } else {
      visit(node.left);
      visit(node.right);
    }
    const label = formatAst(node);
    if (label !== rootLabel && !seen.has(label)) {
      seen.add(label);
      subs.push({ id: `sub-${subs.length}`, label, node });
    }
  }

  visit(root);
  return subs;
}

function rowToAssignment(index: number, varCount: number): boolean[] {
  const inputs: boolean[] = new Array<boolean>(varCount);
  for (let j = 0; j < varCount; j += 1) {
    const bitPos = varCount - 1 - j;
    inputs[j] = ((index >> bitPos) & 1) === 1;
  }
  return inputs;
}

function buildCanonicalDnf(variables: string[], minterms: number[]): string {
  if (minterms.length === 0) return '0';
  if (variables.length === 0) return '1';
  const terms = minterms.map((m) => {
    const inputs = rowToAssignment(m, variables.length);
    const literals = variables.map((v, idx) => (inputs[idx] ? v : `¬${v}`));
    return literals.length === 1 || minterms.length === 1
      ? literals.join(' ∧ ')
      : `(${literals.join(' ∧ ')})`;
  });
  return terms.join(' ∨ ');
}

function buildCanonicalCnf(variables: string[], maxterms: number[]): string {
  if (maxterms.length === 0) return '1';
  if (variables.length === 0) return '0';
  const clauses = maxterms.map((m) => {
    const inputs = rowToAssignment(m, variables.length);
    const literals = variables.map((v, idx) => (inputs[idx] ? `¬${v}` : v));
    return literals.length === 1 || maxterms.length === 1
      ? literals.join(' ∨ ')
      : `(${literals.join(' ∨ ')})`;
  });
  return clauses.join(' ∧ ');
}

type Implicant = {
  value: number;
  mask: number;
};

function popcount(x: number): number {
  let count = 0;
  let n = x;
  while (n !== 0) {
    n &= n - 1;
    count += 1;
  }
  return count;
}

function formatImplicantTerm(imp: Implicant, variables: string[]): { term: string; literals: number } {
  const n = variables.length;
  const literals: string[] = [];
  for (let j = 0; j < n; j += 1) {
    const bitPos = n - 1 - j;
    if (((imp.mask >> bitPos) & 1) === 1) continue;
    const isOne = ((imp.value >> bitPos) & 1) === 1;
    literals.push(isOne ? variables[j] : `¬${variables[j]}`);
  }
  if (literals.length === 0) return { term: '1', literals: 0 };
  return { term: literals.join(' ∧ '), literals: literals.length };
}

function implicantCovers(imp: Implicant, minterm: number): boolean {
  return (minterm & ~imp.mask) === imp.value;
}

function implicantMinterms(imp: Implicant, minterms: number[]): number[] {
  return minterms.filter((m) => implicantCovers(imp, m));
}

function implicantKey(imp: Implicant): string {
  return `${imp.value}:${imp.mask}`;
}

export function quineMcCluskey(variables: string[], minterms: number[]): QuineMcCluskeyResult {
  const n = variables.length;
  const totalRows = 1 << n;

  if (minterms.length === 0) {
    return {
      expression: '0',
      terms: [],
      primeImplicantCount: 0,
      essentialCount: 0,
      literalCount: 0,
    };
  }

  if (minterms.length === totalRows) {
    const fullMask = totalRows - 1;
    const term: PrimeImplicant = {
      value: 0,
      mask: fullMask,
      term: '1',
      minterms: [...minterms],
      isEssential: true,
    };
    return {
      expression: '1',
      terms: [term],
      primeImplicantCount: 1,
      essentialCount: 1,
      literalCount: 0,
    };
  }

  // Stage 1: Iteratively combine implicants differing by exactly 1 bit
  let current: Implicant[] = minterms.map((m) => ({ value: m, mask: 0 }));
  const primeSet = new Map<string, Implicant>();

  while (current.length > 0) {
    const buckets = new Map<number, Implicant[]>();
    for (const imp of current) {
      const ones = popcount(imp.value);
      const list = buckets.get(ones);
      if (list) list.push(imp);
      else buckets.set(ones, [imp]);
    }

    const used = new Set<string>();
    const nextMap = new Map<string, Implicant>();
    const bucketKeys = Array.from(buckets.keys()).sort((a, b) => a - b);

    for (const k of bucketKeys) {
      const g1 = buckets.get(k);
      const g2 = buckets.get(k + 1);
      if (!g1 || !g2) continue;

      for (const a of g1) {
        for (const b of g2) {
          if (a.mask !== b.mask) continue;
          const diff = a.value ^ b.value;
          if (diff !== 0 && (diff & (diff - 1)) === 0) {
            used.add(implicantKey(a));
            used.add(implicantKey(b));
            const merged: Implicant = { value: a.value & ~diff, mask: a.mask | diff };
            const mKey = implicantKey(merged);
            if (!nextMap.has(mKey)) {
              nextMap.set(mKey, merged);
            }
          }
        }
      }
    }

    for (const imp of current) {
      const key = implicantKey(imp);
      if (!used.has(key) && !primeSet.has(key)) {
        primeSet.set(key, imp);
      }
    }

    current = Array.from(nextMap.values());
  }

  const primes = Array.from(primeSet.values());
  const primeMeta = primes.map((imp, idx) => {
    const formatted = formatImplicantTerm(imp, variables);
    const covered = implicantMinterms(imp, minterms);
    return {
      idx,
      imp,
      term: formatted.term,
      literals: formatted.literals,
      covered,
      coveredSet: new Set(covered),
    };
  });

  // Stage 2: Extract essential prime implicants
  const essentialIdx = new Set<number>();
  const coveredMinterms = new Set<number>();

  for (const m of minterms) {
    let owner = -1;
    let count = 0;
    for (const p of primeMeta) {
      if (p.coveredSet.has(m)) {
        owner = p.idx;
        count += 1;
        if (count > 1) break;
      }
    }
    if (count === 1 && owner >= 0) {
      essentialIdx.add(owner);
    }
  }

  for (const idx of essentialIdx) {
    for (const m of primeMeta[idx].covered) {
      coveredMinterms.add(m);
    }
  }

  const remainingMinterms = minterms.filter((m) => !coveredMinterms.has(m));
  let chosenExtra: number[] = [];

  if (remainingMinterms.length > 0) {
    const remainingSet = new Set(remainingMinterms);
    const candidates = primeMeta
      .filter((p) => !essentialIdx.has(p.idx))
      .map((p) => ({
        idx: p.idx,
        literals: p.literals,
        remCount: p.covered.filter((m) => remainingSet.has(m)).length,
        remCovered: p.covered.filter((m) => remainingSet.has(m)),
      }))
      .filter((c) => c.remCount > 0)
      .sort((a, b) => b.remCount - a.remCount || a.literals - b.literals);

    // Exact branch-and-bound cover search with a safe node budget
    let bestCover: number[] | null = null;
    let bestTerms = Number.POSITIVE_INFINITY;
    let bestLiterals = Number.POSITIVE_INFINITY;
    let nodesVisited = 0;
    const NODE_BUDGET = 25000;

    function search(uncovered: number[], chosen: number[], chosenLiterals: number): void {
      if (uncovered.length === 0) {
        if (
          chosen.length < bestTerms ||
          (chosen.length === bestTerms && chosenLiterals < bestLiterals)
        ) {
          bestTerms = chosen.length;
          bestLiterals = chosenLiterals;
          bestCover = [...chosen];
        }
        return;
      }
      if (chosen.length >= bestTerms) return;
      if (chosen.length === bestTerms - 1 && chosenLiterals >= bestLiterals) return;

      nodesVisited += 1;
      if (nodesVisited > NODE_BUDGET) return;

      // Pick the uncovered minterm with the fewest covering candidates (MRV heuristic)
      let pivot = uncovered[0];
      let pivotOptions: typeof candidates = [];
      let minOptions = Number.POSITIVE_INFINITY;

      for (const m of uncovered) {
        const opts = candidates.filter((c) => c.remCovered.includes(m));
        if (opts.length < minOptions) {
          minOptions = opts.length;
          pivot = m;
          pivotOptions = opts;
          if (minOptions === 1) break;
        }
      }
      void pivot;

      for (const opt of pivotOptions) {
        const nextUncovered = uncovered.filter((m) => !opt.remCovered.includes(m));
        chosen.push(opt.idx);
        search(nextUncovered, chosen, chosenLiterals + opt.literals);
        chosen.pop();
      }
    }

    search(remainingMinterms, [], 0);

    if (bestCover) {
      chosenExtra = bestCover;
    } else {
      // Greedy fallback only if search budget exceeded on huge cyclic tables
      const uncov = new Set(remainingMinterms);
      const picked = new Set<number>();
      while (uncov.size > 0) {
        let bestCand = candidates[0];
        let bestGain = -1;
        for (const c of candidates) {
          if (picked.has(c.idx)) continue;
          const gain = c.remCovered.filter((m) => uncov.has(m)).length;
          if (
            gain > bestGain ||
            (gain === bestGain && c.literals < bestCand.literals)
          ) {
            bestGain = gain;
            bestCand = c;
          }
        }
        if (bestGain <= 0) break;
        picked.add(bestCand.idx);
        chosenExtra.push(bestCand.idx);
        for (const m of bestCand.remCovered) uncov.delete(m);
      }
    }
  }

  const finalIndices = [...Array.from(essentialIdx), ...chosenExtra];
  const selectedTerms: PrimeImplicant[] = finalIndices
    .map((idx) => {
      const p = primeMeta[idx];
      return {
        value: p.imp.value,
        mask: p.imp.mask,
        term: p.term,
        minterms: p.covered,
        isEssential: essentialIdx.has(idx),
      };
    })
    .sort((a, b) => a.minterms[0] - b.minterms[0]);

  const totalLiterals = finalIndices.reduce((sum, idx) => sum + primeMeta[idx].literals, 0);

  const expression =
    selectedTerms.length === 1
      ? selectedTerms[0].term
      : selectedTerms
          .map((t) => (t.term.includes(' ∧ ') ? `(${t.term})` : t.term))
          .join(' ∨ ');

  return {
    expression,
    terms: selectedTerms,
    primeImplicantCount: primes.length,
    essentialCount: essentialIdx.size,
    literalCount: totalLiterals,
  };
}

const GRAY_1 = [0, 1];
const GRAY_2 = [0, 1, 3, 2];

export function buildKMap(
  variables: string[],
  minterms: number[],
  minimizedTerms: PrimeImplicant[],
): KMapData | null {
  const n = variables.length;
  if (n < 2 || n > 4) return null;

  const mintermSet = new Set(minterms);
  const rowBits = n === 4 ? GRAY_2 : GRAY_1;
  const colBits = n === 2 ? GRAY_1 : GRAY_2;
  const rowVarCount = n === 4 ? 2 : 1;
  const colVarCount = n === 2 ? 1 : 2;

  const rowLabels = rowBits.map((v) => v.toString(2).padStart(rowVarCount, '0'));
  const colLabels = colBits.map((v) => v.toString(2).padStart(colVarCount, '0'));
  const rowVarLabel = variables.slice(0, rowVarCount).join('');
  const colVarLabel = variables.slice(rowVarCount).join('');

  const cellPosByMinterm = new Map<number, { rowIndex: number; colIndex: number }>();

  const grid: KMapCell[][] = rowBits.map((rv, rIdx) =>
    colBits.map((cv, cIdx) => {
      const minterm = (rv << colVarCount) | cv;
      cellPosByMinterm.set(minterm, { rowIndex: rIdx, colIndex: cIdx });
      return {
        minterm,
        value: mintermSet.has(minterm),
        rowIndex: rIdx,
        colIndex: cIdx,
        assignment: `${rowLabels[rIdx]}${colLabels[cIdx]}`,
      };
    }),
  );

  const groups: KMapGroup[] = minimizedTerms.map((term, id) => ({
    id,
    term: term.term,
    minterms: term.minterms,
    cells: term.minterms
      .map((m) => cellPosByMinterm.get(m))
      .filter((pos): pos is { rowIndex: number; colIndex: number } => pos !== undefined),
  }));

  return {
    variables,
    rowVarLabel,
    colVarLabel,
    rowLabels,
    colLabels,
    grid,
    groups,
  };
}

export function analyzeExpression(input: string): Result<ExpressionAnalysis> {
  const parsed = parseExpression(input);
  if (!parsed.ok) return parsed;
  const ast = parsed.data;

  const variables = collectVariables(ast);
  if (variables.length > MAX_VARIABLES) {
    return {
      ok: false,
      error: 'tooManyVariables',
      detail: `${variables.length} > ${MAX_VARIABLES}`,
    };
  }

  const canonical = formatAst(ast);
  const subExpressions = extractSubExpressions(ast);
  const rowCount = 1 << variables.length;
  const rows: TruthTableRow[] = [];
  const minterms: number[] = [];
  const maxterms: number[] = [];

  for (let i = 0; i < rowCount; i += 1) {
    const inputs = rowToAssignment(i, variables.length);
    const env: Record<string, boolean> = {};
    for (let j = 0; j < variables.length; j += 1) {
      env[variables[j]] = inputs[j];
    }
    const subValues = subExpressions.map((sub) => evaluateAst(sub.node, env));
    const result = evaluateAst(ast, env);
    if (result) minterms.push(i);
    else maxterms.push(i);
    rows.push({ index: i, inputs, subValues, result });
  }

  const trueCount = minterms.length;
  const falseCount = maxterms.length;
  const classification: Classification =
    trueCount === rowCount ? 'tautology' : trueCount === 0 ? 'contradiction' : 'contingency';

  const canonicalDnf = buildCanonicalDnf(variables, minterms);
  const canonicalCnf = buildCanonicalCnf(variables, maxterms);
  const mintermNotation = minterms.length > 0 ? `Σm(${minterms.join(', ')})` : 'Σm()';
  const maxtermNotation = maxterms.length > 0 ? `ΠM(${maxterms.join(', ')})` : 'ΠM()';
  const minimizedSop = quineMcCluskey(variables, minterms);
  const kmap = buildKMap(variables, minterms, minimizedSop.terms);

  return {
    ok: true,
    data: {
      raw: input.trim(),
      canonical,
      ast,
      variables,
      subExpressions,
      rows,
      minterms,
      maxterms,
      trueCount,
      falseCount,
      rowCount,
      classification,
      canonicalDnf,
      canonicalCnf,
      mintermNotation,
      maxtermNotation,
      minimizedSop,
      kmap,
    },
  };
}

export function checkEquivalence(inputA: string, inputB: string): Result<EquivalenceAnalysis> {
  const parsedA = parseExpression(inputA);
  if (!parsedA.ok) return parsedA;
  const parsedB = parseExpression(inputB);
  if (!parsedB.ok) return parsedB;

  const astA = parsedA.data;
  const astB = parsedB.data;
  const varSet = new Set([...collectVariables(astA), ...collectVariables(astB)]);
  const variables = sortVariables(Array.from(varSet));

  if (variables.length > MAX_VARIABLES) {
    return {
      ok: false,
      error: 'tooManyVariables',
      detail: `${variables.length} > ${MAX_VARIABLES}`,
    };
  }

  const rowCount = 1 << variables.length;
  const rows: EquivalenceRow[] = [];
  const counterexamples: EquivalenceRow[] = [];
  let aEntailsB = true;
  let bEntailsA = true;

  for (let i = 0; i < rowCount; i += 1) {
    const inputs = rowToAssignment(i, variables.length);
    const env: Record<string, boolean> = {};
    for (let j = 0; j < variables.length; j += 1) {
      env[variables[j]] = inputs[j];
    }
    const valueA = evaluateAst(astA, env);
    const valueB = evaluateAst(astB, env);
    const matches = valueA === valueB;
    if (valueA && !valueB) aEntailsB = false;
    if (valueB && !valueA) bEntailsA = false;

    const row: EquivalenceRow = { index: i, inputs, valueA, valueB, matches };
    rows.push(row);
    if (!matches) counterexamples.push(row);
  }

  return {
    ok: true,
    data: {
      rawA: inputA.trim(),
      rawB: inputB.trim(),
      canonicalA: formatAst(astA),
      canonicalB: formatAst(astB),
      variables,
      rows,
      counterexamples,
      equivalent: counterexamples.length === 0,
      aEntailsB,
      bEntailsA,
      rowCount,
    },
  };
}

export function formatBoolValue(value: boolean, format: DisplayFormat): string {
  if (format === '10') return value ? '1' : '0';
  if (format === 'check') return value ? '✓' : '✗';
  return value ? 'T' : 'F';
}

export function buildSingleTableData(
  analysis: ExpressionAnalysis,
  format: DisplayFormat,
  includeSubExpressions: boolean,
): TableExportInput {
  const subs = includeSubExpressions ? analysis.subExpressions : [];
  const headers = [
    ...analysis.variables,
    ...subs.map((s) => s.label),
    analysis.canonical,
  ];
  const rows = analysis.rows.map((row) => [
    ...row.inputs.map((v) => formatBoolValue(v, format)),
    ...subs.map((_, idx) => formatBoolValue(row.subValues[idx], format)),
    formatBoolValue(row.result, format),
  ]);
  return { headers, rows };
}

export function buildEquivalenceTableData(
  analysis: EquivalenceAnalysis,
  format: DisplayFormat,
  colLabels: { exprA: string; exprB: string; status: string; match: string; mismatch: string },
): TableExportInput {
  const headers = [
    ...analysis.variables,
    `${colLabels.exprA}: ${analysis.canonicalA}`,
    `${colLabels.exprB}: ${analysis.canonicalB}`,
    colLabels.status,
  ];
  const rows = analysis.rows.map((row) => [
    ...row.inputs.map((v) => formatBoolValue(v, format)),
    formatBoolValue(row.valueA, format),
    formatBoolValue(row.valueB, format),
    row.matches ? colLabels.match : colLabels.mismatch,
  ]);
  return { headers, rows };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function exportToCsv(table: TableExportInput): string {
  const lines = [
    table.headers.map(escapeCsvCell).join(','),
    ...table.rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\n');
}

function escapeMarkdownCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function exportToMarkdown(table: TableExportInput): string {
  const headerLine = `| ${table.headers.map(escapeMarkdownCell).join(' | ')} |`;
  const dividerLine = `| ${table.headers.map(() => ':---:').join(' | ')} |`;
  const bodyLines = table.rows.map((r) => `| ${r.map(escapeMarkdownCell).join(' | ')} |`);
  return [headerLine, dividerLine, ...bodyLines].join('\n');
}

function toLatexText(value: string): string {
  return value
    .replaceAll('\\', '\\textbackslash{}')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}')
    .replaceAll('_', '\\_')
    .replaceAll('&', '\\&')
    .replaceAll('%', '\\%')
    .replaceAll('#', '\\#')
    .replaceAll('¬', '\\neg ')
    .replaceAll('∧', '\\land ')
    .replaceAll('∨', '\\lor ')
    .replaceAll('⊕', '\\oplus ')
    .replaceAll('⊼', '\\barwedge ')
    .replaceAll('⊽', '\\veebar ')
    .replaceAll('⊙', '\\odot ')
    .replaceAll('→', '\\to ')
    .replaceAll('↔', '\\leftrightarrow ')
    .replaceAll('✓', '\\checkmark')
    .replaceAll('✗', '\\times');
}

export function exportToLatex(table: TableExportInput, inputColumnCount: number): string {
  const cols = table.headers.length;
  const clampedInputs = Math.max(0, Math.min(inputColumnCount, cols));
  const alignment =
    clampedInputs > 0 && clampedInputs < cols
      ? `${'c'.repeat(clampedInputs)}|${'c'.repeat(cols - clampedInputs)}`
      : 'c'.repeat(Math.max(1, cols));

  const headerLine = table.headers.map(toLatexText).join(' & ');
  const bodyLines = table.rows.map((r) => r.map(toLatexText).join(' & ') + ' \\\\');
  return [
    `$$`,
    `\\begin{array}{${alignment}}`,
    `${headerLine} \\\\ \\hline`,
    ...bodyLines,
    `\\end{array}`,
    `$$`,
  ].join('\n');
}
