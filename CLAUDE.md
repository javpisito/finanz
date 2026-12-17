# Mis Finanzas — programa de escritorio local (Windows)

Programa personal para registrar y organizar mis finanzas. Corre 100% local en mi PC: sin servidor, sin internet, sin cuentas. Se entrega como instalador `.exe` para Windows.

## Stack

- **Tauri 2** (empaquetado nativo, instalador NSIS)
- **React + TypeScript + Vite** (no Next.js: Tauri necesita un frontend estático y Vite es lo más simple aquí)
- **SQLite** con `tauri-plugin-sql` (feature `sqlite`) y `@tauri-apps/plugin-sql`
- **Tailwind CSS** para estilos
- **Recharts** para gráficas
- **SheetJS (`xlsx`)** para exportar a Excel
- `@tauri-apps/plugin-dialog` y `@tauri-apps/plugin-fs` para guardar exportaciones y respaldos
- React Router para la navegación entre pantallas

## Convenciones

- Código, nombres de variables, tablas y columnas en **inglés**; comentarios en **español**.
- Interfaz 100% en **español (Colombia)**.
- Dinero en **pesos colombianos (COP), guardado como entero** (sin decimales, nunca `float`).
- Formato de moneda: `new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`.
- Fechas guardadas como texto ISO `YYYY-MM-DD`; mostradas como `dd/mm/aaaa`.
- Toda consulta a la base pasa por una capa `src/db/` (repositorios por entidad); los componentes no escriben SQL.
- Tipos compartidos en `src/types/`.

## Base de datos

Archivo `finanzas.db` en la carpeta de datos de la app (`AppData\Roaming\<identifier>`). Las migraciones se registran en Rust con `tauri_plugin_sql::Builder::default().add_migrations("sqlite:finanzas.db", migrations)`. Habilitar los permisos `sql:default` y `sql:allow-execute` en `src-tauri/capabilities/`.

### Tablas

```sql
accounts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,              -- RappiPay, Bancolombia, Nequi, Efectivo
  type TEXT NOT NULL,              -- 'bank' | 'wallet' | 'cash'
  initial_balance INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)

categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,              -- 'income' | 'expense'
  color TEXT,
  icon TEXT,
  archived INTEGER NOT NULL DEFAULT 0
)

transactions (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  kind TEXT NOT NULL,              -- 'income' | 'expense' | 'transfer'
  amount INTEGER NOT NULL CHECK (amount > 0),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  to_account_id INTEGER REFERENCES accounts(id),   -- solo para 'transfer'
  category_id INTEGER REFERENCES categories(id),   -- null en 'transfer'
  description TEXT,
  created_at TEXT NOT NULL
)

budgets (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  month TEXT NOT NULL,             -- 'YYYY-MM'
  amount INTEGER NOT NULL,
  UNIQUE (category_id, month)
)

goals (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  target_amount INTEGER NOT NULL,
  target_date TEXT,
  color TEXT,
  status TEXT NOT NULL DEFAULT 'active',  -- 'active' | 'done' | 'archived'
  created_at TEXT NOT NULL
)

goal_contributions (
  id INTEGER PRIMARY KEY,
  goal_id INTEGER NOT NULL REFERENCES goals(id),
  date TEXT NOT NULL,
  amount INTEGER NOT NULL,          -- negativo = retiro de la meta
  note TEXT
)

debts (                             -- migración 0002
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  direction TEXT NOT NULL,          -- 'owe' (debo) | 'owed' (me deben)
  kind TEXT NOT NULL,               -- 'balance' (con saldo) | 'monthly' (pago fijo, solo 'owe')
  amount INTEGER NOT NULL,          -- saldo al registrarla, o valor de cada mes
  installment INTEGER,              -- cuota mensual (solo 'balance')
  due_day INTEGER,                  -- día del mes de pago (obligatorio en 'monthly')
  category_id INTEGER NOT NULL REFERENCES categories(id),
  note TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)
-- transactions.debt_id INTEGER REFERENCES debts(id): pago o abono de una deuda

recurring_incomes (                 -- migración 0004: ingreso fijo de una fuente (uno por categoría de ingreso)
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL UNIQUE REFERENCES categories(id),
  amount INTEGER NOT NULL,          -- lo que se espera en cada fecha
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  frequency TEXT NOT NULL,          -- 'monthly' | 'biweekly'
  day1 INTEGER NOT NULL,
  day2 INTEGER,                     -- segundo día (solo quincenal)
  start_date TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
)
recurring_income_skips (recurring_income_id, scheduled_date)  -- fechas marcadas "No va a llegar"
-- transactions.recurring_income_id + transactions.scheduled_date: ingreso que confirma una fecha esperada
```

Índices en `transactions(date)`, `transactions(category_id)` y `transactions(account_id)`.

### Reglas de negocio

- **Saldo de una cuenta** = `initial_balance` + ingresos − gastos − transferencias que salen + transferencias que entran.
- Las **transferencias** entre cuentas (por ejemplo, Bancolombia → Nequi) **no cuentan** como ingreso ni como gasto en reportes ni presupuestos.
- Un presupuesto se compara contra la suma de gastos de esa categoría en ese mes.
- Las categorías y cuentas con movimientos no se borran: se **archivan**.
- Un **ingreso fijo** (mensual o quincenal) se configura por fuente de ingreso. Cada fecha esperada queda pendiente, también las de meses pasados, hasta que se confirma con "Ya me llegó" (registra el ingreso con el monto y la cuenta reales) o se marca "No va a llegar". Nunca se registra solo. Si el día no existe en el mes, cuenta el último día.
- Un **pago de deuda** es un movimiento normal ligado a la deuda (`debt_id`): gasto si la debo, ingreso si me la deben. Saldo pendiente = `amount` − pagos. Una cuota o pago fijo del mes está "pagado" si lo pagado en el mes alcanza lo esperado; no se cobra el mes en que se registró la deuda si ya había pasado el día de pago.

### Datos iniciales (seed en la primera migración)

- Cuentas: RappiPay, Bancolombia, Nequi, Efectivo (saldo inicial 0, se edita después).
- Categorías de ingreso: Salario, Freelance, Otros ingresos (la migración 0001 la creaba como "Salario SC Ads"; la 0003 la deja en "Salario").
- Categorías de gasto: Comida, Transporte y moto, Hogar y familia, Servicios y celular, Suscripciones, Universidad, Salud, Ocio, Ropa, Otros gastos.
- Metas: Fondo de emergencia, Meta concreta, Inversión (monto objetivo 0, se edita después).

## Pantallas

1. **Inicio (dashboard)**: selector de mes; tarjetas con ingresos, gastos, balance del mes y saldo total; saldo por cuenta; gráfica de dona de gastos por categoría; gráfica de barras de ingresos vs gastos de los últimos 6 meses; progreso de metas; presupuestos en alerta.
2. **Movimientos**: tabla con filtros (mes, tipo, cuenta, categoría, texto); crear, editar y eliminar; total filtrado al pie.
3. **Registro rápido**: modal que se abre con **Ctrl+N** desde cualquier pantalla; recuerda la última cuenta usada; fecha de hoy por defecto; Enter guarda.
4. **Presupuestos**: por mes, tope por categoría de gasto, barra de progreso (verde < 80 %, amarillo 80–100 %, rojo > 100 %); botón "Copiar presupuesto del mes anterior".
5. **Metas de ahorro**: tarjetas con monto ahorrado / objetivo, porcentaje, fecha objetivo y cuánto falta por mes para llegar; agregar o retirar aportes.
6. **Deudas**: lo que debo (con saldo y cuota), pagos fijos del mes (arriendo, servicios) y lo que me deben; estado del mes (pagado, pendiente, atrasado) y botón para pagar desde una cuenta. Inicio muestra "Para repartir": lo que falta recibir (con "Ya me llegó"), lo que falta pagar y lo que queda libre.
7. **Reportes**: resumen por mes y por año, gastos por categoría, comparación entre meses; exportar a **Excel** y **CSV**.
8. **Configuración**: gestionar cuentas y categorías (cada fuente de ingreso puede tener un ingreso fijo); **Crear respaldo** (archivo JSON con todas las tablas; en el PC con "Guardar como", en el iPhone con "Compartir"); **Restaurar respaldo** (elige el archivo, muestra un resumen y pide confirmación; reemplaza todo en una sola orden SQL con BEGIN/COMMIT). Sirve para pasar los datos del PC al iPhone y al revés; es una copia, no una sincronización. Lógica en `src/db/backup.ts` (`SCHEMA_VERSION` se sube con cada migración); ruta actual de la base de datos.

## Diseño

- Estilo "Corbel" (monocromo, paneles de vidrio, fuente Urbanist, animaciones con `motion`): pestañas en píldora arriba, botón "Registrar" siempre visible y un dock a la izquierda con Configuración y el cambio de tema.
- Textos en palabras sencillas ("Te entró", "Gastaste", "Te sobró", "límite").
- Modo claro y oscuro.
- Ingresos en verde, gastos en rojo, transferencias en gris.
- Ventana mínima 1100×700.
- **iPhone** (Tauri iOS, guía en `docs/IPHONE.md`): bajo 1024 px de ancho (variante `max-lg:` de Tailwind) la app usa el diseño de celular: barra de pestañas abajo (Inicio, Movimientos, botón +, Deudas, Más), ventanas como hojas que suben desde abajo, campos de 16 px para que iOS no haga zoom y márgenes de `env(safe-area-inset-*)`. En el PC nunca se ve porque la ventana mide al menos 1100 px. Íconos de iOS en `src-tauri/icons/ios/` (generados desde `assets/app-icon-ios.svg`, sin transparencia).
- Estados vacíos con un mensaje y un botón para crear el primer registro.

## Fases de construcción

1. Crear el proyecto Tauri 2 + React + TS, configurar Tailwind y el plugin SQL, migraciones y seed. Verificar que `npm run tauri dev` abre la ventana y crea la base.
2. Capa `src/db/` y tipos; CRUD de cuentas, categorías y movimientos; registro rápido con Ctrl+N.
3. Presupuestos y metas.
4. Dashboard y reportes con gráficas.
5. Exportar a Excel/CSV, respaldo y restauración.
6. Ícono de la app, nombre "Mis Finanzas", identifier `com.jordan.misfinanzas`, y compilar con `npm run tauri build`.

Al terminar cada fase: probar en `npm run tauri dev` y hacer commit.

## Requisitos en Windows

- Node.js LTS
- Rust (`rustup`, toolchain `stable-msvc`)
- Microsoft C++ Build Tools (carga de trabajo "Desarrollo para el escritorio con C++")
- WebView2 (ya viene en Windows 11)

## Compilar el instalador

```
npm run tauri build
```

El instalador queda en `src-tauri/target/release/bundle/nsis/`. Como no va firmado, Windows SmartScreen mostrará un aviso la primera vez: "Más información" → "Ejecutar de todas formas".
