import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthGrid,
  buildPdfFilename,
  buildYearGrids,
  getIsoWeekNumber,
  getPaperDimensions,
  toWinAnsiSafe,
} from '../src/apps/printable-calendar-generator/calendar.ts';

describe('printable-calendar-generator logic', () => {
  it('builds the worked example: December 2026 starting Monday', () => {
    const grid = buildMonthGrid(2026, 12, 1);
    assert.ok(grid);
    assert.equal(grid.year, 2026);
    assert.equal(grid.month, 12);
    assert.equal(grid.daysInMonth, 31);
    assert.equal(grid.weeks.length, 5);
    assert.deepEqual(
      grid.weeks.map((w) => w.isoWeek),
      [49, 50, 51, 52, 53],
    );
    assert.equal(grid.weeks[0].cells[0].day, null);
    assert.equal(grid.weeks[0].cells[1].day, 1);
    assert.equal(grid.weeks[4].cells[3].day, 31);
    assert.equal(grid.weeks[4].cells[4].day, null);
    // Weekend columns are Saturday (index 5) and Sunday (index 6)
    assert.equal(grid.weeks[0].cells[4].isWeekend, false);
    assert.equal(grid.weeks[0].cells[5].isWeekend, true);
    assert.equal(grid.weeks[0].cells[6].isWeekend, true);
  });

  it('handles leap years and non-leap years accurately', () => {
    const feb2024 = buildMonthGrid(2024, 2, 1);
    const feb2026 = buildMonthGrid(2026, 2, 1);
    const feb2000 = buildMonthGrid(2000, 2, 1);
    const feb2100 = buildMonthGrid(2100, 2, 1);

    assert.equal(feb2024?.daysInMonth, 29);
    assert.equal(feb2026?.daysInMonth, 28);
    assert.equal(feb2000?.daysInMonth, 29);
    assert.equal(feb2100?.daysInMonth, 28);
  });

  it('supports Sunday vs Monday week start and 6-row months', () => {
    const decSun = buildMonthGrid(2026, 12, 0);
    assert.ok(decSun);
    assert.equal(decSun.weeks.length, 5);
    assert.equal(decSun.weeks[0].cells[0].day, null);
    assert.equal(decSun.weeks[0].cells[1].day, null);
    assert.equal(decSun.weeks[0].cells[2].day, 1);
    assert.equal(decSun.weeks[0].cells[0].isWeekend, true);
    assert.equal(decSun.weeks[0].cells[1].isWeekend, false);
    assert.equal(decSun.weeks[0].cells[6].isWeekend, true);

    // August 2026 starts on Saturday: 5 leading blanks on Monday-start => 6 rows
    const augMon = buildMonthGrid(2026, 8, 1);
    assert.ok(augMon);
    assert.equal(augMon.weeks.length, 6);
    assert.equal(augMon.weeks[0].cells[5].day, 1);
    assert.equal(augMon.weeks[5].cells[0].day, 31);
  });

  it('labels Sunday-start rows with the ISO week of their Thursday, not the week before', () => {
    // December 2026 starts on a Tuesday: both week starts number the same five weeks, 49 to 53.
    assert.deepEqual(
      buildMonthGrid(2026, 12, 0)?.weeks.map((w) => w.isoWeek),
      [49, 50, 51, 52, 53],
    );
    assert.deepEqual(
      buildMonthGrid(2026, 12, 1)?.weeks.map((w) => w.isoWeek),
      [49, 50, 51, 52, 53],
    );
    // January 2026 starts on a Thursday. Week 1 runs from Mon 29 Dec 2025 to Sun 4 Jan 2026.
    assert.deepEqual(
      buildMonthGrid(2026, 1, 0)?.weeks.map((w) => w.isoWeek),
      [1, 2, 3, 4, 5],
    );
  });

  it('never repeats an ISO week number inside one month, for either week start', () => {
    for (let year = 2020; year <= 2030; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const weekStart of [0, 1] as const) {
          const grid = buildMonthGrid(year, month, weekStart);
          assert.ok(grid, `${year}-${month} weekStart ${weekStart}`);
          const weeks = grid.weeks.map((w) => w.isoWeek);
          assert.equal(new Set(weeks).size, weeks.length, `${year}-${month} weekStart ${weekStart}`);
        }
      }
    }
  });

  it('computes exact UTC ISO-8601 week numbers across year boundaries', () => {
    assert.equal(getIsoWeekNumber(2026, 1, 1), 1);
    assert.equal(getIsoWeekNumber(2026, 12, 31), 53);
    assert.equal(getIsoWeekNumber(2025, 12, 29), 1);
    assert.equal(getIsoWeekNumber(2021, 1, 1), 53);
    assert.equal(getIsoWeekNumber(2024, 2, 29), 9);
  });

  it('builds full 12-month year grids and rejects invalid bounds', () => {
    const year2026 = buildYearGrids(2026, 1);
    assert.ok(year2026);
    assert.equal(year2026.length, 12);
    assert.equal(
      year2026.reduce((sum, m) => sum + m.daysInMonth, 0),
      365,
    );

    const year2024 = buildYearGrids(2024, 0);
    assert.ok(year2024);
    assert.equal(
      year2024.reduce((sum, m) => sum + m.daysInMonth, 0),
      366,
    );

    assert.equal(buildYearGrids(1969, 1), null);
    assert.equal(buildYearGrids(2101, 1), null);
    assert.equal(buildMonthGrid(1969, 1, 1), null);
    assert.equal(buildMonthGrid(2101, 12, 1), null);
    assert.equal(buildMonthGrid(2026, 0, 1), null);
    assert.equal(buildMonthGrid(2026, 13, 1), null);
    assert.equal(buildMonthGrid(2026.5, 5, 1), null);
    assert.equal(buildMonthGrid(Number.NaN, 5, 1), null);

    // Boundary years 1970 and 2100 remain valid
    assert.ok(buildMonthGrid(1970, 1, 1));
    assert.ok(buildMonthGrid(2100, 12, 0));
  });

  it('folds Vietnamese diacritics and non-WinAnsi Unicode cleanly', () => {
    assert.equal(
      toWinAnsiSafe('Lịch công tác — Đặng Văn A (Tháng 12)'),
      'Lich cong tac - Dang Van A (Thang 12)',
    );
    assert.equal(toWinAnsiSafe('‘Plan’ “2026” 東京… 📅'), '\'Plan\' "2026" ...');
    assert.equal(toWinAnsiSafe('Đường đi mới 2026'), 'Duong di moi 2026');
  });

  it('transliterates letters with no accent to decompose, such as œ, ł and ı', () => {
    assert.equal(toWinAnsiSafe('Cœur Œuvre'), 'Coeur OEuvre');
    assert.equal(toWinAnsiSafe('Łódź Kısa'), 'Lodz Kisa');
  });

  it('computes paper dimensions in points and output PDF filenames', () => {
    assert.deepEqual(getPaperDimensions('A4', 'portrait'), [595.28, 841.89]);
    assert.deepEqual(getPaperDimensions('A4', 'landscape'), [841.89, 595.28]);
    assert.deepEqual(getPaperDimensions('Letter', 'portrait'), [612, 792]);
    assert.deepEqual(getPaperDimensions('Letter', 'landscape'), [792, 612]);

    assert.equal(buildPdfFilename('monthly', 2026, 3), 'calendar-2026-03.pdf');
    assert.equal(buildPdfFilename('monthly', 2026, 12), 'calendar-2026-12.pdf');
    assert.equal(buildPdfFilename('yearly', 2026, 12), 'calendar-2026.pdf');
  });
});
