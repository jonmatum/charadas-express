# Charadas Express 🎭

Juego web familiar de charadas en español. Pon el teléfono en horizontal sobre tu frente para que el resto del equipo lea la palabra y te dé pistas. Cada acierto suma un punto; pasa las tarjetas difíciles antes de que termine el tiempo.

## Jugar

- Selecciona una categoría (o crea tu propio mazo), duración y controles.
- En un dispositivo compatible, pulsa «Activar y probar inclinación», permite acceso al movimiento, sostén el teléfono vertical y comprueba que los tres indicadores (centro, abajo y arriba) se marcan. En iPhone, abre la URL directamente en Safari si el navegador interno de otra app no transmite los sensores. Inclina la pantalla hacia abajo para acertar o hacia arriba para pasar y vuelve al centro. La prueba guiada aprende el sentido del sensor para la postura física horizontal o vertical y lo guarda localmente. Si cambias de postura, el juego vuelve a calibrar el centro sin sumar puntos; el modo invertido permite invertir manualmente el sentido.
- Los botones siempre funcionan y las flechas del teclado son una alternativa.
- Consulta los resultados al acabar la ronda. Hay efectos sonoros diferentes para el conteo, aciertos, pases y fin de tiempo; se pueden silenciar en cualquier momento.

Las palabras son originales y se barajan sin repeticiones durante la ronda. No hay registro, anuncios ni servidor. La app es estática, usa rutas relativas y puede funcionar sin conexión después de una primera carga HTTPS. El acceso a los sensores depende del navegador y del dispositivo.

## Instalar como app (PWA)

- En iPhone/iPad, abre el enlace en Safari → Compartir → Agregar a pantalla de inicio → Agregar. Si aparece «Abrir como app web», actívalo.
- En Chrome/Android, pulsa **Instalar** en el juego, o usa el menú del navegador.
- Si conservas un acceso directo de una versión anterior, puedes quitarlo y agregarlo de nuevo para obtener el nuevo icono.

La PWA utiliza un manifiesto con iconos PNG de 192 y 512 píxeles, un Apple Touch Icon de 180 píxeles y modo standalone. Tras cargar los recursos por primera vez con conexión, el service worker permite jugar sin conexión. Las mejoras se buscan automáticamente al volver a abrir el juego.

## Desarrollo

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000`. Para permisos del sensor en un teléfono, usa publicación HTTPS. No se requieren dependencias ni compilación.

## Diseño adaptable

La pantalla de juego usa la altura visible, respeta las áreas de seguridad y ajusta el tamaño real de cada tarjeta para evitar cortes al girar el teléfono. La página de regresión [tests/responsive.html](tests/responsive.html) comprueba tamaños de iPhone, Android, iPad y escritorio con áreas seguras simuladas, textos largos, rotación de la interfaz durante una partida y áreas táctiles.

## GitHub Pages

Publica la rama `main`, carpeta `/ (root)` en **Settings → Pages → Build and deployment → Deploy from a branch**. El archivo `.nojekyll` evita procesamiento innecesario.

Proyecto original independiente, inspirado en la dinámica general de las charadas con teléfono en la frente.

## Pruebas

`node --test tests/game.test.cjs` comprueba el temporizador, las tarjetas sin repetición, el puntaje y la lógica de movimiento con muestras sintéticas. También cubre el uso vertical y ambos lados del horizontal, la prioridad de sensores, el aprendizaje del sentido de inclinación y la solicitud de permisos con eventos simulados. Valida los sensores físicos desde un teléfono compatible en HTTPS.
