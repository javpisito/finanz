-- Ingresos fijos: una fuente de ingreso (categoría) puede tener fechas en que se espera la plata.
-- Cada fecha esperada queda pendiente hasta que se confirma con "Ya me llegó" (un movimiento de
-- ingreso ligado a esa fecha) o se descarta.
CREATE TABLE recurring_incomes (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL UNIQUE REFERENCES categories(id),
  amount INTEGER NOT NULL CHECK (amount > 0),          -- lo que se espera en cada fecha
  account_id INTEGER NOT NULL REFERENCES accounts(id), -- cuenta a la que suele llegar
  frequency TEXT NOT NULL CHECK (frequency IN ('monthly', 'biweekly')),
  day1 INTEGER NOT NULL CHECK (day1 BETWEEN 1 AND 31),
  day2 INTEGER CHECK (day2 IS NULL OR day2 BETWEEN 1 AND 31),  -- segundo día (quincenal)
  start_date TEXT NOT NULL,                            -- desde cuándo se espera
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  CHECK (frequency = 'monthly' OR day2 IS NOT NULL)
);

-- Fechas que se dejaron de esperar ("No va a llegar")
CREATE TABLE recurring_income_skips (
  recurring_income_id INTEGER NOT NULL REFERENCES recurring_incomes(id),
  scheduled_date TEXT NOT NULL,
  PRIMARY KEY (recurring_income_id, scheduled_date)
);

ALTER TABLE transactions ADD COLUMN recurring_income_id INTEGER REFERENCES recurring_incomes(id);
ALTER TABLE transactions ADD COLUMN scheduled_date TEXT;   -- fecha esperada que confirma este ingreso
CREATE INDEX idx_transactions_recurring ON transactions(recurring_income_id, scheduled_date);
