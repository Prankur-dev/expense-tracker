# ExpenseFlow — Personal Expense Tracker

A full-stack personal finance web application built with **React**, **Node.js (Express)**, and **SQLite** featuring user authentication, private per-user data isolation, interactive category visualizations, search/filtering, and CSV export.

## Features
- **User Authentication (JWT + bcrypt):** Register, log in, and keep each user's transactions strictly private (`FOREIGN KEY` relation + `requireAuth` middleware).
- **Dashboard & Analytics:** Net Balance, Total Income, Total Expenses, Savings Rate progress bar, and an SVG Donut Chart for spending by category.
- **Transaction Management:** Segmented Expense/Income entry with category chips, live search, sorting, type/category filters, and CSV export.
- **Light & Dark Themes:** Persistent Midnight Fintech dark mode and Soft Pearl light mode.
- **Automated API Tests:** Integration tests verifying auth protection, duplicate email checks, password verification, and strict cross-user data isolation.

## Tech Stack
- **Frontend:** React 18, Vite, CSS
- **Backend:** Node.js, Express, `bcryptjs`, `jsonwebtoken`
- **Database:** SQLite (`node:sqlite`)

## Project Structure
```text
expense-tracker/
├── client/          # React + Vite frontend
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       └── components/
└── server/          # Express + SQLite backend
    ├── .env.example
    ├── src/
    │   ├── app.js
    │   ├── auth.js
    │   ├── db.js
    │   └── index.js
    └── test/
```

## Run Locally

### 1. Start the Backend API
```bash
cd server
npm install
npm run dev
```
The API runs at `http://localhost:4000`. Optional environment variables are documented in `server/.env.example`.

### 2. Start the Frontend App
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Run Backend Tests
```bash
cd server
npm test
```

## API Endpoints
- `GET /api/health` — Health check
- `POST /api/auth/register` — Create a new user account and receive a JWT
- `POST /api/auth/login` — Authenticate and receive a JWT
- `GET /api/auth/me` — Verify token and get current user (protected)
- `GET /api/transactions` — List current user's transactions (`?type=`, `?category=`) (protected)
- `POST /api/transactions` — Create a transaction for the current user (protected)
- `DELETE /api/transactions/:id` — Delete a transaction owned by the current user (protected)
- `GET /api/summary` — Get current user's totals and category breakdown (protected)
