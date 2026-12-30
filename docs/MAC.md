# Trabajar en Finanz desde la Mac

Esta guía sirve para hacer cambios a Finanz en la Mac (con Claude Code o a mano) y que el proyecto siga igual que en el PC: mismo historial de cambios, mismas reglas y mismas pruebas. Al terminar, los cambios vuelven al PC para hacer el instalador de Windows.

La Mac ya debe tener todo lo de la sección 1 de `docs/IPHONE.md` (Xcode, Node, Rust, CocoaPods).

---

## 1. Traer el proyecto de GitHub (solo la primera vez)

El proyecto está en https://github.com/javpisito/finanz con todo su historial.

1. Si ya tenías la carpeta `~/Documents/Finanz`, guárdala con otro nombre (su historial es el anterior y no se mezcla con el de GitHub):

   ```sh
   mv ~/Documents/Finanz ~/Documents/Finanz-viejo
   ```

2. Entra a GitHub y clona el proyecto:

   ```sh
   brew install gh
   gh auth login
   cd ~/Documents
   gh repo clone javpisito/finanz Finanz
   cd Finanz
   git config user.name "Jordan"
   git config user.email "244241633+javpisito@users.noreply.github.com"
   npm install
   ```

   El repositorio es **público**: ese correo es el privado de GitHub, para que el tuyo no quede a la vista en los commits.

3. Trae el proyecto de iPhone que ya tenías firmado (no está en GitHub porque se crea en la Mac):

   ```sh
   mkdir -p src-tauri/gen
   cp -R ~/Documents/Finanz-viejo/src-tauri/gen/apple src-tauri/gen/
   ```

   Si esa carpeta no existe, corre `npm run ios:init` y vuelve a elegir tu Team (paso 5 de `docs/IPHONE.md`).

4. Revisa que todo esté bien con `npm test`.

---

## 2. Reglas de trabajo (las mismas del PC)

Las reglas del proyecto están en **`CLAUDE.md`**, en la raíz. Claude Code lo lee solo al abrir la carpeta. Resumen:

- **Idioma:** código en inglés, comentarios en español, la app en español de Colombia. Pídele a Claude: *"Respóndeme siempre en español"* (esa preferencia estaba guardada solo en el PC).
- **Dinero** como entero en pesos (nunca decimales). **Fechas** `YYYY-MM-DD`. Todo el SQL va en `src/db/`.
- **Una rama por cambio.** Nunca trabajes directo en `main`:

  ```sh
  git checkout -b nombre-del-cambio
  ```

- **Primero la prueba.** Para cualquier cálculo o regla nueva: escribir la prueba en `src/lib/*.test.ts` o `src/db/*.test.ts`, verla fallar, y después hacer el cambio.
- **Antes de cada commit**, todo en verde:

  ```sh
  npm test
  npx tsc -b
  npm run lint
  ```

- **Mirar la app** después de cada cambio visible:
  - escritorio: `npm run tauri dev`;
  - iPhone: `npm run tauri ios dev` (abre el simulador) o instalar en el teléfono con `npm run ios:open`.
  Revisa modo claro y oscuro.
- **Commits** con mensaje corto en español que diga qué cambió para la persona, por ejemplo `Metas: mostrar cuánto falta`. Si los hace Claude, terminan con la línea `Co-Authored-By` que Claude agrega.
- **No cambiar** el identificador `com.jordan.misfinanzas`: si cambia, el iPhone lo toma como otra app y no ve tus datos.
- **Si hay una migración nueva** de base de datos: subir `SCHEMA_VERSION` en `src/db/backup.ts` y actualizar las tablas en `CLAUDE.md`.

Cuando el cambio esté listo y probado, únelo a `main`:

```sh
git checkout main
git merge nombre-del-cambio
npm test
```

### Nueva versión

Si el cambio va a salir como versión nueva (por ejemplo 0.7.0), sube el número en los tres archivos:

- `src-tauri/tauri.conf.json` → `"version"`
- `src-tauri/Cargo.toml` → `version`
- `src-tauri/Cargo.lock` → la entrada `name = "mis-finanzas"`

y haz un commit `Finanz 0.7.0`.

---

## 3. Instalar en el iPhone

Igual que siempre: `npm run ios:open` y ▶ en Xcode (paso 5 de `docs/IPHONE.md`). Tus datos del iPhone se conservan.

---

## 4. Pasar cambios entre la Mac y el PC

Antes de empezar a trabajar, en cualquiera de los dos equipos:

```sh
git checkout main
git pull --ff-only
```

Al terminar, con todo unido en `main` y las pruebas en verde:

```sh
git push
```

La Mac **no puede hacer el instalador de Windows** (`.exe`). En el PC, después de `git pull --ff-only`:

```powershell
npm install
npm test
npm run tauri build
```

**Importante:** nunca subas respaldos (`mis-finanzas-respaldo-….json`) ni la base de datos (`finanzas.db`): el repositorio es público y ahí están tus movimientos.

---

## 5. Tus datos

La app de prueba (`npm run tauri dev`) usa su propia base de datos en la Mac. Tus datos reales están en el PC y en el iPhone, y se pasan de uno a otro con **Cuentas → Respaldo**.
