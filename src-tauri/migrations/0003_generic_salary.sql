-- La categoría de salario de arranque tenía el nombre de una empresa; para cualquier persona es solo "Salario".
-- Si ya tiene movimientos se deja como está: es la de quien la viene usando.
UPDATE categories SET name = 'Salario'
WHERE name = 'Salario SC Ads' AND kind = 'income'
  AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = categories.id);
