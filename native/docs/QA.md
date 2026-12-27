# Informe de QA — Charadas Express Native

**Fecha:** 27 diciembre de 2026. Rama de revisión `native-expo` (Pages continúa en `main`). Expo SDK 58.1.5, React Native 0.88.2, React 19.3.0.

## Resultados reproducibles

| Área | Resultado | Qué se verificó |
| --- | --- | --- |
| Lógica | 9/9 | Turnos justos de hasta 12 equipos, 2 rondas, agotamiento/reciclaje de mazos, puntuación, empate, doble finalización, sesión inválida y tamaño de tarjeta. |
| Sensor | Aprobado, simulado | Horizontal en ambas direcciones y vertical, vector gravedad, centro antes de un gesto, calibración de signo invertido, rotación en el plano sin acierto accidental. |
| Render y navegación | Aprobado, Chromium con React Native Web | Inicio en seis tamaños; controles del turno en seis tamaños; dos tarjetas extremas de hasta 100 caracteres en cinco tamaños. |
| Partida completa | Aprobado, Chromium | Sol/Luna/Mar, seis turnos en orden justo (dos vueltas), aciertos/pases, empate, clasificación y recuperación de partida finalizada tras recarga. |
| Interrupciones | Aprobado, Chromium | Simulación de cambio de visibilidad/AppState: pausa conserva el tiempo y requiere tap explícito para continuar. |
| Audio | Aprobado, automatizado | Seis clips PCM WAV originales diferenciados; 36 llamadas de reproducción web resueltas, cuatro o más fuentes distintas, mute comprobado. El navegador headless no comprueba audibilidad física. |
| Errores en navegador | 0 errores de página en ejecución final | Se encontró una excepción del wake lock en el primer recorrido y se corrigió: sólo se usa el hook nativo durante juego o cuenta regresiva. |
| Exports de Expo | iOS, Android y web correctos | Metro compila y empaqueta JS/Hermes y los seis recursos de sonido, icono y fuente de iconos. No equivale a firmar ni ejecutar un IPA/APK. |
| Auditoría npm | 0 altas/críticas; 3 moderadas | Una cadena de dependencia de fingerprinting Expo → minimatch. Issue [#5](https://github.com/jonmatum/charadas-express/issues/5); sin downgrade mayor ni override incompatibles. |

Se detectaron y corrigieron durante QA: excepción de wake lock en web, posiciones de empate incorrectas en la tabla, riesgo de texto largo recortado, validación de partidas guardadas y comportamiento durante interrupción. Los botones de respaldo siguen disponibles cuando no hay sensor.

## Capturas reales de React Native Web (no simulador iOS)

![Inicio vertical](qa/home-390x844.jpg)

![Partida horizontal](qa/play-844x390.jpg)

![Clasificación final](qa/leaderboard.jpg)

## Reproducir

```sh
npm ci
npm test
npm run bundle:ios
npm run bundle:android
npm run bundle:web
npx playwright install chromium
npm run test:web
npm audit
```

El tester web sirve el export local por loopback y genera capturas en `qa-output/`. Sólo utiliza datos de ejemplo; no llama a servicios de cuenta/distribución.

## Pendiente antes de aceptar la versión nativa como lista para la familia

- IPhone físico: abrir desde Expo Go o una app firmada; probar permiso y movimiento en ambos agarres horizontales, calibración, audio audible (silencio del sistema y toggle), vertical/horizontal con notch, interrupciones reales y vuelta al inicio; confirmar tamaños de letra y navegación.
- Probar en Android físico e iPad cuando estén disponibles.
- Instalación independiente sin App Store: Xcode con Apple ID o distribución Ad Hoc debidamente autorizada. No se ha generado una app firmada, iniciado un servicio pagado ni publicado a App Store.
- Probar sin internet después de instalar una build nativa independiente; Expo Go necesita conexión al servidor de desarrollo.
- Evaluar los reportes de PWA en [#1](https://github.com/jonmatum/charadas-express/issues/1) separadamente. No afirmar que el problema de Safari está resuelto hasta reproducirlo.

**Estado:** código listo para revisión y piloto local. No declarar aceptación física hasta cumplir el checklist [#4](https://github.com/jonmatum/charadas-express/issues/4).
