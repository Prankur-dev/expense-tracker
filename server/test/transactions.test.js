import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

describe('Transactions API', () => {
  let db;
  let server;
  let baseUrl;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('creates, lists, summarizes, and deletes transactions', async () => {
    // 1. Add an income item
    const incomeRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Monthly Salary',
        amount: 3000,
        type: 'income',
        category: 'Salary',
        date: '2026-12-01',
      }),
    });
    assert.equal(incomeRes.status, 201);
    const income = await incomeRes.json();
    assert.equal(income.title, 'Monthly Salary');

    // 2. Add an expense item
    const expenseRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Groceries',
        amount: 120.5,
        type: 'expense',
        category: 'Food',
        date: '2026-12-05',
      }),
    });
    assert.equal(expenseRes.status, 201);
    const expense = await expenseRes.json();

    // 3. Check summary totals
    const summaryRes = await fetch(`${baseUrl}/api/summary`);
    assert.equal(summaryRes.status, 200);
    const summary = await summaryRes.json();
    assert.equal(summary.totalIncome, 3000);
    assert.equal(summary.totalExpense, 120.5);
    assert.equal(summary.balance, 2879.5);
    assert.deepEqual(summary.byCategory, [{ category: 'Food', total: 120.5 }]);

    // 4. Delete the expense and verify balance updates
    const deleteRes = await fetch(`${baseUrl}/api/transactions/${expense.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 204);

    const listRes = await fetch(`${baseUrl}/api/transactions`);
    const items = await listRes.json();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, income.id);
  });

  it('rejects invalid transaction payloads with 400', async () => {
    const res = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '',
        amount: -10,
        type: 'expense',
        category: 'Food',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error);
  });
});
