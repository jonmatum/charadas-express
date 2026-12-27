# Charadas Express

[Jugar e instalar Charadas Express](https://jonmatum.github.io/charadas-express/)

Juego familiar para pasar un teléfono de persona a persona. Sin anuncios ni cuentas de jugadores. Modos rápido y por equipos (2–12 equipos, rondas configurables), palabras originales, mazos personalizados, efectos de sonido e iconos vectoriales.

## Cómo jugar

1. Elegí la categoría, duración y equipos.
2. Colocá el teléfono horizontal en la frente, pantalla hacia el grupo. En la PWA, la primera vez con sensores, seguí la calibración guiada: centro, suelo, centro, cielo.
3. Inclinar la pantalla hacia el suelo registra un acierto; inclinarla hacia el cielo pasa la palabra. Volvé al centro. También se puede jugar con botones.
4. La ronda espera la posición horizontal y se pausa al girar a vertical.

## Instalar sin App Store

- iPhone: abrir en Safari, pulsar Compartir → Agregar a pantalla de inicio → Abrir como app web (si aparece) → Agregar.
- Android y navegadores compatibles: el botón de instalación abre el diálogo del sistema cuando está disponible. Si no, sigue el menú de instalación del navegador.

La primera carga con conexión precachea los archivos locales. El juego puede funcionar sin internet después. No exige una suscripción.

## Código y QA

- Fuente compartida Expo/React Native: [rama pwa-next](https://github.com/jonmatum/charadas-express/tree/pwa-next/native) y [PR #8](https://github.com/jonmatum/charadas-express/pull/8); fuente nativa independiente [PR #6](https://github.com/jonmatum/charadas-express/pull/6).
- Revisión de lanzamiento: `6374852442bbf4208e4027969fac4d10bed140d3`.
- 22 tests unitarios, QA Chromium de equipos, ambos sentidos de gravedad, calibración persistente, orientación, sonido/mute, denegación de permisos, instalación y juego offline; el propietario probó la versión corregida en Safari iPhone y confirmó que funcionaba.
- La carpeta raíz contiene el artefacto estático publicado. Para regenerarlo desde la rama fuente, ejecutar `npm ci`, `PWA_BASE_PATH=/charadas-express npm run bundle:pwa` y `PWA_BASE_PATH=/charadas-express npm run test:web` dentro de `native/`. `node --test tests/release.test.cjs` valida el artefacto publicado.
- Las rutas de prueba anteriores se conservan independientes. La primera PWA y sus pruebas anteriores están en el commit [bafc296](https://github.com/jonmatum/charadas-express/tree/bafc296d89635f312fd13497c86dd08c6b733489). No usarla como release actual.

