import express from 'express';
import cors from 'cors';
import { hashPassword, requireAuth, signToken, verifyPassword } from './auth.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/**
 * Validates incoming transaction data from the frontend.
 */
function validateTransaction(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const type = body?.type;
  const amount = Number(body?.amount);
  const date =
    typeof body?.date === 'string' && body.date.trim()
      ? body.date.trim()
      : new Date().toISOString().slice(0, 10);

  if (!title) {
    return { error: 'Title is required.' };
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
      amount: Math.round(amount * 100) / 100,
      type,
      category,
      date,
    },
  };
}

/**
 * Builds the Express application wired to the provided SQLite database.
 */
export function createApp(db) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // --- Auth Routes (Public) ---

  app.post('/api/auth/register', async (req, res) => {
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

    const user = {
      id: Number(insert.lastInsertRowid),
      name,
      email,
    };

    const token = signToken(user);
    return res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', async (req, res) => {
    const result = validateAuthInput(req.body, { requireName: false });
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { email, password } = result.data;
    const row = db
      .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
      .get(email);

    if (!row) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatches = await verifyPassword(password, row.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = { id: row.id, name: row.name, email: row.email };
    const token = signToken(user);
    return res.json({ token, user });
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

  // --- Protected Transaction Routes (Every query is scoped by req.user.id) ---

  app.get('/api/transactions', requireAuth, (req, res) => {
    const conditions = ['user_id = ?'];
    const params = [req.user.id];

    if (req.query.type === 'income' || req.query.type === 'expense') {
      conditions.push('type = ?');
      params.push(req.query.type);
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      conditions.push('category = ?');
      params.push(req.query.category.trim());
    }

    const rows = db
      .prepare(
        `SELECT id, title, amount, type, category, date, created_at
         FROM transactions
         WHERE ${conditions.join(' AND ')}
         ORDER BY date DESC, id DESC`
      )
      .all(...params);

    res.json(rows);
  });

  app.get('/api/summary', requireAuth, (req, res) => {
    const totalsRow = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
           COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense
         FROM transactions
         WHERE user_id = ?`
      )
      .get(req.user.id);

    const byCategory = db
      .prepare(
        `SELECT category, ROUND(SUM(amount), 2) AS total
         FROM transactions
         WHERE user_id = ? AND type = 'expense'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(req.user.id);

    const totalIncome = Math.round(totalsRow.totalIncome * 100) / 100;
    const totalExpense = Math.round(totalsRow.totalExpense * 100) / 100;
    const balance = Math.round((totalIncome - totalExpense) * 100) / 100;

    res.json({
      totalIncome,
      totalExpense,
      balance,
      byCategory,
    });
  });

  app.post('/api/transactions', requireAuth, (req, res) => {
    const result = validateTransaction(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { title, amount, type, category, date } = result.data;
    const insertResult = db
      .prepare(
        `INSERT INTO transactions (user_id, title, amount, type, category, date)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(req.user.id, title, amount, type, category, date);

    const created = db
      .prepare(
        `SELECT id, title, amount, type, category, date, created_at
         FROM transactions
         WHERE id = ?`
      )
      .get(insertResult.lastInsertRowid);

    return res.status(201).json(created);
  });

  app.delete('/api/transactions/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    // Both id AND user_id must match so users can only delete their own items
    const deleteResult = db
      .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    return res.status(204).send();
  });

  return app;
}
