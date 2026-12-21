import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDefaultOutputFilename,
  buildDistributionBars,
  computeSizeDelta,
  countPendingEdits,
  DEFAULT_DEMO_FILENAME,
  detectNonWinAnsiChars,
  filterFields,
  formatFlattenReportText,
  isFieldEdited,
  isFieldFilled,
  isLargePdfFile,
  LARGE_PDF_THRESHOLD_BYTES,
  MAX_FILENAME_LENGTH,
  resolveEffectiveValue,
  SAMPLE_DEMO_FIELDS,
  sanitizeOutputFilename,
  summarizeFields,
  valuesEqual,
  type InspectedFormField,
} from '../src/apps/pdf-form-flattener/formFlatten.ts';

test('worked example: SAMPLE_DEMO_FIELDS matches 10 fields, 8 filled (80%), 2 blank, 1 read-only', () => {
  const summary = summarizeFields(SAMPLE_DEMO_FIELDS);
  assert.equal(summary.total, 10);
  assert.equal(summary.filled, 8);
  assert.equal(summary.blank, 2);
  assert.equal(summary.readOnlyCount, 1);
  assert.equal(summary.signatureCount, 0);
  assert.equal(summary.editableCount, 9);
  assert.ok(Math.abs(summary.filledFraction - 0.8) < 1e-9);

  const map = new Map(summary.byType.map((item) => [item.type, item.count]));
  assert.equal(map.get('text'), 5);
  assert.equal(map.get('checkbox'), 2);
  assert.equal(map.get('dropdown'), 2);
  assert.equal(map.get('radio'), 1);

  const updated = summarizeFields(SAMPLE_DEMO_FIELDS, {
    approver_name: 'Jordan Lee',
    budget_approved: true,
  });
  assert.equal(updated.filled, 10);
  assert.equal(updated.blank, 0);
  assert.equal(updated.filledFraction, 1);
});

test('read-only and signature fields ignore edits in effective value and edit counters', () => {
  const fields: InspectedFormField[] = [
    {
      name: 'form_id',
      type: 'text',
      readOnly: true,
      required: false,
      value: 'INT-2026-042',
      widgetCount: 1,
    },
    {
      name: 'sig_owner',
      type: 'signature',
      readOnly: false,
      required: false,
      value: '',
      widgetCount: 1,
    },
    {
      name: 'title',
      type: 'text',
      readOnly: false,
      required: true,
      value: 'Draft',
      widgetCount: 1,
    },
  ];

  const edits = {
    form_id: 'HACKED',
    sig_owner: 'signed',
    title: 'Final',
  };

  assert.equal(resolveEffectiveValue(fields[0], edits), 'INT-2026-042');
  assert.equal(resolveEffectiveValue(fields[1], edits), '');
  assert.equal(resolveEffectiveValue(fields[2], edits), 'Final');

  assert.equal(isFieldEdited(fields[0], edits), false);
  assert.equal(isFieldEdited(fields[1], edits), false);
  assert.equal(isFieldEdited(fields[2], edits), true);
  assert.equal(countPendingEdits(fields, edits), 1);

  const summary = summarizeFields(fields, edits);
  assert.equal(summary.signatureCount, 1);
  assert.equal(summary.readOnlyCount, 1);
  assert.equal(summary.editableCount, 1);
});

test('isFieldFilled and valuesEqual handle booleans, strings, whitespace, and arrays', () => {
  const cb: InspectedFormField = {
    name: 'agree',
    type: 'checkbox',
    readOnly: false,
    required: false,
    value: false,
    widgetCount: 1,
  };
  assert.equal(isFieldFilled(cb), false);
  assert.equal(isFieldFilled(cb, true), true);

  const multi: InspectedFormField = {
    name: 'tags',
    type: 'optionList',
    readOnly: false,
    required: false,
    multiSelect: true,
    options: ['a', 'b'],
    value: [],
    widgetCount: 1,
  };
  assert.equal(isFieldFilled(multi), false);
  assert.equal(isFieldFilled(multi, ['   ']), false);
  assert.equal(isFieldFilled(multi, ['a']), true);

  assert.equal(valuesEqual(['a', 'b'], ['a', 'b']), true);
  assert.equal(valuesEqual(['a', 'b'], ['b', 'a']), false);
  assert.equal(valuesEqual('a', ['a']), false);
  assert.equal(valuesEqual(true, false), false);
});

test('summarizeFields handles empty field list cleanly', () => {
  const empty = summarizeFields([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.filled, 0);
  assert.equal(empty.blank, 0);
  assert.equal(empty.filledFraction, 0);
  assert.deepEqual(empty.byType, []);
});

test('buildDistributionBars produces contiguous non-negative segments matching totalWidth', () => {
  assert.deepEqual(buildDistributionBars([], 600), []);
  assert.deepEqual(buildDistributionBars(summarizeFields(SAMPLE_DEMO_FIELDS).byType, 0), []);
  assert.deepEqual(buildDistributionBars(summarizeFields(SAMPLE_DEMO_FIELDS).byType, -20), []);

  const summary = summarizeFields(SAMPLE_DEMO_FIELDS);
  const bars = buildDistributionBars(summary.byType, 628, 3);
  assert.equal(bars.length, 4);
  const last = bars[bars.length - 1];
  assert.ok(Math.abs(last.x + last.width - 628) < 1e-6);
  for (const bar of bars) {
    assert.ok(bar.width >= 0);
    assert.ok(bar.x >= 0);
  }
  const single = buildDistributionBars([summary.byType[0]], 400, 4);
  assert.equal(single.length, 1);
  assert.equal(single[0].x, 0);
  assert.equal(single[0].width, 400);
});

test('filterFields filters by text query, field type, and status including live edits', () => {
  const byType = filterFields(SAMPLE_DEMO_FIELDS, '', 'checkbox', 'all');
  assert.equal(byType.length, 2);

  const blankBefore = filterFields(SAMPLE_DEMO_FIELDS, '', 'all', 'blank');
  assert.equal(blankBefore.length, 2);

  const blankAfter = filterFields(SAMPLE_DEMO_FIELDS, '', 'all', 'blank', {
    budget_approved: true,
  });
  assert.equal(blankAfter.length, 1);
  assert.equal(blankAfter[0].name, 'approver_name');

  const readonlyOnly = filterFields(SAMPLE_DEMO_FIELDS, '', 'all', 'readonly');
  assert.equal(readonlyOnly.length, 1);
  assert.equal(readonlyOnly[0].name, 'form_id');

  const byValue = filterFields(SAMPLE_DEMO_FIELDS, 'rivera', 'all', 'all');
  assert.equal(byValue.length, 1);
  assert.equal(byValue[0].name, 'client_contact');

  const byName = filterFields(SAMPLE_DEMO_FIELDS, 'kickoff', 'all', 'all');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].name, 'kickoff_notes');
});

test('buildDefaultOutputFilename and sanitizeOutputFilename enforce safe .pdf names', () => {
  assert.equal(
    buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME),
    'lumi-project-intake-form-flattened.pdf',
  );
  assert.equal(
    buildDefaultOutputFilename('contract-flattened.pdf'),
    'contract-flattened.pdf',
  );
  assert.equal(
    buildDefaultOutputFilename('C:\\Users\\Alice\\tax:2026?.pdf'),
    'tax-2026--flattened.pdf',
  );
  assert.equal(
    buildDefaultOutputFilename(''),
    'document-flattened.pdf',
  );

  assert.equal(
    sanitizeOutputFilename('custom/path/signed<>form', 'fallback.pdf'),
    'signed-form.pdf',
  );
  assert.equal(
    sanitizeOutputFilename('   ...   ', 'intake.pdf'),
    'intake-flattened.pdf',
  );
  assert.equal(
    sanitizeOutputFilename('report.PDF', 'intake.pdf'),
    'report.pdf',
  );

  const veryLong = sanitizeOutputFilename('a'.repeat(300) + '.pdf', 'intake.pdf');
  assert.ok(veryLong.endsWith('.pdf'));
  assert.ok(veryLong.length <= MAX_FILENAME_LENGTH);
});

test('computeSizeDelta reports smaller, larger, same, and handles zero safely', () => {
  const smaller = computeSizeDelta(1000, 800);
  assert.equal(smaller.direction, 'smaller');
  assert.equal(smaller.deltaBytes, -200);
  assert.ok(Math.abs(smaller.deltaFraction + 0.2) < 1e-9);

  const larger = computeSizeDelta(1000, 1250);
  assert.equal(larger.direction, 'larger');
  assert.equal(larger.deltaBytes, 250);
  assert.ok(Math.abs(larger.deltaFraction - 0.25) < 1e-9);

  const same = computeSizeDelta(500, 500);
  assert.equal(same.direction, 'same');
  assert.equal(same.deltaBytes, 0);
  assert.equal(same.deltaFraction, 0);

  const zero = computeSizeDelta(0, 200);
  assert.equal(zero.deltaFraction, 0);
});

test('detectNonWinAnsiChars distinguishes ASCII/Latin-1 from Vietnamese diacritics and emoji', () => {
  assert.equal(detectNonWinAnsiChars('Hello, world! 2026\nLine 2'), false);
  assert.equal(detectNonWinAnsiChars('Café résumé naïve'), false);
  assert.equal(detectNonWinAnsiChars('Nguyễn Văn An'), true);
  assert.equal(detectNonWinAnsiChars('Approved ✅'), true);
});

test('isLargePdfFile matches 20 MB threshold boundary', () => {
  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES - 1), false);
  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES), true);
  assert.equal(isLargePdfFile(Number.NaN), false);
});

test('formatFlattenReportText includes summary, XFA warning, and size delta', () => {
  const text = formatFlattenReportText({
    sourceFilename: DEFAULT_DEMO_FILENAME,
    outputFilename: 'lumi-project-intake-form-flattened.pdf',
    beforeBytes: 10_000,
    afterBytes: 8_500,
    hasXfa: true,
    stripMetadata: true,
    flattenAll: true,
    flattenedFieldCount: 10,
    fields: SAMPLE_DEMO_FIELDS,
    edits: { approver_name: 'Jordan Lee' },
    mode: 'flattened',
  });

  assert.match(text, /Source: lumi-project-intake-form\.pdf/);
  assert.match(text, /Total Fields: 10/);
  assert.match(text, /Filled \/ Blank: 9 \/ 1 \(90%\)/);
  assert.match(text, /Pending Edits: 1/);
  assert.match(text, /XFA form data detected/);
  assert.match(text, /Size: 10000 B -> 8500 B \(-15\.0%\)/);
  assert.match(text, /Flattened Fields: 10/);
});
