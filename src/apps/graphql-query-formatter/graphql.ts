export const MAX_INPUT_LENGTH = 200_000;
export const MAX_TOKENS = 50_000;
export const MAX_NESTING_DEPTH = 64;

export type GraphQLErrorCode =
  | 'empty'
  | 'too_large'
  | 'too_many_tokens'
  | 'max_depth'
  | 'unterminated_string'
  | 'unterminated_block_string'
  | 'invalid_char'
  | 'invalid_number'
  | 'invalid_escape'
  | 'expected_token'
  | 'unexpected_token'
  | 'expected_name'
  | 'expected_type'
  | 'expected_value'
  | 'expected_selection';

export type GraphQLErrorInfo = {
  code: GraphQLErrorCode;
  detail?: string;
  line: number;
  column: number;
  offset: number;
  snippet: string;
  caretLine: string;
};

export type TokenKind =
  | 'SOF'
  | 'EOF'
  | 'BANG'
  | 'DOLLAR'
  | 'AMP'
  | 'PAREN_L'
  | 'PAREN_R'
  | 'SPREAD'
  | 'COLON'
  | 'EQUALS'
  | 'AT'
  | 'BRACKET_L'
  | 'BRACKET_R'
  | 'BRACE_L'
  | 'PIPE'
  | 'BRACE_R'
  | 'NAME'
  | 'INT'
  | 'FLOAT'
  | 'STRING'
  | 'BLOCK_STRING';

export type Token = {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
  line: number;
  column: number;
  endLine: number;
};

export type CommentEntry = {
  text: string;
  line: number;
  column: number;
  offset: number;
  afterTokenIndex: number;
  inline: boolean;
};

export type NamedTypeNode = { kind: 'NamedType'; name: string };
export type ListTypeNode = { kind: 'ListType'; type: TypeNode };
export type NonNullTypeNode = { kind: 'NonNullType'; type: NamedTypeNode | ListTypeNode };
export type TypeNode = NamedTypeNode | ListTypeNode | NonNullTypeNode;

export type ValueNode =
  | { kind: 'Variable'; name: string }
  | { kind: 'IntValue'; value: string }
  | { kind: 'FloatValue'; value: string }
  | { kind: 'StringValue'; value: string; block: boolean }
  | { kind: 'BooleanValue'; value: boolean }
  | { kind: 'NullValue' }
  | { kind: 'EnumValue'; value: string }
  | { kind: 'ListValue'; values: ValueNode[] }
  | { kind: 'ObjectValue'; fields: ObjectFieldNode[] };

export type ObjectFieldNode = { kind: 'ObjectField'; name: string; value: ValueNode };

export type ArgumentNode = { kind: 'Argument'; name: string; value: ValueNode };

export type DirectiveNode = {
  kind: 'Directive';
  name: string;
  arguments: ArgumentNode[];
};

export type VariableDefinitionNode = {
  kind: 'VariableDefinition';
  variable: string;
  type: TypeNode;
  defaultValue?: ValueNode;
  directives: DirectiveNode[];
};

export type FieldNode = {
  kind: 'Field';
  alias?: string;
  name: string;
  arguments: ArgumentNode[];
  directives: DirectiveNode[];
  selectionSet?: SelectionSetNode;
  comments: string[];
  inlineComment?: string;
};

export type InlineFragmentNode = {
  kind: 'InlineFragment';
  typeCondition?: string;
  directives: DirectiveNode[];
  selectionSet: SelectionSetNode;
  comments: string[];
  inlineComment?: string;
};

export type FragmentSpreadNode = {
  kind: 'FragmentSpread';
  name: string;
  directives: DirectiveNode[];
  comments: string[];
  inlineComment?: string;
};

export type SelectionNode = FieldNode | InlineFragmentNode | FragmentSpreadNode;

export type SelectionSetNode = {
  kind: 'SelectionSet';
  selections: SelectionNode[];
  trailingComments: string[];
};

export type OperationType = 'query' | 'mutation' | 'subscription';

export type OperationDefinitionNode = {
  kind: 'OperationDefinition';
  operation: OperationType;
  shorthand: boolean;
  name?: string;
  variableDefinitions: VariableDefinitionNode[];
  directives: DirectiveNode[];
  selectionSet: SelectionSetNode;
  comments: string[];
};

export type FragmentDefinitionNode = {
  kind: 'FragmentDefinition';
  name: string;
  typeCondition: string;
  directives: DirectiveNode[];
  selectionSet: SelectionSetNode;
  comments: string[];
};

export type InputValueDefinitionNode = {
  kind: 'InputValueDefinition';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  type: TypeNode;
  defaultValue?: ValueNode;
  directives: DirectiveNode[];
  comments: string[];
};

export type FieldDefinitionNode = {
  kind: 'FieldDefinition';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  arguments: InputValueDefinitionNode[];
  type: TypeNode;
  directives: DirectiveNode[];
  comments: string[];
};

export type EnumValueDefinitionNode = {
  kind: 'EnumValueDefinition';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  directives: DirectiveNode[];
  comments: string[];
};

export type OperationTypeDefinitionNode = {
  kind: 'OperationTypeDefinition';
  operation: OperationType;
  type: string;
};

export type SchemaDefinitionNode = {
  kind: 'SchemaDefinition' | 'SchemaExtension';
  description?: string;
  descriptionBlock?: boolean;
  directives: DirectiveNode[];
  operationTypes: OperationTypeDefinitionNode[];
  comments: string[];
};

export type ScalarTypeDefinitionNode = {
  kind: 'ScalarTypeDefinition' | 'ScalarTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  directives: DirectiveNode[];
  comments: string[];
};

export type ObjectTypeDefinitionNode = {
  kind: 'ObjectTypeDefinition' | 'ObjectTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  interfaces: string[];
  directives: DirectiveNode[];
  fields: FieldDefinitionNode[];
  comments: string[];
  trailingComments: string[];
};

export type InterfaceTypeDefinitionNode = {
  kind: 'InterfaceTypeDefinition' | 'InterfaceTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  interfaces: string[];
  directives: DirectiveNode[];
  fields: FieldDefinitionNode[];
  comments: string[];
  trailingComments: string[];
};

export type UnionTypeDefinitionNode = {
  kind: 'UnionTypeDefinition' | 'UnionTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  directives: DirectiveNode[];
  types: string[];
  comments: string[];
};

export type EnumTypeDefinitionNode = {
  kind: 'EnumTypeDefinition' | 'EnumTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  directives: DirectiveNode[];
  values: EnumValueDefinitionNode[];
  comments: string[];
  trailingComments: string[];
};

export type InputObjectTypeDefinitionNode = {
  kind: 'InputObjectTypeDefinition' | 'InputObjectTypeExtension';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  directives: DirectiveNode[];
  fields: InputValueDefinitionNode[];
  comments: string[];
  trailingComments: string[];
};

export type DirectiveDefinitionNode = {
  kind: 'DirectiveDefinition';
  description?: string;
  descriptionBlock?: boolean;
  name: string;
  arguments: InputValueDefinitionNode[];
  repeatable: boolean;
  locations: string[];
  comments: string[];
};

export type DefinitionNode =
  | OperationDefinitionNode
  | FragmentDefinitionNode
  | SchemaDefinitionNode
  | ScalarTypeDefinitionNode
  | ObjectTypeDefinitionNode
  | InterfaceTypeDefinitionNode
  | UnionTypeDefinitionNode
  | EnumTypeDefinitionNode
  | InputObjectTypeDefinitionNode
  | DirectiveDefinitionNode;

export type DocumentNode = {
  kind: 'Document';
  definitions: DefinitionNode[];
  trailingComments: string[];
};

export type ParseResult =
  | { ok: true; document: DocumentNode; tokenCount: number; commentCount: number }
  | { ok: false; error: GraphQLErrorInfo };

export type FormatOptions = {
  indentSize: 2 | 4;
  sortFields: boolean;
  sortArguments: boolean;
  sortFragments: boolean;
  preserveComments: boolean;
};

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  indentSize: 2,
  sortFields: false,
  sortArguments: false,
  sortFragments: false,
  preserveComments: true,
};

export type WarningCode =
  | 'circular_fragment'
  | 'unused_fragment'
  | 'undefined_fragment'
  | 'unused_variable'
  | 'undeclared_variable'
  | 'deep_query'
  | 'high_alias_count';

export type AnalysisWarning = {
  code: WarningCode;
  subject: string;
  detail?: string;
};

export type OperationSummary = {
  name: string;
  type: OperationType;
  depth: number;
  fieldCount: number;
  aliasCount: number;
  score: number;
};

export type DepthBucket = {
  depth: number;
  fields: number;
};

export type QueryAnalysis = {
  hasExecutable: boolean;
  hasSchema: boolean;
  operationCount: number;
  operations: OperationSummary[];
  maxDepth: number;
  totalFields: number;
  uniqueFieldCount: number;
  aliasCount: number;
  fragmentCount: number;
  unusedFragments: string[];
  undefinedFragments: string[];
  circularFragments: string[][];
  declaredVariables: Array<{ name: string; type: string; hasDefault: boolean; operation: string }>;
  unusedVariables: Array<{ name: string; operation: string }>;
  undeclaredVariables: Array<{ name: string; operation: string }>;
  complexityScore: number;
  riskLevel: 'low' | 'moderate' | 'high';
  rawBytes: number;
  formattedBytes: number;
  minifiedBytes: number;
  savingsBytes: number;
  savingsFraction: number;
  depthBreakdown: DepthBucket[];
  warnings: AnalysisWarning[];
};

export type SchemaArgInfo = {
  name: string;
  type: string;
  defaultValue?: string;
  description?: string;
  isDeprecated: boolean;
  deprecationReason?: string;
};

export type SchemaFieldInfo = {
  name: string;
  description?: string;
  args: SchemaArgInfo[];
  type: string;
  isNonNull: boolean;
  isList: boolean;
  isDeprecated: boolean;
  deprecationReason?: string;
  directives: string[];
};

export type SchemaEnumValueInfo = {
  name: string;
  description?: string;
  isDeprecated: boolean;
  deprecationReason?: string;
  directives: string[];
};

export type SchemaTypeKind = 'object' | 'input' | 'enum' | 'interface' | 'union' | 'scalar';

export type SchemaTypeInfo = {
  kind: SchemaTypeKind;
  name: string;
  description?: string;
  implements: string[];
  fields: SchemaFieldInfo[];
  enumValues: SchemaEnumValueInfo[];
  unionMembers: string[];
  directives: string[];
  isDeprecated: boolean;
  deprecationReason?: string;
  isRootType: boolean;
  isExtension: boolean;
};

export type SchemaSummary = {
  queryTypeName: string;
  mutationTypeName: string;
  subscriptionTypeName: string;
  queries: SchemaFieldInfo[];
  mutations: SchemaFieldInfo[];
  subscriptions: SchemaFieldInfo[];
  types: SchemaTypeInfo[];
  totalTypes: number;
  objectCount: number;
  inputCount: number;
  enumCount: number;
  interfaceCount: number;
  unionCount: number;
  scalarCount: number;
  deprecatedCount: number;
  directiveCount: number;
};

export type VariablesStubResult = {
  variables: Record<string, unknown>;
  json: string;
  count: number;
};

export type PresetId = 'orderQuery' | 'createMutation' | 'blogSchema' | 'complexityDemo';

export type PresetEntry = {
  id: PresetId;
  code: string;
};

export const GRAPHQL_PRESETS: Record<PresetId, string> = {
  orderQuery: `# Fetch an e-commerce order with customer, totals, and line items
query GetOrderDetails($orderId: ID!, $includeItems: Boolean = true, $limit: Int = 10) {
  order(id: $orderId) {
    id
    status
    placedAt
    total {
      ...MoneyFields
    }
    billing: billingAddress {
      ...AddressFields
    }
    items(first: $limit) @include(if: $includeItems) {
      id
      quantity
      unitPrice {
        ...MoneyFields
      }
      ... on DigitalItem {
        downloadUrl
        licenseKey
      }
      ... on PhysicalItem {
        weightKg
        sku
      }
    }
  }
}

fragment MoneyFields on Money {
  amount
  currency
}

fragment AddressFields on Address {
  line1
  city
  postalCode
  country
}`,
  createMutation: `# Create a verified product review mutation
mutation CreateProductReview($input: CreateReviewInput!, $notifyAuthor: Boolean = false) {
  createReview(input: $input) {
    id
    rating
    title
    body
    status
    createdAt
    author {
      id
      displayName
    }
    product {
      id
      sku
      averageRating
    }
  }
  notificationSent: sendReviewConfirmation(notify: $notifyAuthor)
}`,
  blogSchema: `"""ISO-8601 UTC timestamp string"""
scalar DateTime

enum Role {
  READER
  AUTHOR
  ADMIN
}

enum PostStatus {
  DRAFT
  PUBLISHED
  ARCHIVED @deprecated(reason: "Use statusFilter with includeDrafts instead")
}

interface Node {
  id: ID!
}

type User implements Node {
  id: ID!
  username: String!
  email: String!
  role: Role!
  posts(limit: Int = 10, status: PostStatus = PUBLISHED): [Post!]!
  createdAt: DateTime!
}

type Post implements Node {
  id: ID!
  slug: String!
  title: String!
  body: String!
  author: User!
  comments(first: Int = 20): [Comment!]!
  legacyTag: String @deprecated(reason: "Use tags list field")
  tags: [String!]!
  publishedAt: DateTime
}

type Comment implements Node {
  id: ID!
  body: String!
  author: User!
  createdAt: DateTime!
}

union SearchResult = User | Post | Comment

input CreatePostInput {
  title: String!
  body: String!
  tags: [String!] = []
  publishNow: Boolean = false
}

type Query {
  post(slug: String!): Post
  posts(limit: Int = 10, offset: Int = 0): [Post!]!
  search(query: String!): [SearchResult!]!
  viewer: User
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
  deletePost(id: ID!): Boolean!
}`,
  complexityDemo: `# Deeply nested query with unused variable, undeclared variable & circular fragments
query HeavyAuditQuery($unusedFlag: Boolean = true, $limit: Int = 50) {
  primaryOrg: organization(id: $missingOrgId) {
    id
    teams(first: $limit) {
      id
      members {
        id
        role
        projects {
          id
          name
          tasks {
            id
            title
            comments {
              id
              author {
                id
                handle
              }
            }
          }
        }
      }
    }
  }
  backupOrg: organization(id: $missingOrgId) {
    ...FragA
  }
}

fragment FragA on Organization {
  id
  parent {
    ...FragB
  }
}

fragment FragB on Organization {
  name
  child {
    ...FragA
  }
}

fragment UnusedMeta on Organization {
  createdAt
  plan
}`,
};

class GraphQLSyntaxError extends Error {
  readonly code: GraphQLErrorCode;
  readonly offset: number;
  readonly detail?: string;

  constructor(code: GraphQLErrorCode, offset: number, detail?: string) {
    super(code);
    this.code = code;
    this.offset = offset;
    this.detail = detail;
  }
}

function buildErrorInfo(source: string, err: GraphQLSyntaxError): GraphQLErrorInfo {
  const safeOffset = Math.max(0, Math.min(err.offset, source.length));
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < safeOffset; i++) {
    const ch = source.charCodeAt(i);
    if (ch === 10) {
      line++;
      lineStart = i + 1;
    } else if (ch === 13) {
      line++;
      if (source.charCodeAt(i + 1) === 10) i++;
      lineStart = i + 1;
    }
  }
  const column = safeOffset - lineStart + 1;
  let lineEnd = source.length;
  for (let i = lineStart; i < source.length; i++) {
    const ch = source.charCodeAt(i);
    if (ch === 10 || ch === 13) {
      lineEnd = i;
      break;
    }
  }
  const rawLine = source.slice(lineStart, lineEnd);
  const windowStart = column > 60 ? column - 40 : 0;
  const snippet = rawLine.slice(windowStart, windowStart + 80);
  const caretPos = Math.max(0, column - 1 - windowStart);
  const caretLine = ' '.repeat(caretPos) + '^';

  return {
    code: err.code,
    detail: err.detail,
    line,
    column,
    offset: safeOffset,
    snippet,
    caretLine,
  };
}

function isNameStart(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

function isNameContinue(code: number): boolean {
  return isNameStart(code) || (code >= 48 && code <= 57);
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function isHexDigit(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

function dedentBlockString(raw: string): string {
  const lines = raw.split(/\r\n|[\n\r]/);
  let commonIndent: number | null = null;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    let indent = 0;
    while (indent < line.length && (line.charCodeAt(indent) === 32 || line.charCodeAt(indent) === 9)) {
      indent++;
    }
    if (indent < line.length) {
      if (commonIndent === null || indent < commonIndent) {
        commonIndent = indent;
      }
    }
  }
  if (commonIndent !== null && commonIndent > 0) {
    for (let i = 1; i < lines.length; i++) {
      lines[i] = lines[i].slice(commonIndent);
    }
  }
  while (lines.length > 0 && /^[ \t]*$/.test(lines[0])) {
    lines.shift();
  }
  while (lines.length > 0 && /^[ \t]*$/.test(lines[lines.length - 1])) {
    lines.pop();
  }
  return lines.join('\n');
}

function tokenize(source: string): { tokens: Token[]; comments: CommentEntry[] } {
  const tokens: Token[] = [{ kind: 'SOF', value: '<SOF>', start: 0, end: 0, line: 1, column: 1, endLine: 1 }];
  const comments: CommentEntry[] = [];
  const len = source.length;
  let pos = 0;
  let line = 1;
  let lineStart = 0;

  while (pos < len) {
    const code = source.charCodeAt(pos);

    // Ignored tokens: BOM, whitespace, comma
    if (code === 0xfeff || code === 32 || code === 9 || code === 44) {
      pos++;
      continue;
    }
    if (code === 10) {
      pos++;
      line++;
      lineStart = pos;
      continue;
    }
    if (code === 13) {
      pos++;
      if (source.charCodeAt(pos) === 10) pos++;
      line++;
      lineStart = pos;
      continue;
    }

    // Comment
    if (code === 35) {
      const start = pos;
      const col = pos - lineStart + 1;
      const prevToken = tokens[tokens.length - 1];
      const inline = prevToken.kind !== 'SOF' && prevToken.endLine === line;
      pos++;
      while (pos < len) {
        const c = source.charCodeAt(pos);
        if (c === 10 || c === 13) break;
        pos++;
      }
      comments.push({
        text: source.slice(start, pos).trimEnd(),
        line,
        column: col,
        offset: start,
        afterTokenIndex: tokens.length - 1,
        inline,
      });
      continue;
    }

    if (tokens.length > MAX_TOKENS) {
      throw new GraphQLSyntaxError('too_many_tokens', pos);
    }

    const start = pos;
    const col = pos - lineStart + 1;

    // Punctuators
    switch (code) {
      case 33: // !
        pos++;
        tokens.push({ kind: 'BANG', value: '!', start, end: pos, line, column: col, endLine: line });
        continue;
      case 36: // $
        pos++;
        tokens.push({ kind: 'DOLLAR', value: '$', start, end: pos, line, column: col, endLine: line });
        continue;
      case 38: // &
        pos++;
        tokens.push({ kind: 'AMP', value: '&', start, end: pos, line, column: col, endLine: line });
        continue;
      case 40: // (
        pos++;
        tokens.push({ kind: 'PAREN_L', value: '(', start, end: pos, line, column: col, endLine: line });
        continue;
      case 41: // )
        pos++;
        tokens.push({ kind: 'PAREN_R', value: ')', start, end: pos, line, column: col, endLine: line });
        continue;
      case 46: // ...
        if (source.charCodeAt(pos + 1) === 46 && source.charCodeAt(pos + 2) === 46) {
          pos += 3;
          tokens.push({ kind: 'SPREAD', value: '...', start, end: pos, line, column: col, endLine: line });
          continue;
        }
        throw new GraphQLSyntaxError('invalid_char', pos, source[pos]);
      case 58: // :
        pos++;
        tokens.push({ kind: 'COLON', value: ':', start, end: pos, line, column: col, endLine: line });
        continue;
      case 61: // =
        pos++;
        tokens.push({ kind: 'EQUALS', value: '=', start, end: pos, line, column: col, endLine: line });
        continue;
      case 64: // @
        pos++;
        tokens.push({ kind: 'AT', value: '@', start, end: pos, line, column: col, endLine: line });
        continue;
      case 91: // [
        pos++;
        tokens.push({ kind: 'BRACKET_L', value: '[', start, end: pos, line, column: col, endLine: line });
        continue;
      case 93: // ]
        pos++;
        tokens.push({ kind: 'BRACKET_R', value: ']', start, end: pos, line, column: col, endLine: line });
        continue;
      case 123: // {
        pos++;
        tokens.push({ kind: 'BRACE_L', value: '{', start, end: pos, line, column: col, endLine: line });
        continue;
      case 124: // |
        pos++;
        tokens.push({ kind: 'PIPE', value: '|', start, end: pos, line, column: col, endLine: line });
        continue;
      case 125: // }
        pos++;
        tokens.push({ kind: 'BRACE_R', value: '}', start, end: pos, line, column: col, endLine: line });
        continue;
      default:
        break;
    }

    // Strings & Block Strings
    if (code === 34) {
      if (source.charCodeAt(pos + 1) === 34 && source.charCodeAt(pos + 2) === 34) {
        // Block string
        pos += 3;
        let value = '';
        let chunkStart = pos;
        let closed = false;
        while (pos < len) {
          const c = source.charCodeAt(pos);
          if (c === 10) {
            pos++;
            line++;
            lineStart = pos;
            continue;
          }
          if (c === 13) {
            pos++;
            if (source.charCodeAt(pos) === 10) pos++;
            line++;
            lineStart = pos;
            continue;
          }
          if (c === 92 && source.charCodeAt(pos + 1) === 34 && source.charCodeAt(pos + 2) === 34 && source.charCodeAt(pos + 3) === 34) {
            value += source.slice(chunkStart, pos) + '"""';
            pos += 4;
            chunkStart = pos;
            continue;
          }
          if (c === 34 && source.charCodeAt(pos + 1) === 34 && source.charCodeAt(pos + 2) === 34) {
            value += source.slice(chunkStart, pos);
            pos += 3;
            closed = true;
            break;
          }
          pos++;
        }
        if (!closed) {
          throw new GraphQLSyntaxError('unterminated_block_string', start);
        }
        tokens.push({
          kind: 'BLOCK_STRING',
          value: dedentBlockString(value),
          start,
          end: pos,
          line,
          column: col,
          endLine: line,
        });
        continue;
      }

      // Single-line string
      pos++;
      let value = '';
      let chunkStart = pos;
      let closed = false;
      while (pos < len) {
        const c = source.charCodeAt(pos);
        if (c === 10 || c === 13) {
          throw new GraphQLSyntaxError('unterminated_string', pos);
        }
        if (c === 34) {
          value += source.slice(chunkStart, pos);
          pos++;
          closed = true;
          break;
        }
        if (c === 92) {
          value += source.slice(chunkStart, pos);
          pos++;
          const esc = source.charCodeAt(pos);
          if (esc === 34) value += '"';
          else if (esc === 92) value += '\\';
          else if (esc === 47) value += '/';
          else if (esc === 98) value += '\b';
          else if (esc === 102) value += '\f';
          else if (esc === 110) value += '\n';
          else if (esc === 114) value += '\r';
          else if (esc === 116) value += '\t';
          else if (esc === 117) {
            if (source.charCodeAt(pos + 1) === 123) {
              const closeIdx = source.indexOf('}', pos + 2);
              if (closeIdx === -1) throw new GraphQLSyntaxError('invalid_escape', pos - 1);
              const hex = source.slice(pos + 2, closeIdx);
              if (!/^[0-9a-fA-F]+$/.test(hex)) throw new GraphQLSyntaxError('invalid_escape', pos - 1);
              const cp = parseInt(hex, 16);
              if (cp > 0x10ffff) throw new GraphQLSyntaxError('invalid_escape', pos - 1);
              value += String.fromCodePoint(cp);
              pos = closeIdx;
            } else {
              for (let k = 1; k <= 4; k++) {
                if (!isHexDigit(source.charCodeAt(pos + k))) {
                  throw new GraphQLSyntaxError('invalid_escape', pos - 1);
                }
              }
              const cp = parseInt(source.slice(pos + 1, pos + 5), 16);
              value += String.fromCharCode(cp);
              pos += 4;
            }
          } else {
            throw new GraphQLSyntaxError('invalid_escape', pos - 1, source[pos]);
          }
          pos++;
          chunkStart = pos;
          continue;
        }
        pos++;
      }
      if (!closed) {
        throw new GraphQLSyntaxError('unterminated_string', start);
      }
      tokens.push({
        kind: 'STRING',
        value,
        start,
        end: pos,
        line,
        column: col,
        endLine: line,
      });
      continue;
    }

    // Numbers
    if (code === 45 || isDigit(code)) {
      let isFloat = false;
      if (source.charCodeAt(pos) === 45) pos++;
      if (source.charCodeAt(pos) === 48) {
        pos++;
        if (isDigit(source.charCodeAt(pos))) {
          throw new GraphQLSyntaxError('invalid_number', start);
        }
      } else if (isDigit(source.charCodeAt(pos))) {
        while (pos < len && isDigit(source.charCodeAt(pos))) pos++;
      } else {
        throw new GraphQLSyntaxError('invalid_number', start);
      }

      if (source.charCodeAt(pos) === 46) {
        isFloat = true;
        pos++;
        if (!isDigit(source.charCodeAt(pos))) {
          throw new GraphQLSyntaxError('invalid_number', pos);
        }
        while (pos < len && isDigit(source.charCodeAt(pos))) pos++;
      }

      const expChar = source.charCodeAt(pos);
      if (expChar === 69 || expChar === 101) {
        isFloat = true;
        pos++;
        const signChar = source.charCodeAt(pos);
        if (signChar === 43 || signChar === 45) pos++;
        if (!isDigit(source.charCodeAt(pos))) {
          throw new GraphQLSyntaxError('invalid_number', pos);
        }
        while (pos < len && isDigit(source.charCodeAt(pos))) pos++;
      }

      if (pos < len && (source.charCodeAt(pos) === 46 || isNameStart(source.charCodeAt(pos)))) {
        throw new GraphQLSyntaxError('invalid_number', pos);
      }

      tokens.push({
        kind: isFloat ? 'FLOAT' : 'INT',
        value: source.slice(start, pos),
        start,
        end: pos,
        line,
        column: col,
        endLine: line,
      });
      continue;
    }

    // Names
    if (isNameStart(code)) {
      pos++;
      while (pos < len && isNameContinue(source.charCodeAt(pos))) pos++;
      tokens.push({
        kind: 'NAME',
        value: source.slice(start, pos),
        start,
        end: pos,
        line,
        column: col,
        endLine: line,
      });
      continue;
    }

    throw new GraphQLSyntaxError('invalid_char', pos, source[pos]);
  }

  tokens.push({ kind: 'EOF', value: '<EOF>', start: pos, end: pos, line, column: pos - lineStart + 1, endLine: line });
  return { tokens, comments };
}

class Parser {
  private readonly tokens: Token[];
  private readonly comments: CommentEntry[];
  private idx = 1; // skip SOF
  private commentIdx = 0;
  private depth = 0;

  constructor(tokens: Token[], comments: CommentEntry[]) {
    this.tokens = tokens;
    this.comments = comments;
  }

  private get current(): Token {
    return this.tokens[this.idx];
  }

  private advance(): Token {
    const tok = this.tokens[this.idx];
    if (tok.kind !== 'EOF') this.idx++;
    return tok;
  }

  private takeLeadingComments(): string[] {
    const out: string[] = [];
    while (this.commentIdx < this.comments.length) {
      const c = this.comments[this.commentIdx];
      if (c.afterTokenIndex < this.idx) {
        if (!c.inline) {
          out.push(c.text);
        }
        this.commentIdx++;
      } else {
        break;
      }
    }
    return out;
  }

  private takeInlineCommentForToken(tokenIndex: number): string | undefined {
    let found: string | undefined;
    while (this.commentIdx < this.comments.length) {
      const c = this.comments[this.commentIdx];
      if (c.afterTokenIndex === tokenIndex && c.inline) {
        found = c.text;
        this.commentIdx++;
        break;
      }
      if (c.afterTokenIndex < tokenIndex) {
        this.commentIdx++;
      } else {
        break;
      }
    }
    return found;
  }

  private takeTrailingCommentsBefore(limitTokenIndex: number): string[] {
    const out: string[] = [];
    while (this.commentIdx < this.comments.length) {
      const c = this.comments[this.commentIdx];
      if (c.afterTokenIndex < limitTokenIndex) {
        out.push(c.text);
        this.commentIdx++;
      } else {
        break;
      }
    }
    return out;
  }

  private peek(kind: TokenKind): boolean {
    return this.current.kind === kind;
  }

  private peekKeyword(kw: string): boolean {
    return this.current.kind === 'NAME' && this.current.value === kw;
  }

  private expect(kind: TokenKind, expectedLabel: string): Token {
    if (this.current.kind === kind) {
      return this.advance();
    }
    throw new GraphQLSyntaxError('expected_token', this.current.start, expectedLabel);
  }

  private expectKeyword(kw: string): Token {
    if (this.peekKeyword(kw)) {
      return this.advance();
    }
    throw new GraphQLSyntaxError('expected_token', this.current.start, kw);
  }

  private expectOptional(kind: TokenKind): boolean {
    if (this.current.kind === kind) {
      this.advance();
      return true;
    }
    return false;
  }

  private expectOptionalKeyword(kw: string): boolean {
    if (this.peekKeyword(kw)) {
      this.advance();
      return true;
    }
    return false;
  }

  private parseName(): string {
    if (this.current.kind === 'NAME') {
      return this.advance().value;
    }
    throw new GraphQLSyntaxError('expected_name', this.current.start, this.current.value);
  }

  private enterDepth(): void {
    this.depth++;
    if (this.depth > MAX_NESTING_DEPTH) {
      throw new GraphQLSyntaxError('max_depth', this.current.start);
    }
  }

  private exitDepth(): void {
    this.depth--;
  }

  parseDocument(): DocumentNode {
    const definitions: DefinitionNode[] = [];
    while (!this.peek('EOF')) {
      definitions.push(this.parseDefinition());
    }
    const trailingComments = this.takeTrailingCommentsBefore(this.idx);
    return { kind: 'Document', definitions, trailingComments };
  }

  private parseDescription(): { description?: string; descriptionBlock?: boolean } {
    if (this.current.kind === 'STRING') {
      return { description: this.advance().value, descriptionBlock: false };
    }
    if (this.current.kind === 'BLOCK_STRING') {
      return { description: this.advance().value, descriptionBlock: true };
    }
    return {};
  }

  private parseDefinition(): DefinitionNode {
    const comments = this.takeLeadingComments();

    if (this.peek('BRACE_L')) {
      const selectionSet = this.parseSelectionSet();
      return {
        kind: 'OperationDefinition',
        operation: 'query',
        shorthand: true,
        variableDefinitions: [],
        directives: [],
        selectionSet,
        comments,
      };
    }

    if (this.peek('NAME')) {
      const kw = this.current.value;
      if (kw === 'query' || kw === 'mutation' || kw === 'subscription') {
        return this.parseOperationDefinition(comments);
      }
      if (kw === 'fragment') {
        return this.parseFragmentDefinition(comments);
      }
      if (kw === 'schema') {
        return this.parseSchemaDefinition(false, {}, comments);
      }
      if (kw === 'scalar') {
        return this.parseScalarDefinition(false, {}, comments);
      }
      if (kw === 'type') {
        return this.parseObjectTypeDefinition(false, {}, comments);
      }
      if (kw === 'interface') {
        return this.parseInterfaceTypeDefinition(false, {}, comments);
      }
      if (kw === 'union') {
        return this.parseUnionTypeDefinition(false, {}, comments);
      }
      if (kw === 'enum') {
        return this.parseEnumTypeDefinition(false, {}, comments);
      }
      if (kw === 'input') {
        return this.parseInputObjectTypeDefinition(false, {}, comments);
      }
      if (kw === 'directive') {
        return this.parseDirectiveDefinition({}, comments);
      }
      if (kw === 'extend') {
        this.advance();
        return this.parseTypeSystemExtension(comments);
      }
    }

    if (this.peek('STRING') || this.peek('BLOCK_STRING')) {
      const desc = this.parseDescription();
      if (this.peek('NAME')) {
        const kw = this.current.value;
        if (kw === 'schema') return this.parseSchemaDefinition(false, desc, comments);
        if (kw === 'scalar') return this.parseScalarDefinition(false, desc, comments);
        if (kw === 'type') return this.parseObjectTypeDefinition(false, desc, comments);
        if (kw === 'interface') return this.parseInterfaceTypeDefinition(false, desc, comments);
        if (kw === 'union') return this.parseUnionTypeDefinition(false, desc, comments);
        if (kw === 'enum') return this.parseEnumTypeDefinition(false, desc, comments);
        if (kw === 'input') return this.parseInputObjectTypeDefinition(false, desc, comments);
        if (kw === 'directive') return this.parseDirectiveDefinition(desc, comments);
      }
      throw new GraphQLSyntaxError('unexpected_token', this.current.start, this.current.value);
    }

    throw new GraphQLSyntaxError('unexpected_token', this.current.start, this.current.value);
  }

  private parseTypeSystemExtension(comments: string[]): DefinitionNode {
    if (this.peek('NAME')) {
      const kw = this.current.value;
      if (kw === 'schema') return this.parseSchemaDefinition(true, {}, comments);
      if (kw === 'scalar') return this.parseScalarDefinition(true, {}, comments);
      if (kw === 'type') return this.parseObjectTypeDefinition(true, {}, comments);
      if (kw === 'interface') return this.parseInterfaceTypeDefinition(true, {}, comments);
      if (kw === 'union') return this.parseUnionTypeDefinition(true, {}, comments);
      if (kw === 'enum') return this.parseEnumTypeDefinition(true, {}, comments);
      if (kw === 'input') return this.parseInputObjectTypeDefinition(true, {}, comments);
    }
    throw new GraphQLSyntaxError('unexpected_token', this.current.start, this.current.value);
  }

  private parseOperationDefinition(comments: string[]): OperationDefinitionNode {
    const operation = this.advance().value as OperationType;
    const name = this.peek('NAME') ? this.advance().value : undefined;
    const variableDefinitions = this.parseVariableDefinitions();
    const directives = this.parseDirectives();
    const selectionSet = this.parseSelectionSet();
    return {
      kind: 'OperationDefinition',
      operation,
      shorthand: false,
      name,
      variableDefinitions,
      directives,
      selectionSet,
      comments,
    };
  }

  private parseVariableDefinitions(): VariableDefinitionNode[] {
    if (!this.expectOptional('PAREN_L')) return [];
    const defs: VariableDefinitionNode[] = [];
    if (this.peek('PAREN_R')) {
      throw new GraphQLSyntaxError('expected_token', this.current.start, '$variable');
    }
    while (!this.peek('PAREN_R')) {
      this.expect('DOLLAR', '$');
      const variable = this.parseName();
      this.expect('COLON', ':');
      const type = this.parseTypeReference();
      const defaultValue = this.expectOptional('EQUALS') ? this.parseValue(true) : undefined;
      const directives = this.parseDirectives();
      defs.push({ kind: 'VariableDefinition', variable, type, defaultValue, directives });
    }
    this.expect('PAREN_R', ')');
    return defs;
  }

  private parseFragmentDefinition(comments: string[]): FragmentDefinitionNode {
    this.expectKeyword('fragment');
    const name = this.parseName();
    if (name === 'on') {
      throw new GraphQLSyntaxError('unexpected_token', this.current.start, 'on');
    }
    this.expectKeyword('on');
    const typeCondition = this.parseName();
    const directives = this.parseDirectives();
    const selectionSet = this.parseSelectionSet();
    return {
      kind: 'FragmentDefinition',
      name,
      typeCondition,
      directives,
      selectionSet,
      comments,
    };
  }

  private parseSelectionSet(): SelectionSetNode {
    this.enterDepth();
    this.expect('BRACE_L', '{');
    const selections: SelectionNode[] = [];
    if (this.peek('BRACE_R')) {
      throw new GraphQLSyntaxError('expected_selection', this.current.start);
    }
    while (!this.peek('BRACE_R')) {
      if (this.peek('EOF')) {
        throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
      }
      selections.push(this.parseSelection());
    }
    const trailingComments = this.takeTrailingCommentsBefore(this.idx);
    this.expect('BRACE_R', '}');
    this.exitDepth();
    return { kind: 'SelectionSet', selections, trailingComments };
  }

  private parseSelection(): SelectionNode {
    const comments = this.takeLeadingComments();
    if (this.peek('SPREAD')) {
      this.advance();
      if (this.peekKeyword('on') || this.peek('AT') || this.peek('BRACE_L')) {
        let typeCondition: string | undefined;
        if (this.expectOptionalKeyword('on')) {
          typeCondition = this.parseName();
        }
        const directives = this.parseDirectives();
        const selectionSet = this.parseSelectionSet();
        return {
          kind: 'InlineFragment',
          typeCondition,
          directives,
          selectionSet,
          comments,
        };
      }
      const name = this.parseName();
      const directives = this.parseDirectives();
      const inlineComment = this.takeInlineCommentForToken(this.idx - 1);
      return {
        kind: 'FragmentSpread',
        name,
        directives,
        comments,
        inlineComment,
      };
    }

    const nameOrAlias = this.parseName();
    let alias: string | undefined;
    let name: string;
    if (this.expectOptional('COLON')) {
      alias = nameOrAlias;
      name = this.parseName();
    } else {
      name = nameOrAlias;
    }
    const args = this.parseArguments();
    const directives = this.parseDirectives();
    let selectionSet: SelectionSetNode | undefined;
    let inlineComment: string | undefined;
    if (this.peek('BRACE_L')) {
      selectionSet = this.parseSelectionSet();
    } else {
      inlineComment = this.takeInlineCommentForToken(this.idx - 1);
    }
    return {
      kind: 'Field',
      alias,
      name,
      arguments: args,
      directives,
      selectionSet,
      comments,
      inlineComment,
    };
  }

  private parseArguments(): ArgumentNode[] {
    if (!this.expectOptional('PAREN_L')) return [];
    const args: ArgumentNode[] = [];
    if (this.peek('PAREN_R')) {
      throw new GraphQLSyntaxError('expected_name', this.current.start);
    }
    while (!this.peek('PAREN_R')) {
      const name = this.parseName();
      this.expect('COLON', ':');
      const value = this.parseValue(false);
      args.push({ kind: 'Argument', name, value });
    }
    this.expect('PAREN_R', ')');
    return args;
  }

  private parseDirectives(): DirectiveNode[] {
    const directives: DirectiveNode[] = [];
    while (this.expectOptional('AT')) {
      const name = this.parseName();
      const args = this.parseArguments();
      directives.push({ kind: 'Directive', name, arguments: args });
    }
    return directives;
  }

  private parseTypeReference(): TypeNode {
    let type: NamedTypeNode | ListTypeNode;
    if (this.expectOptional('BRACKET_L')) {
      const inner = this.parseTypeReference();
      this.expect('BRACKET_R', ']');
      type = { kind: 'ListType', type: inner };
    } else {
      if (!this.peek('NAME')) {
        throw new GraphQLSyntaxError('expected_type', this.current.start, this.current.value);
      }
      type = { kind: 'NamedType', name: this.advance().value };
    }
    if (this.expectOptional('BANG')) {
      return { kind: 'NonNullType', type };
    }
    return type;
  }

  private parseValue(isConst: boolean): ValueNode {
    const tok = this.current;
    switch (tok.kind) {
      case 'BRACKET_L': {
        this.enterDepth();
        this.advance();
        const values: ValueNode[] = [];
        while (!this.peek('BRACKET_R')) {
          if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, ']');
          values.push(this.parseValue(isConst));
        }
        this.expect('BRACKET_R', ']');
        this.exitDepth();
        return { kind: 'ListValue', values };
      }
      case 'BRACE_L': {
        this.enterDepth();
        this.advance();
        const fields: ObjectFieldNode[] = [];
        while (!this.peek('BRACE_R')) {
          if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
          const name = this.parseName();
          this.expect('COLON', ':');
          const value = this.parseValue(isConst);
          fields.push({ kind: 'ObjectField', name, value });
        }
        this.expect('BRACE_R', '}');
        this.exitDepth();
        return { kind: 'ObjectValue', fields };
      }
      case 'INT':
        this.advance();
        return { kind: 'IntValue', value: tok.value };
      case 'FLOAT':
        this.advance();
        return { kind: 'FloatValue', value: tok.value };
      case 'STRING':
        this.advance();
        return { kind: 'StringValue', value: tok.value, block: false };
      case 'BLOCK_STRING':
        this.advance();
        return { kind: 'StringValue', value: tok.value, block: true };
      case 'NAME':
        this.advance();
        if (tok.value === 'true') return { kind: 'BooleanValue', value: true };
        if (tok.value === 'false') return { kind: 'BooleanValue', value: false };
        if (tok.value === 'null') return { kind: 'NullValue' };
        return { kind: 'EnumValue', value: tok.value };
      case 'DOLLAR':
        if (isConst) {
          throw new GraphQLSyntaxError('expected_value', tok.start, tok.value);
        }
        this.advance();
        return { kind: 'Variable', name: this.parseName() };
      default:
        throw new GraphQLSyntaxError('expected_value', tok.start, tok.value);
    }
  }

  private parseSchemaDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): SchemaDefinitionNode {
    this.expectKeyword('schema');
    const directives = this.parseDirectives();
    const operationTypes: OperationTypeDefinitionNode[] = [];
    if (this.expectOptional('BRACE_L')) {
      while (!this.peek('BRACE_R')) {
        if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
        const op = this.parseName();
        if (op !== 'query' && op !== 'mutation' && op !== 'subscription') {
          throw new GraphQLSyntaxError('unexpected_token', this.current.start, op);
        }
        this.expect('COLON', ':');
        const type = this.parseName();
        operationTypes.push({ kind: 'OperationTypeDefinition', operation: op, type });
      }
      this.expect('BRACE_R', '}');
    } else if (!isExt) {
      throw new GraphQLSyntaxError('expected_token', this.current.start, '{');
    }
    return {
      kind: isExt ? 'SchemaExtension' : 'SchemaDefinition',
      ...desc,
      directives,
      operationTypes,
      comments,
    };
  }

  private parseScalarDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): ScalarTypeDefinitionNode {
    this.expectKeyword('scalar');
    const name = this.parseName();
    const directives = this.parseDirectives();
    return {
      kind: isExt ? 'ScalarTypeExtension' : 'ScalarTypeDefinition',
      ...desc,
      name,
      directives,
      comments,
    };
  }

  private parseImplementsInterfaces(): string[] {
    if (!this.expectOptionalKeyword('implements')) return [];
    this.expectOptional('AMP');
    const interfaces: string[] = [this.parseName()];
    while (this.expectOptional('AMP')) {
      interfaces.push(this.parseName());
    }
    return interfaces;
  }

  private parseFieldDefinitions(): { fields: FieldDefinitionNode[]; trailingComments: string[] } {
    if (!this.expectOptional('BRACE_L')) return { fields: [], trailingComments: [] };
    const fields: FieldDefinitionNode[] = [];
    while (!this.peek('BRACE_R')) {
      if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
      const comments = this.takeLeadingComments();
      const desc = this.parseDescription();
      const name = this.parseName();
      const args = this.parseInputValueList();
      this.expect('COLON', ':');
      const type = this.parseTypeReference();
      const directives = this.parseDirectives();
      fields.push({
        kind: 'FieldDefinition',
        ...desc,
        name,
        arguments: args,
        type,
        directives,
        comments,
      });
    }
    const trailingComments = this.takeTrailingCommentsBefore(this.idx);
    this.expect('BRACE_R', '}');
    return { fields, trailingComments };
  }

  private parseInputValueList(): InputValueDefinitionNode[] {
    if (!this.expectOptional('PAREN_L')) return [];
    const args: InputValueDefinitionNode[] = [];
    while (!this.peek('PAREN_R')) {
      if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, ')');
      const comments = this.takeLeadingComments();
      const desc = this.parseDescription();
      const name = this.parseName();
      this.expect('COLON', ':');
      const type = this.parseTypeReference();
      const defaultValue = this.expectOptional('EQUALS') ? this.parseValue(true) : undefined;
      const directives = this.parseDirectives();
      args.push({
        kind: 'InputValueDefinition',
        ...desc,
        name,
        type,
        defaultValue,
        directives,
        comments,
      });
    }
    this.expect('PAREN_R', ')');
    return args;
  }

  private parseObjectTypeDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): ObjectTypeDefinitionNode {
    this.expectKeyword('type');
    const name = this.parseName();
    const interfaces = this.parseImplementsInterfaces();
    const directives = this.parseDirectives();
    const { fields, trailingComments } = this.parseFieldDefinitions();
    return {
      kind: isExt ? 'ObjectTypeExtension' : 'ObjectTypeDefinition',
      ...desc,
      name,
      interfaces,
      directives,
      fields,
      comments,
      trailingComments,
    };
  }

  private parseInterfaceTypeDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): InterfaceTypeDefinitionNode {
    this.expectKeyword('interface');
    const name = this.parseName();
    const interfaces = this.parseImplementsInterfaces();
    const directives = this.parseDirectives();
    const { fields, trailingComments } = this.parseFieldDefinitions();
    return {
      kind: isExt ? 'InterfaceTypeExtension' : 'InterfaceTypeDefinition',
      ...desc,
      name,
      interfaces,
      directives,
      fields,
      comments,
      trailingComments,
    };
  }

  private parseUnionTypeDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): UnionTypeDefinitionNode {
    this.expectKeyword('union');
    const name = this.parseName();
    const directives = this.parseDirectives();
    const types: string[] = [];
    if (this.expectOptional('EQUALS')) {
      this.expectOptional('PIPE');
      types.push(this.parseName());
      while (this.expectOptional('PIPE')) {
        types.push(this.parseName());
      }
    }
    return {
      kind: isExt ? 'UnionTypeExtension' : 'UnionTypeDefinition',
      ...desc,
      name,
      directives,
      types,
      comments,
    };
  }

  private parseEnumTypeDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): EnumTypeDefinitionNode {
    this.expectKeyword('enum');
    const name = this.parseName();
    const directives = this.parseDirectives();
    const values: EnumValueDefinitionNode[] = [];
    let trailingComments: string[] = [];
    if (this.expectOptional('BRACE_L')) {
      while (!this.peek('BRACE_R')) {
        if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
        const valComments = this.takeLeadingComments();
        const valDesc = this.parseDescription();
        const valName = this.parseName();
        if (valName === 'true' || valName === 'false' || valName === 'null') {
          throw new GraphQLSyntaxError('unexpected_token', this.current.start, valName);
        }
        const valDirectives = this.parseDirectives();
        values.push({
          kind: 'EnumValueDefinition',
          ...valDesc,
          name: valName,
          directives: valDirectives,
          comments: valComments,
        });
      }
      trailingComments = this.takeTrailingCommentsBefore(this.idx);
      this.expect('BRACE_R', '}');
    }
    return {
      kind: isExt ? 'EnumTypeExtension' : 'EnumTypeDefinition',
      ...desc,
      name,
      directives,
      values,
      comments,
      trailingComments,
    };
  }

  private parseInputObjectTypeDefinition(
    isExt: boolean,
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): InputObjectTypeDefinitionNode {
    this.expectKeyword('input');
    const name = this.parseName();
    const directives = this.parseDirectives();
    const fields: InputValueDefinitionNode[] = [];
    let trailingComments: string[] = [];
    if (this.expectOptional('BRACE_L')) {
      while (!this.peek('BRACE_R')) {
        if (this.peek('EOF')) throw new GraphQLSyntaxError('expected_token', this.current.start, '}');
        const fieldComments = this.takeLeadingComments();
        const fieldDesc = this.parseDescription();
        const fieldName = this.parseName();
        this.expect('COLON', ':');
        const type = this.parseTypeReference();
        const defaultValue = this.expectOptional('EQUALS') ? this.parseValue(true) : undefined;
        const fieldDirectives = this.parseDirectives();
        fields.push({
          kind: 'InputValueDefinition',
          ...fieldDesc,
          name: fieldName,
          type,
          defaultValue,
          directives: fieldDirectives,
          comments: fieldComments,
        });
      }
      trailingComments = this.takeTrailingCommentsBefore(this.idx);
      this.expect('BRACE_R', '}');
    }
    return {
      kind: isExt ? 'InputObjectTypeExtension' : 'InputObjectTypeDefinition',
      ...desc,
      name,
      directives,
      fields,
      comments,
      trailingComments,
    };
  }

  private parseDirectiveDefinition(
    desc: { description?: string; descriptionBlock?: boolean },
    comments: string[],
  ): DirectiveDefinitionNode {
    this.expectKeyword('directive');
    this.expect('AT', '@');
    const name = this.parseName();
    const args = this.parseInputValueList();
    const repeatable = this.expectOptionalKeyword('repeatable');
    this.expectKeyword('on');
    this.expectOptional('PIPE');
    const locations: string[] = [this.parseName()];
    while (this.expectOptional('PIPE')) {
      locations.push(this.parseName());
    }
    return {
      kind: 'DirectiveDefinition',
      ...desc,
      name,
      arguments: args,
      repeatable,
      locations,
      comments,
    };
  }
}

export function parseGraphQL(source: string): ParseResult {
  if (!source.trim()) {
    return {
      ok: false,
      error: buildErrorInfo(source, new GraphQLSyntaxError('empty', 0)),
    };
  }
  if (source.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      error: buildErrorInfo(source, new GraphQLSyntaxError('too_large', MAX_INPUT_LENGTH)),
    };
  }
  try {
    const { tokens, comments } = tokenize(source);
    const parser = new Parser(tokens, comments);
    const document = parser.parseDocument();
    return {
      ok: true,
      document,
      tokenCount: tokens.length - 2, // exclude SOF and EOF
      commentCount: comments.length,
    };
  } catch (err) {
    if (err instanceof GraphQLSyntaxError) {
      return { ok: false, error: buildErrorInfo(source, err) };
    }
    return {
      ok: false,
      error: buildErrorInfo(source, new GraphQLSyntaxError('unexpected_token', 0)),
    };
  }
}

export function printType(type: TypeNode): string {
  switch (type.kind) {
    case 'NamedType':
      return type.name;
    case 'ListType':
      return `[${printType(type.type)}]`;
    case 'NonNullType':
      return `${printType(type.type)}!`;
  }
}

function escapeString(value: string): string {
  return JSON.stringify(value);
}

function formatBlockString(value: string, indent: string): string {
  const escaped = value.replace(/"""/g, '\\"""');
  if (!escaped.includes('\n')) {
    return `"""${escaped}"""`;
  }
  const lines = escaped.split('\n').map((line) => (line ? `${indent}${line}` : ''));
  return `"""\n${lines.join('\n')}\n${indent}"""`;
}

function printValue(value: ValueNode, compact: boolean, sortArgs: boolean): string {
  switch (value.kind) {
    case 'Variable':
      return `$${value.name}`;
    case 'IntValue':
    case 'FloatValue':
    case 'EnumValue':
      return value.value;
    case 'BooleanValue':
      return value.value ? 'true' : 'false';
    case 'NullValue':
      return 'null';
    case 'StringValue':
      if (!compact && value.block) {
        return formatBlockString(value.value, '');
      }
      return escapeString(value.value);
    case 'ListValue': {
      const sep = compact ? ' ' : ', ';
      const inner = value.values.map((v) => printValue(v, compact, sortArgs)).join(sep);
      return `[${inner}]`;
    }
    case 'ObjectValue': {
      const fields = sortArgs
        ? [...value.fields].sort((a, b) => a.name.localeCompare(b.name))
        : value.fields;
      const sep = compact ? ' ' : ', ';
      const inner = fields
        .map((f) => `${f.name}${compact ? ':' : ': '}${printValue(f.value, compact, sortArgs)}`)
        .join(sep);
      return compact ? `{${inner}}` : `{ ${inner} }`;
    }
  }
}

function printArguments(args: ArgumentNode[], sortArgs: boolean): string {
  if (args.length === 0) return '';
  const ordered = sortArgs ? [...args].sort((a, b) => a.name.localeCompare(b.name)) : args;
  return `(${ordered.map((a) => `${a.name}: ${printValue(a.value, false, sortArgs)}`).join(', ')})`;
}

function printDirectives(directives: DirectiveNode[], sortArgs: boolean): string {
  if (directives.length === 0) return '';
  return directives
    .map((d) => ` @${d.name}${printArguments(d.arguments, sortArgs)}`)
    .join('');
}

function printInputValueDef(node: InputValueDefinitionNode, sortArgs: boolean): string {
  const def = node.defaultValue ? ` = ${printValue(node.defaultValue, false, sortArgs)}` : '';
  return `${node.name}: ${printType(node.type)}${def}${printDirectives(node.directives, sortArgs)}`;
}

function printDescription(
  description: string | undefined,
  block: boolean | undefined,
  indent: string,
): string[] {
  if (description === undefined) return [];
  if (block || description.includes('\n')) {
    return [indent + formatBlockString(description, indent)];
  }
  return [indent + escapeString(description)];
}

function sortSelections(selections: SelectionNode[]): SelectionNode[] {
  const fields: FieldNode[] = [];
  const spreads: FragmentSpreadNode[] = [];
  const inlines: InlineFragmentNode[] = [];
  for (const s of selections) {
    if (s.kind === 'Field') fields.push(s);
    else if (s.kind === 'FragmentSpread') spreads.push(s);
    else inlines.push(s);
  }
  fields.sort((a, b) => (a.alias ?? a.name).localeCompare(b.alias ?? b.name));
  spreads.sort((a, b) => a.name.localeCompare(b.name));
  inlines.sort((a, b) => (a.typeCondition ?? '').localeCompare(b.typeCondition ?? ''));
  return [...fields, ...spreads, ...inlines];
}

function printSelectionSet(
  set: SelectionSetNode,
  level: number,
  indentUnit: string,
  options: FormatOptions,
): string[] {
  const pad = indentUnit.repeat(level);
  const items = options.sortFields ? sortSelections(set.selections) : set.selections;
  const lines: string[] = [];

  for (const sel of items) {
    if (options.preserveComments && sel.comments.length > 0) {
      for (const c of sel.comments) lines.push(`${pad}${c}`);
    }
    if (sel.kind === 'Field') {
      const alias = sel.alias ? `${sel.alias}: ` : '';
      const header = `${pad}${alias}${sel.name}${printArguments(sel.arguments, options.sortArguments)}${printDirectives(sel.directives, options.sortArguments)}`;
      if (sel.selectionSet) {
        lines.push(`${header} {`);
        lines.push(...printSelectionSet(sel.selectionSet, level + 1, indentUnit, options));
        lines.push(`${pad}}`);
      } else {
        const inline = options.preserveComments && sel.inlineComment ? ` ${sel.inlineComment}` : '';
        lines.push(`${header}${inline}`);
      }
    } else if (sel.kind === 'FragmentSpread') {
      const inline = options.preserveComments && sel.inlineComment ? ` ${sel.inlineComment}` : '';
      lines.push(`${pad}...${sel.name}${printDirectives(sel.directives, options.sortArguments)}${inline}`);
    } else {
      const onClause = sel.typeCondition ? ` on ${sel.typeCondition}` : '';
      lines.push(`${pad}...${onClause}${printDirectives(sel.directives, options.sortArguments)} {`);
      lines.push(...printSelectionSet(sel.selectionSet, level + 1, indentUnit, options));
      lines.push(`${pad}}`);
    }
  }

  if (options.preserveComments && set.trailingComments.length > 0) {
    for (const c of set.trailingComments) lines.push(`${pad}${c}`);
  }

  return lines;
}

export function printGraphQL(document: DocumentNode, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): string {
  const indentUnit = ' '.repeat(options.indentSize);
  const blocks: string[] = [];

  let defs = [...document.definitions];
  if (options.sortFragments) {
    const others = defs.filter((d) => d.kind !== 'FragmentDefinition');
    const frags = defs
      .filter((d): d is FragmentDefinitionNode => d.kind === 'FragmentDefinition')
      .sort((a, b) => a.name.localeCompare(b.name));
    defs = [...others, ...frags];
  }

  for (const def of defs) {
    const lines: string[] = [];
    if (options.preserveComments && def.comments.length > 0) {
      for (const c of def.comments) lines.push(c);
    }

    switch (def.kind) {
      case 'OperationDefinition': {
        if (def.shorthand && def.directives.length === 0 && def.variableDefinitions.length === 0) {
          lines.push('{');
        } else {
          const name = def.name ? ` ${def.name}` : '';
          let vars = '';
          if (def.variableDefinitions.length > 0) {
            const vdefs = options.sortArguments
              ? [...def.variableDefinitions].sort((a, b) => a.variable.localeCompare(b.variable))
              : def.variableDefinitions;
            vars = `(${vdefs
              .map((v) => {
                const dval = v.defaultValue
                  ? ` = ${printValue(v.defaultValue, false, options.sortArguments)}`
                  : '';
                return `$${v.variable}: ${printType(v.type)}${dval}${printDirectives(v.directives, options.sortArguments)}`;
              })
              .join(', ')})`;
          }
          lines.push(`${def.operation}${name}${vars}${printDirectives(def.directives, options.sortArguments)} {`);
        }
        lines.push(...printSelectionSet(def.selectionSet, 1, indentUnit, options));
        lines.push('}');
        break;
      }
      case 'FragmentDefinition': {
        lines.push(`fragment ${def.name} on ${def.typeCondition}${printDirectives(def.directives, options.sortArguments)} {`);
        lines.push(...printSelectionSet(def.selectionSet, 1, indentUnit, options));
        lines.push('}');
        break;
      }
      case 'SchemaDefinition':
      case 'SchemaExtension': {
        const prefix = def.kind === 'SchemaExtension' ? 'extend ' : '';
        if (def.kind === 'SchemaDefinition') {
          lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        }
        if (def.operationTypes.length === 0) {
          lines.push(`${prefix}schema${printDirectives(def.directives, options.sortArguments)}`);
        } else {
          lines.push(`${prefix}schema${printDirectives(def.directives, options.sortArguments)} {`);
          for (const op of def.operationTypes) {
            lines.push(`${indentUnit}${op.operation}: ${op.type}`);
          }
          lines.push('}');
        }
        break;
      }
      case 'ScalarTypeDefinition':
      case 'ScalarTypeExtension': {
        const prefix = def.kind === 'ScalarTypeExtension' ? 'extend ' : '';
        if (def.kind === 'ScalarTypeDefinition') {
          lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        }
        lines.push(`${prefix}scalar ${def.name}${printDirectives(def.directives, options.sortArguments)}`);
        break;
      }
      case 'ObjectTypeDefinition':
      case 'ObjectTypeExtension':
      case 'InterfaceTypeDefinition':
      case 'InterfaceTypeExtension': {
        const isExt = def.kind.endsWith('Extension');
        const kw = def.kind.startsWith('Object') ? 'type' : 'interface';
        const prefix = isExt ? 'extend ' : '';
        if (!isExt) {
          lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        }
        const impl = def.interfaces.length > 0 ? ` implements ${def.interfaces.join(' & ')}` : '';
        const header = `${prefix}${kw} ${def.name}${impl}${printDirectives(def.directives, options.sortArguments)}`;
        if (def.fields.length === 0 && def.trailingComments.length === 0) {
          lines.push(header);
        } else {
          lines.push(`${header} {`);
          const orderedFields = options.sortFields
            ? [...def.fields].sort((a, b) => a.name.localeCompare(b.name))
            : def.fields;
          for (const field of orderedFields) {
            if (options.preserveComments && field.comments.length > 0) {
              for (const c of field.comments) lines.push(`${indentUnit}${c}`);
            }
            lines.push(...printDescription(field.description, field.descriptionBlock, indentUnit));
            const argList = options.sortArguments
              ? [...field.arguments].sort((a, b) => a.name.localeCompare(b.name))
              : field.arguments;
            const argsStr = argList.length > 0
              ? `(${argList.map((a) => printInputValueDef(a, options.sortArguments)).join(', ')})`
              : '';
            lines.push(`${indentUnit}${field.name}${argsStr}: ${printType(field.type)}${printDirectives(field.directives, options.sortArguments)}`);
          }
          if (options.preserveComments) {
            for (const c of def.trailingComments) lines.push(`${indentUnit}${c}`);
          }
          lines.push('}');
        }
        break;
      }
      case 'UnionTypeDefinition':
      case 'UnionTypeExtension': {
        const isExt = def.kind === 'UnionTypeExtension';
        if (!isExt) lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        const prefix = isExt ? 'extend ' : '';
        const members = options.sortFields ? [...def.types].sort((a, b) => a.localeCompare(b)) : def.types;
        const rhs = members.length > 0 ? ` = ${members.join(' | ')}` : '';
        lines.push(`${prefix}union ${def.name}${printDirectives(def.directives, options.sortArguments)}${rhs}`);
        break;
      }
      case 'EnumTypeDefinition':
      case 'EnumTypeExtension': {
        const isExt = def.kind === 'EnumTypeExtension';
        if (!isExt) lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        const prefix = isExt ? 'extend ' : '';
        const header = `${prefix}enum ${def.name}${printDirectives(def.directives, options.sortArguments)}`;
        if (def.values.length === 0 && def.trailingComments.length === 0) {
          lines.push(header);
        } else {
          lines.push(`${header} {`);
          const vals = options.sortFields
            ? [...def.values].sort((a, b) => a.name.localeCompare(b.name))
            : def.values;
          for (const v of vals) {
            if (options.preserveComments && v.comments.length > 0) {
              for (const c of v.comments) lines.push(`${indentUnit}${c}`);
            }
            lines.push(...printDescription(v.description, v.descriptionBlock, indentUnit));
            lines.push(`${indentUnit}${v.name}${printDirectives(v.directives, options.sortArguments)}`);
          }
          if (options.preserveComments) {
            for (const c of def.trailingComments) lines.push(`${indentUnit}${c}`);
          }
          lines.push('}');
        }
        break;
      }
      case 'InputObjectTypeDefinition':
      case 'InputObjectTypeExtension': {
        const isExt = def.kind === 'InputObjectTypeExtension';
        if (!isExt) lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        const prefix = isExt ? 'extend ' : '';
        const header = `${prefix}input ${def.name}${printDirectives(def.directives, options.sortArguments)}`;
        if (def.fields.length === 0 && def.trailingComments.length === 0) {
          lines.push(header);
        } else {
          lines.push(`${header} {`);
          const fields = options.sortFields
            ? [...def.fields].sort((a, b) => a.name.localeCompare(b.name))
            : def.fields;
          for (const f of fields) {
            if (options.preserveComments && f.comments.length > 0) {
              for (const c of f.comments) lines.push(`${indentUnit}${c}`);
            }
            lines.push(...printDescription(f.description, f.descriptionBlock, indentUnit));
            lines.push(`${indentUnit}${printInputValueDef(f, options.sortArguments)}`);
          }
          if (options.preserveComments) {
            for (const c of def.trailingComments) lines.push(`${indentUnit}${c}`);
          }
          lines.push('}');
        }
        break;
      }
      case 'DirectiveDefinition': {
        lines.push(...printDescription(def.description, def.descriptionBlock, ''));
        const args = def.arguments.length > 0
          ? `(${def.arguments.map((a) => printInputValueDef(a, options.sortArguments)).join(', ')})`
          : '';
        const rep = def.repeatable ? ' repeatable' : '';
        lines.push(`directive @${def.name}${args}${rep} on ${def.locations.join(' | ')}`);
        break;
      }
    }

    blocks.push(lines.join('\n'));
  }

  if (options.preserveComments && document.trailingComments.length > 0) {
    blocks.push(document.trailingComments.join('\n'));
  }

  return blocks.join('\n\n');
}

function isWordLike(token: string): boolean {
  if (!token) return false;
  const first = token.charCodeAt(0);
  return isNameStart(first) || isDigit(first) || first === 45;
}

function endsWordLike(token: string): boolean {
  if (!token) return false;
  const last = token.charCodeAt(token.length - 1);
  return isNameContinue(last);
}

function pushToken(parts: string[], tok: string): void {
  if (parts.length > 0) {
    const prev = parts[parts.length - 1];
    if (endsWordLike(prev) && isWordLike(tok)) {
      parts.push(' ');
    }
  }
  parts.push(tok);
}

function minifyValue(value: ValueNode, parts: string[]): void {
  switch (value.kind) {
    case 'Variable':
      pushToken(parts, '$');
      pushToken(parts, value.name);
      return;
    case 'IntValue':
    case 'FloatValue':
    case 'EnumValue':
      pushToken(parts, value.value);
      return;
    case 'BooleanValue':
      pushToken(parts, value.value ? 'true' : 'false');
      return;
    case 'NullValue':
      pushToken(parts, 'null');
      return;
    case 'StringValue':
      pushToken(parts, escapeString(value.value));
      return;
    case 'ListValue':
      pushToken(parts, '[');
      for (const v of value.values) minifyValue(v, parts);
      pushToken(parts, ']');
      return;
    case 'ObjectValue':
      pushToken(parts, '{');
      for (const f of value.fields) {
        pushToken(parts, f.name);
        pushToken(parts, ':');
        minifyValue(f.value, parts);
      }
      pushToken(parts, '}');
      return;
  }
}

function minifyArgs(args: ArgumentNode[], parts: string[]): void {
  if (args.length === 0) return;
  pushToken(parts, '(');
  for (const a of args) {
    pushToken(parts, a.name);
    pushToken(parts, ':');
    minifyValue(a.value, parts);
  }
  pushToken(parts, ')');
}

function minifyDirectives(directives: DirectiveNode[], parts: string[]): void {
  for (const d of directives) {
    pushToken(parts, '@');
    pushToken(parts, d.name);
    minifyArgs(d.arguments, parts);
  }
}

function minifyInputValDef(node: InputValueDefinitionNode, parts: string[]): void {
  pushToken(parts, node.name);
  pushToken(parts, ':');
  pushToken(parts, printType(node.type));
  if (node.defaultValue) {
    pushToken(parts, '=');
    minifyValue(node.defaultValue, parts);
  }
  minifyDirectives(node.directives, parts);
}

function minifySelectionSet(set: SelectionSetNode, parts: string[]): void {
  pushToken(parts, '{');
  for (const sel of set.selections) {
    if (sel.kind === 'Field') {
      if (sel.alias) {
        pushToken(parts, sel.alias);
        pushToken(parts, ':');
      }
      pushToken(parts, sel.name);
      minifyArgs(sel.arguments, parts);
      minifyDirectives(sel.directives, parts);
      if (sel.selectionSet) minifySelectionSet(sel.selectionSet, parts);
    } else if (sel.kind === 'FragmentSpread') {
      pushToken(parts, '...');
      pushToken(parts, sel.name);
      minifyDirectives(sel.directives, parts);
    } else {
      pushToken(parts, '...');
      if (sel.typeCondition) {
        pushToken(parts, 'on');
        pushToken(parts, sel.typeCondition);
      }
      minifyDirectives(sel.directives, parts);
      minifySelectionSet(sel.selectionSet, parts);
    }
  }
  pushToken(parts, '}');
}

export function minifyGraphQL(document: DocumentNode): string {
  const parts: string[] = [];

  for (const def of document.definitions) {
    switch (def.kind) {
      case 'OperationDefinition': {
        if (!def.shorthand || def.variableDefinitions.length > 0 || def.directives.length > 0) {
          pushToken(parts, def.operation);
          if (def.name) pushToken(parts, def.name);
          if (def.variableDefinitions.length > 0) {
            pushToken(parts, '(');
            for (const v of def.variableDefinitions) {
              pushToken(parts, '$');
              pushToken(parts, v.variable);
              pushToken(parts, ':');
              pushToken(parts, printType(v.type));
              if (v.defaultValue) {
                pushToken(parts, '=');
                minifyValue(v.defaultValue, parts);
              }
              minifyDirectives(v.directives, parts);
            }
            pushToken(parts, ')');
          }
          minifyDirectives(def.directives, parts);
        }
        minifySelectionSet(def.selectionSet, parts);
        break;
      }
      case 'FragmentDefinition':
        pushToken(parts, 'fragment');
        pushToken(parts, def.name);
        pushToken(parts, 'on');
        pushToken(parts, def.typeCondition);
        minifyDirectives(def.directives, parts);
        minifySelectionSet(def.selectionSet, parts);
        break;
      case 'SchemaDefinition':
      case 'SchemaExtension':
        if (def.kind === 'SchemaExtension') pushToken(parts, 'extend');
        pushToken(parts, 'schema');
        minifyDirectives(def.directives, parts);
        if (def.operationTypes.length > 0) {
          pushToken(parts, '{');
          for (const op of def.operationTypes) {
            pushToken(parts, op.operation);
            pushToken(parts, ':');
            pushToken(parts, op.type);
          }
          pushToken(parts, '}');
        }
        break;
      case 'ScalarTypeDefinition':
      case 'ScalarTypeExtension':
        if (def.kind === 'ScalarTypeExtension') pushToken(parts, 'extend');
        pushToken(parts, 'scalar');
        pushToken(parts, def.name);
        minifyDirectives(def.directives, parts);
        break;
      case 'ObjectTypeDefinition':
      case 'ObjectTypeExtension':
      case 'InterfaceTypeDefinition':
      case 'InterfaceTypeExtension':
        if (def.kind.endsWith('Extension')) pushToken(parts, 'extend');
        pushToken(parts, def.kind.startsWith('Object') ? 'type' : 'interface');
        pushToken(parts, def.name);
        if (def.interfaces.length > 0) {
          pushToken(parts, 'implements');
          def.interfaces.forEach((iface, i) => {
            if (i > 0) pushToken(parts, '&');
            pushToken(parts, iface);
          });
        }
        minifyDirectives(def.directives, parts);
        if (def.fields.length > 0) {
          pushToken(parts, '{');
          for (const f of def.fields) {
            pushToken(parts, f.name);
            if (f.arguments.length > 0) {
              pushToken(parts, '(');
              for (const a of f.arguments) minifyInputValDef(a, parts);
              pushToken(parts, ')');
            }
            pushToken(parts, ':');
            pushToken(parts, printType(f.type));
            minifyDirectives(f.directives, parts);
          }
          pushToken(parts, '}');
        }
        break;
      case 'UnionTypeDefinition':
      case 'UnionTypeExtension':
        if (def.kind === 'UnionTypeExtension') pushToken(parts, 'extend');
        pushToken(parts, 'union');
        pushToken(parts, def.name);
        minifyDirectives(def.directives, parts);
        if (def.types.length > 0) {
          pushToken(parts, '=');
          def.types.forEach((t, i) => {
            if (i > 0) pushToken(parts, '|');
            pushToken(parts, t);
          });
        }
        break;
      case 'EnumTypeDefinition':
      case 'EnumTypeExtension':
        if (def.kind === 'EnumTypeExtension') pushToken(parts, 'extend');
        pushToken(parts, 'enum');
        pushToken(parts, def.name);
        minifyDirectives(def.directives, parts);
        if (def.values.length > 0) {
          pushToken(parts, '{');
          for (const v of def.values) {
            pushToken(parts, v.name);
            minifyDirectives(v.directives, parts);
          }
          pushToken(parts, '}');
        }
        break;
      case 'InputObjectTypeDefinition':
      case 'InputObjectTypeExtension':
        if (def.kind === 'InputObjectTypeExtension') pushToken(parts, 'extend');
        pushToken(parts, 'input');
        pushToken(parts, def.name);
        minifyDirectives(def.directives, parts);
        if (def.fields.length > 0) {
          pushToken(parts, '{');
          for (const f of def.fields) minifyInputValDef(f, parts);
          pushToken(parts, '}');
        }
        break;
      case 'DirectiveDefinition':
        pushToken(parts, 'directive');
        pushToken(parts, '@');
        pushToken(parts, def.name);
        if (def.arguments.length > 0) {
          pushToken(parts, '(');
          for (const a of def.arguments) minifyInputValDef(a, parts);
          pushToken(parts, ')');
        }
        if (def.repeatable) pushToken(parts, 'repeatable');
        pushToken(parts, 'on');
        def.locations.forEach((loc, i) => {
          if (i > 0) pushToken(parts, '|');
          pushToken(parts, loc);
        });
        break;
    }
  }

  return parts.join('');
}

export function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      i++;
      bytes += 4;
    } else bytes += 3;
  }
  return bytes;
}

function collectVariablesInValue(value: ValueNode, out: Set<string>): void {
  if (value.kind === 'Variable') {
    out.add(value.name);
  } else if (value.kind === 'ListValue') {
    for (const item of value.values) collectVariablesInValue(item, out);
  } else if (value.kind === 'ObjectValue') {
    for (const field of value.fields) collectVariablesInValue(field.value, out);
  }
}

function collectVariablesInDirectives(directives: DirectiveNode[], out: Set<string>): void {
  for (const dir of directives) {
    for (const arg of dir.arguments) collectVariablesInValue(arg.value, out);
  }
}

function collectFragmentSpreads(set: SelectionSetNode, out: Set<string>): void {
  for (const sel of set.selections) {
    if (sel.kind === 'FragmentSpread') {
      out.add(sel.name);
    } else if (sel.kind === 'InlineFragment') {
      collectFragmentSpreads(sel.selectionSet, out);
    } else if (sel.selectionSet) {
      collectFragmentSpreads(sel.selectionSet, out);
    }
  }
}

function countUniqueFields(set: SelectionSetNode): number {
  let total = 0;
  for (const sel of set.selections) {
    if (sel.kind === 'Field') {
      total += 1;
      if (sel.selectionSet) total += countUniqueFields(sel.selectionSet);
    } else if (sel.kind === 'InlineFragment') {
      total += countUniqueFields(sel.selectionSet);
    }
  }
  return total;
}

export function analyzeGraphQL(
  document: DocumentNode,
  rawText: string,
  formattedText: string,
  minifiedText: string,
): QueryAnalysis {
  const operations: OperationDefinitionNode[] = [];
  const fragments = new Map<string, FragmentDefinitionNode>();
  let hasSchema = false;

  for (const def of document.definitions) {
    if (def.kind === 'OperationDefinition') operations.push(def);
    else if (def.kind === 'FragmentDefinition') fragments.set(def.name, def);
    else hasSchema = true;
  }

  // Detect fragment cycles via DFS
  const circularFragments: string[][] = [];
  const cycleKeys = new Set<string>();
  const visiting = new Map<string, number>();
  const visited = new Set<string>();
  const stack: string[] = [];

  const dfsCycle = (name: string): void => {
    if (visited.has(name)) return;
    const frag = fragments.get(name);
    if (!frag) return;
    visiting.set(name, stack.length);
    stack.push(name);

    const spreads = new Set<string>();
    collectFragmentSpreads(frag.selectionSet, spreads);
    for (const target of spreads) {
      if (visiting.has(target)) {
        const startIdx = visiting.get(target)!;
        const cycle = [...stack.slice(startIdx), target];
        const key = [...cycle].sort().join('->');
        if (!cycleKeys.has(key)) {
          cycleKeys.add(key);
          circularFragments.push(cycle);
        }
      } else if (!visited.has(target) && fragments.has(target)) {
        dfsCycle(target);
      }
    }

    stack.pop();
    visiting.delete(name);
    visited.add(name);
  };

  for (const name of fragments.keys()) {
    dfsCycle(name);
  }

  const usedFragments = new Set<string>();
  const undefinedFragmentsSet = new Set<string>();
  const depthCounts = new Map<number, number>();
  const opSummaries: OperationSummary[] = [];

  const declaredVariables: QueryAnalysis['declaredVariables'] = [];
  const unusedVariables: QueryAnalysis['unusedVariables'] = [];
  const undeclaredVariables: QueryAnalysis['undeclaredVariables'] = [];

  let totalFields = 0;
  let uniqueFieldCount = 0;
  let totalAliases = 0;
  let maxDepth = 0;
  let totalScore = 0;

  for (const frag of fragments.values()) {
    uniqueFieldCount += countUniqueFields(frag.selectionSet);
  }

  operations.forEach((op, index) => {
    const opLabel = op.name ?? (op.shorthand ? `anonymous_${index + 1}` : `${op.operation}_${index + 1}`);
    uniqueFieldCount += countUniqueFields(op.selectionSet);

    const declaredSet = new Set<string>();
    for (const v of op.variableDefinitions) {
      declaredSet.add(v.variable);
      declaredVariables.push({
        name: v.variable,
        type: printType(v.type),
        hasDefault: v.defaultValue !== undefined,
        operation: opLabel,
      });
    }

    const usedVars = new Set<string>();
    collectVariablesInDirectives(op.directives, usedVars);

    let opDepth = 0;
    let opFields = 0;
    let opAliases = 0;
    let opScore = 0;

    const walk = (set: SelectionSetNode, currentDepth: number, activeFrags: Set<string>): void => {
      for (const sel of set.selections) {
        if (sel.kind === 'Field') {
          const d = currentDepth + 1;
          opFields++;
          totalFields++;
          if (d > opDepth) opDepth = d;
          depthCounts.set(d, (depthCounts.get(d) ?? 0) + 1);

          let fieldScore = d;
          if (sel.alias) {
            opAliases++;
            totalAliases++;
            fieldScore += 1;
          }
          if (sel.arguments.length > 0) {
            fieldScore += 1;
            for (const arg of sel.arguments) collectVariablesInValue(arg.value, usedVars);
          }
          collectVariablesInDirectives(sel.directives, usedVars);
          opScore += fieldScore;

          if (sel.selectionSet) {
            walk(sel.selectionSet, d, activeFrags);
          }
        } else if (sel.kind === 'InlineFragment') {
          collectVariablesInDirectives(sel.directives, usedVars);
          walk(sel.selectionSet, currentDepth, activeFrags);
        } else {
          collectVariablesInDirectives(sel.directives, usedVars);
          usedFragments.add(sel.name);
          const frag = fragments.get(sel.name);
          if (!frag) {
            undefinedFragmentsSet.add(sel.name);
          } else if (!activeFrags.has(sel.name)) {
            const nextActive = new Set(activeFrags);
            nextActive.add(sel.name);
            walk(frag.selectionSet, currentDepth, nextActive);
          }
        }
      }
    };

    walk(op.selectionSet, 0, new Set());

    if (opDepth > maxDepth) maxDepth = opDepth;
    totalScore += opScore;

    opSummaries.push({
      name: opLabel,
      type: op.operation,
      depth: opDepth,
      fieldCount: opFields,
      aliasCount: opAliases,
      score: opScore,
    });

    for (const v of declaredSet) {
      if (!usedVars.has(v)) unusedVariables.push({ name: v, operation: opLabel });
    }
    for (const v of usedVars) {
      if (!declaredSet.has(v)) undeclaredVariables.push({ name: v, operation: opLabel });
    }
  });

  // Mark fragments reachable from used fragments (already handled in walk via activeFrags)
  const unusedFragments = [...fragments.keys()].filter((name) => !usedFragments.has(name));
  const undefinedFragments = [...undefinedFragmentsSet].sort();

  const warnings: AnalysisWarning[] = [];
  for (const cycle of circularFragments) {
    warnings.push({ code: 'circular_fragment', subject: cycle.join(' → ') });
  }
  for (const name of undefinedFragments) {
    warnings.push({ code: 'undefined_fragment', subject: name });
  }
  for (const name of unusedFragments) {
    warnings.push({ code: 'unused_fragment', subject: name });
  }
  for (const uv of unusedVariables) {
    warnings.push({ code: 'unused_variable', subject: `$${uv.name}`, detail: uv.operation });
  }
  for (const uv of undeclaredVariables) {
    warnings.push({ code: 'undeclared_variable', subject: `$${uv.name}`, detail: uv.operation });
  }
  if (maxDepth >= 5) {
    warnings.push({ code: 'deep_query', subject: String(maxDepth) });
  }
  if (totalAliases >= 5) {
    warnings.push({ code: 'high_alias_count', subject: String(totalAliases) });
  }

  const rawBytes = utf8ByteLength(rawText);
  const formattedBytes = utf8ByteLength(formattedText);
  const minifiedBytes = utf8ByteLength(minifiedText);
  const savingsBytes = Math.max(0, formattedBytes - minifiedBytes);
  const savingsFraction = formattedBytes > 0 ? savingsBytes / formattedBytes : 0;

  const depthBreakdown: DepthBucket[] = [...depthCounts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([depth, fields]) => ({ depth, fields }));

  let riskLevel: QueryAnalysis['riskLevel'] = 'low';
  if (
    maxDepth >= 6 ||
    totalScore >= 60 ||
    circularFragments.length > 0 ||
    undefinedFragments.length > 0 ||
    undeclaredVariables.length > 0
  ) {
    riskLevel = 'high';
  } else if (
    maxDepth >= 4 ||
    totalScore >= 25 ||
    unusedVariables.length > 0 ||
    unusedFragments.length > 0
  ) {
    riskLevel = 'moderate';
  }

  return {
    hasExecutable: operations.length > 0 || fragments.size > 0,
    hasSchema,
    operationCount: operations.length,
    operations: opSummaries,
    maxDepth,
    totalFields,
    uniqueFieldCount,
    aliasCount: totalAliases,
    fragmentCount: fragments.size,
    unusedFragments,
    undefinedFragments,
    circularFragments,
    declaredVariables,
    unusedVariables,
    undeclaredVariables,
    complexityScore: totalScore,
    riskLevel,
    rawBytes,
    formattedBytes,
    minifiedBytes,
    savingsBytes,
    savingsFraction,
    depthBreakdown,
    warnings,
  };
}

function valueNodeToJson(value: ValueNode): unknown {
  switch (value.kind) {
    case 'IntValue':
      return parseInt(value.value, 10);
    case 'FloatValue':
      return parseFloat(value.value);
    case 'StringValue':
      return value.value;
    case 'BooleanValue':
      return value.value;
    case 'NullValue':
      return null;
    case 'EnumValue':
      return value.value;
    case 'ListValue':
      return value.values.map(valueNodeToJson);
    case 'ObjectValue': {
      const obj: Record<string, unknown> = {};
      for (const f of value.fields) obj[f.name] = valueNodeToJson(f.value);
      return obj;
    }
    case 'Variable':
      return null;
  }
}

function stubValueForType(
  type: TypeNode,
  inputMap: Map<string, InputObjectTypeDefinitionNode>,
  enumMap: Map<string, EnumTypeDefinitionNode>,
  visited: Set<string>,
): unknown {
  if (type.kind === 'NonNullType') {
    return stubValueForType(type.type, inputMap, enumMap, visited);
  }
  if (type.kind === 'ListType') {
    return [stubValueForType(type.type, inputMap, enumMap, visited)];
  }
  const name = type.name;
  switch (name) {
    case 'String':
    case 'ID':
    case 'Date':
    case 'DateTime':
    case 'UUID':
    case 'Email':
    case 'URL':
      return '';
    case 'Int':
    case 'Float':
      return 0;
    case 'Boolean':
      return false;
    case 'JSON':
      return {};
    default: {
      const enumDef = enumMap.get(name);
      if (enumDef && enumDef.values.length > 0) {
        return enumDef.values[0].name;
      }
      const inputDef = inputMap.get(name);
      if (inputDef && !visited.has(name)) {
        const nextVisited = new Set(visited);
        nextVisited.add(name);
        const obj: Record<string, unknown> = {};
        for (const field of inputDef.fields) {
          obj[field.name] = field.defaultValue
            ? valueNodeToJson(field.defaultValue)
            : stubValueForType(field.type, inputMap, enumMap, nextVisited);
        }
        return obj;
      }
      return {};
    }
  }
}

export function generateVariablesStub(document: DocumentNode): VariablesStubResult {
  const inputMap = new Map<string, InputObjectTypeDefinitionNode>();
  const enumMap = new Map<string, EnumTypeDefinitionNode>();

  for (const def of document.definitions) {
    if (def.kind === 'InputObjectTypeDefinition') inputMap.set(def.name, def);
    else if (def.kind === 'EnumTypeDefinition') enumMap.set(def.name, def);
  }

  const variables: Record<string, unknown> = {};
  let count = 0;

  for (const def of document.definitions) {
    if (def.kind !== 'OperationDefinition') continue;
    for (const v of def.variableDefinitions) {
      if (Object.prototype.hasOwnProperty.call(variables, v.variable)) continue;
      variables[v.variable] = v.defaultValue
        ? valueNodeToJson(v.defaultValue)
        : stubValueForType(v.type, inputMap, enumMap, new Set());
      count++;
    }
  }

  return {
    variables,
    json: JSON.stringify(variables, null, 2),
    count,
  };
}

function getDeprecation(directives: DirectiveNode[]): { isDeprecated: boolean; deprecationReason?: string } {
  const dep = directives.find((d) => d.name === 'deprecated');
  if (!dep) return { isDeprecated: false };
  const reasonArg = dep.arguments.find((a) => a.name === 'reason');
  if (reasonArg && reasonArg.value.kind === 'StringValue') {
    return { isDeprecated: true, deprecationReason: reasonArg.value.value };
  }
  return { isDeprecated: true };
}

function hasListType(type: TypeNode): boolean {
  if (type.kind === 'ListType') return true;
  if (type.kind === 'NonNullType') return hasListType(type.type);
  return false;
}

function formatDirectiveBadge(d: DirectiveNode): string {
  return `@${d.name}${printArguments(d.arguments, false)}`;
}

function toSchemaField(f: FieldDefinitionNode): SchemaFieldInfo {
  const dep = getDeprecation(f.directives);
  return {
    name: f.name,
    description: f.description,
    args: f.arguments.map((a) => {
      const aDep = getDeprecation(a.directives);
      return {
        name: a.name,
        type: printType(a.type),
        defaultValue: a.defaultValue ? printValue(a.defaultValue, false, false) : undefined,
        description: a.description,
        ...aDep,
      };
    }),
    type: printType(f.type),
    isNonNull: f.type.kind === 'NonNullType',
    isList: hasListType(f.type),
    directives: f.directives.map(formatDirectiveBadge),
    ...dep,
  };
}

export function extractSchemaSummary(document: DocumentNode): SchemaSummary {
  let queryTypeName = 'Query';
  let mutationTypeName = 'Mutation';
  let subscriptionTypeName = 'Subscription';
  let directiveCount = 0;

  for (const def of document.definitions) {
    if (def.kind === 'DirectiveDefinition') {
      directiveCount++;
    } else if (def.kind === 'SchemaDefinition' || def.kind === 'SchemaExtension') {
      for (const op of def.operationTypes) {
        if (op.operation === 'query') queryTypeName = op.type;
        else if (op.operation === 'mutation') mutationTypeName = op.type;
        else if (op.operation === 'subscription') subscriptionTypeName = op.type;
      }
    }
  }

  const rootNames = new Set([queryTypeName, mutationTypeName, subscriptionTypeName]);
  const types: SchemaTypeInfo[] = [];

  for (const def of document.definitions) {
    switch (def.kind) {
      case 'ObjectTypeDefinition':
      case 'ObjectTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'object',
          name: def.name,
          description: def.description,
          implements: def.interfaces,
          fields: def.fields.map(toSchemaField),
          enumValues: [],
          unionMembers: [],
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: rootNames.has(def.name),
          isExtension: def.kind === 'ObjectTypeExtension',
          ...dep,
        });
        break;
      }
      case 'InterfaceTypeDefinition':
      case 'InterfaceTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'interface',
          name: def.name,
          description: def.description,
          implements: def.interfaces,
          fields: def.fields.map(toSchemaField),
          enumValues: [],
          unionMembers: [],
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: false,
          isExtension: def.kind === 'InterfaceTypeExtension',
          ...dep,
        });
        break;
      }
      case 'InputObjectTypeDefinition':
      case 'InputObjectTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'input',
          name: def.name,
          description: def.description,
          implements: [],
          fields: def.fields.map((f) => {
            const fDep = getDeprecation(f.directives);
            return {
              name: f.name,
              description: f.description,
              args: [],
              type: printType(f.type),
              isNonNull: f.type.kind === 'NonNullType',
              isList: hasListType(f.type),
              directives: f.directives.map(formatDirectiveBadge),
              ...fDep,
            };
          }),
          enumValues: [],
          unionMembers: [],
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: false,
          isExtension: def.kind === 'InputObjectTypeExtension',
          ...dep,
        });
        break;
      }
      case 'EnumTypeDefinition':
      case 'EnumTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'enum',
          name: def.name,
          description: def.description,
          implements: [],
          fields: [],
          enumValues: def.values.map((v) => {
            const vDep = getDeprecation(v.directives);
            return {
              name: v.name,
              description: v.description,
              directives: v.directives.map(formatDirectiveBadge),
              ...vDep,
            };
          }),
          unionMembers: [],
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: false,
          isExtension: def.kind === 'EnumTypeExtension',
          ...dep,
        });
        break;
      }
      case 'UnionTypeDefinition':
      case 'UnionTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'union',
          name: def.name,
          description: def.description,
          implements: [],
          fields: [],
          enumValues: [],
          unionMembers: def.types,
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: false,
          isExtension: def.kind === 'UnionTypeExtension',
          ...dep,
        });
        break;
      }
      case 'ScalarTypeDefinition':
      case 'ScalarTypeExtension': {
        const dep = getDeprecation(def.directives);
        types.push({
          kind: 'scalar',
          name: def.name,
          description: def.description,
          implements: [],
          fields: [],
          enumValues: [],
          unionMembers: [],
          directives: def.directives.map(formatDirectiveBadge),
          isRootType: false,
          isExtension: def.kind === 'ScalarTypeExtension',
          ...dep,
        });
        break;
      }
      default:
        break;
    }
  }

  const queries = types
    .filter((t) => t.kind === 'object' && t.name === queryTypeName)
    .flatMap((t) => t.fields);
  const mutations = types
    .filter((t) => t.kind === 'object' && t.name === mutationTypeName)
    .flatMap((t) => t.fields);
  const subscriptions = types
    .filter((t) => t.kind === 'object' && t.name === subscriptionTypeName)
    .flatMap((t) => t.fields);

  let objectCount = 0;
  let inputCount = 0;
  let enumCount = 0;
  let interfaceCount = 0;
  let unionCount = 0;
  let scalarCount = 0;
  let deprecatedCount = 0;

  for (const t of types) {
    if (t.kind === 'object') objectCount++;
    else if (t.kind === 'input') inputCount++;
    else if (t.kind === 'enum') enumCount++;
    else if (t.kind === 'interface') interfaceCount++;
    else if (t.kind === 'union') unionCount++;
    else if (t.kind === 'scalar') scalarCount++;
    if (t.isDeprecated) deprecatedCount++;
    for (const f of t.fields) {
      if (f.isDeprecated) deprecatedCount++;
      for (const a of f.args) {
        if (a.isDeprecated) deprecatedCount++;
      }
    }
    for (const v of t.enumValues) {
      if (v.isDeprecated) deprecatedCount++;
    }
  }

  return {
    queryTypeName,
    mutationTypeName,
    subscriptionTypeName,
    queries,
    mutations,
    subscriptions,
    types,
    totalTypes: types.length,
    objectCount,
    inputCount,
    enumCount,
    interfaceCount,
    unionCount,
    scalarCount,
    deprecatedCount,
    directiveCount,
  };
}

export function processGraphQL(
  source: string,
  options: FormatOptions = DEFAULT_FORMAT_OPTIONS,
):
  | {
      ok: true;
      document: DocumentNode;
      formatted: string;
      minified: string;
      analysis: QueryAnalysis;
      variablesStub: VariablesStubResult;
      schema: SchemaSummary;
      tokenCount: number;
      commentCount: number;
    }
  | { ok: false; error: GraphQLErrorInfo } {
  const parsed = parseGraphQL(source);
  if (!parsed.ok) return parsed;
  const formatted = printGraphQL(parsed.document, options);
  const minified = minifyGraphQL(parsed.document);
  const analysis = analyzeGraphQL(parsed.document, source, formatted, minified);
  const variablesStub = generateVariablesStub(parsed.document);
  const schema = extractSchemaSummary(parsed.document);
  return {
    ok: true,
    document: parsed.document,
    formatted,
    minified,
    analysis,
    variablesStub,
    schema,
    tokenCount: parsed.tokenCount,
    commentCount: parsed.commentCount,
  };
}
