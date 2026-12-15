import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, requireAuth, signToken, verifyPassword } from './auth.js';
import { ensureDemoUser } from './demo.js';
import { createRateLimiter } from './rateLimit.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_PATTERN = /^\d{4}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.join(__dirname, '..', '..', 'client', 'dist');

function roundCurrency(value) {
  return Math.round(Number(value) * 100) / 100;
}

function getPreviousMonth(month) {
  const [yearStr, monthStr] = month.split('-');
  let year = Number(yearStr);
  let m = Number(monthStr) - 1;
  if (m === 0) {
    m = 12;
    year -= 1;
  }
  return `${year}-${String(m).padStart(2, '0')}`;
}

function validateAuthInput(body, { requireName }) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (requireName && name.length < 2) {
    return { error: 'Name must be at least 2 characters.' };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  return { data: { name, email, password } };
}

function validateTransaction(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const type = body?.type;
  const amount = Number(body?.amount);
  const date =
    typeof body?.date === 'string' && body.date.trim()
      ? body.date.trim()
      : new Date().toISOString().slice(0, 10);
  const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 250) : '';
  const isRecurring = body?.isRecurring ? 1 : 0;

  if (!title) {
    return { error: 'Title is required.' };
  }
  if (title.length > 100) {
    return { error: 'Title must be 100 characters or fewer.' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Amount must be a positive number.' };
  }
  if (type !== 'income' && type !== 'expense') {
    return { error: "Type must be 'income' or 'expense'." };
  }
  if (!category) {
    return { error: 'Category is required.' };
  }
  if (!DATE_PATTERN.test(date)) {
    return { error: 'Date must be in YYYY-MM-DD format.' };
  }

  return {
    data: {
      title,
      amount: roundCurrency(amount),
      type,
      category,
      date,
      notes,
      isRecurring,
    },
  };
}

function validateBudget(body) {
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const month = typeof body?.month === 'string' ? body.month.trim() : '';
  const monthlyLimit = Number(body?.monthlyLimit);

  if (!category) {
    return { error: 'Category is required.' };
  }
  if (!MONTH_PATTERN.test(month)) {
    return { error: 'Month must be in YYYY-MM format.' };
  }
  if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
    return { error: 'Monthly limit must be a positive number.' };
  }

  return {
    data: {
      category,
      month,
      monthlyLimit: roundCurrency(monthlyLimit),
    },
  };
}

function validateGoal(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const targetAmount = Number(body?.targetAmount);
  const currentAmount = body?.currentAmount !== undefined ? Number(body.currentAmount) : 0;
  const deadline = typeof body?.deadline === 'string' ? body.deadline.trim() : '';

  if (name.length < 2 || name.length > 80) {
    return { error: 'Goal name must be between 2 and 80 characters.' };
  }
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return { error: 'Target amount must be a positive number.' };
  }
  if (!Number.isFinite(currentAmount) || currentAmount < 0) {
    return { error: 'Starting amount cannot be negative.' };
  }
  if (deadline && !DATE_PATTERN.test(deadline)) {
    return { error: 'Deadline must be in YYYY-MM-DD format.' };
  }

  return {
    data: {
      name,
      targetAmount: roundCurrency(targetAmount),
      currentAmount: roundCurrency(currentAmount),
      deadline,
    },
  };
}

function serializeTransaction(row) {
  return {
    id: row.id,
    title: row.title,
    amount: row.amount,
    type: row.type,
    category: row.category,
    date: row.date,
    notes: row.notes || '',
    isRecurring: Boolean(row.is_recurring),
    created_at: row.created_at,
  };
}

function serializeGoal(row) {
  const progressPercent = Math.min(
    100,
    Math.round((row.current_amount / row.target_amount) * 100)
  );
  return {
    id: row.id,
    name: row.name,
    targetAmount: row.target_amount,
    currentAmount: row.current_amount,
    remainingAmount: roundCurrency(Math.max(0, row.target_amount - row.current_amount)),
    progressPercent,
    completed: row.current_amount >= row.target_amount,
    deadline: row.deadline || '',
    created_at: row.created_at,
  };
}

function buildUserScope(userId, query = {}) {
  const conditions = ['user_id = ?'];
  const params = [userId];

  if (typeof query.month === 'string' && MONTH_PATTERN.test(query.month)) {
    conditions.push("substr(date, 1, 7) = ?");
    params.push(query.month);
  }
  if (query.type === 'income' || query.type === 'expense') {
    conditions.push('type = ?');
    params.push(query.type);
  }
  if (typeof query.category === 'string' && query.category.trim()) {
    conditions.push('category = ?');
    params.push(query.category.trim());
  }

  return { whereSql: conditions.join(' AND '), params };
}

function parsePositiveId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Builds the Express application wired to the provided SQLite database.
 */
export function createApp(db, options = {}) {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : true;

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '250kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  const authRateLimiter = createRateLimiter(
    options.authRateLimit || { windowMs: 60_000, maxRequests: 60 }
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // --- Auth Routes (Rate-limited) ---

  app.post('/api/auth/register', authRateLimiter, async (req, res, next) => {
    try {
      const result = validateAuthInput(req.body, { requireName: true });
      if (result.error) {
        return res.status(400).json({ error: result.error });
      }

      const { name, email, password } = result.data;
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const passwordHash = await hashPassword(password);
      const insert = db
        .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        .run(name, email, passwordHash);

      const user = { id: Number(insert.lastInsertRowid), name, email };
      return res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      return next(err);
    }
  });

  app.post('/api/auth/login', authRateLimiter, async (req, res, next) => {
    try {
      const result = validateAuthInput(req.body, { requireName: false });
      if (result.error) {
        return res.status(400).json({ error: result.error });
      }

      const { email, password } = result.data;
      const row = db
        .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
        .get(email);

      if (!row || !(await verifyPassword(password, row.password_hash))) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = { id: row.id, name: row.name, email: row.email };
      return res.json({ token: signToken(user), user });
    } catch (err) {
      return next(err);
    }
  });

  app.post('/api/auth/demo', authRateLimiter, async (_req, res, next) => {
    try {
      const user = await ensureDemoUser(db);
      return res.json({ token: signToken(user), user });
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = db
      .prepare('SELECT id, name, email FROM users WHERE id = ?')
      .get(req.user.id);

    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists. Please log in again.' });
    }

    return res.json({ user });
  });

  // Update logged-in user's display name
  app.patch('/api/auth/profile', requireAuth, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
    }

    const update = db
      .prepare('UPDATE users SET name = ? WHERE id = ?')
      .run(name, req.user.id);

    if (update.changes === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const user = db
      .prepare('SELECT id, name, email FROM users WHERE id = ?')
      .get(req.user.id);

    return res.json({ user, token: signToken(user) });
  });

  // Generate a 6-digit password reset code (valid for 15 minutes)
  app.post('/api/auth/forgot-password', authRateLimiter, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(404).json({ error: 'No account found with this email address.' });
    }

    const resetCode = String(crypto.randomInt(100000, 1000000));
    const tokenHash = crypto.createHash('sha256').update(resetCode).digest('hex');
    const expiresAt = Date.now() + 15 * 60_000;

    db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(user.id);
    db.prepare(
      'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
    ).run(user.id, tokenHash, expiresAt);

    return res.json({
      message: 'Reset code generated (valid for 15 minutes).',
      // Returned in local/demo mode since no external SMTP email server is configured
      devResetCode: resetCode,
    });
  });

  app.post('/api/auth/reset-password', authRateLimiter, async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const resetCode = typeof req.body?.resetCode === 'string' ? req.body.resetCode.trim() : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!EMAIL_PATTERN.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (!/^\d{6}$/.test(resetCode)) {
        return res.status(400).json({ error: 'Reset code must be a 6-digit number.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }

      const user = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(email);
      if (!user) {
        return res.status(400).json({ error: 'Invalid email or reset code.' });
      }

      const tokenHash = crypto.createHash('sha256').update(resetCode).digest('hex');
      const resetRow = db
        .prepare(
          `SELECT id, expires_at
           FROM password_resets
           WHERE user_id = ? AND token_hash = ? AND used = 0
           ORDER BY id DESC
           LIMIT 1`
        )
        .get(user.id, tokenHash);

      if (!resetRow || resetRow.expires_at < Date.now()) {
        return res.status(400).json({ error: 'Reset code is invalid or has expired.' });
      }

      const passwordHash = await hashPassword(newPassword);
      db.exec('BEGIN');
      try {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, user.id);
        db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }

      return res.json({
        message: 'Password updated successfully.',
        token: signToken(user),
        user,
      });
    } catch (err) {
      return next(err);
    }
  });

  // --- Protected Transactions Routes ---

  app.get('/api/transactions', requireAuth, (req, res) => {
    const { whereSql, params } = buildUserScope(req.user.id, req.query);
    const rows = db
      .prepare(
        `SELECT id, title, amount, type, category, date, notes, is_recurring, created_at
         FROM transactions
         WHERE ${whereSql}
         ORDER BY date DESC, id DESC`
      )
      .all(...params);

    res.json(rows.map(serializeTransaction));
  });

  app.post('/api/transactions', requireAuth, (req, res) => {
    const result = validateTransaction(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { title, amount, type, category, date, notes, isRecurring } = result.data;
    const insertResult = db
      .prepare(
        `INSERT INTO transactions (user_id, title, amount, type, category, date, notes, is_recurring)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.user.id, title, amount, type, category, date, notes, isRecurring);

    const created = db
      .prepare(
        `SELECT id, title, amount, type, category, date, notes, is_recurring, created_at
         FROM transactions
         WHERE id = ?`
      )
      .get(insertResult.lastInsertRowid);

    return res.status(201).json(serializeTransaction(created));
  });

  // Atomic batch import: all rows succeed together or roll back together
  app.post('/api/transactions/import', requireAuth, (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
    if (!rows || rows.length === 0) {
      return res.status(400).json({ error: 'Provide at least one transaction row to import.' });
    }
    if (rows.length > 100) {
      return res.status(400).json({ error: 'You can import up to 100 rows at a time.' });
    }

    const validatedRows = [];
    for (let i = 0; i < rows.length; i += 1) {
      const check = validateTransaction(rows[i]);
      if (check.error) {
        return res.status(400).json({ error: `Row ${i + 1}: ${check.error}` });
      }
      validatedRows.push(check.data);
    }

    const insertTx = db.prepare(
      `INSERT INTO transactions (user_id, title, amount, type, category, date, notes, is_recurring)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    db.exec('BEGIN');
    try {
      for (const item of validatedRows) {
        insertTx.run(
          req.user.id,
          item.title,
          item.amount,
          item.type,
          item.category,
          item.date,
          item.notes,
          item.isRecurring
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return res.status(201).json({ importedCount: validatedRows.length });
  });

  app.put('/api/transactions/:id', requireAuth, (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const result = validateTransaction(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { title, amount, type, category, date, notes, isRecurring } = result.data;
    const updateResult = db
      .prepare(
        `UPDATE transactions
         SET title = ?, amount = ?, type = ?, category = ?, date = ?, notes = ?, is_recurring = ?
         WHERE id = ? AND user_id = ?`
      )
      .run(title, amount, type, category, date, notes, isRecurring, id, req.user.id);

    if (updateResult.changes === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const updated = db
      .prepare(
        `SELECT id, title, amount, type, category, date, notes, is_recurring, created_at
         FROM transactions
         WHERE id = ?`
      )
      .get(id);

    return res.json(serializeTransaction(updated));
  });

  app.delete('/api/transactions/:id', requireAuth, (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const deleteResult = db
      .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    return res.status(204).send();
  });

  app.post('/api/transactions/apply-recurring', requireAuth, (req, res) => {
    const targetMonth = typeof req.body?.month === 'string' ? req.body.month.trim() : '';
    if (!MONTH_PATTERN.test(targetMonth)) {
      return res.status(400).json({ error: 'Month must be in YYYY-MM format.' });
    }

    const prevMonth = getPreviousMonth(targetMonth);
    const prevRecurring = db
      .prepare(
        `SELECT title, amount, type, category, date, notes
         FROM transactions
         WHERE user_id = ? AND is_recurring = 1 AND substr(date, 1, 7) = ?`
      )
      .all(req.user.id, prevMonth);

    const checkExisting = db.prepare(
      `SELECT id FROM transactions
       WHERE user_id = ? AND substr(date, 1, 7) = ?
         AND title = ? AND amount = ? AND type = ? AND category = ?`
    );

    const insertTx = db.prepare(
      `INSERT INTO transactions (user_id, title, amount, type, category, date, notes, is_recurring)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    );

    let copiedCount = 0;
    db.exec('BEGIN');
    try {
      for (const item of prevRecurring) {
        const exists = checkExisting.get(
          req.user.id,
          targetMonth,
          item.title,
          item.amount,
          item.type,
          item.category
        );
        if (exists) {
          continue;
        }

        const day = item.date.slice(8, 10) || '01';
        const clampedDay = Math.min(Number(day), 28);
        const nextDate = `${targetMonth}-${String(clampedDay).padStart(2, '0')}`;

        insertTx.run(
          req.user.id,
          item.title,
          item.amount,
          item.type,
          item.category,
          nextDate,
          item.notes || ''
        );
        copiedCount += 1;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return res.json({ copiedCount, month: targetMonth });
  });

  // --- Summary & 6-Month Trend Analytics ---

  app.get('/api/summary', requireAuth, (req, res) => {
    const { whereSql, params } = buildUserScope(req.user.id, { month: req.query.month });

    const totalsRow = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
           COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense
         FROM transactions
         WHERE ${whereSql}`
      )
      .get(...params);

    const byCategory = db
      .prepare(
        `SELECT category, ROUND(SUM(amount), 2) AS total
         FROM transactions
         WHERE ${whereSql} AND type = 'expense'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(...params);

    const trendRows = db
      .prepare(
        `SELECT
           substr(date, 1, 7) AS month,
           ROUND(COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0), 2) AS income,
           ROUND(COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0), 2) AS expense
         FROM transactions
         WHERE user_id = ?
         GROUP BY substr(date, 1, 7)
         ORDER BY month DESC
         LIMIT 6`
      )
      .all(req.user.id);

    const totalIncome = roundCurrency(totalsRow.totalIncome);
    const totalExpense = roundCurrency(totalsRow.totalExpense);

    let previousMonthExpense = null;
    if (typeof req.query.month === 'string' && MONTH_PATTERN.test(req.query.month)) {
      const prevMonth = getPreviousMonth(req.query.month);
      const prevRow = db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) AS total
           FROM transactions
           WHERE user_id = ? AND type = 'expense' AND substr(date, 1, 7) = ?`
        )
        .get(req.user.id, prevMonth);
      previousMonthExpense = roundCurrency(prevRow.total);
    }

    res.json({
      totalIncome,
      totalExpense,
      balance: roundCurrency(totalIncome - totalExpense),
      previousMonthExpense,
      byCategory,
      monthlyTrend: trendRows.reverse(),
    });
  });

  // --- Monthly Category Budgets ---

  app.get('/api/budgets', requireAuth, (req, res) => {
    const month =
      typeof req.query.month === 'string' && MONTH_PATTERN.test(req.query.month)
        ? req.query.month
        : new Date().toISOString().slice(0, 7);

    const rows = db
      .prepare(
        `SELECT
           b.id,
           b.category,
           b.month,
           b.monthly_limit AS monthlyLimit,
           ROUND(COALESCE(SUM(t.amount), 0), 2) AS spent
         FROM budgets b
         LEFT JOIN transactions t
           ON t.user_id = b.user_id
          AND t.category = b.category
          AND t.type = 'expense'
          AND substr(t.date, 1, 7) = b.month
         WHERE b.user_id = ? AND b.month = ?
         GROUP BY b.id, b.category, b.month, b.monthly_limit
         ORDER BY (COALESCE(SUM(t.amount), 0) / b.monthly_limit) DESC, b.category ASC`
      )
      .all(req.user.id, month);

    const enriched = rows.map((row) => {
      const spent = roundCurrency(row.spent);
      const remaining = roundCurrency(row.monthlyLimit - spent);
      const percentUsed = Math.round((spent / row.monthlyLimit) * 100);
      let status = 'ok';
      if (percentUsed >= 100) {
        status = 'exceeded';
      } else if (percentUsed >= 80) {
        status = 'warning';
      }

      return {
        id: row.id,
        category: row.category,
        month: row.month,
        monthlyLimit: row.monthlyLimit,
        spent,
        remaining,
        percentUsed,
        status,
      };
    });

    res.json(enriched);
  });

  app.put('/api/budgets', requireAuth, (req, res) => {
    const result = validateBudget(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { category, month, monthlyLimit } = result.data;
    db.prepare(
      `INSERT INTO budgets (user_id, category, month, monthly_limit)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id, category, month)
       DO UPDATE SET monthly_limit = excluded.monthly_limit`
    ).run(req.user.id, category, month, monthlyLimit);

    const saved = db
      .prepare(
        `SELECT id, category, month, monthly_limit AS monthlyLimit
         FROM budgets
         WHERE user_id = ? AND category = ? AND month = ?`
      )
      .get(req.user.id, category, month);

    return res.json(saved);
  });

  app.delete('/api/budgets/:id', requireAuth, (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid budget ID.' });
    }

    const deleteResult = db
      .prepare('DELETE FROM budgets WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Budget not found.' });
    }

    return res.status(204).send();
  });

  // --- Savings Goals ---

  app.get('/api/goals', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT id, name, target_amount, current_amount, deadline, created_at
         FROM savings_goals
         WHERE user_id = ?
         ORDER BY id DESC`
      )
      .all(req.user.id);

    res.json(rows.map(serializeGoal));
  });

  app.post('/api/goals', requireAuth, (req, res) => {
    const result = validateGoal(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { name, targetAmount, currentAmount, deadline } = result.data;
    const insertResult = db
      .prepare(
        `INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(req.user.id, name, targetAmount, currentAmount, deadline);

    const created = db
      .prepare(
        `SELECT id, name, target_amount, current_amount, deadline, created_at
         FROM savings_goals
         WHERE id = ?`
      )
      .get(insertResult.lastInsertRowid);

    return res.status(201).json(serializeGoal(created));
  });

  app.patch('/api/goals/:id/contribute', requireAuth, (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid goal ID.' });
    }

    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Contribution amount must be positive.' });
    }

    const rounded = roundCurrency(amount);
    const updateResult = db
      .prepare(
        `UPDATE savings_goals
         SET current_amount = ROUND(current_amount + ?, 2)
         WHERE id = ? AND user_id = ?`
      )
      .run(rounded, id, req.user.id);

    if (updateResult.changes === 0) {
      return res.status(404).json({ error: 'Savings goal not found.' });
    }

    const updated = db
      .prepare(
        `SELECT id, name, target_amount, current_amount, deadline, created_at
         FROM savings_goals
         WHERE id = ?`
      )
      .get(id);

    return res.json(serializeGoal(updated));
  });

  app.delete('/api/goals/:id', requireAuth, (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid goal ID.' });
    }

    const deleteResult = db
      .prepare('DELETE FROM savings_goals WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Savings goal not found.' });
    }

    return res.status(204).send();
  });

  // Return clean JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve built React frontend in single-service production deployments
  if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
    app.use(express.static(clientDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Centralized error handler so unexpected failures never leak stack traces
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
