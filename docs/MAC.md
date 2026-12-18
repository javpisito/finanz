# Trabajar en Finanz desde la Mac

Esta guía sirve para hacer cambios a Finanz en la Mac (con Claude Code o a mano) y que el proyecto siga igual que en el PC: mismo historial de cambios, mismas reglas y mismas pruebas. Al terminar, los cambios vuelven al PC para hacer el instalador de Windows.

La Mac ya debe tener todo lo de la sección 1 de `docs/IPHONE.md` (Xcode, Node, Rust, CocoaPods).

---

## 1. Pasar el proyecto con su historial (solo la primera vez)

El zip `Finanz - proyecto.zip` trae los archivos pero **no el historial** de cambios (git). Para trabajar en la Mac usa el archivo **`Finanz.bundle`**, que es el proyecto completo con todo su historial.

1. Copia `Finanz.bundle` del Escritorio del PC a la Carpeta de descargas de la Mac (correo, iCloud Drive, Google Drive o USB).
2. En Terminal:

   ```sh
   cd ~/Documents
   git clone ~/Downloads/Finanz.bundle Finanz
   cd Finanz
   git remote remove origin
   git config user.name "Jordan"
   npm install
   ```

3. Trae el proyecto de iPhone que ya tenías firmado (no viaja en el bundle porque se crea en la Mac):

   ```sh
   cp -R ~/Documents/MisFinanzas/src-tauri/gen/apple src-tauri/gen/
   ```

   Si esa carpeta no existe, corre `npm run ios:init` y vuelve a elegir tu Team (paso 5 de `docs/IPHONE.md`).

4. Revisa que todo esté bien:

   ```sh
   git log --oneline -3
   npm test
   ```

   Debe mostrar los últimos cambios (el más reciente: "Guía para trabajar desde la Mac") y todas las pruebas en verde.

Desde ahora trabaja **en `~/Documents/Finanz`**. La carpeta vieja `MisFinanzas` ya no se usa.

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

## 4. Devolver los cambios al PC

La Mac **no puede hacer el instalador de Windows** (`.exe`); eso se hace en el PC.

1. En la Mac, con todo unido en `main`:

   ```sh
   cd ~/Documents/Finanz
   git bundle create ~/Desktop/Finanz-mac.bundle main
   ```

2. Pasa `Finanz-mac.bundle` al Escritorio del PC.
3. En el PC (o pídeselo a Claude en el PC):

   ```powershell
   cd C:\Users\javp1\Desktop\Apps\Finanz
   git pull --ff-only C:\Users\javp1\Desktop\Finanz-mac.bundle main
   npm install
   npm test
   npm run tauri build
   ```

**Importante:** no hagas cambios en el PC y en la Mac al mismo tiempo. Si haces algo en el PC después, haz un `Finanz.bundle` nuevo desde el PC (`git bundle create Finanz.bundle --all`) y en la Mac tráelo con:

```sh
git pull --ff-only ~/Downloads/Finanz.bundle main
```

---

## 5. Tus datos

La app de prueba (`npm run tauri dev`) usa su propia base de datos en la Mac. Tus datos reales están en el PC y en el iPhone, y se pasan de uno a otro con **Cuentas → Respaldo**.
