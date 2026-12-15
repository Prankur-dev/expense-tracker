# ExpenseFlow — Personal Finance & Budget Tracker

A full-stack personal finance web application built with **React**, **Node.js (Express)**, and **SQLite** featuring JWT authentication, rate-limited auth endpoints, strict per-user data isolation, full transaction CRUD, monthly category budgets with overspending alerts, savings goals, 6-month cashflow trends, recurring entries, atomic CSV batch import/export, and CI automation.

## Key Features
- **Authentication, Profile & Password Reset:** Signup/Login with `bcryptjs` password hashing, signed JWT tokens, editable user display name (`PATCH /api/auth/profile`), 6-digit SHA-256 hashed **Forgot/Reset Password** flow with 15-minute expiry, sliding-window IP rate limiting (`429`), and a **1-Click Demo Account** (`POST /api/auth/demo`).
- **INR (₹) Financial Tracking:** Formatted in Indian Rupees (`en-IN` / `₹`) across KPI cards, charts, budgets, goals, and forms.
- **Full Transaction CRUD + Notes + Recurring:** Create, read, edit (`PUT`), and delete (`DELETE`) income and expenses, plus idempotent monthly recurring copy (`POST /api/transactions/apply-recurring`).
- **Atomic CSV Import & Export:** Export filtered transactions to CSV and bulk-import CSV files inside a SQLite `BEGIN / COMMIT / ROLLBACK` transaction.
- **Monthly Budgets & Smart Insights:** Set monthly spending caps per category (`budgets` table) with `ok` / `warning` / `exceeded` alerts, plus live **Top Category**, **Month-over-Month change**, and **Budget Health** insights.
- **Savings Goals:** Track multi-goal savings targets (`savings_goals` table) with deadlines, progress bars, and incremental contributions.
- **Analytics & Dual Theme UI:** Month-by-month selector + All-Time view, KPI cards with Savings Rate bar, SVG Category Donut Chart, 6-Month Cashflow Trend chart, live search/sort, and Light/Dark themes.
- **Automated Tests & GitHub Actions CI:** Integration/unit tests (`node --test`) and CI workflow (`.github/workflows/ci.yml`).

## Database Schema
```mermaid
erDiagram
    USERS ||--o{ TRANSACTIONS : owns
    USERS ||--o{ BUDGETS : sets
    USERS ||--o{ SAVINGS_GOALS : tracks
    USERS {
        int id PK
        string name
        string email UK
        string password_hash
    }
    TRANSACTIONS {
        int id PK
        int user_id FK
        string title
        float amount
        string type
        string category
        string date
        string notes
        int is_recurring
    }
    BUDGETS {
        int id PK
        int user_id FK
        string category
        string month
        float monthly_limit
    }
    SAVINGS_GOALS {
        int id PK
        int user_id FK
        string name
        float target_amount
        float current_amount
        string deadline
    }
```

## Tech Stack
- **Frontend:** React 18, Vite, CSS (`Plus Jakarta Sans`)
- **Backend:** Node.js, Express, `bcryptjs`, `jsonwebtoken`
- **Database:** SQLite (`node:sqlite`) with foreign keys and composite indexes
- **Testing & CI:** Node built-in test runner (`node --test`), GitHub Actions

## Run Locally

### 1. Start the Backend API
```bash
cd server
npm install
npm run dev
```
The API runs at `http://localhost:4000` (see `server/.env.example`).

### 2. Start the Frontend App
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Run All Automated Tests & Production Build
```bash
npm test
npm run build
```

## Deploying Live (Free)
This repository includes a `render.yaml` Blueprint for **one-service deployment on Render** (Express serves the built React app automatically in production):
1. Make this GitHub repository **Public** (Settings → Danger Zone → Change visibility).
2. Create a free account at [render.com](https://render.com) → **New +** → **Blueprint** → connect this repository.
3. Deploy! The **1-Click Demo Account** auto-seeds realistic sample data whenever the database starts fresh.

## API Endpoints
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public (Rate-limited) | Create user account and issue JWT |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate user and issue JWT |
| `POST` | `/api/auth/demo` | Public (Rate-limited) | Sign in to seeded demo account |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Generate 15-min hashed 6-digit reset code |
| `POST` | `/api/auth/reset-password` | Public (Rate-limited) | Verify reset code and update password |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user |
| `PATCH` | `/api/auth/profile` | Protected | Update current user's display name |
| `GET` | `/api/transactions` | Protected | List user transactions (`?month=`, `?type=`, `?category=`) |
| `POST` | `/api/transactions` | Protected | Create a new transaction |
| `POST` | `/api/transactions/import` | Protected | Atomic batch CSV import (`BEGIN`/`COMMIT`/`ROLLBACK`) |
| `PUT` | `/api/transactions/:id` | Protected | Update an existing owned transaction |
| `DELETE` | `/api/transactions/:id` | Protected | Delete an owned transaction |
| `POST` | `/api/transactions/apply-recurring` | Protected | Copy previous month's recurring entries idempotently |
| `GET` | `/api/summary` | Protected | Totals, category breakdown, and 6-month cashflow trend |
| `GET` | `/api/budgets` | Protected | List monthly budgets joined with actual spending |
| `PUT` | `/api/budgets` | Protected | Create or update a monthly category budget |
| `DELETE` | `/api/budgets/:id` | Protected | Remove an owned budget |
| `GET` | `/api/goals` | Protected | List user's savings goals |
| `POST` | `/api/goals` | Protected | Create a new savings goal |
| `PATCH` | `/api/goals/:id/contribute` | Protected | Add a contribution toward a goal |
| `DELETE` | `/api/goals/:id` | Protected | Delete an owned savings goal |

## Sample Resume Bullet Points
- *Engineered **ExpenseFlow**, a full-stack personal finance platform using **React, Node.js, Express, and SQLite** featuring JWT authentication, `bcrypt` hashing, sliding-window rate limiting, and strict per-user data isolation.*
- *Designed a 4-table relational SQL schema (`users`, `transactions`, `budgets`, `savings_goals`) with foreign keys and composite indexes; implemented SQL `LEFT JOIN` budget alerts, atomic batch CSV imports, 6-month trend aggregations, and idempotent recurring transactions.*
- *Built an automated integration/unit test suite (`node --test`) and **GitHub Actions CI** pipeline verifying auth guards, rate limits, cross-user access isolation, and production Vite builds.*
