import { hashPassword } from './auth.js';

const DEMO_EMAIL = 'demo@expenseflow.app';

function formatMonth(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function shiftMonth(offset) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return formatMonth(d);
}

/**
 * Returns the shared Demo User account and seeds realistic INR sample data
 * if the account has no transactions yet.
 */
export async function ensureDemoUser(db) {
  let user = db
    .prepare('SELECT id, name, email FROM users WHERE email = ?')
    .get(DEMO_EMAIL);

  if (!user) {
    const passwordHash = await hashPassword('demo1234');
    const insert = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run('Demo User', DEMO_EMAIL, passwordHash);

    user = {
      id: Number(insert.lastInsertRowid),
      name: 'Demo User',
      email: DEMO_EMAIL,
    };
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM transactions WHERE user_id = ?')
    .get(user.id);

  if (countRow.count === 0) {
    const currentMonth = shiftMonth(0);
    const prevMonth = shiftMonth(-1);
    const twoMonthsAgo = shiftMonth(-2);

    const sampleTransactions = [
      // Two months ago
      ['Monthly Salary', 65000, 'income', 'Salary', `${twoMonthsAgo}-01`, 'Direct bank credit', 1],
      ['Apartment Rent', 16500, 'expense', 'Rent', `${twoMonthsAgo}-02`, 'Monthly lease', 1],
      ['Grocery & Ration', 4800, 'expense', 'Food', `${twoMonthsAgo}-09`, 'Monthly essentials', 0],
      ['Metro & Fuel', 2200, 'expense', 'Transport', `${twoMonthsAgo}-04`, 'Commute pass', 1],
      // Last month
      ['Monthly Salary', 65000, 'income', 'Salary', `${prevMonth}-01`, 'Direct bank credit', 1],
      ['Freelance Website', 12000, 'income', 'Freelance', `${prevMonth}-14`, 'Landing page project', 0],
      ['Apartment Rent', 16500, 'expense', 'Rent', `${prevMonth}-02`, 'Monthly lease', 1],
      ['Groceries & Dining', 6200, 'expense', 'Food', `${prevMonth}-11`, 'Supermarket + dinner', 0],
      ['Electricity & Wi-Fi', 2450, 'expense', 'Utilities', `${prevMonth}-16`, 'Monthly bills', 1],
      ['Movie & Outing', 1800, 'expense', 'Entertainment', `${prevMonth}-21`, 'Weekend show', 0],
      // Current month
      ['Monthly Salary', 65000, 'income', 'Salary', `${currentMonth}-01`, 'Direct bank credit', 1],
      ['Side Consulting', 8500, 'income', 'Freelance', `${currentMonth}-10`, 'API review', 0],
      ['Apartment Rent', 16500, 'expense', 'Rent', `${currentMonth}-02`, 'Monthly lease', 1],
      ['Weekly Groceries', 4200, 'expense', 'Food', `${currentMonth}-05`, 'Fresh produce', 0],
      ['Cafe & Lunch', 1450, 'expense', 'Food', `${currentMonth}-09`, 'Office lunches', 0],
      ['Cab & Petrol', 2650, 'expense', 'Transport', `${currentMonth}-07`, 'Daily commute', 0],
      ['Fiber & Power Bill', 2380, 'expense', 'Utilities', `${currentMonth}-06`, 'Auto-pay', 1],
      ['OTT & Cinema', 1299, 'expense', 'Entertainment', `${currentMonth}-08`, 'Subscriptions', 0],
      ['Running Shoes', 3499, 'expense', 'Shopping', `${currentMonth}-11`, 'Gear replacement', 0],
    ];

    const insertTx = db.prepare(
      `INSERT INTO transactions (user_id, title, amount, type, category, date, notes, is_recurring)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const tx of sampleTransactions) {
      insertTx.run(user.id, ...tx);
    }

    const sampleBudgets = [
      ['Food', currentMonth, 7000],
      ['Rent', currentMonth, 17000],
      ['Transport', currentMonth, 2500],
      ['Entertainment', currentMonth, 1500],
    ];

    const insertBudget = db.prepare(
      `INSERT OR IGNORE INTO budgets (user_id, category, month, monthly_limit)
       VALUES (?, ?, ?, ?)`
    );

    for (const budget of sampleBudgets) {
      insertBudget.run(user.id, ...budget);
    }

    const insertGoal = db.prepare(
      `INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline)
       VALUES (?, ?, ?, ?, ?)`
    );
    insertGoal.run(user.id, 'Emergency Fund', 150000, 95000, `${currentMonth.slice(0, 4)}-12-31`);
    insertGoal.run(user.id, 'Laptop Upgrade', 85000, 42000, `${currentMonth}-28`);
  }

  return user;
}
