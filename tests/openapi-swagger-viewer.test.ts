import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_INPUT_BYTES,
  SAMPLE_OPENAPI_JSON,
  SAMPLE_OPENAPI_SPEC,
  SAMPLE_OPENAPI_YAML,
  buildSchemaTree,
  convertFormat,
  generateSnippet,
  parseOpenApiSpec,
  parseSpecText,
  resolveRef,
  stringifyJson,
  stringifyYaml,
  synthesizeSample,
} from '../src/apps/openapi-swagger-viewer/openapi.ts';

test('built-in TaskFlow API sample matches exact worked example metrics', () => {
  const parsed = parseSpecText(SAMPLE_OPENAPI_YAML);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.format, 'yaml');
  assert.equal(parsed.tabIndentWarning, false);

  const spec = parseOpenApiSpec(parsed.data);
  assert.equal(spec.versionKind, 'openapi-3.1');
  assert.equal(spec.versionRaw, '3.1.0');
  assert.equal(spec.title, 'TaskFlow API');
  assert.equal(spec.apiVersion, '1.4.0');
  assert.equal(spec.primaryServerUrl, 'https://api.taskflow.local/v1');

  assert.equal(spec.stats.endpointCount, 7);
  assert.equal(spec.methodCounts.get, 4);
  assert.equal(spec.methodCounts.post, 1);
  assert.equal(spec.methodCounts.patch, 1);
  assert.equal(spec.methodCounts.delete, 1);
  assert.equal(spec.methodCounts.put, 0);

  assert.equal(spec.stats.tagCount, 3);
  assert.deepEqual(
    spec.tags.map((t) => t.name),
    ['Tasks', 'Projects', 'Users'],
  );
  assert.equal(spec.stats.schemaCount, 7);

  // Lint checks: 1 warning (missing operationId on GET /users/legacy-search) + 1 info (deprecated)
  assert.equal(spec.stats.errorCount, 0);
  assert.equal(spec.stats.warningCount, 1);
  assert.equal(spec.stats.infoCount, 1);
  assert.equal(spec.stats.deprecatedCount, 1);
  assert.equal(spec.stats.healthScore, 91);

  const codes = spec.lint.map((i) => i.code);
  assert.deepEqual(codes, ['missing-operation-id', 'deprecated-endpoint']);
});

test('bidirectional JSON <-> YAML round-trip preserves TaskFlow API spec losslessly', () => {
  const yamlToJson = convertFormat(SAMPLE_OPENAPI_YAML, 'json', { indent: 2 });
  assert.equal(yamlToJson.ok, true);
  if (!yamlToJson.ok) return;
  assert.equal(yamlToJson.sourceFormat, 'yaml');
  assert.equal(yamlToJson.targetFormat, 'json');
  assert.deepEqual(JSON.parse(yamlToJson.output), SAMPLE_OPENAPI_SPEC);

  const jsonToYaml = convertFormat(SAMPLE_OPENAPI_JSON, 'yaml', { indent: 2 });
  assert.equal(jsonToYaml.ok, true);
  if (!jsonToYaml.ok) return;
  assert.equal(jsonToYaml.sourceFormat, 'json');
  assert.equal(jsonToYaml.targetFormat, 'yaml');

  const reparsed = parseSpecText(jsonToYaml.output);
  assert.equal(reparsed.ok, true);
  if (!reparsed.ok) return;
  assert.deepEqual(reparsed.data, SAMPLE_OPENAPI_SPEC);
});

test('YAML parser handles comments, block scalars, flow syntax, quoted keys, and scalars', () => {
  const yaml = `---
# Leading comment
openapi: "3.0.3"
info:
  title: 'Demo API' # inline comment
  version: "1.0"
  description: |-
    Line one
    Line two
  notes: >
    Folded line one
    folded line two
x-flags: [true, false, null, ~, 42, -3.5]
x-meta: { env: "prod", retries: 3, hash: "keep # inside quotes" }
paths:
  "/items/{id}":
    get:
      operationId: getItem
      summary: Fetch one item
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        "200":
          description: OK
...
`;
  const parsed = parseSpecText(yaml);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.openapi, '3.0.3');
  const info = parsed.data.info as Record<string, unknown>;
  assert.equal(info.title, 'Demo API');
  assert.equal(info.version, '1.0');
  assert.equal(info.description, 'Line one\nLine two');
  assert.equal(info.notes, 'Folded line one folded line two\n');
  assert.deepEqual(parsed.data['x-flags'], [true, false, null, null, 42, -3.5]);
  assert.deepEqual(parsed.data['x-meta'], {
    env: 'prod',
    retries: 3,
    hash: 'keep # inside quotes',
  });
});

test('Swagger 2.0 specs normalize host, definitions, body param, and securityDefinitions', () => {
  const swagger2 = JSON.stringify({
    swagger: '2.0',
    info: { title: 'Legacy Pet API', version: '2.1.0' },
    host: 'legacy.taskflow.local',
    basePath: '/api/v2',
    schemes: ['https'],
    securityDefinitions: {
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
    },
    security: [{ apiKeyAuth: [] }],
    paths: {
      '/pets': {
        post: {
          tags: ['Pets'],
          summary: 'Add a pet',
          operationId: 'addPet',
          consumes: ['application/json'],
          produces: ['application/json'],
          parameters: [
            {
              in: 'body',
              name: 'body',
              required: true,
              schema: { $ref: '#/definitions/Pet' },
            },
          ],
          responses: {
            '201': {
              description: 'Created',
              schema: { $ref: '#/definitions/Pet' },
            },
          },
        },
      },
    },
    definitions: {
      Pet: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', example: 'Milo' },
        },
      },
    },
  });

  const parsed = parseSpecText(swagger2);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const spec = parseOpenApiSpec(parsed.data);
  assert.equal(spec.versionKind, 'swagger-2.0');
  assert.equal(spec.primaryServerUrl, 'https://legacy.taskflow.local/api/v2');
  assert.equal(spec.schemas.length, 1);
  assert.equal(spec.schemas[0].usedByCount, 1);
  assert.equal(spec.endpoints[0].requestBody?.contentTypes[0].sampleJson, '{\n  "name": "Milo"\n}');
  assert.equal(spec.stats.healthScore, 100);
});

test('recursive $ref resolver and sample synthesizer handle circular references safely', () => {
  const circularSpec = {
    openapi: '3.1.0',
    info: { title: 'Tree API', version: '1.0.0' },
    paths: {
      '/nodes': {
        get: {
          operationId: 'getTree',
          summary: 'Return root node',
          responses: {
            '200': {
              description: 'Root node',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TreeNode' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        TreeNode: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            parent: { $ref: '#/components/schemas/TreeNode' },
          },
        },
      },
    },
  };

  const nodeSchema = resolveRef(circularSpec, '#/components/schemas/TreeNode');
  assert.ok(nodeSchema && typeof nodeSchema === 'object' && !Array.isArray(nodeSchema));
  const tree = buildSchemaTree(circularSpec, nodeSchema, 'TreeNode', false, new Set(['#/components/schemas/TreeNode']));
  const parentChild = tree.children.find((c) => c.name === 'parent');
  assert.ok(parentChild);
  assert.equal(parentChild.circular, true);

  const sample = synthesizeSample(circularSpec, { $ref: '#/components/schemas/TreeNode' });
  assert.deepEqual(sample, {
    id: '550e8400-e29b-41d4-a716-446655440000',
    parent: {},
  });
});

test('snippet generator outputs valid curl, fetch, and python snippets', () => {
  const spec = parseOpenApiSpec(SAMPLE_OPENAPI_SPEC);
  const createTask = spec.endpoints.find((e) => e.operationId === 'createTask');
  const getTask = spec.endpoints.find((e) => e.operationId === 'getTask');
  assert.ok(createTask && getTask);

  const curl = generateSnippet(createTask, 'curl');
  assert.match(curl, /curl -X POST "https:\/\/api\.taskflow\.local\/v1\/tasks"/);
  assert.match(curl, /Authorization: Bearer YOUR_API_TOKEN/);
  assert.match(curl, /Content-Type: application\/json/);
  assert.match(curl, /Audit response schemas/);

  const fetchCode = generateSnippet(createTask, 'fetch');
  assert.match(fetchCode, /await fetch\('https:\/\/api\.taskflow\.local\/v1\/tasks'/);
  assert.match(fetchCode, /method: 'POST'/);
  assert.match(fetchCode, /'Authorization': 'Bearer YOUR_API_TOKEN'/);
  assert.doesNotMatch(fetchCode, /headers: \{,/);

  const pyCode = generateSnippet(getTask, 'python');
  assert.match(pyCode, /import requests/);
  assert.match(pyCode, /https:\/\/api\.taskflow\.local\/v1\/tasks\/tsk_01j9k8/);
  assert.match(pyCode, /requests\.get\(url, headers=headers\)/);
});

test('linter detects all configured OpenAPI health issues accurately', () => {
  const badSpec = {
    openapi: '3.0.0',
    info: {},
    paths: {
      '/orders/{orderId}': {
        get: {
          deprecated: true,
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/MissingModel' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        OrphanModel: {
          type: 'object',
          properties: {
            id: { type: 'string' },
          },
        },
      },
    },
  };

  const spec = parseOpenApiSpec(badSpec);
  const codes = new Set(spec.lint.map((i) => i.code));
  assert.equal(codes.has('missing-title'), true);
  assert.equal(codes.has('missing-version'), true);
  assert.equal(codes.has('missing-operation-id'), true);
  assert.equal(codes.has('missing-summary'), true);
  assert.equal(codes.has('missing-response-description'), true);
  assert.equal(codes.has('missing-path-param'), true);
  assert.equal(codes.has('unresolved-ref'), true);
  assert.equal(codes.has('unused-schema'), true);
  assert.equal(codes.has('deprecated-endpoint'), true);
  assert.equal(spec.stats.errorCount, 4);
  assert.equal(spec.stats.warningCount, 4);
  assert.equal(spec.stats.infoCount, 1);
  assert.equal(spec.stats.healthScore, 10);
});

test('error handling and formatting options cover empty, invalid, minified, sorted, and oversized inputs', () => {
  const emptyRes = parseSpecText('   \n  ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error.code, 'empty');

  const arrayRoot = parseSpecText('[1, 2, 3]');
  assert.equal(arrayRoot.ok, false);
  if (!arrayRoot.ok) assert.equal(arrayRoot.error.code, 'not-object');

  const badJson = parseSpecText('{ "openapi": "3.1.0", }');
  assert.equal(badJson.ok, false);
  if (!badJson.ok) assert.equal(badJson.error.code, 'parse');

  const oversized = parseSpecText('a'.repeat(MAX_INPUT_BYTES + 10));
  assert.equal(oversized.ok, false);
  if (!oversized.ok) assert.equal(oversized.error.code, 'limit');

  const tabbed = parseSpecText('openapi: "3.1.0"\ninfo:\n\ttitle: Tab API\n\tversion: "1.0"');
  assert.equal(tabbed.ok, true);
  if (tabbed.ok) assert.equal(tabbed.tabIndentWarning, true);

  const sortedYaml = stringifyYaml({ z: 1, a: { d: 2, b: 3 } }, { indent: 4, sortKeys: true });
  assert.equal(sortedYaml, 'a:\n    b: 3\n    d: 2\nz: 1\n');

  const minified = stringifyJson({ b: 2, a: 1 }, { minify: true, sortKeys: true });
  assert.equal(minified, '{"a":1,"b":2}');
});
