# PWA de Charadas Express — revisión de paridad

Esta rama comparte la interfaz y el motor de partidas de la versión nativa, pero usa APIs web específicas para sensores, audio y caché. El juego principal publicado no se cambia en esta revisión.

## Construcción reproducible

Desde `native/`:

```sh
npm ci
npm test
PWA_BASE_PATH=/charadas-express/preview npm run bundle:pwa
PWA_BASE_PATH=/charadas-express/preview npm run test:web
```

El resultado `dist-web/` contiene HTML, JavaScript, iconos 180/192/512 px, fuentes, WAV locales, manifiesto y service worker versionado por contenido. Servirlo en HTTPS bajo el path configurado, con la barra final. El caché se limita al scope, no borra el de la PWA antigua. Al instalar, usar Safari → Compartir → Agregar a pantalla de inicio; en Android, Instalar aplicación. Una primera carga con conexión es necesaria. Las pantallas de configuración son adaptables; la ronda exige horizontal y pausa si vuelve a vertical.

El audio web utiliza un solo AudioContext iniciado con un toque (requisito de Safari) y las seis grabaciones PCM originales de la app. El adaptador usa [la convención W3C de aceleración incluyendo gravedad](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/accelerationIncludingGravity), cuyo Z es positivo con la pantalla hacia arriba, y la transforma al motor nativo (+Z hacia el suelo). Resta aceleración lineal; usa orientación como alternativa, reinicia estado al cambiar fuente o tras un hueco de muestras, y pide ambos permisos dentro del toque original. Si no hay señal/permiso, conserva controles manuales.

## QA del 27 de diciembre de 2026

- 21/21 pruebas unitarias: incluyendo 5 pruebas adaptador web (signos, orientación, permisos, prioridad y gesto).
- Chromium: configuración en seis tamaños, 4 tamaños horizontales de ronda y tarjetas extremas; inicio en vertical bloqueado, pausa al rotar y reanudación, pausa por interrupción; partida de tres equipos x dos rondas con empate y persistencia; 37 llamadas de audio decodificado, mute; instalación HTML/manifiesto/iconos verificados; recarga completamente offline y juego con tarjetas largas y audio offline; permisos web simulados con eventos DeviceMotion despachados al DOM y rechazo con fallback manual. Sin errores JavaScript.
- WebKit de Playwright se descargó pero el host no tiene `libgtk-4.so.1` y `libgraphene-1.0.so.0`; no fue posible iniciar el motor. Chromium no sustituye Safari/iOS físico.

## Aceptación física antes de reemplazar el juego principal

1. Abrir el preview HTTPS directamente en Safari, conceder permiso de movimiento.
2. Jugar ambos agarres horizontales, pantalla al suelo = acierto y al cielo = pasar; probar retorno automático, gestos rápidos y bloqueo vertical.
3. Comprobar sonidos audibles, silencio de la app y regreso desde segundo plano.
4. Instalar en pantalla de inicio, cerrar, reabrir sin conexión, cargar un equipo de 12 y una tarjeta larga.
5. Repetir Android Chrome si está disponible. Solo después de aceptar, considerar reemplazar la raíz de Pages.

No requiere membresía Apple, cuentas Expo de jugadores ni un build nativo firmado.

## Corrección de calibración por dispositivo (27 de diciembre)

El propietario probó Safari físico y reportó que arriba/abajo aparecían invertidos. El estándar de navegador no basta para asumir la polaridad real. La PWA ahora exige una única secuencia guiada de centro, pantalla al suelo, centro y pantalla al cielo para cada fuente de sensor antes de aceptar gestos. Guarda solo el signo ±1 localmente. Nunca puntúa una fuente sin calibrar y conserva fallback manual. La app nativa mantiene su mapeo original.

QA: 22 tests, Chromium E2E con ambas polaridades de eventos DeviceMotion reales despachados al DOM, calibración inicial y reapertura persistente, además de las pruebas offline, orientación, sonido, equipos y acceso denegado. Verificar nuevamente en el iPhone del propietario. El preview corregido usa el scope independiente `https://jonmatum.github.io/charadas-express/preview-v2/` para impedir que el service worker del primer preview devuelva código antiguo.

## Promoción de la versión aceptada a producción

El propietario confirmó que el PWA corregido funciona bien en su iPhone. Se preparó el lanzamiento raíz con `PWA_BASE_PATH=/charadas-express`; los previews anteriores se conservan. El botón invoca el diálogo de instalación si el navegador ofrece un evento o API de instalación, de lo contrario explica el menú de Safari, que requiere confirmación del usuario. El worker raíz no intercepta la navegación de los previews; la etiqueta offline solo se muestra cuando la caché propia está activa.

QA: 22 tests unitarios, Chromium E2E con calibración legible incluso en horizontal compacto, ambas polaridades, persistencia, permisos denegados, instalación mediante API simulada, modo equipos, audio, pausa vertical, offline y aislamiento de rutas. Dos pruebas de humo del artefacto publicado. No equivale a una instalación independiente desde TestFlight.
