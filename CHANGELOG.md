# Changelog — Draw AI

Todas las versiones destacadas de Draw AI se documentan aquí.

## [1.2.4] — 2026-12-07

### Arreglos visuales y barras del sistema

- **Barras del sistema Android fijas**:
  - `android/app/src/main/res/values/styles.xml`: se agregaron `android:windowOptOutEdgeToEdgeEnforcement` (`true`), `android:statusBarColor` (`#5B3CC4`), `android:navigationBarColor` (`#FFFFFF`) y `android:windowLightNavigationBar` (`true`) en `AppTheme`, `AppTheme.NoActionBar` y `AppTheme.NoActionBarLaunch`.
  - `MainActivity.java`: se añadió `WindowCompat.setDecorFitsSystemWindows(getWindow(), true)` después de `super.onCreate(savedInstanceState)` para evitar invasión de la barra de estado superior y de los botones de navegación inferiores.
- **Visor AR sin botón Play ni recuadro gris**:
  - `<video id="camera">` permanece oculto (`display: none`) mientras la cámara está apagada y pasa a `display: block` al iniciar la cámara, eliminando el icono negro de Play de Android WebView.
  - `assets/preview-chica.jpg` se muestra en un `<img id="arPreview">` dedicado al 100% (`width: 100%; height: 100%; object-fit: cover;`) sin borde punteado ni fondo gris, y desaparece por completo al tocar "Iniciar cámara", elegir una plantilla SVG o subir una imagen.

## [1.2.3] — 2026-12-07

### Limpieza de interfaz

- **Pie de página simplificado**: se eliminó `"Capacitor"` del texto inferior en `www/index.html` y `android/app/src/main/assets/public/index.html`, dejándolo como `"Draw AI · Android"`.

## [1.2.2] — 2026-12-07

### Ajuste visual: plantilla SVG "Flor"

- **Grosor de trazo unificado**: las dos hojas de la Flor se cambiaron de `stroke-width="3"` a `stroke-width="4"` para coincidir exactamente con el estilo de línea morada (`#7C4DFF`) y grosor de trazo de Estrella, Corazón y Gato.
- **Sincronización de assets**: `android/app/src/main/assets/public/` sincronizado con `www/` y desbloqueado en `.gitignore` para que los archivos estén disponibles en el repositorio.

## [1.2.1] — 2026-12-07

### Corrección crítica: cierre inmediato al iniciar (ClassNotFoundException)

- **Coherencia de paquete**: `MainActivity.java` se movió del paquete `com.drawai.app` a `com.fredysilva.drawai` para coincidir exactamente con el `namespace` y `applicationId` de `android/app/build.gradle`. Esto elimina el `ClassNotFoundException` que causaba el cierre inmediato al abrir la app en Android 10+.
- `strings.xml`: `package_name` y `custom_url_scheme` actualizados a `com.fredysilva.drawai`.
- `capacitor.config.json` (raíz y assets): `appId` actualizado a `com.fredysilva.drawai`.
- `AndroidManifest.xml`: `android:name=".MainActivity"` resuelve correctamente a `com.fredysilva.drawai.MainActivity` gracias al `namespace` consistente.

## [1.2.0] — 2026-12-07

### Firma digital de producción (release)

- **applicationId único**: cambiado de `com.drawai.app` a `com.fredysilva.drawai` en `android/app/build.gradle` para evitar conflictos en Google Play Store.
- **signingConfigs release**: configurado en `android/app/build.gradle` para leer `key.properties` (sin contraseñas en texto plano). Si `key.properties` no existe, el release compila sin firmar.
- **Secretos de GitHub configurados** (nunca se suben al repositorio):
  - `KEYSTORE_BASE64`: keystore `.jks` de BlueSky codificado en Base64.
  - `KEY_ALIAS`: `bluesky`.
  - `KEY_PASSWORD` y `STORE_PASSWORD`: contraseñas de la clave y del keystore.
- **Workflow de GitHub Actions** (`.github/workflows/build-apk.yml`): decodifica el keystore desde `KEYSTORE_BASE64`, crea `key.properties` temporal, compila `assembleDebug` + `bundleRelease` firmado, y sube ambos artefactos:
  - `app-debug.apk` → instalación directa.
  - `app-release.aab` → listo para Google Play Store.

## [1.1.0] — 2026-12-07

### Mejoras visuales y de compatibilidad

- **Safe Area / barra de estado**: el diseño CSS respeta los márgenes del sistema mediante `env(safe-area-inset-top)` en el header y `env(safe-area-inset-bottom)` en el contenido, evitando que el scroll, las pestañas o el pie de página invadan la barra de estado (hora, notificaciones, batería) ni los botones de navegación de Android. Se agregó configuración de `StatusBar` en `capacitor.config.json` (color morado `#7C4DFF`, estilo claro, sin superposición).
- **Rediseño de plantilla SVG "Flor"**: el icono de Flor se reemplazó por un diseño limpio y estético de flor real con pétalos definidos, centro y tallo con hojas, siguiendo el mismo estilo de línea morada (`#7C4DFF`) que Estrella, Corazón y Gato.
- **Vista previa en el visor**: se añadió `www/assets/preview-chica.jpg` como imagen de vista previa por defecto en el recuadro del visor (`<img id="overlay">` con `object-fit: cover`), reemplazando el estado vacío. Se eliminó la barra inferior oscura con el texto "Toca 'Iniciar cámara'.". El botón morado "Iniciar cámara" permanece totalmente funcional.
- **Compatibilidad Android 10+**: `minSdkVersion` ajustado de 24 a 29 en `android/variables.gradle`. Los permisos de cámara (`CAMERA`) y el selector de archivos funcionan correctamente desde Android 10 hasta las versiones actuales.

### Compilación en GitHub Actions

- El workflow `.github/workflows/build-apk.yml` ahora genera dos artefactos:
  - **APK de prueba** (`app-debug.apk`) para instalación directa (`assembleDebug`).
  - **Android App Bundle** (`app-release.aab`) listo para Google Play Store (`bundleRelease`).
- Ambos archivos quedan disponibles como **Artifacts descargables** al finalizar con éxito.

### Correcciones

- Se eliminó el texto técnico "(bondedDevices vacío)" de la sección de dispositivos vinculados (mensaje más limpio y amigable).
