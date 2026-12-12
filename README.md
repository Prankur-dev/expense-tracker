# Personal Expense Tracker

A beginner-friendly full-stack web application built with **React**, **Node.js (Express)**, and **SQLite** to track income and expenses, visualize spending by category, filter transactions, and export CSV reports.

## Features
- Add and delete income/expense transactions with validation
- Live summary cards for **Net Balance**, **Total Income**, and **Total Expenses**
- Category breakdown bar chart calculated from real database queries
- Filter transactions by type (`income` / `expense`) and category
- Export filtered transactions to a `.csv` file
- Automated backend API tests using Node's built-in test runner (`node --test`)

## Tech Stack
- **Frontend:** React 18, Vite, CSS
- **Backend:** Node.js, Express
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
    ├── src/
    │   ├── app.js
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
The API will run at `http://localhost:4000`.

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
- `GET /api/transactions` — List transactions (supports `?type=` and `?category=`)
- `POST /api/transactions` — Create a new transaction
- `DELETE /api/transactions/:id` — Delete a transaction
- `GET /api/summary` — Get total income, total expenses, balance, and category totals
