# Instalar Finanz en el iPhone (desde una Mac, gratis)

La misma app se instala en el iPhone como una app normal. Funciona sin internet, y los datos quedan **solo en el iPhone**: no se sincronizan con el PC.

**Lo que hay que saber de la opción gratis:** Apple solo firma la app por **7 días**. Pasado ese tiempo la app no abre hasta que la vuelvas a instalar desde la Mac (paso 6, un par de minutos). **Reinstalar no borra tus datos.** Solo se pierden si borras la app del iPhone. Si pagas el Apple Developer Program (US$99 al año), la firma dura un año.

Para hacer cambios al código desde la Mac (y no solo instalar), mira `docs/MAC.md`.

---

## 1. Preparar la Mac (solo la primera vez)

1. Instala **Xcode** desde la App Store de la Mac. Es grande y puede tardar un rato.
2. Abre Xcode una vez y acepta lo que pida (licencia y componentes adicionales).
3. Abre **Terminal** y pega estos comandos, uno por uno:

   ```sh
   xcode-select --install
   ```

   Instala **Homebrew** (el instalador de programas para Mac) siguiendo lo que indica https://brew.sh y luego:

   ```sh
   brew install node cocoapods
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```

   Cierra y vuelve a abrir Terminal, y después:

   ```sh
   rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
   ```

4. En Xcode ve a **Xcode → Settings → Accounts**, toca **+** y entra con tu **Apple ID**. Aparecerá un equipo llamado "(Personal Team)".

5. Para que Xcode encuentre Node y Rust al compilar (si no, falla con `npm: command not found`), crea estos accesos directos. Pide la contraseña de la Mac:

   ```sh
   sudo mkdir -p /usr/local/bin && sudo ln -sf /opt/homebrew/bin/node /opt/homebrew/bin/npm ~/.cargo/bin/cargo ~/.cargo/bin/rustc ~/.cargo/bin/rustup /usr/local/bin/
   ```

## 2. Pasar el proyecto a la Mac

Copia el archivo **`Finanz - proyecto.zip`** del Escritorio del PC a la Mac (por correo a ti mismo, iCloud Drive desde icloud.com, Google Drive o una memoria USB; AirDrop no funciona desde Windows) y descomprímelo, por ejemplo en `Documentos/MisFinanzas`.

En Terminal, entra a esa carpeta e instala lo necesario:

```sh
cd ~/Documents/MisFinanzas
npm install
```

## 3. Crear el proyecto de iPhone (solo la primera vez)

```sh
npm run ios:init
```

Esto crea la carpeta `src-tauri/gen/apple` con el proyecto de Xcode.

## 4. Preparar el iPhone (solo la primera vez)

1. Conecta el iPhone a la Mac con el cable y toca **Confiar** en el iPhone.
2. En el iPhone: **Configuración → Privacidad y seguridad → Modo de desarrollador**, actívalo y deja que el iPhone se reinicie. Si esa opción no aparece, aparece después de hacer el paso 5 una vez.

## 5. Instalar la app

```sh
npm run ios:open
```

Esto compila la app y abre Xcode. En Xcode:

1. En la lista de la izquierda toca el proyecto (el primer elemento), luego el target **mis-finanzas_iOS** y la pestaña **Signing & Capabilities**. En **Team** elige tu "(Personal Team)".
   - Si Xcode dice que el identificador `com.jordan.misfinanzas` no está disponible, cámbialo ahí mismo por otro único, por ejemplo `com.tunombre.misfinanzas`.
2. Arriba, al lado del botón ▶, elige **tu iPhone** como destino.
3. Ve a **Product → Scheme → Edit Scheme… → Run** y en **Build Configuration** elige **Release**. Así la app queda completa en el teléfono y no depende de la Mac para abrir.
4. Toca **▶ (Run)**.

La primera vez Xcode también muestra "Copying OS library symbols" y luego "Extracting…": copia archivos del iPhone y tarda varios minutos. Deja el iPhone conectado y desbloqueado.

La primera vez el iPhone dirá que el desarrollador no es de confianza. Ve a **Configuración → General → VPN y gestión de dispositivos**, toca tu Apple ID y luego **Confiar**. Abre la app.

## Pasar tus datos del PC al iPhone

1. En el PC: **Cuentas → Respaldo → Crear respaldo** y guarda el archivo `mis-finanzas-respaldo-….json`.
2. Mándate ese archivo al iPhone (WhatsApp, correo o iCloud Drive) y guárdalo en la app **Archivos** ("Guardar en Archivos").
3. En el iPhone: **Cuentas → Respaldo → Elegir archivo…**, elige el respaldo y confirma.

Lo que había en el iPhone se reemplaza por lo del respaldo. Es una copia, no una sincronización: después cada equipo sigue por su lado. Para pasar del iPhone al PC es al revés: **Crear respaldo** en el iPhone abre "Compartir".

## 6. Cada 7 días (renovar)

Conecta el iPhone a la Mac, abre el proyecto en Xcode (o corre `npm run ios:open`) y toca **▶ (Run)**. La app se reinstala encima, con tus datos intactos.

## 7. Cuando haya una versión nueva

Copia el proyecto nuevo a la Mac (reemplaza la carpeta, pero **conserva** `src-tauri/gen/apple`, o vuelve a correr `npm run ios:init`), corre `npm install` y repite el paso 5. Tus datos en el iPhone se conservan.

## 8. Actualizar a Finanz (la app cambió de nombre)

La versión 0.6.0 se llama **Finanz** y tiene el diseño nuevo. **Tus datos se conservan**, porque el identificador de la app (`com.jordan.misfinanzas`) no cambió.

1. Copia `Finanz - proyecto.zip` a la Mac y descomprímelo encima de la carpeta anterior (conserva `src-tauri/gen/apple`).
2. Corre `npm install`.
3. Para que debajo del ícono diga **Finanz**, haz una de estas dos:
   - vuelve a correr `npm run ios:init` y elige tu Team otra vez, o
   - en Xcode, abre el proyecto (`npm run ios:open`), toca el target de la app › **General** y en **Display Name** escribe `Finanz`.
4. Repite el paso 5. La app se instala encima de la anterior, con tus datos.

---

### Problemas comunes

- **"No profiles for 'com.jordan.misfinanzas' were found"**: falta elegir el Team en el paso 5.1.
- **"Untrusted Developer"** en el iPhone: falta confiar en el desarrollador (paso 5, al final).
- **"npm: command not found"** al compilar en Xcode: falta el paso 1.5.
- **La app abre en blanco**: quedó en configuración Debug. Cámbiala a **Release** (paso 5.3) y vuelve a tocar ▶.
- **Límite de apps**: con una cuenta gratis caben hasta 3 apps instaladas así al mismo tiempo.
