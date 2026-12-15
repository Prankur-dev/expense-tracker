import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

describe('ExpenseFlow Full-Stack API', () => {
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

  function authHeaders(token) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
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

  it('blocks unauthenticated requests across all protected routes', async () => {
    for (const path of ['/api/transactions', '/api/summary', '/api/budgets', '/api/auth/me']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401);
    }
  });

  it('registers, blocks duplicate emails, and verifies login credentials', async () => {
    const first = await registerUser('Prankur', 'prankur@example.com');
    assert.equal(first.status, 201);
    assert.ok(first.data.token);

    const dup = await registerUser('Prankur', 'PRANKUR@example.com');
    assert.equal(dup.status, 409);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'prankur@example.com', password: 'wrongpassword' }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'prankur@example.com', password: 'password123' }),
    });
    assert.equal(goodLogin.status, 200);
    assert.ok((await goodLogin.json()).token);
  });

  it('supports full transaction CRUD, month filtering, and cross-user isolation', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');

    // Alice creates transactions across two months
    const decRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: authHeaders(alice.data.token),
      body: JSON.stringify({
        title: 'Groceries',
        amount: 100,
        type: 'expense',
        category: 'Food',
        date: '2026-12-05',
        notes: 'Weekly run',
        isRecurring: false,
      }),
    });
    assert.equal(decRes.status, 201);
    const tx = await decRes.json();
    assert.equal(tx.notes, 'Weekly run');
    assert.equal(tx.isRecurring, false);

    await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: authHeaders(alice.data.token),
      body: JSON.stringify({
        title: 'Nov Bonus',
        amount: 500,
        type: 'income',
        category: 'Salary',
        date: '2026-11-20',
      }),
    });

    // Alice edits December transaction
    const editRes = await fetch(`${baseUrl}/api/transactions/${tx.id}`, {
      method: 'PUT',
      headers: authHeaders(alice.data.token),
      body: JSON.stringify({
        title: 'Organic Groceries',
        amount: 145.5,
        type: 'expense',
        category: 'Food',
        date: '2026-12-06',
        notes: 'Updated receipt',
        isRecurring: true,
      }),
    });
    assert.equal(editRes.status, 200);
    const updated = await editRes.json();
    assert.equal(updated.title, 'Organic Groceries');
    assert.equal(updated.amount, 145.5);
    assert.equal(updated.isRecurring, true);

    // Filter by month
    const decListRes = await fetch(`${baseUrl}/api/transactions?month=2026-12`, {
      headers: authHeaders(alice.data.token),
    });
    const decList = await decListRes.json();
    assert.equal(decList.length, 1);
    assert.equal(decList[0].id, tx.id);

    // Summary includes monthlyTrend across both months
    const summaryRes = await fetch(`${baseUrl}/api/summary?month=2026-12`, {
      headers: authHeaders(alice.data.token),
    });
    const summary = await summaryRes.json();
    assert.equal(summary.totalExpense, 145.5);
    assert.equal(summary.monthlyTrend.length, 2);

    // Bob cannot read, edit, or delete Alice's transaction
    const bobList = await (
      await fetch(`${baseUrl}/api/transactions`, { headers: authHeaders(bob.data.token) })
    ).json();
    assert.deepEqual(bobList, []);

    const bobEdit = await fetch(`${baseUrl}/api/transactions/${tx.id}`, {
      method: 'PUT',
      headers: authHeaders(bob.data.token),
      body: JSON.stringify({
        title: 'Hacked',
        amount: 1,
        type: 'expense',
        category: 'Food',
        date: '2026-12-06',
      }),
    });
    assert.equal(bobEdit.status, 404);

    const bobDelete = await fetch(`${baseUrl}/api/transactions/${tx.id}`, {
      method: 'DELETE',
      headers: authHeaders(bob.data.token),
    });
    assert.equal(bobDelete.status, 404);
  });

  it('tracks monthly category budgets with ok, warning, and exceeded statuses', async () => {
    const user = await registerUser('Priya', 'priya@example.com');

    // Set Food budget = $100 and Transport budget = $50 for 2026-12
    for (const [category, monthlyLimit] of [
      ['Food', 100],
      ['Transport', 50],
    ]) {
      const res = await fetch(`${baseUrl}/api/budgets`, {
        method: 'PUT',
        headers: authHeaders(user.data.token),
        body: JSON.stringify({ category, month: '2026-12', monthlyLimit }),
      });
      assert.equal(res.status, 200);
    }

    // Spend $85 on Food (85% -> warning) and $65 on Transport (130% -> exceeded)
    await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({
        title: 'Dinner',
        amount: 85,
        type: 'expense',
        category: 'Food',
        date: '2026-12-10',
      }),
    });
    await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({
        title: 'Cab',
        amount: 65,
        type: 'expense',
        category: 'Transport',
        date: '2026-12-11',
      }),
    });

    const budgetsRes = await fetch(`${baseUrl}/api/budgets?month=2026-12`, {
      headers: authHeaders(user.data.token),
    });
    assert.equal(budgetsRes.status, 200);
    const budgets = await budgetsRes.json();

    const transport = budgets.find((b) => b.category === 'Transport');
    const food = budgets.find((b) => b.category === 'Food');

    assert.equal(transport.spent, 65);
    assert.equal(transport.status, 'exceeded');
    assert.equal(food.spent, 85);
    assert.equal(food.remaining, 15);
    assert.equal(food.status, 'warning');

    // Delete budget
    const delRes = await fetch(`${baseUrl}/api/budgets/${food.id}`, {
      method: 'DELETE',
      headers: authHeaders(user.data.token),
    });
    assert.equal(delRes.status, 204);
  });

  it('copies recurring transactions idempotently and seeds demo user', async () => {
    const user = await registerUser('Sam', 'sam@example.com');

    await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({
        title: 'Rent',
        amount: 1200,
        type: 'expense',
        category: 'Rent',
        date: '2026-11-01',
        isRecurring: true,
      }),
    });

    const firstCopy = await fetch(`${baseUrl}/api/transactions/apply-recurring`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({ month: '2026-12' }),
    });
    assert.equal((await firstCopy.json()).copiedCount, 1);

    // Calling again should not create duplicates
    const secondCopy = await fetch(`${baseUrl}/api/transactions/apply-recurring`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({ month: '2026-12' }),
    });
    assert.equal((await secondCopy.json()).copiedCount, 0);

    // Demo endpoint seeds realistic starter data
    const demoRes = await fetch(`${baseUrl}/api/auth/demo`, { method: 'POST' });
    assert.equal(demoRes.status, 200);
    const demoAuth = await demoRes.json();
    assert.ok(demoAuth.token);

    const demoTxRes = await fetch(`${baseUrl}/api/transactions`, {
      headers: authHeaders(demoAuth.token),
    });
    const demoTx = await demoTxRes.json();
    assert.ok(demoTx.length >= 10);
  });

  it('manages savings goals with contributions and cross-user isolation', async () => {
    const alice = await registerUser('Alice', 'alice-goals@example.com');
    const bob = await registerUser('Bob', 'bob-goals@example.com');

    const createRes = await fetch(`${baseUrl}/api/goals`, {
      method: 'POST',
      headers: authHeaders(alice.data.token),
      body: JSON.stringify({
        name: 'Emergency Fund',
        targetAmount: 1000,
        currentAmount: 200,
        deadline: '2027-06-01',
      }),
    });
    assert.equal(createRes.status, 201);
    const goal = await createRes.json();
    assert.equal(goal.progressPercent, 20);
    assert.equal(goal.completed, false);

    // Contribute $800 to reach 100%
    const contribRes = await fetch(`${baseUrl}/api/goals/${goal.id}/contribute`, {
      method: 'PATCH',
      headers: authHeaders(alice.data.token),
      body: JSON.stringify({ amount: 800 }),
    });
    assert.equal(contribRes.status, 200);
    const updated = await contribRes.json();
    assert.equal(updated.currentAmount, 1000);
    assert.equal(updated.progressPercent, 100);
    assert.equal(updated.completed, true);

    // Bob cannot contribute to or delete Alice's goal
    const bobContrib = await fetch(`${baseUrl}/api/goals/${goal.id}/contribute`, {
      method: 'PATCH',
      headers: authHeaders(bob.data.token),
      body: JSON.stringify({ amount: 50 }),
    });
    assert.equal(bobContrib.status, 404);

    const bobDelete = await fetch(`${baseUrl}/api/goals/${goal.id}`, {
      method: 'DELETE',
      headers: authHeaders(bob.data.token),
    });
    assert.equal(bobDelete.status, 404);
  });

  it('imports CSV batches atomically and rejects partial invalid batches', async () => {
    const user = await registerUser('Maya', 'maya@example.com');

    // Batch with an invalid second row must reject without inserting row 1
    const invalidBatch = await fetch(`${baseUrl}/api/transactions/import`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({
        rows: [
          { title: 'Valid Coffee', amount: 5, type: 'expense', category: 'Food', date: '2026-12-10' },
          { title: '', amount: -20, type: 'expense', category: 'Food', date: '2026-12-10' },
        ],
      }),
    });
    assert.equal(invalidBatch.status, 400);

    const afterInvalid = await (
      await fetch(`${baseUrl}/api/transactions`, { headers: authHeaders(user.data.token) })
    ).json();
    assert.equal(afterInvalid.length, 0);

    // Valid batch imports all rows together
    const validBatch = await fetch(`${baseUrl}/api/transactions/import`, {
      method: 'POST',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({
        rows: [
          { title: 'Freelance', amount: 400, type: 'income', category: 'Freelance', date: '2026-12-08' },
          { title: 'Groceries', amount: 75, type: 'expense', category: 'Food', date: '2026-12-09' },
        ],
      }),
    });
    assert.equal(validBatch.status, 201);
    assert.equal((await validBatch.json()).importedCount, 2);
  });

  it('enforces auth rate limits and returns clean JSON 404s', async () => {
    // Unknown API path returns JSON 404
    const notFound = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
    assert.ok((await notFound.json()).error);

    // Dedicated server with strict rate limit (max 2 requests)
    const limitedApp = createApp(db, { authRateLimit: { windowMs: 60_000, maxRequests: 2 } });
    let limitedServer;
    let limitedUrl;
    await new Promise((resolve) => {
      limitedServer = limitedApp.listen(0, () => {
        limitedUrl = `http://127.0.0.1:${limitedServer.address().port}`;
        resolve();
      });
    });

    try {
      for (let i = 0; i < 2; i += 1) {
        await fetch(`${limitedUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'missing@example.com', password: 'password123' }),
        });
      }
      const blocked = await fetch(`${limitedUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'missing@example.com', password: 'password123' }),
      });
      assert.equal(blocked.status, 429);
      assert.ok(blocked.headers.get('retry-after'));
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });

  it('updates user display name and completes forgot/reset password flow', async () => {
    const user = await registerUser('Prankur', 'reset-test@example.com', 'oldpass123');

    // Update display name via profile endpoint
    const profileRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: authHeaders(user.data.token),
      body: JSON.stringify({ name: 'Prankur Rana' }),
    });
    assert.equal(profileRes.status, 200);
    const profileData = await profileRes.json();
    assert.equal(profileData.user.name, 'Prankur Rana');
    assert.ok(profileData.token);

    // Request password reset code
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reset-test@example.com' }),
    });
    assert.equal(forgotRes.status, 200);
    const { devResetCode } = await forgotRes.json();
    assert.match(devResetCode, /^\d{6}$/);

    // Reset password using the code
    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'reset-test@example.com',
        resetCode: devResetCode,
        newPassword: 'newpass456',
      }),
    });
    assert.equal(resetRes.status, 200);
    assert.ok((await resetRes.json()).token);

    // Reusing the same code must fail
    const reuseRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'reset-test@example.com',
        resetCode: devResetCode,
        newPassword: 'another789',
      }),
    });
    assert.equal(reuseRes.status, 400);

    // Old password fails, new password succeeds
    const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reset-test@example.com', password: 'oldpass123' }),
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reset-test@example.com', password: 'newpass456' }),
    });
    assert.equal(newLogin.status, 200);
  });
});
