import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.join(__dirname, '..', 'expenses.db');

/**
 * Opens the SQLite database and creates the transactions table if it doesn't exist yet.
 * Passing ':memory:' creates a temporary in-memory database (useful for automated tests).
 */
export function createDatabase(dbPath = process.env.DB_PATH || defaultDbPath) {
  const db = new DatabaseSync(dbPath);

  // Create the table where every income/expense item is stored
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  return db;
}
