/**
 * Parses a CSV string exported from ExpenseFlow (or matching Date,Title,Type,Category,Amount).
 * Handles quoted values with escaped quotes ("").
 */
export function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseTransactionsCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one transaction row.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = {
    date: headers.indexOf('date'),
    title: headers.indexOf('title'),
    type: headers.indexOf('type'),
    category: headers.indexOf('category'),
    amount: headers.indexOf('amount'),
    recurring: headers.indexOf('recurring'),
    notes: headers.indexOf('notes'),
  };

  if (idx.title === -1 || idx.amount === -1 || idx.type === -1 || idx.category === -1) {
    throw new Error('CSV header must include Title, Type, Category, and Amount columns.');
  }

  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const recurringRaw = idx.recurring >= 0 ? (cols[idx.recurring] || '').toLowerCase() : '';
    return {
      date: idx.date >= 0 && cols[idx.date] ? cols[idx.date] : new Date().toISOString().slice(0, 10),
      title: cols[idx.title] || '',
      type: (cols[idx.type] || '').toLowerCase(),
      category: cols[idx.category] || 'Other',
      amount: Number(cols[idx.amount]),
      isRecurring: recurringRaw === 'yes' || recurringRaw === 'true' || recurringRaw === '1',
      notes: idx.notes >= 0 ? cols[idx.notes] || '' : '',
    };
  });
}
