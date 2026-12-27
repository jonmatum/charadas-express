# Charadas Express 🎭

Juego web familiar de charadas en español. Pon el teléfono en horizontal sobre tu frente para que el resto del equipo lea la palabra y te dé pistas. Cada acierto suma un punto; pasa las tarjetas difíciles antes de que termine el tiempo.

## Jugar

- Selecciona una categoría (o crea tu propio mazo), duración y controles.
- En un dispositivo compatible, permite acceso al movimiento. Inclina la pantalla hacia abajo para acertar o hacia arriba para pasar y vuelve al centro. El modo invertido adapta dispositivos con signos del sensor distintos.
- Los botones siempre funcionan y las flechas del teclado son una alternativa.
- Consulta los resultados al acabar la ronda.

Las palabras son originales y se barajan sin repeticiones durante la ronda. No hay registro, anuncios ni servidor. La app es estática, usa rutas relativas y puede funcionar sin conexión después de una primera carga HTTPS. El acceso a los sensores depende del navegador y del dispositivo.

## Desarrollo

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000`. Para permisos del sensor en un teléfono, usa publicación HTTPS. No se requieren dependencias ni compilación.

## GitHub Pages

Publica la rama `main`, carpeta `/ (root)` en **Settings → Pages → Build and deployment → Deploy from a branch**. El archivo `.nojekyll` evita procesamiento innecesario.

Proyecto original independiente, inspirado en la dinámica general de las charadas con teléfono en la frente.

## Pruebas

`node --test tests/game.test.cjs` comprueba el temporizador, las tarjetas sin repetición, el puntaje y la lógica de movimiento con muestras sintéticas. Valida los sensores físicos desde un teléfono compatible en HTTPS.
