# Finanz Redesign (Liquid Glass) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the whole app to the Figma "Liquid Glass" design, reorganize it into 4 sections (Inicio, Movimientos, Plan, Cuentas) on PC and iPhone, and rename it to "Finanz", without adding or removing any feature.

**Architecture:**
- **Styling.** Styling flows from CSS variables in `src/index.css`, which Tailwind exposes as semantic utilities (`bg-pane`, `text-fg`, `text-muted`, `text-expense`…). Swapping those tokens restyles most of the app at once; the shared components in `src/components/ui.tsx` then take on the new shapes.
- **Navigation and pages.** Navigation moves into a new `TabBar`. `Plan` and `Cuentas` are new container pages that host the existing pages and sections as sub-routes.
- **Logic.** New display logic (summary sentence, day grouping, budget pace, short amounts, category visuals) lives in pure functions in `src/lib/`, each tested with vitest. `src/db/` is untouched except for backup texts.

**Tech Stack:** Tauri 2, React 19, TypeScript, Tailwind 4 (`max-lg:` = phone), `motion`, `lucide-react`, Recharts, vitest. Font: `@fontsource-variable/inter` (new dependency, replaces `@fontsource-variable/urbanist`).

**Spec:** `docs/superpowers/specs/2026-12-17-finanz-redesign-design.md`. Read it first. It holds every color value, the screen contents and the out-of-scope list. In this plan, "spec §X" refers to its headings.

## Global Constraints

- UI 100 % in Spanish (Colombia), plain wording ("Te entró", "Gastaste", "límite"). Code in English, comments in Spanish.
- Money is integer COP. Full amounts use `formatCOP`. Short amounts ("$420k") appear **only** in the Plan › Presupuesto rows.
- Do **not** add: the eye button that hides balances, the first-use screen, or "Exportar a Excel" (spec § Fuera de alcance).
- Do **not** change `identifier` (`com.jordan.misfinanzas`), DB tables or migrations, or `BACKUP_FORMAT` (`'mis-finanzas-respaldo'`).
- Phone layout = Tailwind `max-lg:` (< 1024 px). The PC window minimum is 1100×700. Phone inputs stay 16 px; keep the `env(safe-area-inset-*)` margins.
- Expenses are **orange** (dark `#ffa05c`, light `#c2410c`). Red (dark `#f87171`, light `#dc2626`) is reserved for: over the limit, overdue, negative balance, and errors.
- Every existing feature keeps working. Check against the list in spec § Cómo se verifica.
- `npm test`, `npx tsc -b` and `npm run lint` stay green after every task. Commit after every task, with the message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Very large amounts or long names on a 390 px phone.** For example, a total of `$ 123.456.789` at 44 px, or a category name like "Transporte y moto" next to its amount. Expected: text shrinks or truncates with an ellipsis and never pushes content off-screen. The test lives in Task 6's visual check at 390×844, with a 9-digit account balance.
2. **Month with no income, or spending above income.** Expected: the summary sentence adapts and the bar never exceeds 100 %. Tested by `monthSummary` in Task 6.
3. **More than 8 categories of one kind in Registrar.** Expected: 7 tiles + "Más" reveal the rest, and the category picked is the one saved. Tested by `visibleCategoryTiles` in Task 7.
4. **User-edited category color or custom emoji.** Expected: the user's color and emoji win, and the seed palette applies only to untouched seed categories. Tested by `categoryVisual` in Task 3.
5. **Decorative glows and orbs over interactive content (light mode).** Expected: they never catch clicks or cover text. They use `pointer-events-none` and sit at `-z-10`. Task 5 checks this by clicking the month pill and the first account card in light mode.

---

### Task 1: Rename to Finanz

**Files:**
- Modify: `src-tauri/tauri.conf.json` (`productName`, window `title`), `index.html` (`<title>`), `package.json` (`name` → `finanz`)
- Modify: `src/db/backup.ts` (`backupFileName`, the two error texts), `src/pages/settings/BackupSection.tsx:26` (dialog filter name), `src/components/Layout.tsx` (logo text and aria-labels; Task 5 rewrites this file, so only swap the strings here)
- Test: `src/db/backup.test.ts`

**Interfaces:**
- Produces: `backupFileName(today: string): string` → `finanz-respaldo-YYYY-MM-DD.json`. `BACKUP_FORMAT` stays `'mis-finanzas-respaldo'`.

- [ ] **Step 1: Write failing tests** in `backup.test.ts`:
  - `backupFileName('2026-12-17')` returns `'finanz-respaldo-2026-12-17.json'`.
  - `parseBackup` of a file with `format: 'mis-finanzas-respaldo'` still succeeds.
  - `parseBackup('{"format":"otro"}')` throws a message containing `'no es un respaldo de Finanz'`.
- [ ] **Step 2:** Run `npx vitest run src/db/backup.test.ts`. Expected: the 2 new assertions FAIL.
- [ ] **Step 3: Change the strings.**
  - Error text: `'Ese archivo no es un respaldo de Finanz.'`
  - Dialog filter name: `'Respaldo de Finanz'`
  - `productName` and window title: `"Finanz"`
  - Leave `identifier`, `BACKUP_FORMAT` and the `localStorage` keys (`misfinanzas.*`) unchanged. Changing the keys would forget the theme and the last account used.
- [ ] **Step 4:** Run `npm test`. Expected: all pass (71 + new).
- [ ] **Step 5:** Commit: `Nombre visible: Finanz`.

### Task 2: Design tokens and Inter font

**Files:**
- Modify: `src/index.css` (tokens, `.pane`, background), `src/main.tsx` (font import), `package.json`
- Modify: `src/lib/chartTheme.ts`

**Interfaces:**
- Produces:
  - CSS tokens. The existing semantic utility names stay (`page`, `pane`, `glass`, `glass-strong`, `float`, `well`, `line`, `line-strong`, `fg`, `muted`, `faint`, `ink`, `on-ink`, `income`, `expense`, `income-soft`, `expense-soft`, `transfer`), plus new ones: `--color-link`, `--color-danger`, `--color-danger-soft`, `--color-track`, `--color-accent` (active tab / FAB fill), `--color-on-accent`.
  - `useIsDark(): boolean` exported from `src/lib/chartTheme.ts`. It holds the existing `useSyncExternalStore` logic; `useChartColors` uses it.
  - `ChartColors` keeps its keys. Values: income `#4ade80` / `#12a150`, expense `#ffa05c` / `#c2410c`, grid and axis from the new text and line tokens.

- [ ] **Step 1:** Run `npm i @fontsource-variable/inter` and `npm rm @fontsource-variable/urbanist`. Swap the import in `src/main.tsx`. Set `--font-sans: 'Inter Variable', system-ui, sans-serif`.
- [ ] **Step 2: Rewrite the `:root` (light) and `.dark` token values** with the values in spec § Lenguaje visual:
  - **Dark:**
    - background `#07080b`;
    - glass `rgba(255,255,255,.07)` with rim `rgba(255,255,255,.13)`;
    - text `#f4f5f7`;
    - muted `rgba(235,235,245,.65)`, faint `rgba(235,235,245,.6)`;
    - link `#8ec5ff`;
    - income `#4ade80`, expense `#ffa05c`;
    - track `rgba(255,255,255,.10)`;
    - accent `rgba(255,255,255,.13)` for the active tab; the FAB uses `#f4f5f7` with dark icon `#07080b`.
  - **Light:**
    - background: gradient `#e3eefc → #eef3fb → #f6f8fc`;
    - glass: gradient `rgba(255,255,255,.62) → rgba(255,255,255,.26)`;
    - rim `rgba(255,255,255,.75)`; shadow `0 12px 32px rgba(46,89,178,.14)`; inset highlights `inset 0 1.5px 1px #fff, inset 0 0 22px rgba(255,255,255,.28)`;
    - text `#0b1530`; muted `rgba(30,40,70,.65)`;
    - link `#2f6bff`;
    - income `#12a150`, expense `#c2410c`;
    - track `rgba(20,40,90,.10)`;
    - accent gradient `#5e9bff → #1d4ed8`, on-accent `#fff`.
  - **Soft variants:** `income-soft` and `expense-soft` = the same color at 16 % alpha.
  - **`.pane`:** radius 24, `backdrop-filter: blur(24px) saturate(1.4)`, plus the light inset highlights above.
- [ ] **Step 3: Replace the `.mesh` drifting blobs with `.glow`.**
  - Keep 3 `<i>` children. Each is a blurred radial ellipse of about 320×260 px. Tints: dark green `rgba(74,222,128,.18)`, blue `rgba(94,155,255,.18)`, purple `rgba(167,139,250,.16)`; the light ones at half that strength.
  - Light mode adds two `.orb` spheres: radial gradient from `#9cc4ff` to `#2f6bff`, with a white specular dot, placed in the top-right and bottom-left corners.
  - Everything goes inside the existing `pointer-events-none absolute inset-0 -z-10` wrapper. Respect `prefers-reduced-motion`.
- [ ] **Step 4:** Run `npx tsc -b`, `npm test` and `npm run build`. Expected: all pass.
- [ ] **Step 5: Visual check.**
  - Run `npm run tauri dev`.
  - Capture Inicio in dark and light at 1280×840 and at 390×844 (`scratchpad/phone.conf.json`).
  - Expected: Inter font, near-black or blue-gray background, glass cards, orange expenses. The old layout is still there.
- [ ] **Step 6:** Commit: `Estilo Finanz: colores, vidrio y fuente Inter`.

### Task 3: Category visuals

**Files:**
- Create: `src/lib/categoryVisual.ts`, `src/lib/categoryVisual.test.ts`
- Create: `src/components/IconTile.tsx`

**Interfaces:**
- Produces:
  - `categoryVisual(c: { icon: string | null; color: string | null; kind: 'income' | 'expense' }, dark: boolean): { Icon: LucideIcon | null; emoji: string | null; color: string }`
  - `accountVisual(type: 'bank' | 'wallet' | 'cash', dark: boolean): { Icon: LucideIcon; color: string }`
  - `<IconTile icon={...} emoji={...} color={...} size={36 | 44} />`: a rounded square (radius 12 at 36 px, 14 at 44 px) with a background of `color` at 16 % alpha (`${color}29`) and the icon at 18 px (22 px at 44 px) in `color`. If `Icon` is null it shows `emoji`.
  - `transferVisual(dark)` returns the `ArrowLeftRight` icon in the `transfer` gray.

- [ ] **Step 1: Write failing tests:**
  - **Untouched seed category:** `🍽️` with seed color `#ea580c` → `Icon === Utensils` (lucide), color `#ffa05c` in dark and `#c2410c` in light.
  - **User-edited color:** `🍽️` with color `#123456` → `Icon === Utensils`, color `#123456` in both modes.
  - **Custom emoji:** `🦄` with `#aa00aa` → `Icon === null`, emoji `🦄`, color `#aa00aa`.
  - **No color:** `null` icon and `null` color, kind `expense` → `Icon === null`, emoji `'•'`, and the faint fallback color `#8e8e93`.
  - **Pago de deudas:** `💳` with `#475569` → `CreditCard`.
- [ ] **Step 2:** Run `npx vitest run src/lib/categoryVisual.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** with a single table `SEED: Record<emoji, { seedColor; Icon; dark; light }>` holding these values:

| emoji | seedColor | Icon | dark / light |
|---|---|---|---|
| 💼 | #16a34a | Briefcase | #4ade80 / #12a150 |
| 💻 | #0d9488 | Laptop | #34d399 / #047857 |
| ➕ | #65a30d | CirclePlus | #86efac / #15803d |
| 🍽️ | #ea580c | Utensils | #ffa05c / #c2410c |
| 🏍️ | #2563eb | Bike | #7fb6ff / #2f6bff |
| 🏠 | #9333ea | House | #c4a1ff / #7c3aed |
| 📱 | #0891b2 | Smartphone | #5ed3d3 / #0fa3a3 |
| 🔁 | #db2777 | Repeat | #f78fb3 / #db2777 |
| 🎓 | #4f46e5 | GraduationCap | #facc15 / #b45309 |
| 🩺 | #dc2626 | Heart | #4ade80 / #12a150 |
| 🎮 | #ca8a04 | Gamepad2 | #a3e635 / #4d7c0f |
| 👕 | #c026d3 | Shirt | #e879f9 / #a21caf |
| 📦 | #64748b | Package | #a1a1aa / #52525b |
| 💳 | #475569 | CreditCard | #94a3b8 / #475569 |
| 🤝 | #0f766e | HandCoins | #5eead4 / #0f766e |

  - Accounts: bank → Landmark `#7fb6ff` / `#2f6bff`; wallet → Smartphone `#c4a1ff` / `#7c3aed`; cash → Banknote `#4ade80` / `#12a150`.
  - Compare emojis after stripping the variation selector `\uFE0F`. Compare colors case-insensitively.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `Íconos y colores de categorías`.

### Task 4: Shared components restyle

**Files:**
- Modify: `src/components/ui.tsx`, `src/components/MonthPicker.tsx`, `src/components/ProgressBar.tsx`
- Create: `src/lib/shortMoney.ts` with its test `src/lib/shortMoney.test.ts`

**Interfaces:**
- Consumes: the Task 2 tokens.
- Produces. Keep all existing exports and props, and add:
  - `SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode })`: an uppercase 13 px semibold `text-muted` label, with `action` on the right in `text-link`. Used for "TUS CUENTAS · Ver todas" and similar headers.
  - `LinkButton({ to?, onClick?, children })`: a `text-link` 13 px semibold link.
  - `MonthPicker`: same props. It becomes a glass pill (height 38, radius 19, 15 px semibold label, chevron-down icon) that opens a small popover with ‹ › arrows and a 12-month grid. It keeps the "Todos los meses" option where it exists today.
  - `ProgressBar`: same props, plus `height?: 6 | 8` (default 6). Track `bg-track`, radius `height/2`, fill = `color`, width capped at 100 %.
  - `formatShort(amount: number): string`: `$900`, `$420k`, `$1,2M` (one decimal, es-CO comma, the decimal dropped when it is `,0`), with `-` for negatives.
- Restyle rules:
  - `Card`: radius 24, padding 16. **Card titles stay as they are today.** Pages switch to `SectionLabel` in later tasks.
  - `Button primary`: `bg-accent text-on-accent` (FAB style). Dark-mode primary uses `#f4f5f7` with dark text.
  - `Segmented`: a glass track, and the active pill uses `bg-white/15` in dark mode or white with a shadow in light mode.
  - `Chip`: radius 19. Selected = accent fill.
  - `Modal`: on the phone, a sheet with radius 28 at the top and a 36×5 grabber. On the PC, a centered glass panel.
  - `Input` and `Select`: radius 14, glass. **The phone 16 px font stays.**

- [ ] **Step 1: Write failing tests** for `formatShort`:
  - `formatShort(420000)` → `'$420k'`
  - `formatShort(1_200_000)` → `'$1,2M'`
  - `formatShort(2_000_000)` → `'$2M'`
  - `formatShort(900)` → `'$900'`
  - `formatShort(-50000)` → `'-$50k'`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `formatShort`, then restyle the components as listed above.
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5:** Visual check in dev at both sizes: Movimientos filters, the Registrar modal (phone sheet) and a Segmented control all look like Figma frames 03 and 04.
- [ ] **Step 6:** Commit: `Componentes con el estilo nuevo`.

### Task 5: Navigation and routes (4 sections)

**Files:**
- Rewrite: `src/components/Layout.tsx`
- Create: `src/components/TabBar.tsx`, `src/pages/PlanPage.tsx`, `src/pages/AccountsPage.tsx`, `src/pages/accounts/SettingsSubpage.tsx`
- Create: `src/lib/routes.ts` with its test `src/lib/routes.test.ts`
- Modify: `src/App.tsx`, `src/pages/SettingsPage.tsx` (deleted at the end of Task 10), plus every internal link (`grep -rn "to=\"/\|navigate('/" src`)

**Interfaces:**
- Produces:
  - `SECTIONS`: `{ to: string; label: 'Inicio' | 'Movimientos' | 'Plan' | 'Cuentas'; Icon: LucideIcon; end?: boolean }[]` in `src/lib/routes.ts`. Values: `/` House, `/movimientos` List, `/plan` Target, `/cuentas` Wallet.
  - `LEGACY_REDIRECTS: Record<string, string>`:
    - `/presupuestos` → `/plan/presupuesto`
    - `/metas` → `/plan/metas`
    - `/deudas` → `/plan/deudas`
    - `/reportes` → `/cuentas/reportes`
    - `/configuracion` → `/cuentas`
  - `sectionFor(pathname: string): string`: returns the `SECTIONS.to` that should be highlighted.
  - Routes:
    - `/plan` redirects to `/plan/presupuesto`. Children: `presupuesto` (BudgetsPage), `metas` (GoalsPage), `deudas` (DebtsPage).
    - `/cuentas` = AccountsPage. Children: `categorias` (CategoriesSection), `reportes` (ReportsPage), `respaldo` (BackupSection).
  - `PlanPage`: a header with the "Plan" title and, on its right, the month pill. Below that, the `Segmented` control Presupuesto · Metas · Deudas, then `<Outlet/>`. The month is held in `PlanPage` and passed through `useOutletContext<{ month: string; setMonth(m: string): void }>()`. BudgetsPage and DebtsPage read it instead of their own `MonthPicker`; GoalsPage ignores it and the pill is hidden on `/plan/metas`.
  - `SettingsSubpage({ title, children })`: a back arrow to `/cuentas`, a title, then the content.
  - Theme state moves to `AppState`: `theme: Theme` and `setTheme(t: Theme): void`, added to `useAppState()`. That way Cuentas › Apariencia can change it.
- Layout:
  - **PC:**
    - Top bar: logo + "Finanz" on the left, then the centered glass capsule of 4 tabs. Each tab has a 20 px icon and a label in a row; the active one gets the `bg-accent` pill sliding via motion `layoutId`.
    - On the right, a "Registrar" primary button with a "Ctrl+N" hint.
    - No left dock.
  - **Phone:**
    - No top header.
    - A fixed bottom `TabBar` exactly as in Figma 3:102: a capsule of 290×64 with 4 tabs (22 px icon over a 10 px label) and a separate round 64 px FAB **+**. It sits at `bottom: calc(env(safe-area-inset-bottom) + 12px)`, centered.
    - Content gets `pb-[calc(env(safe-area-inset-bottom)+96px)]`.
  - Ctrl+N stays.
  - Background: `.glow` (+ `.orb` in light mode), `pointer-events-none -z-10`.

- [ ] **Step 1: Write failing tests:**
  - `sectionFor('/plan/metas') === '/plan'`
  - `sectionFor('/cuentas/reportes') === '/cuentas'`
  - `sectionFor('/') === '/'`
  - `sectionFor('/movimientos') === '/movimientos'`
  - Every `LEGACY_REDIRECTS` value starts with a `SECTIONS.to`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `routes.ts`, `TabBar`, Layout, the routes, `PlanPage`, and `AccountsPage`.
  - `AccountsPage` is temporary: `AccountsSection` plus an "AJUSTES" list linking to the subpages. Task 10 finishes it.
  - Add the theme to `AppState`.
  - Update the internal links: "Ver deudas" → `/plan/deudas`, "Ver presupuestos" → `/plan/presupuesto`, "Ver metas" → `/plan/metas`, "Editar" accounts → `/cuentas`.
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5: Visual check in dev.**
  - PC 1280×840 and phone 390×844, dark and light. Every tab opens its section.
  - Old URLs redirect: set `location.hash = '#/deudas'` and you should land on Plan › Deudas.
  - Ctrl+N opens Registrar.
  - Review Focus #5, in light mode: clicking the month pill and the first account card works.
- [ ] **Step 6:** Commit: `Navegación en 4 secciones: Inicio, Movimientos, Plan y Cuentas`.

### Task 6: Inicio

**Files:**
- Modify: `src/pages/DashboardPage.tsx`
- Create: `src/lib/monthSummary.ts` with its test `src/lib/monthSummary.test.ts`

**Interfaces:**
- Consumes: `IconTile`, `categoryVisual`, `SectionLabel`, `ProgressBar`, `useIsDark`.
- Produces: `monthSummary(income: number, expense: number): { percent: number; kind: 'none' | 'under' | 'over'; left: number }`. `percent` is rounded and capped at 100 for the bar. `left` = income − expense.
- Copy (exact):
  - `under`: "Has gastado el **{p} %** de lo que te entró. Te quedan **{formatCOP(left)}**." The amount is in income green.
  - `over`: "Gastaste **{formatCOP(-left)}** más de lo que te entró." The amount is red.
  - `none` with expense > 0: "Este mes no te ha entrado plata todavía. Llevas **{formatCOP(expense)}** en gastos."
  - `none` with expense = 0: "Todavía no hay movimientos este mes."
- Order: the 7 blocks of spec § Pantallas › Inicio.
  - The header row holds only the month pill: **no eye button**.
  - "Tienes en total": 44 px bold, tracking −1.2 px. It **shrinks to 34 px on phones when the text is longer than 12 characters**, and takes a `truncate` (Review Focus #1).
  - Account cards:
    - Phone: horizontal scroll `snap-x`, width 148 for the first card and 118 for the rest.
    - PC: a grid of `repeat(auto-fill,minmax(180px,1fr))`.
    - Light mode: blue gradient `#0a7f97 → #2563eb → #4f46e5` with white text.
  - "¿EN QUÉ SE TE FUE?":
    - Top 5 categories: icon tile 36, name and amount at 15 px semibold, a 6 px bar relative to the largest, in the category color.
    - "Detalle" → `/cuentas/reportes`.
    - "Ver todas" → `/cuentas`.
  - **PC grid** (12 columns):
    - Total and the summary card side by side: total in columns 1–5, summary in 6–12.
    - "Para repartir" full width.
    - Accounts in columns 1–5, "¿en qué?" in 6–12.
    - Alerts and goals in columns 1–6 / 7–12.
  - "Para repartir" keeps all its current logic and buttons; only the markup changes to `SectionLabel` and `IconTile` rows.

- [ ] **Step 1: Write failing tests:**
  - `(3_200_000, 1_140_000)` → `{ percent: 36, kind: 'under', left: 2_060_000 }`
  - `(1_000_000, 1_500_000)` → `{ percent: 100, kind: 'over', left: -500_000 }`
  - `(0, 50_000)` → `kind: 'none'`, `percent: 0`
  - `(0, 0)` → `kind: 'none'`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `monthSummary` and rebuild `DashboardPage`.
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5: Visual check** against Figma 01 (dark `4:2`, light `9:222`) at 390×844, plus the PC version.
  - With a temporary dev account whose initial balance is 123.456.789, the total fits on the phone. Delete that account afterwards.
  - "Ya me llegó" still opens ConfirmIncomeModal.
- [ ] **Step 6:** Commit: `Inicio con el diseño nuevo`.

### Task 7: Registrar (TransactionModal)

**Files:**
- Modify: `src/components/TransactionModal.tsx`
- Create: `src/lib/registerHelpers.ts` with its test `src/lib/registerHelpers.test.ts`

**Interfaces:**
- Produces:
  - `yesterdayISO(today: string): string`
  - `dateChoice(date: string, today: string): 'today' | 'yesterday' | 'other'`
  - `visibleCategoryTiles<T extends { id: number }>(cats: T[], selectedId: number | null, expanded: boolean): { tiles: T[]; showMore: boolean }`
    - If `cats.length <= 8` or `expanded`: all categories, `showMore: false`.
    - Otherwise: the first 7, plus the selected category swapped into the 7th slot if it isn't among them, with `showMore: true`.
  - `saveLabel(kind: TransactionKind, amount: number): string`
    - `'Guardar gasto · $ 45.000'`, `'Guardar ingreso · …'`, `'Guardar movimiento · …'` (transfer).
    - With amount 0: just `'Guardar gasto'`.
- Layout follows Figma 03 (`4:171`):
  - "Cancelar · Nuevo movimiento" (or "Editar movimiento"), then Segmented Gasto / Ingreso / Entre cuentas, then "¿Cuánto?" with a 44 px amount input.
  - "¿EN QUÉ?": a 4-column grid of 72 px tiles (IconTile 44 + an 11 px name in 1 line, truncated). The selected tile gets a 1.5 px border in the category color. For transfers, this section is replaced by "¿DE DÓNDE SALE?" and "¿A DÓNDE VA?", as account chips.
  - "¿DE QUÉ CUENTA SALIÓ?" ("¿A QUÉ CUENTA ENTRÓ?" for income): account chips.
  - Date chips: Hoy, Ayer, Otra fecha. "Otra fecha" reveals the current date input.
  - The note field, then a wide primary button with `saveLabel`. "Eliminar" when editing.
  - **Unchanged behavior:** last account remembered, Enter saves, Esc closes, current validations, and debt/recurring-income links when the modal is opened from those flows.

- [ ] **Step 1: Write failing tests:**
  - `yesterdayISO('2026-01-01') === '2025-12-31'`
  - `dateChoice` for all 3 cases.
  - `visibleCategoryTiles`:
    - 10 categories with selected id = the 9th, not expanded → 7 tiles that include the 9th, `showMore: true`.
    - Expanded → 10 tiles.
    - 8 categories → 8 tiles, `showMore: false`.
  - `saveLabel('expense', 45000) === 'Guardar gasto · $ 45.000'`. Check the actual `formatCOP` spacing (es-CO uses a non-breaking space) and build the expected string with `formatCOP`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the helpers and rebuild the modal.
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5:** Dev check:
  - Register an expense, an income and a transfer with Enter.
  - Edit one and delete it.
  - Ctrl+N from Plan.
  - Phone sheet vs Figma 03.
- [ ] **Step 6:** Commit: `Registrar con el diseño nuevo`.

### Task 8: Movimientos

**Files:**
- Modify: `src/pages/TransactionsPage.tsx`
- Create: `src/lib/groupByDay.ts` with its test `src/lib/groupByDay.test.ts`

**Interfaces:**
- Consumes: `formatDayHeading` (existing in `src/lib/format.ts`; adjust it so it returns `'HOY · JUE 17'`, `'AYER · MIÉ 16'`, or `'LUN 14 DIC'` in uppercase, and update `format.test.ts` accordingly).
- Produces: `groupByDay<T extends { date: string; kind: TransactionKind; amount: number }>(txs: T[]): { date: string; net: number; items: T[] }[]`.
  - Days are newest first; the input order is kept inside each day.
  - `net` = income − expense; transfers add 0.
- Rows:
  - IconTile 40.
  - Title = description, or the category name if there is none. For transfers: "Origen → Destino".
  - Subtitle: "Categoría · Cuenta", or for transfers "Entre cuentas · no es gasto".
  - Amount:
    - expense `− $ X` in `text-fg`;
    - income `+ $ X` in `text-income`;
    - transfer `$ X` in `text-transfer`.
- The day header shows the net on the right: orange when negative, green when positive, hidden at 0.
- The search field and the chips Todos / Gastos / Ingresos / Entre cuentas are on top. The account and category filters move behind a "Más filtros" toggle.
- The filtered total stays at the bottom. The empty states stay.

- [ ] **Step 1: Write failing tests:**
  - 3 transactions over 2 days (expense 10k plus income 50k on day A; transfer 20k on day B) → 2 groups.
  - The newest day comes first.
  - Day A has `net = 40_000` and day B has `net = 0`.
  - Updated `formatDayHeading` expectations.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `groupByDay` and rebuild the page against Figma 04 (`6:26`).
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5:** Dev check:
  - Each filter.
  - Tapping a row opens edit.
  - The "todos los meses" view still groups by day.
- [ ] **Step 6:** Commit: `Movimientos agrupados por día`.

### Task 9: Plan › Presupuesto, Metas, Deudas

**Files:**
- Modify: `src/pages/BudgetsPage.tsx`, `src/pages/GoalsPage.tsx`, `src/pages/goals/GoalModals.tsx`, `src/pages/DebtsPage.tsx`, `src/pages/debts/DebtModals.tsx`
- Create: `src/lib/budgetPace.ts` with its test `src/lib/budgetPace.test.ts`

**Interfaces:**
- Consumes: `useOutletContext` month (Task 5), `formatShort`, `IconTile`, `categoryVisual`.
- Produces:
  - `budgetOverview(rows: { limit: number; spent: number }[]): { limit: number; used: number; left: number; percent: number }`. It covers only categories that have a limit. `used` is the plain sum of `spent`; `left` = `limit − used` and can be negative; `percent` = `round(used / limit × 100)`, or 0 when `limit` is 0.
  - `paceStatus(spent: number, limit: number, month: string, today: string): 'over' | 'fast' | 'ok'`
    - `over` if spent > limit.
    - `fast` if `month === today.slice(0,7)` and `spent/limit > dayOfMonth/daysInMonth`.
    - Otherwise `ok`.
  - `perDay(left: number, month: string, today: string): number | null`
    - Only for the current month: `floor(left / daysRemainingIncludingToday)`.
    - `null` otherwise, or when left ≤ 0.
- **Presupuesto:**
  - The card "Te queda para gastar este mes" shows `formatCOP(left)`, the bar, "Usado X" and "Límite Y", plus the "≈ $Z por día hasta fin de mes" row when `perDay` is not null.
  - "POR CATEGORÍA · Editar límites": "Editar límites" toggles the existing inline edit mode.
  - Row status text:
    - `over`: "Te pasaste $X" in red, with a red bar.
    - `fast`: "Quedan $X · vas rápido" with "vas rápido" in orange.
    - `ok`: "Quedan $X".
    - Amounts use `formatShort`.
  - "Copiar presupuesto del mes anterior" stays.
- **Metas:**
  - Cards as in Figma 06 (`6:234`): IconTile with PiggyBank in the goal color, name, "Para {fecha}" or "Sin fecha límite", % on the right, "$X de $Y", bar, and the "Guardar plata" / "Sacar" buttons. "Guarda $X al mes para llegar a tiempo" appears when there is a date.
  - The last card is the dashed "Nueva meta".
  - Done and archived goals plus the history stay as they are today.
- **Deudas:** same content and logic. Restyle it with `SectionLabel` headers, `IconTile` rows (`categoryVisual` of the debt's category, `🤝` → HandCoins for `owed`), status chips (Pagado green, Pendiente muted, Atrasado red, "Empieza el X" muted) and glass cards.

- [ ] **Step 1: Write failing tests:**
  - `paceStatus(600, 500, '2026-12', '2026-12-10') === 'over'`
  - `paceStatus(250, 500, '2026-12', '2026-12-10') === 'fast'` (50 % > 10/31)
  - `paceStatus(100, 500, '2026-12', '2026-12-20') === 'ok'`
  - `paceStatus(400, 500, '2026-11', '2026-12-10') === 'ok'` (past month)
  - `perDay(220_000, '2026-12', '2026-12-17') === 14_666` (15 days incl. the 17th)
  - `perDay(1000, '2026-11', '2026-12-17') === null`
  - `budgetOverview([{limit:500,spent:420},{limit:300,spent:350}])` → `{ limit: 800, used: 770, left: 30, percent: 96 }`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the helpers and the three pages, against Figma 05 (`6:138`) and 06 (`6:234`).
- [ ] **Step 4:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 5:** Dev check:
  - Copy the previous month's budget.
  - Edit a limit.
  - Add a contribution to a goal, then withdraw one.
  - Pay a fixed payment.
  - Record a partial payment on a debt.
  - The month pill changes the Presupuesto and Deudas data.
- [ ] **Step 6:** Commit: `Plan: presupuesto, metas y deudas con el diseño nuevo`.

### Task 10: Cuentas, Ajustes and remaining screens

**Files:**
- Modify: `src/pages/AccountsPage.tsx`, `src/pages/settings/AccountsSection.tsx`, `src/pages/settings/CategoriesSection.tsx`, `src/pages/settings/RecurringIncomeModal.tsx`, `src/pages/settings/BackupSection.tsx`, `src/pages/ReportsPage.tsx`, `src/components/ConfirmIncomeModal.tsx`, `src/components/charts/*`
- Delete: `src/pages/SettingsPage.tsx`

**Interfaces:**
- Consumes: `accountVisual`, `categoryVisual`, `SettingsSubpage`, `useAppState().theme / setTheme`.
- **Cuentas** (Figma 07, `6:327`):
  - The title "Cuentas", then the glass card "Total en tus cuentas" (amount + "N cuentas").
  - Account rows: IconTile from `accountVisual`, name, type label (`ACCOUNT_TYPE_LABELS`), balance, and a chevron. Tapping a row opens the existing edit modal. Archived accounts go last, at 50 % opacity, with the "Archivada" tag.
  - "+ Agregar cuenta".
  - The "AJUSTES" grouped list:
    - Categorías: shows the count, links to `/cuentas/categorias`.
    - Apariencia: shows "Oscuro" or "Claro". Tapping it toggles the theme inline. No extra sheet is needed: the spec allows an inline toggle on PC, and the same inline toggle is used on the phone.
    - Reportes: links to `/cuentas/reportes`.
    - Respaldo: links to `/cuentas/respaldo`.
- **Categorías, Respaldo and Reportes** render inside `SettingsSubpage`, with the content unchanged and restyled. Category rows use `IconTile` via `categoryVisual`.
- **Charts** take their colors from `useChartColors()`. The donut and bars use `categoryVisual(...).color`.

- [ ] **Step 1:** Rebuild `AccountsPage` and restyle the listed files. Delete `SettingsPage.tsx` and its route.
- [ ] **Step 2:** Run `npm test`, `npx tsc -b` and `npm run lint`. Expected: green.
- [ ] **Step 3:** Dev check:
  - Create, edit and archive an account.
  - Edit a category's color, and check that the new color shows in Inicio and Movimientos.
  - Configure a fixed income and confirm "Ya me llegó".
  - Make a backup, then restore it.
  - Toggle the theme from Apariencia.
  - Open Reportes. Its charts work in both modes.
- [ ] **Step 4:** Commit: `Cuentas y ajustes con el diseño nuevo`.

### Task 11: Docs, version 0.6.0 and final verification

**Files:**
- Modify: `CLAUDE.md` (name, § Pantallas reorganized into 4 sections, § Diseño replaced by the Finanz style summary), `docs/IPHONE.md` (section "Actualizar a Finanz"), `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` (version `0.6.0`)

**Updates to `docs/IPHONE.md`:**
- Explain how to change the name under the icon: on the Mac, after unzipping the new project, either run `npm run ios:init` again and pick the Team, or set Display Name = Finanz in Xcode › target › General.
- The data stays because the identifier doesn't change.

- [ ] **Step 1:** Update the docs and bump the version.
- [ ] **Step 2: Full verification.**
  - Run `npm test`, `npx tsc -b`, `npm run lint` and `npm run build`. Expected: green.
  - Take screenshots at 390×844 and 1280×840, in dark and light, of Inicio, Registrar, Movimientos, Presupuesto, Metas and Cuentas. Compare each with its Figma frame and fix any differences.
  - Walk through the feature list in spec § Cómo se verifica.
- [ ] **Step 3:** Commit: `Finanz 0.6.0`.
- [ ] **Step 4: Build the installer.**
  - Run `npm run tauri build` in the background, then copy the NSIS installer to the Desktop as `Finanz_0.6.0_x64-setup.exe`.
  - Delete `Mis Finanzas_0.5.0_x64-setup.exe`.
  - Refresh `Mis Finanzas - proyecto.zip` → rename it to `Finanz - proyecto.zip` (`git archive`).
- [ ] **Step 5: Install on Jordan's PC — ask Jordan first.**
  - Close the open app, uninstall "Mis Finanzas" (the data in `AppData\Roaming\com.jordan.misfinanzas` is kept) and install Finanz.
  - Remove the old "Mis Finanzas.lnk" shortcut from the Desktop.
  - Verify that DisplayVersion is 0.6.0 and that the existing data shows.
