import express from 'express';
import cors from 'cors';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates incoming transaction data from the frontend.
 * Returns either { error } or { data } with cleaned values.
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

  // Health check so we can verify the server is running
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Get all transactions (with optional ?type= and ?category= filters)
  app.get('/api/transactions', (req, res) => {
    const conditions = [];
    const params = [];

    if (req.query.type === 'income' || req.query.type === 'expense') {
      conditions.push('type = ?');
      params.push(req.query.type);
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      conditions.push('category = ?');
      params.push(req.query.category.trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT id, title, amount, type, category, date, created_at
         FROM transactions
         ${whereClause}
         ORDER BY date DESC, id DESC`
      )
      .all(...params);

    res.json(rows);
  });

  // Get overall totals and expense breakdown by category for the summary cards and chart
  app.get('/api/summary', (_req, res) => {
    const totalsRow = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
           COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense
         FROM transactions`
      )
      .get();

    const byCategory = db
      .prepare(
        `SELECT category, ROUND(SUM(amount), 2) AS total
         FROM transactions
         WHERE type = 'expense'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all();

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

  // Add a new transaction
  app.post('/api/transactions', (req, res) => {
    const result = validateTransaction(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const { title, amount, type, category, date } = result.data;
    const insertResult = db
      .prepare(
        `INSERT INTO transactions (title, amount, type, category, date)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(title, amount, type, category, date);

    const created = db
      .prepare(
        `SELECT id, title, amount, type, category, date, created_at
         FROM transactions
         WHERE id = ?`
      )
      .get(insertResult.lastInsertRowid);

    return res.status(201).json(created);
  });

  // Delete a transaction by ID
  app.delete('/api/transactions/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const deleteResult = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    return res.status(204).send();
  });

  return app;
}
