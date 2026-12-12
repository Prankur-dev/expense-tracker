import { createDatabase } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 4000;
const db = createDatabase();
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Expense Tracker API running at http://localhost:${PORT}`);
});
