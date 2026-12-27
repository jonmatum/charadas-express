# Charadas Express — aplicación nativa

Proyecto Expo / React Native para jugar charadas en familia. La PWA existente permanece en la rama `main` y en [GitHub Pages](https://jonmatum.github.io/charadas-express/).

## Características

- Una sola pantalla y varios jugadores: modo rápido o 2–12 equipos, 1–10 rondas y clasificación final. Nombres y puntuación guardados localmente.
- 300+ palabras originales en español, categorías tradicionales y tarjetas personalizadas.
- Aplicación nativa configurada en horizontal. Pantalla de juego bloqueada si se gira a vertical: espera alineación y pausa el tiempo hasta volver a horizontal.
- Inclinación nativa a partir de la gravedad aislada de la aceleración de la mano. Pantalla hacia el suelo = acierto (+Z), pantalla hacia el cielo = pasar (−Z). Alineación estable, umbrales de inclinación y retorno al centro; los gestos en vertical, giros dentro del plano y picos breves se rechazan. Botones de respaldo disponibles en horizontal.
- Efectos de sonido originales, pregrabados localmente y reproducidos con Expo Audio; control de silencio, vibración opcional. No requiere micrófono.
- Interfaz sin emojis: iconos vectoriales, áreas seguras, tamaños táctiles, tipografía y etiquetas de accesibilidad.

## Ejecutar y probar en el iPhone

Requisitos: Node.js compatible con Expo SDK 58, npm y un iPhone con la versión compatible de Expo Go. Si Expo Go de tu dispositivo no admite SDK 58, usa un development build local con Xcode.

```sh
git clone --branch native-expo https://github.com/jonmatum/charadas-express.git
cd charadas-express/native
npm ci
npm test
npx expo start --lan
```

Con la Mac y el teléfono conectados a la misma red, escanea el código QR en Expo Go. El proyecto no se publica en App Store; Expo Go es únicamente un contenedor de desarrollo que debe estar instalado previamente. La prueba necesita un servidor de desarrollo disponible.

### Instalar una app independiente sin distribuir públicamente

En una Mac con Xcode, conecta tu iPhone, inicia sesión en Xcode con tu cuenta de Apple y selecciona tu Personal Team. Activa el modo de desarrollador del iPhone cuando el sistema lo solicite.

```sh
npx expo prebuild --platform ios
npx expo run:ios --device
```

Xcode puede requerir seleccionar el equipo de firma y el dispositivo. Con una cuenta gratuita, Apple exige renovar la firma periódicamente (las provisiones gratuitas vencen en siete días). Si se desea distribuir la app independiente mediante un enlace privado a dispositivos registrados, usar un build Ad Hoc requiere un Apple Developer Program y configurar firma; esa distribución no está configurada ni se ha pagado.

### Beta privada por TestFlight (sin publicar en App Store)

Requisitos: cuenta de Expo y membresía activa de Apple Developer con acceso a App Store Connect. La aplicación usa el bundle ID `com.jonmatum.charadasexpress`. El primer build debe vincularse a un proyecto Expo de la cuenta propietaria y configurar firma iOS; no incluir credenciales, tokens o claves privadas en Git.

Desde `native/`, con las dependencias instaladas:

```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production
```

Selecciona la compilación firmada de este proyecto. El perfil usa distribución de tienda (requisito de TestFlight, no significa lanzamiento público) e incrementa automáticamente el número de build. Antes de compilar, verifica que el plan de Expo tenga un build disponible sin costo adicional; la firma y la carga requieren autorización de las cuentas correspondientes. EAS puede generar la firma y el registro de App Store Connect durante el primer proceso; conserva la titularidad y credenciales en las cuentas del propietario.

Una vez procesado en [App Store Connect](https://appstoreconnect.apple.com/), abre la ficha de la app → TestFlight, resuelve cualquier revisión de cumplimiento de exportación aplicable, crea un grupo interno y añade el propio usuario de App Store Connect como tester. La invitación llega por correo: ábrela desde el iPhone con TestFlight instalado. No agregues familiares a roles administrativos; si necesitan instalar en otro dispositivo, usa pruebas externas por invitación privada tras la revisión beta de Apple. Los builds de TestFlight caducan a los 90 días.

No existe aún un build firmado, una carga ni una invitación verificada. No se debe elegir publicación pública, ni activar auto-publicación. Validar las pruebas de dispositivo real a continuación, tanto en vertical como en horizontal (aunque el sistema no permita bloquear orientación).

## Validación

```sh
npm test
npm run bundle:ios
npm run bundle:android
```

Los tests de Node cubren rotación justa de hasta 12 equipos, mazos aleatorios, puntuación, doble finalización, prueba guiada y gestos simulados para ambos lados del horizontal, con rechazo de postura vertical, inclinaciones rápidas, cambios de lado y aceleración de la mano. La exportación de Expo valida el bundle JavaScript y recursos nativos, no ejecuta ni firma una aplicación iOS/Android. El [informe de QA](docs/QA.md) documenta los resultados y la cobertura real. Para repetir las pruebas del render React Native Web:

```sh
npx playwright install chromium
npm run bundle:web
npm run test:web
```

El script prueba el export web local y genera capturas en `qa-output/`; no requiere servicios externos ni publica la app.

### Checklist de dispositivo real

- [ ] Abrir la app en iPhone: inicio horizontal, editar 12 equipos, elegir mazo y tiempo. Si el sistema impide rotar la interfaz, indicar cómo desbloquearla.
- [ ] Probar movimiento: obtener las tres confirmaciones (centro, abajo, arriba), sostener el dispositivo horizontal en ambos lados, sin puntos cuando solo se rota el teléfono en su plano.
- [ ] Iniciar ronda: tamaño de palabra, botones, notch, temporizador y estado de orientación; probar textos largos, incluyendo tamaño de teléfono pequeño.
- [ ] Escuchar cuenta regresiva, acierto, pase, fin y prueba de sonido tanto con el interruptor de sonido en iOS normal como en silencio; confirmar que silencio dentro de la app no reproduce efectos.
- [ ] Salir al inicio/otra app durante una ronda, regresar y verificar pausa y reanudación sin sumar puntos dobles.
- [ ] Hacer una partida de tres equipos y dos rondas, comprobar turnos y resultados, incluyendo empate.
- [ ] Reabrir después de finalizar un turno, comprobar partida guardada; probar sin red usando una app nativa instalada y no el servidor de Expo Go.
- [ ] Repetir pruebas relevantes en Android y iPad cuando se disponga de los dispositivos.

Estado inicial: la aceptación física todavía es pendiente. Issues [#2](https://github.com/jonmatum/charadas-express/issues/2), [#3](https://github.com/jonmatum/charadas-express/issues/3) y [#4](https://github.com/jonmatum/charadas-express/issues/4).
