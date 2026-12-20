export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite';
export type KeywordCase = 'upper' | 'lower' | 'preserve';
export type IndentStyle = '2' | '4' | 'tab';
export type CommaStyle = 'trailing' | 'leading';
export type PresetId = 'postgres-cte' | 'mysql-joins' | 'sqlite-ddl';

export type TokenType =
  | 'word'
  | 'string'
  | 'quoted_ident'
  | 'dollar_string'
  | 'line_comment'
  | 'block_comment'
  | 'param'
  | 'number'
  | 'operator'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'semicolon'
  | 'dot'
  | 'whitespace';

export type SqlToken = {
  type: TokenType;
  raw: string;
  upper: string;
  line: number;
  col: number;
  unclosed?: boolean;
};

export type FormatOptions = {
  dialect: SqlDialect;
  keywordCase: KeywordCase;
  indentStyle: IndentStyle;
  commaStyle: CommaStyle;
  majorClauseNewlines: boolean;
  minify: boolean;
  blankLineBetweenStatements: boolean;
};

export type LintSeverity = 'error' | 'warning';

export type LintIssueCode =
  | 'unbalanced-paren'
  | 'unclosed-string'
  | 'unclosed-comment'
  | 'unclosed-ident'
  | 'unclosed-dollar'
  | 'select-star'
  | 'delete-without-where'
  | 'update-without-where';

export type LintIssue = {
  code: LintIssueCode;
  severity: LintSeverity;
  line: number;
  col: number;
  detail?: string;
};

export type SqlStats = {
  statements: number;
  tablesAndJoins: number;
  subqueries: number;
  parameters: number;
  linesBefore: number;
  linesAfter: number;
  charsBefore: number;
  charsAfter: number;
};

export type FormatResult =
  | {
      ok: true;
      formatted: string;
      stats: SqlStats;
      issues: LintIssue[];
      tokensCount: number;
    }
  | {
      ok: false;
      error: 'limit';
    };

export const MAX_SQL_LENGTH = 200_000;

export const DEFAULT_OPTIONS: FormatOptions = {
  dialect: 'postgresql',
  keywordCase: 'upper',
  indentStyle: '2',
  commaStyle: 'trailing',
  majorClauseNewlines: true,
  minify: false,
  blankLineBetweenStatements: true,
};

export const PRESET_SQL: Record<PresetId, { dialect: SqlDialect; sql: string }> = {
  'postgres-cte': {
    dialect: 'postgresql',
    sql: `-- Monthly revenue ranking by customer segment
with active_orders as (select o.id, o.customer_id, c.segment, o.total_amount::numeric as amount, date_trunc('month', o.created_at) as order_month from "orders" o inner join "customers" c on c.id = o.customer_id where o.status = 'paid' and o.note <> 'test''s order' and o.created_at >= $1), ranked as (select customer_id, segment, order_month, sum(amount) as monthly_total, row_number() over (partition by segment, order_month order by sum(amount) desc) as rn from active_orders group by customer_id, segment, order_month) select customer_id, segment, order_month, coalesce(monthly_total, 0) as monthly_total, case when rn <= 3 then 'top-tier' else 'standard' end as tier from ranked where rn <= 10 order by order_month desc, monthly_total desc;

create or replace function get_app_label() returns text language plpgsql as $$ begin return 'select ''ok'' from dual'; end; $$;`,
  },
  'mysql-joins': {
    dialect: 'mysql',
    sql: `/* Quarterly product sales report */
select p.\`sku\`, p.\`name\`, cat.\`title\` as category_name, count(distinct oi.\`order_id\`) as order_count, ifnull(sum(oi.\`qty\` * oi.\`unit_price\`), 0) as gross_sales from \`products\` p inner join \`order_items\` oi on oi.\`product_id\` = p.\`id\` left join \`orders\` o on o.\`id\` = oi.\`order_id\` left join \`categories\` cat on cat.\`id\` = p.\`category_id\` where o.\`status\` in ('shipped', 'completed') and o.\`created_at\` between ? and ? group by p.\`sku\`, p.\`name\`, cat.\`title\` having sum(oi.\`qty\`) >= 5 order by gross_sales desc limit 25 offset 0;`,
  },
  'sqlite-ddl': {
    dialect: 'sqlite',
    sql: `create table if not exists users (id integer primary key autoincrement, email text not null unique, display_name text default 'Guest', role text not null check (role in ('admin', 'member', 'viewer')), created_at text not null default (datetime('now')));
create index if not exists idx_users_role_email on users (role, email);
insert into users (email, display_name, role) values ('linh@runlumi.app', 'Linh Nguyen', 'admin');`,
  },
};

const CORE_KEYWORDS: readonly string[] = [
  'ADD',
  'ALL',
  'ALTER',
  'AND',
  'ANY',
  'AS',
  'ASC',
  'BEGIN',
  'BETWEEN',
  'BY',
  'CASCADE',
  'CASE',
  'CAST',
  'CHECK',
  'COALESCE',
  'COLLATE',
  'COLUMN',
  'COMMIT',
  'CONSTRAINT',
  'COUNT',
  'CREATE',
  'CROSS',
  'CURRENT_DATE',
  'CURRENT_TIME',
  'CURRENT_TIMESTAMP',
  'DEFAULT',
  'DELETE',
  'DESC',
  'DISTINCT',
  'DO',
  'DROP',
  'ELSE',
  'END',
  'ESCAPE',
  'EXCEPT',
  'EXISTS',
  'EXPLAIN',
  'EXTRACT',
  'FALSE',
  'FETCH',
  'FIRST',
  'FOREIGN',
  'FROM',
  'FULL',
  'GRANT',
  'GROUP',
  'HAVING',
  'IF',
  'IN',
  'INDEX',
  'INNER',
  'INSERT',
  'INTERSECT',
  'INTO',
  'IS',
  'JOIN',
  'KEY',
  'LAST',
  'LEFT',
  'LIKE',
  'LIMIT',
  'MAX',
  'MIN',
  'NATURAL',
  'NEXT',
  'NOT',
  'NULL',
  'NULLIF',
  'NULLS',
  'OFFSET',
  'ON',
  'ONLY',
  'OR',
  'ORDER',
  'OUTER',
  'OVER',
  'PARTITION',
  'PRIMARY',
  'RECURSIVE',
  'REFERENCES',
  'REPLACE',
  'RESTRICT',
  'RETURNING',
  'REVOKE',
  'RIGHT',
  'ROLLBACK',
  'ROW',
  'ROWS',
  'ROW_NUMBER',
  'SELECT',
  'SET',
  'SOME',
  'SUM',
  'TABLE',
  'TEMP',
  'TEMPORARY',
  'THEN',
  'TO',
  'TRANSACTION',
  'TRUE',
  'TRUNCATE',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'USING',
  'VALUES',
  'VIEW',
  'WHEN',
  'WHERE',
  'WINDOW',
  'WITH',
  'AVG',
  'RANK',
  'DENSE_RANK',
  'LAG',
  'LEAD',
  'FIRST_VALUE',
  'LAST_VALUE',
  'NTILE',
  'UPPER',
  'LOWER',
  'TRIM',
  'SUBSTRING',
  'LENGTH',
  'CONCAT',
  'ABS',
  'ROUND',
  'FLOOR',
  'CEIL',
  'CEILING',
  'ANALYZE',
  'CONFLICT',
  'NOTHING',
  'UNIQUE',
  'UNBOUNDED',
  'PRECEDING',
  'FOLLOWING',
  'RANGE',
  'GROUPS',
  'EXCLUDE',
  'TIES',
  'OTHERS',
  'NO',
  'ACTION',
  'RENAME',
  'GENERATED',
  'ALWAYS',
  'IDENTITY',
  'STORED',
  'VIRTUAL',
  'INT',
  'INTEGER',
  'SMALLINT',
  'BIGINT',
  'DECIMAL',
  'NUMERIC',
  'REAL',
  'DOUBLE',
  'FLOAT',
  'CHAR',
  'VARCHAR',
  'TEXT',
  'BOOLEAN',
  'BOOL',
  'DATE',
  'TIME',
  'TIMESTAMP',
  'INTERVAL',
  'BLOB',
];

const POSTGRES_KEYWORDS: readonly string[] = [
  ...CORE_KEYWORDS,
  'ARRAY',
  'BIGSERIAL',
  'BTREE',
  'BYTEA',
  'CONCURRENTLY',
  'DATE_TRUNC',
  'DECLARE',
  'DEFERRABLE',
  'DEFERRED',
  'ENUM',
  'EXTENSION',
  'FILTER',
  'FUNCTION',
  'GENERATE_SERIES',
  'GIN',
  'GIST',
  'GREATEST',
  'ILIKE',
  'IMMUTABLE',
  'INITIALLY',
  'JSON',
  'JSONB',
  'LANGUAGE',
  'LATERAL',
  'LEAST',
  'MATERIALIZED',
  'NOTICE',
  'NOW',
  'PERFORM',
  'PLPGSQL',
  'PRECISION',
  'RAISE',
  'REINDEX',
  'RETURN',
  'RETURNS',
  'SCHEMA',
  'SEQUENCE',
  'SERIAL',
  'SIMILAR',
  'SMALLSERIAL',
  'STABLE',
  'STRICT',
  'TIMESTAMPTZ',
  'TYPE',
  'UNNEST',
  'UUID',
  'VACUUM',
  'VARIADIC',
  'VOLATILE',
  'WITHIN',
  'ZONE',
];

const MYSQL_KEYWORDS: readonly string[] = [
  ...CORE_KEYWORDS,
  'AUTO_INCREMENT',
  'CHARSET',
  'COMMENT',
  'CONCAT_WS',
  'DATABASE',
  'DATABASES',
  'DATETIME',
  'DATE_FORMAT',
  'DELIMITER',
  'DESCRIBE',
  'DUPLICATE',
  'ENGINE',
  'ENUM',
  'FORCE',
  'FULLTEXT',
  'GROUP_CONCAT',
  'HIGH_PRIORITY',
  'IFNULL',
  'IGNORE',
  'INNODB',
  'LONGTEXT',
  'LOW_PRIORITY',
  'MEDIUMINT',
  'MEDIUMTEXT',
  'MYISAM',
  'OPTIMIZE',
  'PROCEDURE',
  'REGEXP',
  'RLIKE',
  'SHOW',
  'SPATIAL',
  'SQL_CALC_FOUND_ROWS',
  'STRAIGHT_JOIN',
  'TABLES',
  'TINYINT',
  'TINYTEXT',
  'UNSIGNED',
  'USE',
  'ZEROFILL',
];

const SQLITE_KEYWORDS: readonly string[] = [
  ...CORE_KEYWORDS,
  'ABORT',
  'AFTER',
  'ATTACH',
  'AUTOINCREMENT',
  'BEFORE',
  'DATETIME',
  'DETACH',
  'EACH',
  'FAIL',
  'GLOB',
  'IFNULL',
  'IGNORE',
  'INDEXED',
  'INSTEAD',
  'MATCH',
  'OF',
  'PRAGMA',
  'RAISE',
  'REGEXP',
  'REINDEX',
  'ROWID',
  'STRICT',
  'STRFTIME',
  'TRIGGER',
  'TYPEOF',
  'VACUUM',
  'WITHOUT',
];

const KEYWORD_SETS: Record<SqlDialect, ReadonlySet<string>> = {
  postgresql: new Set(POSTGRES_KEYWORDS),
  mysql: new Set(MYSQL_KEYWORDS),
  sqlite: new Set(SQLITE_KEYWORDS),
};

export function getKeywordSet(dialect: SqlDialect): ReadonlySet<string> {
  return KEYWORD_SETS[dialect];
}

const MULTI_CHAR_OPERATORS: readonly string[] = [
  '->>',
  '#>>',
  '!~*',
  '::',
  '||',
  '!=',
  '<>',
  '<=',
  '>=',
  '->',
  '#>',
  '@>',
  '<@',
  '?&',
  '?|',
  '~*',
  '!~',
  ':=',
  '<<',
  '>>',
  '&&',
];

const IDENT_START_RE = /[\p{L}_]/u;
const IDENT_PART_RE = /[\p{L}\p{N}_$]/u;
const DOLLAR_TAG_START_RE = /[A-Za-z_]/;
const DOLLAR_TAG_PART_RE = /[A-Za-z0-9_]/;
const DIGIT_RE = /[0-9]/;
const HEX_DIGIT_RE = /[0-9A-Fa-f]/;

function isWhitespaceChar(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v';
}

export function tokenizeSql(input: string, dialect: SqlDialect): SqlToken[] {
  const tokens: SqlToken[] = [];
  const len = input.length;
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (count = 1): void => {
    for (let k = 0; k < count; k++) {
      if (input[i] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
      i++;
    }
  };

  const push = (
    type: TokenType,
    raw: string,
    startLine: number,
    startCol: number,
    unclosed = false,
  ): void => {
    const token: SqlToken = {
      type,
      raw,
      upper: type === 'word' ? raw.toUpperCase() : raw,
      line: startLine,
      col: startCol,
    };
    if (unclosed) token.unclosed = true;
    tokens.push(token);
  };

  while (i < len) {
    const start = i;
    const startLine = line;
    const startCol = col;
    const ch = input[i];
    const next = i + 1 < len ? input[i + 1] : '';

    // Whitespace
    if (isWhitespaceChar(ch)) {
      while (i < len && isWhitespaceChar(input[i])) {
        advance(1);
      }
      push('whitespace', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Line comment: --
    if (ch === '-' && next === '-') {
      while (i < len && input[i] !== '\n') {
        advance(1);
      }
      push('line_comment', input.slice(start, i), startLine, startCol);
      continue;
    }

    // MySQL line comment: #
    if (ch === '#' && dialect === 'mysql') {
      while (i < len && input[i] !== '\n') {
        advance(1);
      }
      push('line_comment', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Block comment: /* ... */ (nested in PostgreSQL)
    if (ch === '/' && next === '*') {
      advance(2);
      let depth = 1;
      while (i < len && depth > 0) {
        if (dialect === 'postgresql' && input[i] === '/' && input[i + 1] === '*') {
          depth++;
          advance(2);
        } else if (input[i] === '*' && input[i + 1] === '/') {
          depth--;
          advance(2);
        } else {
          advance(1);
        }
      }
      push('block_comment', input.slice(start, i), startLine, startCol, depth > 0);
      continue;
    }

    // PostgreSQL escape string E'...'
    if ((ch === 'E' || ch === 'e') && next === "'" && dialect === 'postgresql') {
      advance(2);
      let closed = false;
      while (i < len) {
        if (input[i] === '\\' && i + 1 < len) {
          advance(2);
          continue;
        }
        if (input[i] === "'") {
          if (input[i + 1] === "'") {
            advance(2);
            continue;
          }
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      push('string', input.slice(start, i), startLine, startCol, !closed);
      continue;
    }

    // Single-quoted string literal '...'
    if (ch === "'") {
      advance(1);
      let closed = false;
      while (i < len) {
        if (dialect === 'mysql' && input[i] === '\\' && i + 1 < len) {
          advance(2);
          continue;
        }
        if (input[i] === "'") {
          if (input[i + 1] === "'") {
            advance(2);
            continue;
          }
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      push('string', input.slice(start, i), startLine, startCol, !closed);
      continue;
    }

    // Double-quoted identifier "..."
    if (ch === '"') {
      advance(1);
      let closed = false;
      while (i < len) {
        if (input[i] === '"') {
          if (input[i + 1] === '"') {
            advance(2);
            continue;
          }
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      push('quoted_ident', input.slice(start, i), startLine, startCol, !closed);
      continue;
    }

    // Backtick identifier `...`
    if (ch === '`') {
      advance(1);
      let closed = false;
      while (i < len) {
        if (input[i] === '`') {
          if (input[i + 1] === '`') {
            advance(2);
            continue;
          }
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      push('quoted_ident', input.slice(start, i), startLine, startCol, !closed);
      continue;
    }

    // Bracket identifier [...]
    if (ch === '[') {
      advance(1);
      let closed = false;
      while (i < len) {
        if (input[i] === ']') {
          if (input[i + 1] === ']') {
            advance(2);
            continue;
          }
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      push('quoted_ident', input.slice(start, i), startLine, startCol, !closed);
      continue;
    }

    // Dollar-quoted string $$...$$ or $tag$...$tag$ (PostgreSQL style)
    if (ch === '$') {
      // Positional parameter $1, $2...
      if (DIGIT_RE.test(next)) {
        advance(1);
        while (i < len && DIGIT_RE.test(input[i])) {
          advance(1);
        }
        push('param', input.slice(start, i), startLine, startCol);
        continue;
      }

      // Check for $tag$ or $$
      let tagEnd = -1;
      if (next === '$') {
        tagEnd = i + 2;
      } else if (DOLLAR_TAG_START_RE.test(next)) {
        let j = i + 2;
        while (j < len && DOLLAR_TAG_PART_RE.test(input[j])) j++;
        if (j < len && input[j] === '$') {
          tagEnd = j + 1;
        }
      }

      if (tagEnd !== -1) {
        const tag = input.slice(i, tagEnd);
        advance(tag.length);
        const closeIdx = input.indexOf(tag, i);
        if (closeIdx === -1) {
          advance(len - i);
          push('dollar_string', input.slice(start, i), startLine, startCol, true);
        } else {
          advance(closeIdx - i + tag.length);
          push('dollar_string', input.slice(start, i), startLine, startCol, false);
        }
        continue;
      }
    }

    // Named parameter :name (do not match PostgreSQL cast operator ::)
    if (ch === ':' && next !== ':' && next !== '=' && IDENT_START_RE.test(next)) {
      advance(1);
      while (i < len && IDENT_PART_RE.test(input[i])) {
        advance(1);
      }
      push('param', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Positional parameter ? or SQLite ?1
    if (ch === '?' && next !== '&' && next !== '|') {
      advance(1);
      if (dialect === 'sqlite') {
        while (i < len && DIGIT_RE.test(input[i])) {
          advance(1);
        }
      }
      push('param', input.slice(start, i), startLine, startCol);
      continue;
    }

    // @param (MySQL / generic variable parameter, not @> operator)
    if (ch === '@' && next !== '>' && IDENT_START_RE.test(next)) {
      advance(1);
      if (input[i] === '@') advance(1);
      while (i < len && IDENT_PART_RE.test(input[i])) {
        advance(1);
      }
      push('param', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Punctuation
    if (ch === '(') {
      advance(1);
      push('lparen', '(', startLine, startCol);
      continue;
    }
    if (ch === ')') {
      advance(1);
      push('rparen', ')', startLine, startCol);
      continue;
    }
    if (ch === ',') {
      advance(1);
      push('comma', ',', startLine, startCol);
      continue;
    }
    if (ch === ';') {
      advance(1);
      push('semicolon', ';', startLine, startCol);
      continue;
    }
    if (ch === '.' && !DIGIT_RE.test(next)) {
      advance(1);
      push('dot', '.', startLine, startCol);
      continue;
    }

    // Numbers
    if (DIGIT_RE.test(ch) || (ch === '.' && DIGIT_RE.test(next))) {
      if (ch === '0' && (next === 'x' || next === 'X')) {
        advance(2);
        while (i < len && HEX_DIGIT_RE.test(input[i])) advance(1);
      } else {
        while (i < len && DIGIT_RE.test(input[i])) advance(1);
        if (i < len && input[i] === '.') {
          advance(1);
          while (i < len && DIGIT_RE.test(input[i])) advance(1);
        }
        if (i < len && (input[i] === 'e' || input[i] === 'E')) {
          const expNext = input[i + 1] ?? '';
          const expAfter = input[i + 2] ?? '';
          if (DIGIT_RE.test(expNext) || ((expNext === '+' || expNext === '-') && DIGIT_RE.test(expAfter))) {
            advance(1);
            if (input[i] === '+' || input[i] === '-') advance(1);
            while (i < len && DIGIT_RE.test(input[i])) advance(1);
          }
        }
      }
      push('number', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Multi-char operators
    let matchedOp = '';
    for (const op of MULTI_CHAR_OPERATORS) {
      if (input.startsWith(op, i)) {
        matchedOp = op;
        break;
      }
    }
    if (matchedOp) {
      advance(matchedOp.length);
      push('operator', matchedOp, startLine, startCol);
      continue;
    }

    // Words / Identifiers / Keywords
    if (IDENT_START_RE.test(ch)) {
      while (i < len && IDENT_PART_RE.test(input[i])) {
        advance(1);
      }
      push('word', input.slice(start, i), startLine, startCol);
      continue;
    }

    // Single-char operators & fallback
    advance(1);
    push('operator', ch, startLine, startCol);
  }

  return tokens;
}

function stripWhitespaceTokens(tokens: SqlToken[]): SqlToken[] {
  return tokens.filter((t) => t.type !== 'whitespace');
}

function isComment(token: SqlToken): boolean {
  return token.type === 'line_comment' || token.type === 'block_comment';
}

function getIndentUnit(style: IndentStyle): string {
  if (style === '4') return '    ';
  if (style === 'tab') return '\t';
  return '  ';
}

function applyKeywordCase(
  token: SqlToken,
  prevNonComment: SqlToken | null,
  keywords: ReadonlySet<string>,
  keywordCase: KeywordCase,
): string {
  if (token.type !== 'word') return token.raw;
  // Never transform column/property names right after a dot (e.g., t.order, u.select)
  if (prevNonComment?.type === 'dot') return token.raw;
  if (!keywords.has(token.upper)) return token.raw;
  if (keywordCase === 'upper') return token.upper;
  if (keywordCase === 'lower') return token.raw.toLowerCase();
  return token.raw;
}

function convertSingleQuotedIdent(raw: string, targetDialect: SqlDialect): string {
  if (raw.length < 2) return raw;
  const open = raw[0];
  const close = raw[raw.length - 1];
  let inner = '';
  if (open === '"' && close === '"') {
    inner = raw.slice(1, -1).replaceAll('""', '"');
  } else if (open === '`' && close === '`') {
    inner = raw.slice(1, -1).replaceAll('``', '`');
  } else if (open === '[' && close === ']') {
    inner = raw.slice(1, -1).replaceAll(']]', ']');
  } else {
    return raw;
  }

  if (targetDialect === 'mysql') {
    return '`' + inner.replaceAll('`', '``') + '`';
  }
  return '"' + inner.replaceAll('"', '""') + '"';
}

export function convertIdentifierQuotes(
  sql: string,
  sourceDialect: SqlDialect,
  targetDialect: SqlDialect,
): string {
  const tokens = tokenizeSql(sql, sourceDialect);
  return tokens
    .map((t) => {
      if (t.type === 'quoted_ident' && !t.unclosed) {
        return convertSingleQuotedIdent(t.raw, targetDialect);
      }
      return t.raw;
    })
    .join('');
}

function splitStatements(tokens: SqlToken[]): SqlToken[][] {
  const stmts: SqlToken[][] = [];
  let current: SqlToken[] = [];
  let parenDepth = 0;

  for (const tok of tokens) {
    if (tok.type === 'lparen') parenDepth++;
    else if (tok.type === 'rparen' && parenDepth > 0) parenDepth--;

    if (tok.type === 'semicolon' && parenDepth === 0) {
      current.push(tok);
      stmts.push(current);
      current = [];
    } else {
      current.push(tok);
    }
  }
  if (current.some((t) => !isComment(t))) {
    stmts.push(current);
  } else if (current.length > 0 && stmts.length === 0) {
    stmts.push(current);
  } else if (current.length > 0) {
    // Trailing comments after last semicolon belong as a trailing statement block
    stmts.push(current);
  }
  return stmts;
}

function peekSignificant(tokens: SqlToken[], startIndex: number): SqlToken | null {
  for (let k = startIndex; k < tokens.length; k++) {
    if (!isComment(tokens[k])) return tokens[k];
  }
  return null;
}

function peekSignificantIndex(tokens: SqlToken[], startIndex: number): number {
  for (let k = startIndex; k < tokens.length; k++) {
    if (!isComment(tokens[k])) return k;
  }
  return -1;
}

function findMatchingRparen(tokens: SqlToken[], lparenIndex: number): number {
  let depth = 0;
  for (let k = lparenIndex; k < tokens.length; k++) {
    if (tokens[k].type === 'lparen') depth++;
    else if (tokens[k].type === 'rparen') {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}

function isSubqueryStart(tokens: SqlToken[], lparenIndex: number): boolean {
  const next = peekSignificant(tokens, lparenIndex + 1);
  return next !== null && next.type === 'word' && (next.upper === 'SELECT' || next.upper === 'WITH');
}

function isCreateTableColumnList(tokens: SqlToken[], lparenIndex: number): boolean {
  let seenTable = false;
  for (let k = lparenIndex - 1; k >= 0; k--) {
    const t = tokens[k];
    if (isComment(t)) continue;
    if (t.type === 'semicolon' || t.type === 'rparen') break;
    if (t.type === 'word' && t.upper === 'TABLE') {
      seenTable = true;
      break;
    }
    if (t.type === 'word' && (t.upper === 'SELECT' || t.upper === 'VALUES' || t.upper === 'INDEX' || t.upper === 'ON')) {
      break;
    }
  }
  return seenTable;
}

const NO_SPACE_AFTER_WORD_PAREN: ReadonlySet<string> = new Set([
  'IN',
  'NOT',
  'EXISTS',
  'AS',
  'ON',
  'WHERE',
  'AND',
  'OR',
  'VALUES',
  'OVER',
  'WITH',
  'USING',
  'HAVING',
  'WHEN',
  'THEN',
  'ELSE',
  'CASE',
  'SET',
  'SELECT',
  'FROM',
  'JOIN',
  'TABLE',
  'CHECK',
  'FILTER',
  'INTO',
  'DEFAULT',
  'REFERENCES',
  'PRIMARY',
  'FOREIGN',
  'KEY',
  'UNIQUE',
  'RETURNING',
  'INDEX',
  'ALL',
  'ANY',
  'SOME',
]);

const UNARY_PREFIX_PREV_TYPES: ReadonlySet<TokenType> = new Set([
  'operator',
  'lparen',
  'comma',
  'semicolon',
]);

function isUnaryOperator(tok: SqlToken, prev: SqlToken | null, keywords: ReadonlySet<string>): boolean {
  if (tok.type !== 'operator' || (tok.raw !== '-' && tok.raw !== '+')) return false;
  if (!prev) return true;
  if (UNARY_PREFIX_PREV_TYPES.has(prev.type)) return true;
  if (prev.type === 'word' && keywords.has(prev.upper)) {
    const upper = prev.upper;
    if (upper === 'NULL' || upper === 'TRUE' || upper === 'FALSE' || upper === 'END') return false;
    return true;
  }
  return false;
}

function lineCommentToBlock(raw: string): string {
  const body = raw.startsWith('--') ? raw.slice(2).trim() : raw.startsWith('#') ? raw.slice(1).trim() : raw.trim();
  const safe = body.replaceAll('*/', '* /');
  return safe ? `/* ${safe} */` : '/* */';
}

function isColumnListParen(tokens: SqlToken[], lparenIndex: number): boolean {
  let seenHeader = false;
  for (let k = lparenIndex - 1; k >= 0; k--) {
    const t = tokens[k];
    if (isComment(t)) continue;
    if (t.type === 'semicolon' || t.type === 'rparen') break;
    if (
      t.type === 'word' &&
      (t.upper === 'TABLE' || t.upper === 'INDEX' || t.upper === 'INTO')
    ) {
      seenHeader = true;
      break;
    }
    if (
      t.type === 'word' &&
      (t.upper === 'SELECT' || t.upper === 'VALUES' || t.upper === 'WHERE' || t.upper === 'SET')
    ) {
      break;
    }
  }
  return seenHeader;
}

function shouldBreakBeforeSpace(
  prev: SqlToken | null,
  curr: SqlToken,
  keywords: ReadonlySet<string>,
  forceParenSpace = false,
): boolean {
  if (!prev) return false;
  if (prev.type === 'lparen' || prev.type === 'dot') return false;
  if (curr.type === 'rparen' || curr.type === 'comma' || curr.type === 'semicolon' || curr.type === 'dot') {
    return false;
  }
  if (prev.type === 'operator' && prev.raw === '::') return false;
  if (curr.type === 'operator' && curr.raw === '::') return false;
  if (curr.type === 'lparen') {
    if (forceParenSpace) return true;
    if (prev.type === 'word') {
      if (NO_SPACE_AFTER_WORD_PAREN.has(prev.upper) && keywords.has(prev.upper)) {
        return true;
      }
      return false;
    }
    if (prev.type === 'quoted_ident') return false;
    if (prev.type === 'rparen') return true;
    return true;
  }
  if (curr.type === 'operator' && curr.raw === '*') {
    if (prev.type === 'dot' || prev.type === 'lparen') return false;
  }
  if (prev.type === 'operator' && prev.raw === '*') {
    if (curr.type === 'rparen') return false;
  }
  return true;
}

type ParenContext = {
  kind: 'subquery' | 'cte' | 'ddl' | 'inline' | 'multiline';
  clause: string;
  baseIndent: number;
};

type FormatContext = {
  dialect: SqlDialect;
  keywords: ReadonlySet<string>;
  keywordCase: KeywordCase;
  indentUnit: string;
  commaStyle: CommaStyle;
  majorClauseNewlines: boolean;
};

function formatStatement(tokens: SqlToken[], ctx: FormatContext): string {
  if (tokens.length === 0) return '';

  const lines: string[] = [];
  let currentLine = '';
  let indentLevel = 0;
  let currentClause = '';
  let inBetween = false;
  let prevSignificant: SqlToken | null = null;
  let prevEmitted: SqlToken | null = null;
  let prevWasUnary = false;
  let atLineStart = true;
  let pendingLeadingComma = false;
  let justOpenedParen = false;
  let sawWithCte = false;
  const parenStack: ParenContext[] = [];

  const getIndent = (level = indentLevel): string => ctx.indentUnit.repeat(Math.max(0, level));

  const topParen = (): ParenContext | undefined => parenStack[parenStack.length - 1];

  const isMultilineCommaList = (): boolean => {
    const top = topParen();
    if (top) {
      if (top.kind === 'ddl') return true;
      if (top.kind === 'inline') return false;
      // subquery / cte fall through to clause check below
    }
    if (!top && sawWithCte && (currentClause === 'WITH' || currentClause === 'CTE')) return true;
    if (!ctx.majorClauseNewlines) return false;
    return (
      currentClause === 'SELECT' ||
      currentClause === 'GROUP BY' ||
      currentClause === 'ORDER BY' ||
      currentClause === 'SET'
    );
  };

  const flushLine = (trimEnd = true): void => {
    lines.push(trimEnd ? currentLine.trimEnd() : currentLine);
    currentLine = '';
    atLineStart = true;
  };

  const newline = (level = indentLevel): void => {
    if (!atLineStart) {
      flushLine(true);
    }
    currentLine = getIndent(level);
    atLineStart = currentLine.trim().length === 0;
    pendingLeadingComma = false;
  };

  const ensureNewline = (level = indentLevel): void => {
    if (currentLine.trim().length > 0) {
      newline(level);
    } else {
      currentLine = getIndent(level);
    }
  };

  const appendRaw = (
    text: string,
    token: SqlToken,
    forceNoSpace = false,
    forceSpace = false,
  ): void => {
    if (atLineStart && currentLine.length === 0 && text !== '') {
      currentLine = getIndent(indentLevel);
    }
    const needsSpace =
      !forceNoSpace &&
      !atLineStart &&
      !prevWasUnary &&
      currentLine.trim().length > 0 &&
      !currentLine.endsWith(' ') &&
      !currentLine.endsWith('\t') &&
      (forceSpace || shouldBreakBeforeSpace(prevEmitted, token, ctx.keywords));

    if (needsSpace) {
      currentLine += ' ';
    }
    currentLine += text;
    atLineStart = false;
    prevEmitted = token;
    if (!isComment(token)) {
      prevSignificant = token;
    }
    prevWasUnary = isUnaryOperator(token, prevEmittedBefore(token), ctx.keywords);
  };

  // Track previous non-comment token accurately for unary check
  let lastNonCommentBeforeCurrent: SqlToken | null = null;
  const prevEmittedBefore = (_tok: SqlToken): SqlToken | null => lastNonCommentBeforeCurrent;

  const isMultiWord = (idx: number, ...words: string[]): boolean => {
    let cursor = idx;
    for (let w = 0; w < words.length; w++) {
      const foundIdx = peekSignificantIndex(tokens, cursor);
      if (foundIdx === -1) return false;
      const t = tokens[foundIdx];
      if (t.type !== 'word' || t.upper !== words[w]) return false;
      cursor = foundIdx + 1;
    }
    return true;
  };

  const emitWords = (idx: number, count: number, forceNoSpaceFirst = false): number => {
    let cursor = idx;
    for (let w = 0; w < count; w++) {
      while (cursor < tokens.length && isComment(tokens[cursor])) {
        const c = tokens[cursor];
        if (c.type === 'line_comment') {
          appendRaw(c.raw, c);
          newline(indentLevel);
        } else {
          appendRaw(c.raw, c);
        }
        cursor++;
      }
      if (cursor >= tokens.length) break;
      const tok = tokens[cursor];
      lastNonCommentBeforeCurrent = prevSignificant;
      const text = applyKeywordCase(tok, prevSignificant, ctx.keywords, ctx.keywordCase);
      appendRaw(text, tok, w === 0 ? forceNoSpaceFirst : false);
      cursor++;
    }
    return cursor - 1;
  };

  const inSelectLikeList = (): boolean => {
    const top = topParen();
    return (!top || top.kind === 'subquery') && currentClause === 'SELECT';
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    lastNonCommentBeforeCurrent = prevSignificant;

    if (tok.type === 'line_comment') {
      if (pendingLeadingComma) {
        currentLine += ',';
        pendingLeadingComma = false;
      }
      if (currentLine.trim().length > 0) {
        currentLine += ' ' + tok.raw;
      } else {
        currentLine = getIndent(indentLevel) + tok.raw;
      }
      flushLine(true);
      prevEmitted = tok;
      prevWasUnary = false;
      continue;
    }

    if (tok.type === 'block_comment') {
      if (pendingLeadingComma) {
        appendRaw(',', { ...tok, type: 'comma', raw: ',', upper: ',' }, true);
        pendingLeadingComma = false;
      }
      appendRaw(tok.raw, tok);
      prevWasUnary = false;
      continue;
    }

    if (tok.type === 'semicolon') {
      pendingLeadingComma = false;
      prevWasUnary = false;
      if (atLineStart && lines.length > 0) {
        lines[lines.length - 1] += ';';
      } else {
        appendRaw(';', tok, true);
      }
      continue;
    }

    if (tok.type === 'comma') {
      prevWasUnary = false;
      if (isMultilineCommaList()) {
        if (ctx.commaStyle === 'leading') {
          newline(indentLevel + (topParen()?.kind === 'ddl' ? 0 : currentClause === 'SELECT' || currentClause === 'GROUP BY' || currentClause === 'ORDER BY' || currentClause === 'SET' ? 1 : 0));
          currentLine += ', ';
          atLineStart = false;
          prevEmitted = tok;
          prevSignificant = tok;
        } else {
          appendRaw(',', tok, true);
          const nextLevel =
            topParen()?.kind === 'ddl'
              ? indentLevel
              : currentClause === 'SELECT' ||
                  currentClause === 'GROUP BY' ||
                  currentClause === 'ORDER BY' ||
                  currentClause === 'SET'
                ? indentLevel + 1
                : indentLevel;
          newline(nextLevel);
        }
      } else {
        appendRaw(',', tok, true);
        currentLine += ' ';
        atLineStart = false;
      }
      justOpenedParen = false;
      continue;
    }

    if (tok.type === 'lparen') {
      const closeIdx = findMatchingRparen(tokens, i);
      const isSub = isSubqueryStart(tokens, i);
      const isDdl = parenStack.length === 0 && !isSub && isCreateTableColumnList(tokens, i);
      const isColList = isDdl || (parenStack.length === 0 && !isSub && isColumnListParen(tokens, i));
      const isCte = isSub && (currentClause === 'WITH' || currentClause === 'CTE') && prevSignificant?.upper === 'AS';
      const forceSpace = isSub || isColList;
      const noSpace =
        !forceSpace &&
        prevSignificant !== null &&
        prevSignificant.type === 'word' &&
        !NO_SPACE_AFTER_WORD_PAREN.has(prevSignificant.upper);

      appendRaw('(', tok, noSpace, forceSpace);
      prevWasUnary = false;

      if (isSub && ctx.majorClauseNewlines) {
        parenStack.push({
          kind: isCte ? 'cte' : 'subquery',
          clause: currentClause,
          baseIndent: indentLevel,
        });
        indentLevel++;
        currentClause = '';
        newline(indentLevel);
        justOpenedParen = true;
      } else if (isDdl && ctx.majorClauseNewlines && closeIdx > i + 1) {
        parenStack.push({
          kind: 'ddl',
          clause: currentClause,
          baseIndent: indentLevel,
        });
        indentLevel++;
        currentClause = 'DDL';
        newline(indentLevel);
        justOpenedParen = true;
      } else {
        parenStack.push({
          kind: 'inline',
          clause: currentClause,
          baseIndent: indentLevel,
        });
        justOpenedParen = true;
      }
      continue;
    }

    if (tok.type === 'rparen') {
      const popped = parenStack.pop();
      prevWasUnary = false;
      if (popped && (popped.kind === 'subquery' || popped.kind === 'cte' || popped.kind === 'ddl')) {
        indentLevel = popped.baseIndent;
        currentClause = popped.kind === 'cte' ? 'CTE' : popped.clause;
        ensureNewline(indentLevel);
        appendRaw(')', tok, true);
      } else {
        appendRaw(')', tok, true);
      }
      justOpenedParen = false;
      continue;
    }

    // Major clause keywords (only when NOT after a dot, and not inside inline function parens)
    const isAfterDot = prevSignificant?.type === 'dot';
    const top = topParen();
    const inInlineParens = top !== undefined && top.kind === 'inline';

    if (tok.type === 'word' && !isAfterDot && !inInlineParens) {
      const u = tok.upper;

      if (ctx.majorClauseNewlines) {
        // WITH / WITH RECURSIVE
        if (u === 'WITH') {
          if (currentLine.trim().length > 0 && !justOpenedParen) ensureNewline(indentLevel);
          sawWithCte = true;
          currentClause = 'WITH';
          inBetween = false;
          const endIdx = isMultiWord(i, 'WITH', 'RECURSIVE') ? emitWords(i, 2) : emitWords(i, 1);
          i = endIdx;
          justOpenedParen = false;
          continue;
        }

        // SELECT / SELECT DISTINCT / SELECT ALL
        if (u === 'SELECT') {
          if (currentLine.trim().length > 0 && !justOpenedParen) ensureNewline(indentLevel);
          currentClause = 'SELECT';
          sawWithCte = sawWithCte && (top?.kind === 'cte' || top?.kind === 'subquery');
          inBetween = false;
          if (isMultiWord(i, 'SELECT', 'DISTINCT')) {
            i = emitWords(i, 2);
          } else if (isMultiWord(i, 'SELECT', 'ALL')) {
            i = emitWords(i, 2);
          } else {
            i = emitWords(i, 1);
          }
          const nextTok = peekSignificant(tokens, i + 1);
          if (nextTok && nextTok.type !== 'semicolon' && nextTok.type !== 'rparen' && !isComment(nextTok)) {
            newline(indentLevel + 1);
          }
          justOpenedParen = false;
          continue;
        }

        // FROM (skip inside DELETE FROM already handled below)
        if (u === 'FROM') {
          ensureNewline(indentLevel);
          currentClause = 'FROM';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // DELETE FROM
        if (u === 'DELETE' && isMultiWord(i, 'DELETE', 'FROM')) {
          if (currentLine.trim().length > 0 && !justOpenedParen) ensureNewline(indentLevel);
          currentClause = 'DELETE';
          inBetween = false;
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }

        // INSERT INTO
        if (u === 'INSERT' && isMultiWord(i, 'INSERT', 'INTO')) {
          if (currentLine.trim().length > 0 && !justOpenedParen) ensureNewline(indentLevel);
          currentClause = 'INSERT';
          inBetween = false;
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }

        // UPDATE
        if (u === 'UPDATE' && currentClause !== 'ON CONFLICT' && currentClause !== 'DO') {
          if (currentLine.trim().length > 0 && !justOpenedParen) ensureNewline(indentLevel);
          currentClause = 'UPDATE';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // SET
        if (u === 'SET' && currentClause !== 'DDL') {
          ensureNewline(indentLevel);
          currentClause = 'SET';
          inBetween = false;
          i = emitWords(i, 1);
          const nextTok = peekSignificant(tokens, i + 1);
          if (nextTok && nextTok.type !== 'semicolon') {
            newline(indentLevel + 1);
          }
          justOpenedParen = false;
          continue;
        }

        // VALUES
        if (u === 'VALUES') {
          ensureNewline(indentLevel);
          currentClause = 'VALUES';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // RETURNING
        if (u === 'RETURNING') {
          ensureNewline(indentLevel);
          currentClause = 'RETURNING';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // WHERE
        if (u === 'WHERE') {
          ensureNewline(indentLevel);
          currentClause = 'WHERE';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // GROUP BY
        if (u === 'GROUP' && isMultiWord(i, 'GROUP', 'BY')) {
          ensureNewline(indentLevel);
          currentClause = 'GROUP BY';
          inBetween = false;
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }

        // ORDER BY
        if (u === 'ORDER' && isMultiWord(i, 'ORDER', 'BY')) {
          ensureNewline(indentLevel);
          currentClause = 'ORDER BY';
          inBetween = false;
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }

        // HAVING / WINDOW / LIMIT / OFFSET
        if (u === 'HAVING' || u === 'WINDOW' || u === 'LIMIT' || u === 'OFFSET') {
          ensureNewline(indentLevel);
          currentClause = u;
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // FETCH FIRST / FETCH NEXT
        if (u === 'FETCH') {
          ensureNewline(indentLevel);
          currentClause = 'FETCH';
          inBetween = false;
          if (isMultiWord(i, 'FETCH', 'FIRST') || isMultiWord(i, 'FETCH', 'NEXT')) {
            i = emitWords(i, 2);
          } else {
            i = emitWords(i, 1);
          }
          justOpenedParen = false;
          continue;
        }

        // UNION / UNION ALL / INTERSECT / EXCEPT
        if (u === 'UNION' || u === 'INTERSECT' || u === 'EXCEPT') {
          ensureNewline(indentLevel);
          currentClause = u;
          inBetween = false;
          if (u === 'UNION' && isMultiWord(i, 'UNION', 'ALL')) {
            i = emitWords(i, 2);
          } else {
            i = emitWords(i, 1);
          }
          newline(indentLevel);
          justOpenedParen = false;
          continue;
        }

        // JOIN variants
        if (
          (u === 'LEFT' || u === 'RIGHT' || u === 'FULL') &&
          (isMultiWord(i, u, 'OUTER', 'JOIN') || isMultiWord(i, u, 'JOIN'))
        ) {
          ensureNewline(indentLevel);
          currentClause = 'JOIN';
          inBetween = false;
          i = isMultiWord(i, u, 'OUTER', 'JOIN') ? emitWords(i, 3) : emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }
        if ((u === 'INNER' || u === 'CROSS' || u === 'NATURAL') && isMultiWord(i, u, 'JOIN')) {
          ensureNewline(indentLevel);
          currentClause = 'JOIN';
          inBetween = false;
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }
        if (u === 'JOIN' || u === 'STRAIGHT_JOIN') {
          ensureNewline(indentLevel);
          currentClause = 'JOIN';
          inBetween = false;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // ON inside JOIN
        if (u === 'ON' && currentClause === 'JOIN') {
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // ON CONFLICT / ON DUPLICATE KEY UPDATE
        if (u === 'ON' && isMultiWord(i, 'ON', 'CONFLICT')) {
          ensureNewline(indentLevel);
          currentClause = 'ON CONFLICT';
          i = emitWords(i, 2);
          justOpenedParen = false;
          continue;
        }
        if (u === 'ON' && isMultiWord(i, 'ON', 'DUPLICATE', 'KEY', 'UPDATE')) {
          ensureNewline(indentLevel);
          currentClause = 'ON CONFLICT';
          i = emitWords(i, 4);
          justOpenedParen = false;
          continue;
        }

        // BETWEEN tracking so its AND stays inline
        if (u === 'BETWEEN') {
          inBetween = true;
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }

        // AND / OR inside WHERE / HAVING / JOIN
        if ((u === 'AND' || u === 'OR') && (currentClause === 'WHERE' || currentClause === 'HAVING' || currentClause === 'JOIN')) {
          if (u === 'AND' && inBetween) {
            inBetween = false;
            i = emitWords(i, 1);
          } else {
            ensureNewline(indentLevel + 1);
            i = emitWords(i, 1);
          }
          justOpenedParen = false;
          continue;
        }

        // CASE / WHEN / THEN / ELSE / END
        if (u === 'CASE' && !inSelectLikeList()) {
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }
        if (u === 'WHEN' || u === 'ELSE') {
          const level = inSelectLikeList() ? indentLevel + 2 : indentLevel + 1;
          ensureNewline(level);
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }
        if (u === 'END') {
          const level = inSelectLikeList() ? indentLevel + 1 : indentLevel;
          ensureNewline(level);
          i = emitWords(i, 1);
          justOpenedParen = false;
          continue;
        }
      }
    }

    const formattedText = applyKeywordCase(tok, prevSignificant, ctx.keywords, ctx.keywordCase);
    const unary = isUnaryOperator(tok, prevSignificant, ctx.keywords);
    appendRaw(formattedText, tok);
    prevWasUnary = unary;
    justOpenedParen = false;
  }

  if (currentLine.trim().length > 0 || lines.length === 0) {
    lines.push(currentLine.trimEnd());
  }

  return lines
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function minifyTokens(
  tokens: SqlToken[],
  keywords: ReadonlySet<string>,
  keywordCase: KeywordCase,
): string {
  const out: string[] = [];
  let prevSignificant: SqlToken | null = null;
  let prevEmitted: SqlToken | null = null;
  let prevWasUnary = false;

  const sig = tokens.filter((t) => t.type !== 'whitespace');
  for (let i = 0; i < sig.length; i++) {
    const tok = sig[i];

    let emitTok = tok;
    let text = tok.raw;

    if (tok.type === 'line_comment') {
      text = lineCommentToBlock(tok.raw);
      emitTok = { ...tok, type: 'block_comment', raw: text, upper: text };
    } else if (tok.type === 'word') {
      text = applyKeywordCase(tok, prevSignificant, keywords, keywordCase);
    }

    const unary = isUnaryOperator(emitTok, prevSignificant, keywords);
    const forceParenSpace =
      emitTok.type === 'lparen' && (isSubqueryStart(sig, i) || isColumnListParen(sig, i));

    if (
      out.length > 0 &&
      !prevWasUnary &&
      shouldBreakBeforeSpace(prevEmitted, emitTok, keywords, forceParenSpace)
    ) {
      out.push(' ');
    }

    out.push(text);
    prevEmitted = emitTok;
    if (!isComment(emitTok)) {
      prevSignificant = emitTok;
    }
    prevWasUnary = unary;
  }

  return out.join('').trim();
}

function lintTokens(tokens: SqlToken[]): LintIssue[] {
  const issues: LintIssue[] = [];
  const sig = tokens.filter((t) => t.type !== 'whitespace');

  // 1. Unclosed literals, identifiers, comments, dollar strings
  for (const tok of sig) {
    if (!tok.unclosed) continue;
    if (tok.type === 'string') {
      issues.push({ code: 'unclosed-string', severity: 'error', line: tok.line, col: tok.col });
    } else if (tok.type === 'block_comment') {
      issues.push({ code: 'unclosed-comment', severity: 'error', line: tok.line, col: tok.col });
    } else if (tok.type === 'quoted_ident') {
      issues.push({ code: 'unclosed-ident', severity: 'error', line: tok.line, col: tok.col });
    } else if (tok.type === 'dollar_string') {
      issues.push({ code: 'unclosed-dollar', severity: 'error', line: tok.line, col: tok.col });
    }
  }

  // 2. Unbalanced parentheses
  const parenStack: SqlToken[] = [];
  for (const tok of sig) {
    if (isComment(tok)) continue;
    if (tok.type === 'lparen') {
      parenStack.push(tok);
    } else if (tok.type === 'rparen') {
      if (parenStack.length === 0) {
        issues.push({
          code: 'unbalanced-paren',
          severity: 'error',
          line: tok.line,
          col: tok.col,
          detail: ')',
        });
      } else {
        parenStack.pop();
      }
    }
  }
  for (const unclosed of parenStack) {
    issues.push({
      code: 'unbalanced-paren',
      severity: 'error',
      line: unclosed.line,
      col: unclosed.col,
      detail: '(',
    });
  }

  // 3. SELECT * check (ignore COUNT(*), MAX(*), etc.)
  let inSelectProjection = false;
  let projectionDepth = -1;
  let depth = 0;
  const selectStack: number[] = [];

  for (let i = 0; i < sig.length; i++) {
    const tok = sig[i];
    if (isComment(tok)) continue;
    const prev = i > 0 ? sig.slice(0, i).reverse().find((t) => !isComment(t)) ?? null : null;
    const next = sig.slice(i + 1).find((t) => !isComment(t)) ?? null;

    if (tok.type === 'lparen') {
      depth++;
      continue;
    }
    if (tok.type === 'rparen') {
      while (selectStack.length > 0 && selectStack[selectStack.length - 1] === depth) {
        selectStack.pop();
      }
      if (depth > 0) depth--;
      projectionDepth = selectStack.length > 0 ? selectStack[selectStack.length - 1] : -1;
      inSelectProjection = projectionDepth === depth;
      continue;
    }
    if (tok.type === 'semicolon') {
      selectStack.length = 0;
      inSelectProjection = false;
      projectionDepth = -1;
      continue;
    }

    if (tok.type === 'word' && prev?.type !== 'dot') {
      if (tok.upper === 'SELECT') {
        selectStack.push(depth);
        inSelectProjection = true;
        projectionDepth = depth;
        continue;
      }
      if (
        inSelectProjection &&
        depth === projectionDepth &&
        (tok.upper === 'FROM' || tok.upper === 'WHERE' || tok.upper === 'UNION' || tok.upper === 'EXCEPT' || tok.upper === 'INTERSECT')
      ) {
        selectStack.pop();
        projectionDepth = selectStack.length > 0 ? selectStack[selectStack.length - 1] : -1;
        inSelectProjection = projectionDepth === depth;
        continue;
      }
    }

    if (inSelectProjection && depth === projectionDepth && tok.type === 'operator' && tok.raw === '*') {
      // Only flag standalone `*` or `alias.*`, not multiplication like `a * b`
      const isLeftStartOrCommaOrDot =
        prev === null ||
        prev.type === 'comma' ||
        prev.type === 'dot' ||
        (prev.type === 'word' && (prev.upper === 'SELECT' || prev.upper === 'DISTINCT' || prev.upper === 'ALL'));
      const isRightEnd =
        next === null ||
        next.type === 'comma' ||
        next.type === 'semicolon' ||
        next.type === 'rparen' ||
        (next.type === 'word' && (next.upper === 'FROM' || next.upper === 'WHERE' || next.upper === 'UNION'));
      if (isLeftStartOrCommaOrDot && isRightEnd) {
        issues.push({
          code: 'select-star',
          severity: 'warning',
          line: tok.line,
          col: tok.col,
        });
      }
    }
  }

  // 4. DELETE / UPDATE without top-level WHERE
  const stmts = splitStatements(sig);
  for (const stmt of stmts) {
    const stmtTokens = stmt.filter((t) => !isComment(t) && t.type !== 'semicolon');
    if (stmtTokens.length === 0) continue;

    // Walk top-level tokens (depth 0)
    let d = 0;
    let firstTopWord: SqlToken | null = null;
    let hasWhere = false;
    let hasSet = false;
    let hasFromAfterDelete = false;

    for (let i = 0; i < stmtTokens.length; i++) {
      const t = stmtTokens[i];
      if (t.type === 'lparen') {
        d++;
        continue;
      }
      if (t.type === 'rparen') {
        if (d > 0) d--;
        continue;
      }
      if (d !== 0 || t.type !== 'word') continue;
      if (!firstTopWord) firstTopWord = t;
      if (t.upper === 'WHERE') hasWhere = true;
      if (t.upper === 'SET') hasSet = true;
      if (firstTopWord.upper === 'DELETE' && t.upper === 'FROM') hasFromAfterDelete = true;
    }

    if (firstTopWord?.upper === 'DELETE' && hasFromAfterDelete && !hasWhere) {
      issues.push({
        code: 'delete-without-where',
        severity: 'warning',
        line: firstTopWord.line,
        col: firstTopWord.col,
      });
    } else if (firstTopWord?.upper === 'UPDATE' && hasSet && !hasWhere) {
      issues.push({
        code: 'update-without-where',
        severity: 'warning',
        line: firstTopWord.line,
        col: firstTopWord.col,
      });
    }
  }

  return issues;
}

function computeStats(
  input: string,
  formatted: string,
  tokens: SqlToken[],
): SqlStats {
  const sig = tokens.filter((t) => t.type !== 'whitespace' && !isComment(t));
  const stmts = splitStatements(sig).filter((s) => s.some((t) => t.type !== 'semicolon'));

  let tablesAndJoins = 0;
  let subqueries = 0;
  let parameters = 0;

  const parenFnNames: string[] = [];
  let inDeleteOrSelect = false;

  for (let i = 0; i < sig.length; i++) {
    const t = sig[i];
    const prev = i > 0 ? sig[i - 1] : null;
    const next = i + 1 < sig.length ? sig[i + 1] : null;

    if (t.type === 'param') {
      parameters++;
    }

    if (t.type === 'lparen') {
      parenFnNames.push(prev?.type === 'word' ? prev.upper : '');
      if (next && next.type === 'word' && (next.upper === 'SELECT' || next.upper === 'WITH')) {
        subqueries++;
      }
      continue;
    }

    if (t.type === 'rparen') {
      parenFnNames.pop();
      continue;
    }

    if (t.type === 'word' && prev?.type !== 'dot') {
      if (t.upper === 'SELECT' || t.upper === 'DELETE') {
        inDeleteOrSelect = true;
      }
      if (t.upper === 'JOIN' || t.upper === 'STRAIGHT_JOIN') {
        tablesAndJoins++;
      } else if (t.upper === 'FROM') {
        const enclosingFn = parenFnNames[parenFnNames.length - 1] ?? '';
        const isExtractOrTrim =
          enclosingFn === 'EXTRACT' || enclosingFn === 'TRIM' || enclosingFn === 'SUBSTRING';
        if (!isExtractOrTrim && inDeleteOrSelect) {
          tablesAndJoins++;
        }
      }
    }
  }

  return {
    statements: stmts.length,
    tablesAndJoins,
    subqueries,
    parameters,
    linesBefore: input.trim() ? input.split(/\r\n|\r|\n/).length : 0,
    linesAfter: formatted.trim() ? formatted.split(/\r\n|\r|\n/).length : 0,
    charsBefore: input.length,
    charsAfter: formatted.length,
  };
}

export function formatSql(input: string, options: FormatOptions = DEFAULT_OPTIONS): FormatResult {
  if (input.length > MAX_SQL_LENGTH) {
    return { ok: false, error: 'limit' };
  }

  if (!input.trim()) {
    return {
      ok: true,
      formatted: '',
      stats: {
        statements: 0,
        tablesAndJoins: 0,
        subqueries: 0,
        parameters: 0,
        linesBefore: 0,
        linesAfter: 0,
        charsBefore: input.length,
        charsAfter: 0,
      },
      issues: [],
      tokensCount: 0,
    };
  }

  const tokens = tokenizeSql(input, options.dialect);
  const sig = stripWhitespaceTokens(tokens);
  const keywords = getKeywordSet(options.dialect);
  const issues = lintTokens(tokens);

  let formatted = '';
  if (options.minify) {
    formatted = minifyTokens(tokens, keywords, options.keywordCase);
  } else {
    const stmts = splitStatements(sig);
    const ctx: FormatContext = {
      dialect: options.dialect,
      keywords,
      keywordCase: options.keywordCase,
      indentUnit: getIndentUnit(options.indentStyle),
      commaStyle: options.commaStyle,
      majorClauseNewlines: options.majorClauseNewlines,
    };
    const separator = options.blankLineBetweenStatements ? '\n\n' : '\n';
    formatted = stmts
      .map((stmt) => formatStatement(stmt, ctx))
      .filter((s) => s.length > 0)
      .join(separator);
  }

  const stats = computeStats(input, formatted, tokens);

  return {
    ok: true,
    formatted,
    stats,
    issues,
    tokensCount: sig.length,
  };
}
