-- Migración 1: esquema inicial y datos de arranque.
-- El dinero se guarda como INTEGER en pesos colombianos (sin decimales).
-- Las fechas se guardan como texto ISO 'YYYY-MM-DD'.

CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('bank', 'wallet', 'cash')),
  initial_balance INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  color TEXT,
  icon TEXT,
  archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'transfer')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  to_account_id INTEGER REFERENCES accounts(id),
  category_id INTEGER REFERENCES categories(id),
  description TEXT,
  created_at TEXT NOT NULL,
  -- Una transferencia lleva cuenta destino (distinta a la de origen) y no lleva categoría;
  -- un ingreso o gasto lleva categoría y no lleva cuenta destino.
  CHECK (
    (kind = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL)
    OR
    (kind <> 'transfer' AND to_account_id IS NULL AND category_id IS NOT NULL)
  )
);

CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_category ON transactions(category_id);
CREATE INDEX idx_transactions_account ON transactions(account_id);

CREATE TABLE budgets (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  month TEXT NOT NULL,
  amount INTEGER NOT NULL,
  UNIQUE (category_id, month)
);

CREATE TABLE goals (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  target_amount INTEGER NOT NULL,
  target_date TEXT,
  color TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done', 'archived')),
  created_at TEXT NOT NULL
);

CREATE TABLE goal_contributions (
  id INTEGER PRIMARY KEY,
  goal_id INTEGER NOT NULL REFERENCES goals(id),
  date TEXT NOT NULL,
  amount INTEGER NOT NULL, -- negativo = retiro de la meta
  note TEXT
);

-- Datos iniciales ---------------------------------------------------------

INSERT INTO accounts (name, type, initial_balance, created_at) VALUES
  ('RappiPay',    'wallet', 0, datetime('now', 'localtime')),
  ('Bancolombia', 'bank',   0, datetime('now', 'localtime')),
  ('Nequi',       'wallet', 0, datetime('now', 'localtime')),
  ('Efectivo',    'cash',   0, datetime('now', 'localtime'));

INSERT INTO categories (name, kind, color, icon) VALUES
  ('Salario SC Ads',  'income', '#16a34a', '💼'),
  ('Freelance',       'income', '#0d9488', '💻'),
  ('Otros ingresos',  'income', '#65a30d', '➕');

INSERT INTO categories (name, kind, color, icon) VALUES
  ('Comida',               'expense', '#ea580c', '🍽️'),
  ('Transporte y moto',    'expense', '#2563eb', '🏍️'),
  ('Hogar y familia',      'expense', '#9333ea', '🏠'),
  ('Servicios y celular',  'expense', '#0891b2', '📱'),
  ('Suscripciones',        'expense', '#db2777', '🔁'),
  ('Universidad',          'expense', '#4f46e5', '🎓'),
  ('Salud',                'expense', '#dc2626', '🩺'),
  ('Ocio',                 'expense', '#ca8a04', '🎮'),
  ('Ropa',                 'expense', '#c026d3', '👕'),
  ('Otros gastos',         'expense', '#64748b', '📦');

INSERT INTO goals (name, target_amount, color, created_at) VALUES
  ('Fondo de emergencia', 0, '#0ea5e9', datetime('now', 'localtime')),
  ('Meta concreta',       0, '#f59e0b', datetime('now', 'localtime')),
  ('Inversión',           0, '#10b981', datetime('now', 'localtime'));
