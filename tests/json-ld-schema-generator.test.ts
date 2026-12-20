import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildJsonLdObject,
  createDefaultState,
  escapeScriptJson,
  parseJsonLdImport,
  serializeJsonLd,
  validateSchema,
  wrapScriptTag,
} from '../src/apps/json-ld-schema-generator/schema.ts';

describe('JSON-LD schema builder', () => {
  it('builds valid default objects for all 4 schema types', () => {
    for (const type of ['FAQPage', 'Article', 'Product', 'LocalBusiness'] as const) {
      const state = createDefaultState(type);
      const obj = buildJsonLdObject(state);
      assert.equal(obj['@context'], 'https://schema.org');
      assert.ok(obj['@type'] || Array.isArray(obj['@graph']));
      const validation = validateSchema(state);
      assert.equal(validation.errors.length, 0, `Expected 0 errors for default ${type}`);
      assert.ok(validation.score >= 80, `Expected high score for default ${type}, got ${validation.score}`);
    }
  });

  it('escapes </script sequences safely inside JSON-LD script tags', () => {
    const state = createDefaultState('FAQPage');
    state.faq.faqs = [
      {
        question: 'Can input include </script><script>alert(1)</script>?',
        answer: 'Yes, escaping prevents premature script tag termination.',
      },
    ];
    const obj = buildJsonLdObject(state);
    const json = serializeJsonLd(obj, false);
    const escaped = escapeScriptJson(json);
    assert.ok(!escaped.toLowerCase().includes('</script'), 'Escaped JSON must not contain </script');
    const tag = wrapScriptTag(json);
    assert.ok(tag.startsWith('<script type="application/ld+json">'));
    assert.ok(tag.endsWith('</script>'));
    assert.equal(tag.toLowerCase().split('</script').length - 1, 1);

    const validation = validateSchema(state);
    assert.ok(
      validation.warnings.some((w) => w.code === 'contains_script_tag'),
      'Expected contains_script_tag warning',
    );
  });

  it('strips empty optional fields from Product output', () => {
    const state = createDefaultState('Product');
    state.product.sku = '   ';
    state.product.mpn = '';
    state.product.brand = '';
    state.product.ratingValue = '';
    state.product.reviewCount = '';
    state.includeBreadcrumb = false;
    const obj = buildJsonLdObject(state);
    assert.equal(obj['@type'], 'Product');
    assert.equal('sku' in obj, false);
    assert.equal('mpn' in obj, false);
    assert.equal('brand' in obj, false);
    assert.equal('aggregateRating' in obj, false);
  });

  it('emits @graph when breadcrumbs are enabled', () => {
    const state = createDefaultState('Article');
    state.includeBreadcrumb = true;
    const obj = buildJsonLdObject(state);
    assert.ok(Array.isArray(obj['@graph']), 'Expected @graph array with breadcrumbs');
    const graph = obj['@graph'] as Record<string, unknown>[];
    assert.equal(graph.length, 2);
    assert.equal(graph[1]?.['@type'], 'BreadcrumbList');
  });
});

describe('JSON-LD validator', () => {
  it('flags invalid price, currency, rating bounds, and review count on Product', () => {
    const state = createDefaultState('Product');
    state.product.price = 'abc';
    state.product.priceCurrency = 'US';
    state.product.ratingValue = '6.5';
    state.product.reviewCount = '';
    state.product.imageUrl = 'http://insecure.example.com/item.jpg';
    const result = validateSchema(state);
    const errorCodes = result.errors.map((e) => e.code);
    assert.ok(errorCodes.includes('product_price_invalid'));
    assert.ok(errorCodes.includes('product_currency_invalid'));
    assert.ok(errorCodes.includes('rating_out_of_range'));
    assert.ok(errorCodes.includes('review_count_required'));
    assert.ok(result.warnings.some((w) => w.code === 'insecure_http_url'));
    assert.ok(result.score < 50);
  });

  it('flags empty FAQ items and duplicate questions', () => {
    const state = createDefaultState('FAQPage');
    state.faq.faqs = [
      { question: 'What is JSON-LD?', answer: 'Structured data format for search engines.' },
      { question: 'what is json-ld?', answer: '' },
    ];
    const result = validateSchema(state);
    assert.ok(result.errors.some((e) => e.code === 'faq_empty_answer'));
    assert.ok(result.warnings.some((w) => w.code === 'faq_duplicate_question'));
  });

  it('flags missing required fields on LocalBusiness', () => {
    const state = createDefaultState('LocalBusiness');
    state.localBusiness.name = '';
    state.localBusiness.streetAddress = '';
    state.localBusiness.addressCountry = 'USA';
    state.localBusiness.latitude = '120';
    state.localBusiness.longitude = '10';
    const result = validateSchema(state);
    const codes = result.errors.map((e) => e.code);
    assert.ok(codes.includes('business_name_required'));
    assert.ok(codes.includes('business_street_required'));
    assert.ok(result.warnings.some((w) => w.code === 'business_country_iso'));
    assert.ok(codes.includes('geo_lat_invalid'));
  });
});

describe('JSON-LD parser & round-trip', () => {
  it('round-trips serialized <script> tags for all 4 schema types', () => {
    for (const type of ['FAQPage', 'Article', 'Product', 'LocalBusiness'] as const) {
      const original = createDefaultState(type);
      original.includeBreadcrumb = true;
      const obj = buildJsonLdObject(original);
      const tag = wrapScriptTag(serializeJsonLd(obj, true));
      const parsed = parseJsonLdImport(tag);
      if (!parsed.ok) assert.fail(parsed.error);
      assert.equal(parsed.importedType, type);
      assert.equal(parsed.importedBreadcrumb, true);
      assert.equal(parsed.state.type, type);
    }
  });

  it('rejects empty, malformed, missing @type, and unsupported @type inputs', () => {
    const empty = parseJsonLdImport('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const badJson = parseJsonLdImport('{not valid json');
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.error, 'invalid_json');

    const noType = parseJsonLdImport('{"@context":"https://schema.org"}');
    assert.equal(noType.ok, false);
    if (!noType.ok) assert.equal(noType.error, 'missing_type');

    const unsupported = parseJsonLdImport('{"@context":"https://schema.org","@type":"Recipe"}');
    assert.equal(unsupported.ok, false);
    if (!unsupported.ok) assert.equal(unsupported.error, 'unsupported_type');
  });
});
