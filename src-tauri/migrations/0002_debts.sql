-- Deudas y pagos fijos. 'owe' = lo que yo debo; 'owed' = lo que me deben.
-- kind 'balance' = deuda con saldo que se va pagando hasta llegar a cero;
-- kind 'monthly' = pago fijo de cada mes (arriendo, servicios), solo para 'owe'.
CREATE TABLE debts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('owe', 'owed')),
  kind TEXT NOT NULL CHECK (kind IN ('balance', 'monthly')),
  amount INTEGER NOT NULL CHECK (amount > 0),        -- saldo al registrarla, o valor de cada mes
  installment INTEGER CHECK (installment IS NULL OR installment > 0),  -- cuota mensual (solo 'balance')
  due_day INTEGER CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 31),
  category_id INTEGER NOT NULL REFERENCES categories(id),  -- categoría con la que se registran los pagos
  note TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  CHECK (kind = 'balance' OR direction = 'owe')
);

-- Un pago o abono es un movimiento normal ligado a la deuda
ALTER TABLE transactions ADD COLUMN debt_id INTEGER REFERENCES debts(id);
CREATE INDEX idx_transactions_debt_id ON transactions(debt_id);

INSERT INTO categories (name, kind, color, icon) VALUES
  ('Pago de deudas', 'expense', '#475569', '💳'),
  ('Me pagaron una deuda', 'income', '#0f766e', '🤝');
