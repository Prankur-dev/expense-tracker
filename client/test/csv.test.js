import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsvLine, parseTransactionsCsv } from '../src/csv.js';

describe('CSV Import Parser', () => {
  it('parses quoted cells and escaped quotes accurately', () => {
    const cells = parseCsvLine('2026-12-10,"Coffee, ""Espresso""",expense,Food,4.5');
    assert.deepEqual(cells, [
      '2026-12-10',
      'Coffee, "Espresso"',
      'expense',
      'Food',
      '4.5',
    ]);
  });

  it('parses valid ExpenseFlow CSV rows into transaction payloads', () => {
    const csv = [
      'Date,Title,Type,Category,Amount,Recurring,Notes',
      '2026-12-01,Monthly Salary,income,Salary,3500,Yes,Direct deposit',
      '2026-12-03,"Dinner, Bistro",expense,Food,48.75,No,With friends',
    ].join('\n');

    const rows = parseTransactionsCsv(csv);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], {
      date: '2026-12-01',
      title: 'Monthly Salary',
      type: 'income',
      category: 'Salary',
      amount: 3500,
      isRecurring: true,
      notes: 'Direct deposit',
    });
    assert.equal(rows[1].title, 'Dinner, Bistro');
    assert.equal(rows[1].isRecurring, false);
  });

  it('throws a clear error when required headers are missing', () => {
    assert.throws(
      () => parseTransactionsCsv('Date,Name,Cost\n2026-12-01,Coffee,5'),
      /CSV header must include/
    );
  });
});
