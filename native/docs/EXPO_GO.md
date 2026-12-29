# Vista previa física con Expo Go

Para una prueba gratuita en iPhone, sin instalar una aplicación independiente ni publicar en App Store, se puede usar Expo Go con SDK 58 compatible.

## Piloto del 27 de diciembre de 2026

- Fuente: `42250b90b4b6791816669fb586d3bff7939a6e76` de `native-expo`.
- Expo Go: [instalación oficial](https://apps.apple.com/cr/app/expo-go/id982107779).
- [Vista previa hospedada en Expo](https://expo.dev/accounts/jonmatum/projects/charadas-express-native/updates/7537d286-f906-4456-b134-8ca2577fcf11).
- Rama de EAS Update: `expo-go-preview`, plataforma iOS, runtime `1.0.0`.
- Manifest HTTP 200; el propietario confirmó que la pudo abrir y probar en su iPhone.
- Pendiente: resultados concretos del sensor, sonido audible, interfaz vertical/horizontal, puntuación y reanudación de partida.

El túnel de Metro falló en DNS en dos intentos. La vista previa hospedada no depende de un servidor Metro activo. Es una prueba dentro de Expo Go, no una IPA firmada, ni un lanzamiento de TestFlight ni una validación del modo sin red.

## Repetir un piloto aislado

Usar un checkout desechable de la revisión que se desea probar; no publicar en canales de producción.

```sh
git clone --branch native-expo https://github.com/jonmatum/charadas-express.git
cd charadas-express/native
npm ci
npx eas-cli@28.5.0 login
npx eas-cli@28.5.0 update --branch expo-go-preview --platform ios --environment preview --message "Physical iPhone QA pilot" --non-interactive
```

La CLI configuró automáticamente `expo-updates`, la URL de updates y runtime con política `appVersion` en el checkout usado para publicar. Estos cambios temporales no se incorporaron a la rama de firma del build independiente; mantenerlo así hasta revisar explícitamente una estrategia de actualizaciones OTA. Comprueba compatibilidad de SDK y cuota de Expo antes de publicar otra vista previa; no se debe almacenar secretos en Git.

Usar el enlace del grupo de actualización o el [generador oficial de URL de Expo](https://docs.expo.dev/more/qr-codes/#update-by-id) para abrirlo con Expo Go. Si se necesita instalación independiente, seguir el proceso TestFlight descrito en [README](../README.md) con una membresía activa y material de firma.

## Vista previa actualizada: gestos horizontales

- Fuente probada: `0e58fc54f79c1c4e2ad82f7964ce3ae5d938e467`.
- [Abrir versión mejorada en Expo Go](https://expo.dev/accounts/jonmatum/projects/charadas-express-native/updates/3b74fb67-a13f-47af-a137-75eae0e4bc72).
- Update iOS `01a2b98a-0cf6-7942-823f-b98cf45b5022`; enlace directo `exp://u.expo.dev/update/01a2b98a-0cf6-7942-823f-b98cf45b5022`; manifest HTTP 200. Rama `expo-go-preview`, runtime `1.0.0`.
- 16 tests unitarios y QA web final aprobados. Validar en iPhone horizontal, pantalla al suelo = acierto, al cielo = pasar, volver al centro. Todavía no hay aceptación física de esta revisión.

La subida no requiere servidor Metro, no consume un build firmado ni publica en App Store. Se mantienen separados los recursos de firma y las dependencias OTA temporales.
