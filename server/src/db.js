import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.join(__dirname, '..', 'expenses.db');

/**
 * Opens the SQLite database, enables foreign keys, and creates tables if needed.
 * Passing ':memory:' creates a temporary in-memory database for automated tests.
 */
export function createDatabase(dbPath = process.env.DB_PATH || defaultDbPath) {
  const db = new DatabaseSync(dbPath);

  // Enforce foreign key relationships between users and transactions
  db.exec('PRAGMA foreign_keys = ON;');

  // 1. Users table for authentication
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 2. Transactions table linked to a specific user via user_id
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safely upgrade older local databases that were created before user_id existed
  const columns = db.prepare('PRAGMA table_info(transactions)').all();
  const hasUserId = columns.some((col) => col.name === 'user_id');
  if (!hasUserId) {
    db.exec(
      'ALTER TABLE transactions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE'
    );
  }

  // Index makes fetching a single user's transactions much faster
  db.exec(
    'CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, date DESC, id DESC);'
  );

  return db;
}
