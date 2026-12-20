import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OPTIONS,
  MAX_SQL_LENGTH,
  PRESET_SQL,
  convertIdentifierQuotes,
  formatSql,
  tokenizeSql,
} from '../src/apps/sql-formatter-beautifier/sqlFormat.ts';

describe('sqlFormat', () => {
  it('formats complex CTE + window function in PostgreSQL with uppercase keywords', () => {
    const input = PRESET_SQL['postgres-cte'].sql;
    const res = formatSql(input, {
      ...DEFAULT_OPTIONS,
      dialect: 'postgresql',
      keywordCase: 'upper',
      indentStyle: '2',
      commaStyle: 'trailing',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.match(res.formatted, /^-- Monthly revenue ranking by customer segment\nWITH active_orders AS \(/);
    assert.match(res.formatted, /INNER JOIN "customers" c ON c\.id = o\.customer_id/);
    assert.match(res.formatted, /o\.total_amount::NUMERIC/);
    assert.match(res.formatted, /ROW_NUMBER\(\) OVER \(PARTITION BY segment, order_month ORDER BY SUM\(amount\) DESC\)/);
    assert.match(res.formatted, /'test''s order'/);
    assert.match(res.formatted, /\$\$ begin return 'select ''ok'' from dual'; end; \$\$/);
    assert.equal(res.stats.statements, 2);
    assert.equal(res.stats.subqueries, 2);
    assert.equal(res.stats.parameters, 1);
    assert.equal(res.stats.tablesAndJoins, 4); // active_orders FROM orders + JOIN customers + ranked FROM active_orders + main FROM ranked
    assert.equal(res.issues.length, 0);
  });

  it('preserves string literals with escaped quotes and PostgreSQL E-strings', () => {
    const sql = `select 'select from where ''drop table''' as s1, E'line1\\nselect \\'x\\'' as s2 from notes;`;
    const res = formatSql(sql, { ...DEFAULT_OPTIONS, dialect: 'postgresql', keywordCase: 'upper' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.formatted.includes(`'select from where ''drop table'''`));
    assert.ok(res.formatted.includes(`E'line1\\nselect \\'x\\''`));
    assert.equal(res.issues.length, 0);
  });

  it('preserves line comments (-- and MySQL #) and nested PostgreSQL block comments', () => {
    const pgSql = `/* outer /* nested */ still comment */\n-- header comment\nselect id -- inline id\nfrom users;`;
    const pgRes = formatSql(pgSql, { ...DEFAULT_OPTIONS, dialect: 'postgresql' });
    assert.equal(pgRes.ok, true);
    if (!pgRes.ok) return;
    assert.ok(pgRes.formatted.includes('/* outer /* nested */ still comment */'));
    assert.ok(pgRes.formatted.includes('-- header comment'));
    assert.ok(pgRes.formatted.includes('-- inline id'));
    assert.equal(pgRes.issues.length, 0);

    const mySql = `# mysql hash comment\nselect id from users;`;
    const myRes = formatSql(mySql, { ...DEFAULT_OPTIONS, dialect: 'mysql' });
    assert.equal(myRes.ok, true);
    if (!myRes.ok) return;
    assert.ok(myRes.formatted.includes('# mysql hash comment'));
    assert.equal(myRes.issues.length, 0);
  });

  it('preserves PostgreSQL dollar-quoted bodies ($$ and $body$) without altering inner text', () => {
    const sql = `create function f() returns void as $body$ begin select id from users where name = 'a'; end; $body$ language plpgsql;`;
    const res = formatSql(sql, { ...DEFAULT_OPTIONS, dialect: 'postgresql', keywordCase: 'upper' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.ok(res.formatted.includes(`$body$ begin select id from users where name = 'a'; end; $body$`));
    assert.ok(res.formatted.includes('CREATE'));
    assert.ok(res.formatted.includes('FUNCTION'));
    assert.ok(res.formatted.includes('LANGUAGE'));
    assert.equal(res.issues.length, 0);
  });

  it('supports trailing vs leading comma styles', () => {
    const sql = `select id, email, created_at from users where active = true order by created_at desc, id asc;`;
    const trailing = formatSql(sql, { ...DEFAULT_OPTIONS, commaStyle: 'trailing' });
    const leading = formatSql(sql, { ...DEFAULT_OPTIONS, commaStyle: 'leading' });
    assert.equal(trailing.ok, true);
    assert.equal(leading.ok, true);
    if (!trailing.ok || !leading.ok) return;

    assert.equal(
      trailing.formatted,
      [
        'SELECT',
        '  id,',
        '  email,',
        '  created_at',
        'FROM users',
        'WHERE active = TRUE',
        'ORDER BY created_at DESC,',
        '  id ASC;',
      ].join('\n'),
    );

    assert.equal(
      leading.formatted,
      [
        'SELECT',
        '  id',
        '  , email',
        '  , created_at',
        'FROM users',
        'WHERE active = TRUE',
        'ORDER BY created_at DESC',
        '  , id ASC;',
      ].join('\n'),
    );
  });

  it('supports uppercase, lowercase, and preserve keyword casing without altering dot-prefixed identifiers', () => {
    const sql = `SeLeCt u.select, u.order FrOm users u WhErE u.id = 1;`;
    const upper = formatSql(sql, { ...DEFAULT_OPTIONS, keywordCase: 'upper' });
    const lower = formatSql(sql, { ...DEFAULT_OPTIONS, keywordCase: 'lower' });
    const preserve = formatSql(sql, { ...DEFAULT_OPTIONS, keywordCase: 'preserve' });
    assert.equal(upper.ok && lower.ok && preserve.ok, true);
    if (!upper.ok || !lower.ok || !preserve.ok) return;

    assert.ok(upper.formatted.startsWith('SELECT\n  u.select,\n  u.order\nFROM'));
    assert.ok(lower.formatted.startsWith('select\n  u.select,\n  u.order\nfrom'));
    assert.ok(preserve.formatted.startsWith('SeLeCt\n  u.select,\n  u.order\nFrOm'));
  });

  it('minifies to a single line and is idempotent', () => {
    const sql = `-- keep comment\nSELECT\n  id,\n  email\nFROM users\nWHERE status = 'active' AND id = :userId;`;
    const once = formatSql(sql, { ...DEFAULT_OPTIONS, minify: true, keywordCase: 'upper' });
    assert.equal(once.ok, true);
    if (!once.ok) return;

    assert.equal(once.formatted.includes('\n'), false);
    assert.ok(once.formatted.includes('/* keep comment */'));
    assert.ok(once.formatted.includes(':userId'));

    const twice = formatSql(once.formatted, { ...DEFAULT_OPTIONS, minify: true, keywordCase: 'upper' });
    assert.equal(twice.ok, true);
    if (!twice.ok) return;
    assert.equal(twice.formatted, once.formatted);
  });

  it('toggles blank lines between statements', () => {
    const sql = `select id from a; select id from b;`;
    const withBlank = formatSql(sql, { ...DEFAULT_OPTIONS, blankLineBetweenStatements: true });
    const noBlank = formatSql(sql, { ...DEFAULT_OPTIONS, blankLineBetweenStatements: false });
    assert.equal(withBlank.ok && noBlank.ok, true);
    if (!withBlank.ok || !noBlank.ok) return;
    assert.ok(withBlank.formatted.includes(';\n\nSELECT'));
    assert.ok(noBlank.formatted.includes(';\nSELECT'));
  });

  it('converts identifier quotes across dialects without touching strings or comments', () => {
    const pgSql = `SELECT "user_id", "order" FROM "public"."orders" WHERE note = '"quoted"' -- "comment"`;
    const toMySql = convertIdentifierQuotes(pgSql, 'postgresql', 'mysql');
    assert.equal(
      toMySql,
      'SELECT `user_id`, `order` FROM `public`.`orders` WHERE note = \'"quoted"\' -- "comment"',
    );

    const backToPg = convertIdentifierQuotes(toMySql, 'mysql', 'postgresql');
    assert.equal(backToPg, pgSql);

    const bracketToPg = convertIdentifierQuotes('SELECT [full name] FROM [users]', 'sqlite', 'postgresql');
    assert.equal(bracketToPg, 'SELECT "full name" FROM "users"');
  });

  it('detects DELETE and UPDATE without WHERE, and skips when WHERE is present', () => {
    const badDel = formatSql('DELETE FROM users;');
    assert.equal(badDel.ok, true);
    if (!badDel.ok) return;
    assert.ok(badDel.issues.some((i) => i.code === 'delete-without-where' && i.severity === 'warning'));

    const goodDel = formatSql('DELETE FROM users WHERE id = 42;');
    assert.equal(goodDel.ok, true);
    if (!goodDel.ok) return;
    assert.equal(goodDel.issues.some((i) => i.code === 'delete-without-where'), false);

    const badUpd = formatSql('UPDATE users SET active = 0;');
    assert.equal(badUpd.ok, true);
    if (!badUpd.ok) return;
    assert.ok(badUpd.issues.some((i) => i.code === 'update-without-where' && i.severity === 'warning'));

    const goodUpd = formatSql('UPDATE users SET active = 0 WHERE last_login < :cutoff;');
    assert.equal(goodUpd.ok, true);
    if (!goodUpd.ok) return;
    assert.equal(goodUpd.issues.some((i) => i.code === 'update-without-where'), false);
  });

  it('flags SELECT * but allows COUNT(*) and multiplication', () => {
    const star = formatSql('SELECT * FROM users;');
    assert.equal(star.ok, true);
    if (!star.ok) return;
    assert.ok(star.issues.some((i) => i.code === 'select-star' && i.severity === 'warning'));

    const aliasStar = formatSql('SELECT u.* FROM users u;');
    assert.equal(aliasStar.ok, true);
    if (!aliasStar.ok) return;
    assert.ok(aliasStar.issues.some((i) => i.code === 'select-star'));

    const countStar = formatSql('SELECT COUNT(*) AS total, price * qty AS line_total FROM items;');
    assert.equal(countStar.ok, true);
    if (!countStar.ok) return;
    assert.equal(countStar.issues.some((i) => i.code === 'select-star'), false);
  });

  it('detects unbalanced parentheses and unclosed quotes/comments/dollar bodies', () => {
    const extraClose = formatSql('SELECT (1 + 2)) FROM dual;');
    assert.equal(extraClose.ok, true);
    if (extraClose.ok) {
      assert.ok(extraClose.issues.some((i) => i.code === 'unbalanced-paren' && i.detail === ')'));
    }

    const missingClose = formatSql('SELECT (1 + 2 FROM dual;');
    assert.equal(missingClose.ok, true);
    if (missingClose.ok) {
      assert.ok(missingClose.issues.some((i) => i.code === 'unbalanced-paren' && i.detail === '('));
    }

    const unclosedStr = formatSql("SELECT 'unterminated FROM users;");
    assert.equal(unclosedStr.ok, true);
    if (unclosedStr.ok) {
      assert.ok(unclosedStr.issues.some((i) => i.code === 'unclosed-string'));
    }

    const unclosedComment = formatSql('SELECT 1 /* never closed');
    assert.equal(unclosedComment.ok, true);
    if (unclosedComment.ok) {
      assert.ok(unclosedComment.issues.some((i) => i.code === 'unclosed-comment'));
    }

    const unclosedDollar = formatSql('SELECT $$missing end');
    assert.equal(unclosedDollar.ok, true);
    if (unclosedDollar.ok) {
      assert.ok(unclosedDollar.issues.some((i) => i.code === 'unclosed-dollar'));
    }

    const unclosedIdent = formatSql('SELECT "broken FROM users;');
    assert.equal(unclosedIdent.ok, true);
    if (unclosedIdent.ok) {
      assert.ok(unclosedIdent.issues.some((i) => i.code === 'unclosed-ident'));
    }
  });

  it('counts parameters accurately without counting :: cast operators', () => {
    const sql = 'SELECT id::text FROM orders WHERE user_id = $1 AND status = :status AND org = ? AND x = @org;';
    const tokens = tokenizeSql(sql, 'postgresql');
    const params = tokens.filter((t) => t.type === 'param').map((t) => t.raw);
    assert.deepEqual(params, ['$1', ':status', '?', '@org']);
  });

  it('formats MySQL and SQLite presets cleanly with zero lint errors', () => {
    const myRes = formatSql(PRESET_SQL['mysql-joins'].sql, {
      ...DEFAULT_OPTIONS,
      dialect: 'mysql',
    });
    assert.equal(myRes.ok, true);
    if (myRes.ok) {
      assert.equal(myRes.issues.length, 0);
      assert.equal(myRes.stats.parameters, 2);
      assert.equal(myRes.stats.tablesAndJoins, 4);
      assert.ok(myRes.formatted.includes('INNER JOIN `order_items` oi'));
      assert.ok(myRes.formatted.includes('BETWEEN ? AND ?'));
    }

    const sqliteRes = formatSql(PRESET_SQL['sqlite-ddl'].sql, {
      ...DEFAULT_OPTIONS,
      dialect: 'sqlite',
    });
    assert.equal(sqliteRes.ok, true);
    if (sqliteRes.ok) {
      assert.equal(sqliteRes.issues.length, 0);
      assert.equal(sqliteRes.stats.statements, 3);
      assert.ok(sqliteRes.formatted.includes('CREATE TABLE IF NOT EXISTS users ('));
      assert.ok(sqliteRes.formatted.includes("CHECK (role IN ('admin', 'member', 'viewer'))"));
      assert.ok(sqliteRes.formatted.includes('AUTOINCREMENT'));
    }

    const cteLeading = formatSql(PRESET_SQL['postgres-cte'].sql, {
      ...DEFAULT_OPTIONS,
      dialect: 'postgresql',
      commaStyle: 'leading',
    });
    assert.equal(cteLeading.ok, true);
    if (cteLeading.ok) {
      assert.ok(cteLeading.formatted.includes('\n    , o.customer_id'));
      assert.ok(cteLeading.formatted.includes('\n, ranked AS ('));
    }
  });

  it('handles empty input and rejects oversized input', () => {
    const empty = formatSql('   \n\t  ');
    assert.equal(empty.ok, true);
    if (empty.ok) {
      assert.equal(empty.formatted, '');
      assert.equal(empty.stats.statements, 0);
      assert.equal(empty.issues.length, 0);
    }

    const oversized = formatSql('a'.repeat(MAX_SQL_LENGTH + 1));
    assert.deepEqual(oversized, { ok: false, error: 'limit' });
  });

  it('matches worked example numbers and output', () => {
    const input =
      'select id, email from users where active = true and id = $1; delete from sessions;';
    const res = formatSql(input, {
      ...DEFAULT_OPTIONS,
      dialect: 'postgresql',
      keywordCase: 'upper',
      indentStyle: '2',
      commaStyle: 'trailing',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.stats.statements, 2);
    assert.equal(res.stats.tablesAndJoins, 2);
    assert.equal(res.stats.parameters, 1);
    assert.equal(res.stats.subqueries, 0);
    assert.equal(res.issues.length, 1);
    assert.equal(res.issues[0].code, 'delete-without-where');
    assert.equal(res.stats.linesAfter, 8);
    assert.equal(
      res.formatted,
      [
        'SELECT',
        '  id,',
        '  email',
        'FROM users',
        'WHERE active = TRUE',
        '  AND id = $1;',
        '',
        'DELETE FROM sessions;',
      ].join('\n'),
    );
  });
});
