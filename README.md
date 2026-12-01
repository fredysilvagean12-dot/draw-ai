# Draw AI

**Draw AI** es una aplicación nativa para Android construida con [Capacitor](https://capacitorjs.com/). Nombre oficial: **Draw AI**. `appId`: `com.drawai.app`.

Incluye:

1. **Modo Calco AR (cámara en vivo)** — cámara trasera en tiempo real + imagen superpuesta para calcar en papel. Controles: **Opacidad 0–100%**, **Zoom**, **Arrastre**, **Bloquear pantalla**, **Linterna**. Permisos nativos `CAMERA` y `FLASHLIGHT` en `android/app/src/main/AndroidManifest.xml`.
2. **Filtro Foto a Boceto** — elige cualquier imagen de la galería y se aplica un filtro en **HTML5 Canvas** para convertirla automáticamente en líneas de dibujo a lápiz. Incluye **5 plantillas SVG integradas**: `estrella.svg`, `corazon.svg`, `casa.svg`, `gato.svg`, `flor.svg`.
3. **Tutor Paso a Paso con Voz** — guía por voz en **español** con `@capacitor-community/text-to-speech`. Cuatro pasos: **Proporción → Silueta → Detalles → Sombras**.
4. **Identidad visual y Splash seguro** — nombre oficial **Draw AI**, ícono adaptativo limpio (lápiz estilizado con destello IA sobre fondo blanco/morado). Pantalla de inicio que **nunca se queda congelada**: protegida con `try/catch`, `Promise.resolve`, `.catch`, `.finally` y un `setTimeout` de seguridad; llama a `SplashScreen.hide()` si el plugin está disponible.
5. **Repositorio limpio** — `.gitignore` excluye `node_modules/`, `android/build/`, `android/app/build/`, `.gradle/`, artefactos `*.apk`, etc.

---

## Cómo funciona la app

La app es una **Capacitor Web App** con web assets en `www/` y plataforma Android nativa en `android/`.

### Modo Calco AR
- `www/index.html` contiene `<video id="camera">` + `<img id="overlay">`.
- `www/js/app.js` pide permiso de cámara y usa `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })`.
- `android/app/src/main/java/com/drawai/app/MainActivity.java`:
  - pide `Manifest.permission.CAMERA` en runtime;
  - extiende `BridgeWebChromeClient`;
  - sobrescribe `onPermissionRequest` para conceder `PermissionRequest.RESOURCE_VIDEO_CAPTURE`.
- `AndroidManifest.xml` declara `android.permission.CAMERA` y `android.permission.FLASHLIGHT`.
- **Opacidad**: slider 0–100 → `overlay.style.opacity`.
- **Zoom/Arrastre**: `transform: translate(...) scale(...)` + Pointer Events.
- **Bloquear pantalla**: bloquea orientación, mantiene pantalla activa (`navigator.wakeLock`) y evita arrastre/zoom accidental.
- **Linterna**: `track.applyConstraints({ advanced: [{ torch: true }] })` con `try/catch`; el permiso `FLASHLIGHT` está en el manifest.

### Foto a Boceto
- Selector `<input type="file" accept="image/*">`.
- Carga imagen en `<canvas>`, escala a máximo 1200px, obtiene `ImageData`.
- Filtro **color dodge**:
  1. escala de grises (`0.299R + 0.587G + 0.114B`);
  2. invierte;
  3. desenfoque de caja separable;
  4. `dodge = gray / (1 - blurred/255)`;
  5. contraste suave; salida PNG en `<canvas>`.
- **5 plantillas SVG integradas** en `www/templates/`, listas para usar en boceto y calco AR.

### Tutor con voz
- `@capacitor-community/text-to-speech`.
- `TextToSpeech.speak({ text, lang: 'es-ES', rate: 1.0, pitch: 1.0, volume: 1.0 })`.
- `TextToSpeech.stop()`.
- `try/catch`; fallback `SpeechSynthesis` solo si el plugin nativo no está.
- Pasos en español: **Proporción → Silueta → Detalles → Sombras**.

### Splash seguro
```js
Promise.resolve()
  .then(function () { /* init no bloqueante */ })
  .catch(function (e) { console.error(e); })
  .then(function () { hideSplash(); })
  .catch(function () { hideSplash(); });
```
Más `try/catch`, `setTimeout(hideSplash, 3000)`, listeners `error`/`unhandledrejection`, y `SplashScreen.hide()` protegido.

---

## Build automático en GitHub Actions

Workflow: `.github/workflows/build-apk.yml`.

- `actions/checkout@v5`
- `actions/setup-node@v5` (Node 22)
- `actions/setup-java@v5` (Temurin JDK 21)
- `android-actions/setup-android@v3`
- `npm ci`
- `npx cap sync android`
- `./gradlew assembleDebug --no-daemon`
- copia `android/app/build/outputs/apk/debug/app-debug.apk` → `app-debug.apk`
- `actions/upload-artifact@v4` sube artifact **`app-debug.apk`**.

Disparadores: `push`, `pull_request`, `workflow_dispatch`.

### Publicar repo
```bash
cd draw-ai
git init
git add .
git commit -m "Draw AI Capacitor Android"
gh repo create draw-ai --public --source=. --remote=origin --push
```
En GitHub: **Actions → Build APK → Run workflow**. Descarga el artifact **`app-debug.apk`**.

---

## Build local

Requisitos: **Node.js 22+**, **npm**, **JDK 21**, **Android SDK**, Gradle wrapper.

```bash
cd draw-ai
npm install
npx cap sync android
cd android
./gradlew assembleDebug
```

APK debug:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

### Scripts
```bash
npm run build   # npx cap sync android
npm run sync    # npx cap sync android
npm run android # npx cap open android
```

---

## Permisos Android

`android/app/src/main/AndroidManifest.xml`:
- `android.permission.INTERNET`
- `android.permission.CAMERA`
- `android.permission.FLASHLIGHT`
- `uses-feature android.hardware.camera` (`required=false`)
- `uses-feature android.hardware.camera.flash` (`required=false`)

**CAMERA** se solicita en runtime en `MainActivity`. **FLASHLIGHT** está declarado; `FLAG_KEEP_SCREEN_ON`/wake lock y `screen.orientation.lock` se usan con `try/catch`. No se declaran permisos innecesarios. No se usa `getUserMedia` audio.

---

## Estructura

```
draw-ai/
  .github/workflows/build-apk.yml
  .gitignore
  README.md
  package.json
  package-lock.json
  capacitor.config.json
  www/
    index.html
    css/styles.css
    js/app.js
    templates/estrella.svg
    templates/corazon.svg
    templates/casa.svg
    templates/gato.svg
    templates/flor.svg
  android/
    app/src/main/AndroidManifest.xml
    app/src/main/java/com/drawai/app/MainActivity.java
    app/src/main/res/...
    ...
```

---

## Capacitor

`capacitor.config.json`:
- `appName`: `Draw AI`
- `appId`: `com.drawai.app`
- `webDir`: `www`
- `server.androidScheme`: `https`
- `SplashScreen` seguro
- `TextToSpeech`

Plugins:
- `@capacitor/android`
- `@capacitor/core`
- `@capacitor/splash-screen`
- `@capacitor-community/text-to-speech`
- `@capacitor/cli` (dev)

---

## Licencia

MIT.
