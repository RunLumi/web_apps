import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FORMAT_OPTIONS,
  GRAPHQL_PRESETS,
  MAX_INPUT_LENGTH,
  analyzeGraphQL,
  extractSchemaSummary,
  generateVariablesStub,
  minifyGraphQL,
  parseGraphQL,
  printGraphQL,
  processGraphQL,
  utf8ByteLength,
} from '../src/apps/graphql-query-formatter/graphql.ts';

describe('GraphQL Query Formatter & Schema Explorer', () => {
  it('parses, formats, and minifies all built-in presets cleanly (round-trip)', () => {
    for (const [id, source] of Object.entries(GRAPHQL_PRESETS)) {
      const result = processGraphQL(source, DEFAULT_FORMAT_OPTIONS);
      assert.equal(result.ok, true, `preset ${id} should parse`);
      if (!result.ok) continue;

      const reparsedFormatted = parseGraphQL(result.formatted);
      assert.equal(reparsedFormatted.ok, true, `formatted ${id} should re-parse`);

      const reparsedMinified = parseGraphQL(result.minified);
      assert.equal(reparsedMinified.ok, true, `minified ${id} should re-parse`);

      assert.equal(result.minified.includes('\n'), false, `minified ${id} should be single-line`);
      assert.ok(result.analysis.savingsBytes > 0, `preset ${id} should save bytes when minified`);
    }
  });

  it('matches exact worked example metrics', () => {
    const sample =
      'query GetUser($id: ID!, $withPosts: Boolean = true) { u: user(id: $id) { id name posts @include(if: $withPosts) { title } } }';
    const res = processGraphQL(sample, {
      indentSize: 2,
      sortFields: false,
      sortArguments: false,
      sortFragments: false,
      preserveComments: true,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.analysis.maxDepth, 3);
    assert.equal(res.analysis.totalFields, 5);
    assert.equal(res.analysis.aliasCount, 1);
    assert.equal(res.analysis.complexityScore, 12);
    assert.equal(res.analysis.formattedBytes, 151);
    assert.equal(res.analysis.minifiedBytes, 106);
    assert.equal(res.analysis.savingsBytes, 45);
    assert.equal(res.analysis.formattedBytes, utf8ByteLength(res.formatted));
    assert.equal(res.analysis.minifiedBytes, utf8ByteLength(res.minified));
    assert.equal(
      res.minified,
      'query GetUser($id:ID!$withPosts:Boolean=true){u:user(id:$id){id name posts@include(if:$withPosts){title}}}',
    );
    assert.deepEqual(res.variablesStub.variables, { id: '', withPosts: true });
    assert.equal(res.analysis.savingsBytes, res.analysis.formattedBytes - res.analysis.minifiedBytes);
    assert.equal(res.analysis.riskLevel, 'low');
  });

  it('supports shorthand queries, inline fragments, block strings, enums, lists, and input objects', () => {
    const query = `
      {
        search(filter: { status: ACTIVE, tags: ["a", "b"], note: """
          multi
          line
        """ }) {
          __typename
          ... on Article {
            title
          }
        }
      }
    `;
    const res = processGraphQL(query, {
      indentSize: 4,
      sortFields: true,
      sortArguments: true,
      sortFragments: true,
      preserveComments: false,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.formatted.includes('    search('));
    assert.ok(res.formatted.includes('note: """'));
    assert.ok(res.formatted.includes('status: ACTIVE'));
    assert.ok(res.formatted.includes('tags: ["a", "b"]'));
    assert.ok(res.formatted.includes('... on Article {'));

    const reparsedMin = parseGraphQL(res.minified);
    assert.equal(reparsedMin.ok, true);
  });

  it('sorts fields, arguments, and fragments alphabetically when requested', () => {
    const query = `
      fragment Zeta on User { z a }
      query Q($z: Int, $a: String) {
        user(z: $z, a: $a) {
          zeta
          alpha
          ...Zeta
          ...Alpha
        }
      }
      fragment Alpha on User { b }
    `;
    const parsed = parseGraphQL(query);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const formatted = printGraphQL(parsed.document, {
      indentSize: 2,
      sortFields: true,
      sortArguments: true,
      sortFragments: true,
      preserveComments: false,
    });
    assert.ok(formatted.indexOf('$a: String') < formatted.indexOf('$z: Int'));
    assert.ok(formatted.indexOf('a: $a') < formatted.indexOf('z: $z'));
    assert.ok(formatted.indexOf('alpha') < formatted.indexOf('zeta'));
    assert.ok(formatted.indexOf('...Alpha') < formatted.indexOf('...Zeta'));
    assert.ok(formatted.indexOf('fragment Alpha') < formatted.indexOf('fragment Zeta'));
  });

  it('preserves and strips comments accurately', () => {
    const query = `# Top comment\nquery Q {\n  # Field comment\n  id # inline\n}`;
    const parsed = parseGraphQL(query);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.commentCount, 3);

    const kept = printGraphQL(parsed.document, {
      ...DEFAULT_FORMAT_OPTIONS,
      preserveComments: true,
    });
    assert.ok(kept.includes('# Top comment'));
    assert.ok(kept.includes('# Field comment'));
    assert.ok(kept.includes('# inline'));

    const stripped = printGraphQL(parsed.document, {
      ...DEFAULT_FORMAT_OPTIONS,
      preserveComments: false,
    });
    assert.equal(stripped.includes('#'), false);

    const min = minifyGraphQL(parsed.document);
    assert.equal(min.includes('#'), false);
  });

  it('detects circular fragments, unused fragments, unused variables, undeclared variables, and deep queries', () => {
    const res = processGraphQL(GRAPHQL_PRESETS.complexityDemo, DEFAULT_FORMAT_OPTIONS);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.analysis.maxDepth >= 7, `expected depth >= 7, got ${res.analysis.maxDepth}`);
    assert.equal(res.analysis.riskLevel, 'high');
    assert.ok(res.analysis.circularFragments.length >= 1, 'should detect circular fragment');
    assert.deepEqual(res.analysis.unusedFragments, ['UnusedMeta']);
    assert.equal(res.analysis.unusedVariables.length, 1);
    assert.equal(res.analysis.unusedVariables[0].name, 'unusedFlag');
    assert.equal(res.analysis.undeclaredVariables.length, 1);
    assert.equal(res.analysis.undeclaredVariables[0].name, 'missingOrgId');
    assert.ok(res.analysis.warnings.some((w) => w.code === 'circular_fragment'));
    assert.ok(res.analysis.warnings.some((w) => w.code === 'unused_fragment'));
    assert.ok(res.analysis.warnings.some((w) => w.code === 'unused_variable'));
    assert.ok(res.analysis.warnings.some((w) => w.code === 'undeclared_variable'));
    assert.ok(res.analysis.warnings.some((w) => w.code === 'deep_query'));
  });

  it('parses SDL schema into structured types, queries, mutations, enums, interfaces, unions, and deprecation badges', () => {
    const parsed = parseGraphQL(GRAPHQL_PRESETS.blogSchema);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const schema = extractSchemaSummary(parsed.document);
    assert.equal(schema.scalarCount, 1);
    assert.equal(schema.enumCount, 2);
    assert.equal(schema.interfaceCount, 1);
    assert.equal(schema.unionCount, 1);
    assert.equal(schema.inputCount, 1);
    assert.equal(schema.objectCount, 5); // User, Post, Comment, Query, Mutation
    assert.equal(schema.totalTypes, 11);
    assert.equal(schema.queries.length, 4);
    assert.equal(schema.mutations.length, 2);
    assert.equal(schema.deprecatedCount, 2); // PostStatus.ARCHIVED + Post.legacyTag

    const postType = schema.types.find((t) => t.name === 'Post');
    assert.ok(postType);
    const legacyField = postType.fields.find((f) => f.name === 'legacyTag');
    assert.ok(legacyField?.isDeprecated);
    assert.equal(legacyField?.deprecationReason, 'Use tags list field');

    const unionType = schema.types.find((t) => t.name === 'SearchResult');
    assert.deepEqual(unionType?.unionMembers, ['User', 'Post', 'Comment']);
  });

  it('generates variables JSON stub resolving SDL input and enum types in the same document', () => {
    const docText = `
      enum Priority { HIGH LOW }
      input FilterInput { query: String! priority: Priority! tags: [String!] limit: Int = 25 }
      query Search($filter: FilterInput!, $active: Boolean, $page: Int = 2) {
        items(filter: $filter, active: $active, page: $page) { id }
      }
    `;
    const parsed = parseGraphQL(docText);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const stub = generateVariablesStub(parsed.document);
    assert.equal(stub.count, 3);
    assert.deepEqual(stub.variables, {
      filter: { query: '', priority: 'HIGH', tags: [''], limit: 25 },
      active: false,
      page: 2,
    });
  });

  it('supports schema extensions, custom root operation names, and directive definitions', () => {
    const sdl = `
      schema { query: RootQuery }
      directive @auth(role: String = "USER") repeatable on FIELD_DEFINITION | OBJECT
      type RootQuery { ping: String! }
      extend type RootQuery { version: String! @auth(role: "ADMIN") }
    `;
    const parsed = parseGraphQL(sdl);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const schema = extractSchemaSummary(parsed.document);
    assert.equal(schema.queryTypeName, 'RootQuery');
    assert.equal(schema.queries.length, 2);
    assert.equal(schema.directiveCount, 1);

    const min = minifyGraphQL(parsed.document);
    assert.equal(parseGraphQL(min).ok, true);
  });

  it('returns accurate line/column syntax errors and enforces input limits', () => {
    const empty = parseGraphQL('   \n  ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'empty');

    const tooLarge = parseGraphQL('x'.repeat(MAX_INPUT_LENGTH + 1));
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error.code, 'too_large');

    const missingBrace = parseGraphQL('query Q {\n  user {\n    id\n');
    assert.equal(missingBrace.ok, false);
    if (!missingBrace.ok) {
      assert.equal(missingBrace.error.code, 'expected_token');
      assert.equal(missingBrace.error.detail, '}');
      assert.equal(missingBrace.error.line, 4);
    }

    const badChar = parseGraphQL('query Q {\n  user ?\n}');
    assert.equal(badChar.ok, false);
    if (!badChar.ok) {
      assert.equal(badChar.error.code, 'invalid_char');
      assert.equal(badChar.error.line, 2);
      assert.equal(badChar.error.column, 8);
      assert.ok(badChar.error.caretLine.includes('^'));
    }

    const badBlock = parseGraphQL('"""unterminated block');
    assert.equal(badBlock.ok, false);
    if (!badBlock.ok) assert.equal(badBlock.error.code, 'unterminated_block_string');

    const badNumber = parseGraphQL('{ a(x: 01) }');
    assert.equal(badNumber.ok, false);
    if (!badNumber.ok) assert.equal(badNumber.error.code, 'invalid_number');
  });

  it('handles Unicode UTF-8 byte calculation accurately', () => {
    const res = processGraphQL('{ msg: message(text: "Xin chào") }', DEFAULT_FORMAT_OPTIONS);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(utf8ByteLength('Xin chào'), new TextEncoder().encode('Xin chào').length);
    const analysis = analyzeGraphQL(
      res.document,
      '{ msg: message(text: "Xin chào") }',
      res.formatted,
      res.minified,
    );
    assert.equal(analysis.rawBytes, new TextEncoder().encode('{ msg: message(text: "Xin chào") }').length);
  });
});
