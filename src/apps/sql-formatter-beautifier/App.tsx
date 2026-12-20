import { useMemo, useState } from 'react';
import { IconArrowsExchange, IconRefresh } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  PRESET_SQL,
  convertIdentifierQuotes,
  formatSql,
  type CommaStyle,
  type IndentStyle,
  type KeywordCase,
  type LintIssue,
  type PresetId,
  type SqlDialect,
} from './sqlFormat';

function formatIssueMessage(issue: LintIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'unbalanced-paren':
      return issue.detail === ')' ? ui.issueUnbalancedParenClose : ui.issueUnbalancedParenOpen;
    case 'unclosed-string':
      return ui.issueUnclosedString;
    case 'unclosed-comment':
      return ui.issueUnclosedComment;
    case 'unclosed-ident':
      return ui.issueUnclosedIdent;
    case 'unclosed-dollar':
      return ui.issueUnclosedDollar;
    case 'select-star':
      return ui.issueSelectStar;
    case 'delete-without-where':
      return ui.issueDeleteWithoutWhere;
    case 'update-without-where':
      return ui.issueUpdateWithoutWhere;
    default:
      return ui.issueUnbalancedParenOpen;
  }
}

function formatLocation(
  lang: AppProps['lang'],
  issue: LintIssue,
  template: string,
): string {
  return template
    .replace('{line}', formatNumber(lang, issue.line))
    .replace('{col}', formatNumber(lang, issue.col));
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState<string>(PRESET_SQL['postgres-cte'].sql);
  const [dialect, setDialect] = useState<SqlDialect>(DEFAULT_OPTIONS.dialect);
  const [keywordCase, setKeywordCase] = useState<KeywordCase>(DEFAULT_OPTIONS.keywordCase);
  const [indentStyle, setIndentStyle] = useState<IndentStyle>(DEFAULT_OPTIONS.indentStyle);
  const [commaStyle, setCommaStyle] = useState<CommaStyle>(DEFAULT_OPTIONS.commaStyle);
  const [majorClauseNewlines, setMajorClauseNewlines] = useState<boolean>(
    DEFAULT_OPTIONS.majorClauseNewlines,
  );
  const [minify, setMinify] = useState<boolean>(DEFAULT_OPTIONS.minify);
  const [blankLineBetweenStatements, setBlankLineBetweenStatements] = useState<boolean>(
    DEFAULT_OPTIONS.blankLineBetweenStatements,
  );

  const result = useMemo(
    () =>
      formatSql(input, {
        dialect,
        keywordCase,
        indentStyle,
        commaStyle,
        majorClauseNewlines,
        minify,
        blankLineBetweenStatements,
      }),
    [
      input,
      dialect,
      keywordCase,
      indentStyle,
      commaStyle,
      majorClauseNewlines,
      minify,
      blankLineBetweenStatements,
    ],
  );

  const loadPreset = (id: PresetId) => {
    const preset = PRESET_SQL[id];
    setDialect(preset.dialect);
    setInput(preset.sql);
  };

  const handleConvertQuotes = () => {
    if (!input.trim()) return;
    setInput(convertIdentifierQuotes(input, dialect, dialect));
  };

  const handleUseOutput = () => {
    if (result.ok && result.formatted) {
      setInput(result.formatted);
    }
  };

  const hasContent = input.trim().length > 0;
  const formattedText = result.ok ? result.formatted : '';
  const hasErrors = result.ok && result.issues.some((i) => i.severity === 'error');

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            <button type="button" className="btn" onClick={() => loadPreset('postgres-cte')}>
              {ui.presetPostgres}
            </button>
            <button type="button" className="btn" onClick={() => loadPreset('mysql-joins')}>
              {ui.presetMysql}
            </button>
            <button type="button" className="btn" onClick={() => loadPreset('sqlite-ddl')}>
              {ui.presetSqlite}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.dialectLabel}
            <select
              value={dialect}
              onChange={(e) => setDialect(e.target.value as SqlDialect)}
            >
              <option value="postgresql">{ui.dialectPostgres}</option>
              <option value="mysql">{ui.dialectMysql}</option>
              <option value="sqlite">{ui.dialectSqlite}</option>
            </select>
          </label>

          <label>
            {ui.keywordCaseLabel}
            <select
              value={keywordCase}
              onChange={(e) => setKeywordCase(e.target.value as KeywordCase)}
            >
              <option value="upper">{ui.caseUpper}</option>
              <option value="lower">{ui.caseLower}</option>
              <option value="preserve">{ui.casePreserve}</option>
            </select>
          </label>

          <label>
            {ui.indentLabel}
            <select
              value={indentStyle}
              disabled={minify}
              onChange={(e) => setIndentStyle(e.target.value as IndentStyle)}
            >
              <option value="2">{ui.indent2}</option>
              <option value="4">{ui.indent4}</option>
              <option value="tab">{ui.indentTab}</option>
            </select>
          </label>

          <label>
            {ui.commaStyleLabel}
            <select
              value={commaStyle}
              disabled={minify}
              onChange={(e) => setCommaStyle(e.target.value as CommaStyle)}
            >
              <option value="trailing">{ui.commaTrailing}</option>
              <option value="leading">{ui.commaLeading}</option>
            </select>
          </label>
        </div>

        <div className="stack">
          <label className="check">
            <input
              type="checkbox"
              checked={majorClauseNewlines}
              disabled={minify}
              onChange={(e) => setMajorClauseNewlines(e.target.checked)}
            />
            {ui.majorClauseNewlinesLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={blankLineBetweenStatements}
              disabled={minify}
              onChange={(e) => setBlankLineBetweenStatements(e.target.checked)}
            />
            {ui.blankLineLabel}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={minify}
              onChange={(e) => setMinify(e.target.checked)}
            />
            {ui.minifyLabel}
          </label>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="sql-formatter-input">{ui.inputLabel}</label>
            <button type="button" className="btn" onClick={() => setInput('')}>
              {ui.clear}
            </button>
          </div>
          <textarea
            id="sql-formatter-input"
            dir="ltr"
            rows={10}
            spellCheck={false}
            placeholder={ui.inputPlaceholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
          />
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={!hasContent}
            onClick={handleConvertQuotes}
          >
            <IconRefresh size={18} aria-hidden />
            {ui.convertQuotesButton}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!formattedText}
            onClick={handleUseOutput}
          >
            <IconArrowsExchange size={18} aria-hidden />
            {ui.useOutputButton}
          </button>
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="pair">
          <div className="stat">
            <span>{ui.statStatements}</span>
            <strong>{result.ok && hasContent ? formatNumber(lang, result.stats.statements) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statTables}</span>
            <strong>{result.ok && hasContent ? formatNumber(lang, result.stats.tablesAndJoins) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statSubqueries}</span>
            <strong>{result.ok && hasContent ? formatNumber(lang, result.stats.subqueries) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statParams}</span>
            <strong>{result.ok && hasContent ? formatNumber(lang, result.stats.parameters) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statLines}</span>
            <strong dir="ltr">
              {result.ok && hasContent
                ? `${formatNumber(lang, result.stats.linesBefore)} → ${formatNumber(lang, result.stats.linesAfter)}`
                : '—'}
            </strong>
          </div>
        </div>

        <div className="stack">
          <h2>{ui.outputHeading}</h2>
          {!result.ok ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : !hasContent ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : (
            <pre
              dir="ltr"
              style={{
                overflowX: 'auto',
                margin: 0,
                padding: '0.9rem',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: '0.9rem',
                lineHeight: 1.5,
              }}
            >
              {formattedText}
            </pre>
          )}
          <div className="actions">
            <Copy common={common} text={formattedText} />
            <Download common={common} text={formattedText} name="formatted.sql" />
          </div>
        </div>

        {result.ok && hasContent && (
          <div className="stack">
            <div className="row">
              <h3>{ui.lintHeading}</h3>
              {result.issues.length > 0 && (
                <span className="meta">
                  {ui.lintIssuesCount.replace(
                    '{count}',
                    formatNumber(lang, result.issues.length),
                  )}
                </span>
              )}
            </div>
            {result.issues.length === 0 ? (
              <p className="meta">{ui.lintClean}</p>
            ) : (
              <>
                <div role={hasErrors ? 'alert' : 'status'} className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{ui.lintColSeverity}</th>
                        <th scope="col">{ui.lintColLocation}</th>
                        <th scope="col">{ui.lintColMessage}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.issues.map((issue, idx) => (
                        <tr key={`${issue.code}-${issue.line}-${issue.col}-${idx}`}>
                          <td>
                            <strong>
                              {issue.severity === 'error'
                                ? ui.severityError
                                : ui.severityWarning}
                            </strong>
                          </td>
                          <td dir="ltr">
                            {formatLocation(lang, issue, ui.locationFormat)}
                          </td>
                          <td>{formatIssueMessage(issue, ui)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
