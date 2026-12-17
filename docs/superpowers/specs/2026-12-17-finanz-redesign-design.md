# Finanz: rediseño "Liquid Glass" para PC e iPhone

Fecha: 2026-12-17. Guía visual: Figma "Mis Finanzas — Rediseño iOS (Liquid Glass)", archivo `SBF9iAOeVpzUGqB0rBgEFz`, página "Rediseño iOS" (`0:1`).

## Intención

Jordan diseñó en Figma una versión nueva de la app para iPhone y quiere que la app se vea así, tanto en el iPhone como en el PC. Al mismo tiempo, la app pasa a llamarse **Finanz**. **El diseño de Figma es la guía visual. Lo que la app hace no cambia:** se conservan todas las funciones actuales y no se agrega ninguna de las funciones nuevas que trae el diseño.

## Objetivos

- Las pantallas de PC e iPhone se ven como en Figma: colores, tipografía, superficies de vidrio, íconos de categoría con color, barras y espaciado, en modo oscuro y en modo claro.
- La organización pasa a las 4 secciones del diseño, la misma en los dos equipos: **Inicio, Movimientos, Plan y Cuentas**.
- Cambia el nombre visible a **Finanz** en todas partes.
- Cada función que existe hoy sigue disponible y funcionando igual.

## Fuera de alcance (no se hace)

- **Ojo para ocultar saldos** (botón "Ocultar saldos" del encabezado de Inicio). No se pone el botón.
- **Pantalla de primer uso** ("02 · Primer uso", "¿Cuánta plata tienes hoy?").
- **Exportar a Excel** (aparece en Cuentas → Ajustes en Figma). No se pone esa fila.
- Sincronizar el PC con el iPhone.
- Cambios a la base de datos (tablas, columnas o migraciones nuevas).
- Cambiar el identificador `com.jordan.misfinanzas`. Si cambiara, la app buscaría sus datos en otra carpeta y aparecería vacía.

## Lo que haría que fracase aunque "funcione"

- Que desaparezca o quede escondida una función actual, sobre todo **Para repartir** ("Ya me llegó", "No va a llegar", lo que falta pagar, lo que queda libre).
- Que se pierdan datos o que la app empiece vacía después de actualizar.
- Que el PC quede incómodo: es la pantalla principal y debe aprovechar el ancho, con ventana mínima de 1100×700.
- Textos en inglés o en otro tono. Se mantiene el español sencillo de Colombia: "Te entró", "Gastaste", "límite".

## Enfoques considerados

- **A. Un solo estilo nuevo y la misma organización en PC e iPhone (elegido por Jordan).** Los colores, la tipografía y los componentes de Figma se aplican en los dos equipos, y la app se reorganiza en las 4 secciones. En el iPhone queda casi igual al diseño; el PC usa las mismas secciones adaptadas al ancho. Hay un solo diseño que mantener.
- **B. Estilo nuevo, organización actual (7 secciones).** Es menos trabajo, pero el iPhone se alejaría del diseño (no tendría "Plan" ni "Cuentas").
- **C. Figma solo en el iPhone.** Quedarían dos estilos que mantener, y la app no se sentiría como la misma marca.

## Lenguaje visual (sacado de Figma)

### Tipografía
- **Inter**, empaquetada en la app con `@fontsource-variable/inter` porque la app funciona sin internet. Reemplaza a Urbanist.
- Tamaños de referencia:
  - total grande: 44 px, bold, tracking −1.2 px;
  - títulos de pantalla: aprox. 34 px, bold;
  - cifras de tarjeta: 22 px, bold;
  - nombres de filas: 15 px, semibold;
  - etiquetas: 13 px;
  - encabezados de sección en mayúsculas: 13 px, semibold ("TUS CUENTAS", "¿EN QUÉ SE TE FUE?");
  - etiquetas de pestaña: 10 px, semibold.

### Modo oscuro
- **Fondo:** `#07080b`, con 1 o 2 resplandores borrosos de color detrás del contenido. Los tonos varían por pantalla: verde y azul en Inicio, verde en Plan, morado en Cuentas.
- **Superficie de vidrio:**
  - fondo `rgba(255,255,255,.07)` y borde 1 px `rgba(255,255,255,.13)`;
  - radios: tarjeta grande 24, tarjeta pequeña 20, píldoras y selectores 19, íconos 12.
- **Textos:**
  - principal `#f4f5f7`;
  - secundario `rgba(235,235,245,.65)`;
  - terciario `rgba(235,235,245,.60)`;
  - cuerpo de las frases de resumen `rgba(235,235,245,.88)`.
- **Colores de acento:**
  - enlaces ("Ver todas", "Detalle", "Editar límites"): `#8ec5ff`;
  - entró (ingresos): `#4ade80`;
  - gastaste (gastos): `#ffa05c`, naranja. Reemplaza el rojo que se usaba para los gastos.
- **Barras:** riel `rgba(255,255,255,.10)`. El relleno usa el color de la categoría, o naranja en el resumen de gastos.
- **Pestaña activa:** fondo `rgba(255,255,255,.13)`.
- **Botón +:** fondo `#f4f5f7`, ícono oscuro y sombra `0 10px 30px rgba(0,0,0,.4)`.

### Modo claro
- **Fondo:** degradado vertical `#e3eefc` → `#eef3fb` → `#f6f8fc`. Lleva resplandores y "orbes" decorativos (esferas azules y verdes con brillo) en las esquinas, que nunca deben tapar contenido ni recibir clics.
- **Superficie de vidrio:**
  - degradado `rgba(255,255,255,.62)` → `rgba(255,255,255,.26)`;
  - borde 1 px `rgba(255,255,255,.75)`;
  - sombra `0 12px 32px rgba(46,89,178,.14)`;
  - brillo interior `inset 0 1.5px 1px #fff` e `inset 0 0 22px rgba(255,255,255,.28)`.
- **Textos:** principal `#0b1530`; secundario `rgba(30,40,70,.65)`.
- **Colores de acento:** enlaces `#2f6bff`; entró `#12a150`; gastaste `#c2410c`; riel de barras `rgba(20,40,90,.10)`.
- **Tarjetas de cuentas en Inicio:** degradado azul `#0a7f97` → `#2563eb` → `#4f46e5` con texto blanco.
- **Pestaña activa y botón +:** degradado `#5e9bff` → `#1d4ed8` con texto o ícono blanco, sombra `0 12px 26px rgba(38,99,235,.38)` y brillo interior.

### Movimiento
Se mantiene `motion` para las entradas suaves y el deslizamiento de la píldora activa, como hoy, con la misma moderación.

### Íconos de categoría
- Cuadro de 36 px con radio 12. El fondo es el color de la categoría al 16 % y el ícono lucide de 18 px va del color de la categoría.
- La tabla de equivalencias emoji → ícono y color vive en el código de la interfaz, no en la base:

| Categoría (emoji guardado) | Ícono lucide | Color oscuro / claro |
|---|---|---|
| Comida | Utensils | `#ffa05c` / `#c2410c` |
| Transporte y moto | Bike | `#7fb6ff` / `#2f6bff` |
| Hogar y familia | House | `#c4a1ff` / `#7c3aed` |
| Servicios y celular | Smartphone | `#5ed3d3` / `#0fa3a3` |
| Suscripciones | Repeat | `#f78fb3` / `#db2777` |
| Universidad | GraduationCap | `#facc15` / `#b45309` |
| Salud | Heart | `#4ade80` / `#12a150` |
| Ocio, Ropa, Otros gastos, Pago de deudas | Gamepad2, Shirt, Package, CreditCard | se eligen de la misma familia |
| Ingresos (Salario, Freelance, Otros, Me pagaron una deuda) | Briefcase, Laptop, CirclePlus, HandCoins | verde |

- El **ícono** se elige por el emoji guardado (🍽️ Comida, 🏍️ Transporte, 🏠 Hogar, 📱 Servicios, 🔁 Suscripciones, 🎓 Universidad, 🩺 Salud, 🎮 Ocio, 👕 Ropa, 📦 Otros gastos, 💼 Salario, 💻 Freelance, ➕ Otros ingresos, más los de Pago de deudas y Me pagaron una deuda). Si alguien crea otra categoría con uno de esos mismos emojis, recibe el mismo ícono, y eso está bien porque es el dibujo que eligió.
- El **color** respeta lo que el usuario cambió. Si el color guardado es todavía el original del seed para ese emoji (por ejemplo, Salud `#dc2626`), se usa el par oscuro/claro de la paleta de arriba. Si el usuario lo cambió con el selector de color, se usa su color en los dos modos. Así el selector sigue funcionando y las categorías sin tocar se ven como en Figma.
- Una categoría que el usuario cree con su propio emoji sigue mostrando ese emoji en el cuadro, con su color guardado.
- **Tipos de cuenta en Cuentas:** Landmark para banco, Smartphone para billetera y Banknote para efectivo, cada una con su color.

## Organización (rutas y secciones)

| Sección | Qué contiene | Viene de |
|---|---|---|
| **Inicio** `/` | Ver la pantalla Inicio abajo | DashboardPage |
| **Movimientos** `/movimientos` | Lista con búsqueda, filtros, crear, editar y eliminar | TransactionsPage |
| **Plan** `/plan/presupuesto`, `/plan/metas`, `/plan/deudas` | Selector de 3 partes arriba (Presupuesto · Metas · Deudas) y selector de mes a la derecha del título | BudgetsPage, GoalsPage, DebtsPage |
| **Cuentas** `/cuentas` | Total, lista de cuentas y "Ajustes" | SettingsPage (cuentas) |
| Ajustes → Categorías `/cuentas/categorias` | Gestionar categorías e ingresos fijos | CategoriesSection |
| Ajustes → Apariencia | Claro u oscuro. En el iPhone es una hoja; en el PC, un cambio en línea | dock de tema |
| Ajustes → Reportes `/cuentas/reportes` | Reportes completos | ReportsPage |
| Ajustes → Respaldo `/cuentas/respaldo` | Crear o restaurar respaldo y ruta de la base | BackupSection |

- Las rutas viejas (`/presupuestos`, `/metas`, `/deudas`, `/reportes`, `/configuracion`) redirigen a las nuevas.
- Los enlaces internos se actualizan: "Ver deudas" lleva a `/plan/deudas`, "Ver todas" a `/cuentas` y "Detalle" a `/cuentas/reportes`.

### Navegación en el iPhone (menos de 1024 px)
- Barra flotante como en Figma: cápsula de vidrio de 64 px de alto con 4 pestañas (ícono de 22 px y etiqueta de 10 px) y, a su derecha, el botón **+** redondo de 64 px.
- Va encima del contenido, separada del borde inferior por el área segura.
- El encabezado actual con logo y botón de tema desaparece. El tema pasa a Cuentas → Apariencia.

### Navegación en el PC (1024 px o más)
- Arriba, la misma cápsula de vidrio con las 4 secciones en horizontal (ícono y etiqueta en una sola línea) y, a la derecha, "Registrar" con el atajo Ctrl+N.
- A la izquierda, el logotipo con el nombre **Finanz**.
- El dock de la izquierda (Configuración y tema) desaparece, porque esas dos cosas ya viven en Cuentas.
- El contenido usa un ancho máximo con columnas donde quepan; ver cada pantalla.

## Pantallas

Para cada pantalla, Figma fija el aspecto. Lo que aparece abajo es lo que debe contener.

### Inicio
Orden de arriba a abajo:
1. **Selector de mes** en píldora ("Diciembre 2026 ˅"). Sin el botón del ojo.
2. **"Tienes en total"**: la cifra grande y "Sumando tus N cuentas".
3. **Resumen del mes:** "Te entró" en verde con flecha ↙ y "Gastaste" en naranja con flecha ↗. Debajo, una barra con el porcentaje gastado de lo que entró y la frase "Has gastado el X % de lo que te entró. Te quedan $Y".
   - Si no entró nada, la frase se adapta (por ejemplo "Este mes no te ha entrado plata todavía").
   - Si el gasto supera lo que entró, la frase dice cuánto te pasaste.
4. **Para repartir en {mes}:** la misma información y botones de hoy, con el nuevo estilo:
   - "Te falta recibir", con "Ya me llegó" y la fecha en rojo si está atrasada;
   - "Te falta pagar";
   - la cuenta "Tienes + Por recibir − Por pagar = Te queda libre".
   - Solo aparece cuando hay algo que recibir o pagar, como hoy.
5. **TUS CUENTAS · Ver todas:** tarjetas que se deslizan en horizontal en el iPhone. En el PC van en cuadrícula, sin desplazamiento.
6. **¿EN QUÉ SE TE FUE? · Detalle:** las categorías con más gasto en el mes, con su ícono, monto y barra relativa.
7. **Ojo con estos gastos** (presupuestos en alerta) y **Tus metas de ahorro**, como hoy, con el estilo nuevo. Solo aparecen si hay datos.

En el PC, los bloques 3 a 7 se reparten en dos columnas. Por ejemplo: resumen y Para repartir arriba a lo ancho, y cuentas y categorías lado a lado.

### Registrar (hoja o modal; hoy es `TransactionModal`)
- Encabezado "Cancelar · Nuevo movimiento".
- Selector Gasto / Ingreso / Entre cuentas y, debajo, "¿Cuánto?" con la cifra grande.
- **¿EN QUÉ?:** cuadrícula de 4 columnas con las categorías del tipo elegido (ícono y nombre corto). Si hay más de 8, se ven 7 más "Más" para desplegar el resto. Para transferencias, en lugar de categorías se eligen las cuentas de origen y destino.
- **¿DE QUÉ CUENTA SALIÓ?** (o "¿A QUÉ CUENTA ENTRÓ?" en ingresos): cuentas en chips.
- **Fecha:** chips "Hoy", "Ayer" y "Otra fecha"; esta última abre el selector de fecha actual.
- **Nota** opcional y botón ancho **"Guardar gasto · $X"** (o "Guardar ingreso" o "Guardar movimiento").
- Al editar, aparece "Eliminar", como hoy.
- Se conserva todo lo que hace hoy el modal: recuerda la última cuenta, Ctrl+N lo abre, Enter guarda y Esc cierra, más las validaciones actuales.

### Movimientos
- Título grande "Movimientos" y píldora de mes ("Dic ˅") con la opción "todos los meses" que existe hoy.
- Buscador y chips Todos / Gastos / Ingresos / Entre cuentas.
- Los filtros actuales de cuenta y categoría siguen en "Más filtros".
- **Agrupado por día:** encabezado "HOY · JUE 17", "AYER · MIÉ 16" o "LUN 14 DIC" con el total neto del día a la derecha (naranja si es negativo, verde si es positivo).
- **Cada fila:**
  - cuadro de ícono;
  - título: la nota si existe; si no, la categoría. En las transferencias, "Origen → Destino";
  - subtítulo: "Categoría · Cuenta". En las transferencias, "Entre cuentas · no es gasto";
  - monto: "− $" para gastos, "+ $" en verde para ingresos y gris para transferencias.
- Tocar una fila la abre para editarla, como hoy.
- Se conservan el total filtrado y los estados vacíos.

### Plan
- Título "Plan", píldora de mes y selector Presupuesto / Metas / Deudas.
- **Presupuesto:**
  - Tarjeta "Te queda para gastar este mes" con la suma de los límites menos lo gastado en esas categorías, la barra, "Usado $X" y "Límite $Y".
  - Fila "≈ $Z por día hasta fin de mes", que solo aparece cuando el mes mostrado es el actual.
  - "POR CATEGORÍA · Editar límites": cada fila lleva el ícono, "$420k de $500k" con cifras abreviadas, la barra del color de la categoría y "Quedan $X".
  - Si se pasó del límite: "Te pasaste $X", barra y texto en rojo.
  - Si va más rápido que el mes ("vas rápido", cuando el % usado es mayor que el % del mes transcurrido): texto en naranja.
  - Se conservan "Copiar presupuesto del mes anterior" y la edición de límites que existe hoy.
- **Metas:**
  - Tarjetas como en Figma: ícono, nombre, fecha límite o "Sin fecha límite", % a la derecha, "$ahorrado de $objetivo", barra, "Guardar plata" y "Sacar".
  - Si tiene fecha: "Guarda $X al mes para llegar a tiempo".
  - Al final, la tarjeta punteada "Nueva meta".
  - Se conservan las metas completadas y archivadas, el historial y la edición.
- **Deudas:** el contenido actual de DebtsPage con el lenguaje nuevo:
  - totales;
  - "Pagos fijos y cuotas de {mes}" con su estado (Pendiente, Pagado, Atrasado, "Empieza el X") y los botones Pagar y Editar;
  - "Lo que debes" y "Lo que te deben", con Abonar, Pagos (N) y Editar;
  - "Agregar".

### Cuentas
- Título "Cuentas" y tarjeta "Total en tus cuentas".
- **Lista de cuentas:** ícono según el tipo, nombre, tipo en texto pequeño, saldo y chevron. Tocar abre la edición actual (nombre, tipo, saldo inicial, archivar, eliminar si no tiene movimientos). Las archivadas van al final, atenuadas.
- "+ Agregar cuenta".
- **AJUSTES:** Categorías (con su número), Apariencia (muestra "Claro" u "Oscuro"), Reportes y Respaldo. Cada fila abre su pantalla interna, con flecha para volver.

### Reportes, Categorías, Respaldo y las demás hojas
Mismo contenido de hoy, restyled con las superficies, tipografía, barras e íconos nuevos. Incluye:
- RecurringIncomeModal, ConfirmIncomeModal, DebtModals, GoalModals y los formularios de cuenta y categoría;
- las gráficas de Recharts, con los colores nuevos.

## Nombre: Finanz
- Cambia a "Finanz":
  - `productName` y título de la ventana en `tauri.conf.json`;
  - `<title>` de `index.html`;
  - el texto del logotipo dentro de la app;
  - los textos que dicen "Mis Finanzas" (por ejemplo, el formato del respaldo y el nombre del archivo de respaldo);
  - `CLAUDE.md` y `docs/IPHONE.md`.
- **Respaldos:** solo cambia el nombre del archivo, que pasa a `finanz-respaldo-AAAA-MM-DD.json`, y los textos visibles ("no es un respaldo de Finanz"). La marca interna `format: "mis-finanzas-respaldo"` **no cambia**. Así, un respaldo hecho en la versión nueva se puede restaurar en un equipo que todavía tenga la vieja, y al revés; durante un tiempo el PC y el iPhone tendrán versiones distintas, porque el iPhone solo se actualiza desde la Mac.
- El identificador `com.jordan.misfinanzas` **no** cambia.
- **Instalador de Windows:** al cambiar `productName`, NSIS instala en otra carpeta (`AppData\Local\Finanz`) con otra entrada de desinstalación. La versión "Mis Finanzas" quedaría instalada al lado. Al entregar hay que desinstalar la vieja; sus datos no se tocan porque dependen del identificador. También hay que quitar el acceso directo viejo "Mis Finanzas.lnk" del Escritorio. Esto se hace con el permiso de Jordan.
- **iPhone:** el nombre bajo el ícono viene del proyecto de Xcode generado. En la Mac hay que volver a correr `npm run ios:init` (y volver a elegir el Team) o cambiar el nombre visible en Xcode. La guía `docs/IPHONE.md` lo explica.
- El ícono de la app (la "F") se mantiene.

## Restricciones
- Stack actual: Tauri 2, React 19, Tailwind 4, `motion` y lucide. Sin librerías de interfaz nuevas; solo se agrega la fuente Inter.
- La variante `max-lg:` (menos de 1024 px) separa el diseño del iPhone del de PC, como hoy.
- Sin cambios en `src/db/` salvo los textos y el formato del respaldo (aceptar ambos nombres). Todas las pruebas actuales deben seguir pasando.
- Interfaz 100 % en español de Colombia; dinero en COP entero. Las cifras abreviadas ("$420k") solo se usan donde Figma las muestra.
- Ventana mínima del PC: 1100×700.
- Rendimiento: el blur del vidrio en WebView2 y WKWebView debe verse fluido. Si una pantalla larga se pone lenta, se reduce el blur en las tarjetas internas.

## Decisiones que tomé (Jordan puede corregirlas)
- La marca interna de los respaldos no cambia, para que la versión vieja y la nueva puedan intercambiar respaldos.
- El color de una categoría que el usuario no haya cambiado se toma de la paleta de Figma; si lo cambió, se respeta el suyo.
- Gastos en **naranja** en lugar de rojo, como en Figma. El **rojo** queda para lo que está mal: límite superado, pago atrasado, saldo negativo y errores.
- Presupuesto: la tarjeta "Te queda para gastar", "≈ por día" y "vas rápido" solo reorganizan datos que ya existen; no son funciones nuevas.
- El cambio de tema sale del dock y del encabezado y pasa a Cuentas → Apariencia.
- Reportes deja de ser una pestaña y pasa a Cuentas → Ajustes, con acceso también desde "Detalle" en Inicio.

## Lo que queda a criterio de quien construye
- La estructura de componentes: cómo dividir `ui.tsx`, si crear `GlassCard`, `IconTile`, `TabBar` y demás.
- Los íconos exactos para Ocio, Ropa, Otros gastos y las categorías de ingreso, y sus colores, dentro de la paleta.
- La distribución en columnas del PC en cada pantalla, siguiendo el espíritu de Figma.
- La forma y el número exacto de los resplandores de fondo por pantalla.

## Cómo se verifica
- `tsc`, `vitest` y `lint` sin errores.
- Capturas de pantalla de la app en desarrollo en tamaño iPhone (390×844) y PC (1280×840), en modo oscuro y claro, comparadas con las pantallas de Figma: 01 Inicio, 03 Registrar, 04 Movimientos, 05 Presupuesto, 06 Metas y 07 Cuentas.
- Recorrido de las funciones actuales en la app de desarrollo para confirmar que siguen ahí y funcionan:
  - Ya me llegó y No va a llegar;
  - pagar una deuda;
  - abonar a una meta;
  - copiar el presupuesto del mes anterior;
  - respaldo;
  - Ctrl+N;
  - editar y eliminar un movimiento;
  - archivar una cuenta.
