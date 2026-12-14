import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

describe('Auth & User-Scoped Transactions API', () => {
  let db;
  let server;
  let baseUrl;

  async function registerUser(name, email, password = 'password123') {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    return { status: res.status, data: await res.json() };
  }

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

  it('blocks unauthenticated access to protected endpoints', async () => {
    const txRes = await fetch(`${baseUrl}/api/transactions`);
    assert.equal(txRes.status, 401);

    const summaryRes = await fetch(`${baseUrl}/api/summary`);
    assert.equal(summaryRes.status, 401);
  });

  it('registers, prevents duplicate emails, and verifies login passwords', async () => {
    const first = await registerUser('Prankur', 'prankur@example.com');
    assert.equal(first.status, 201);
    assert.ok(first.data.token);
    assert.equal(first.data.user.email, 'prankur@example.com');

    const dup = await registerUser('Prankur', 'PRANKUR@example.com');
    assert.equal(dup.status, 409);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'prankur@example.com', password: 'wrongpass' }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'prankur@example.com', password: 'password123' }),
    });
    assert.equal(goodLogin.status, 200);
    const loginBody = await goodLogin.json();
    assert.ok(loginBody.token);
  });

  it('isolates transactions and summaries strictly per user', async () => {
    const userA = await registerUser('Alice', 'alice@example.com');
    const userB = await registerUser('Bob', 'bob@example.com');

    // Alice adds income and expense
    const incomeRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.data.token}`,
      },
      body: JSON.stringify({
        title: 'Salary',
        amount: 3000,
        type: 'income',
        category: 'Salary',
        date: '2026-12-01',
      }),
    });
    assert.equal(incomeRes.status, 201);
    const aliceIncome = await incomeRes.json();

    const expenseRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.data.token}`,
      },
      body: JSON.stringify({
        title: 'Groceries',
        amount: 120.5,
        type: 'expense',
        category: 'Food',
        date: '2026-12-05',
      }),
    });
    assert.equal(expenseRes.status, 201);

    // Alice sees her totals
    const aliceSummaryRes = await fetch(`${baseUrl}/api/summary`, {
      headers: { Authorization: `Bearer ${userA.data.token}` },
    });
    const aliceSummary = await aliceSummaryRes.json();
    assert.equal(aliceSummary.totalIncome, 3000);
    assert.equal(aliceSummary.totalExpense, 120.5);
    assert.equal(aliceSummary.balance, 2879.5);

    // Bob sees empty list and zeroed summary
    const bobListRes = await fetch(`${baseUrl}/api/transactions`, {
      headers: { Authorization: `Bearer ${userB.data.token}` },
    });
    assert.deepEqual(await bobListRes.json(), []);

    const bobSummaryRes = await fetch(`${baseUrl}/api/summary`, {
      headers: { Authorization: `Bearer ${userB.data.token}` },
    });
    const bobSummary = await bobSummaryRes.json();
    assert.equal(bobSummary.balance, 0);

    // Bob cannot delete Alice's transaction
    const bobDeleteRes = await fetch(`${baseUrl}/api/transactions/${aliceIncome.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userB.data.token}` },
    });
    assert.equal(bobDeleteRes.status, 404);
  });
});
