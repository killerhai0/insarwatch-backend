# INSAR Watch - backend de notificaciones

Servidor Node desplegado en Render que consulta la API de sensores, evalúa las ventanas de alerta de la app (1 hora y 24 horas, por `pitch` y `roll`) y envía las notificaciones.

```text
https://insarwatch-backend.onrender.com
```

Render despliega automáticamente desde `main`. `server.js` carga el servidor compilado en `dist-server/`.

## Notificaciones

- **Android:** FCM directo con Firebase Admin (`FIREBASE_SERVICE_ACCOUNT_JSON`). La notificación usa el `channelId` registrado por la app; el sonido lo define el canal (`insar-alert-<tono>-v/n`).
- **iOS:** Expo Push.
- La app registra su token FCM en Android y su token Expo en iOS mediante `POST /register`.

## Endpoints

| Método | Ruta | Uso |
|---|---|---|
| GET | `/health` | Estado, `firebaseReady`, dispositivos, último envío y error |
| POST | `/register` | Registra token FCM o Expo y configuración del dispositivo |
| POST | `/unregister` | Elimina un dispositivo |
| POST | `/test` | Envía un push de prueba |

### Registro Android

```bash
curl -X POST https://insarwatch-backend.onrender.com/register \
  -H 'Content-Type: application/json' \
  -d '{
    "token": "<token-fcm>",
    "provider": "fcm",
    "platform": "android",
    "channelId": "insar-alert-siren-v",
    "soundFile": "siren.wav",
    "minAlertClass": 3,
    "sensorSites": { "Slnia": "silvania" },
    "notificationsEnabled": true
  }'
```

## Variables de entorno en Render

| Variable | Valor por defecto | Uso |
|---|---|---|
| `API_URL` | `https://monitoreosat.com/api/lecturas` | API de sensores; si queda `sensorinsar.ddns.net`, se migra automáticamente |
| `PORT` | asignado por Render | Puerto HTTP |
| `POLL_SECONDS` | `20` | Frecuencia de consulta |
| `DATA_FILE` | `server/data/state.json` | Dispositivos, lecturas y deduplicación |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | vacío | Credencial de Firebase para FCM directo; ya está configurada en Render |
| `REGISTRATION_SECRET` | vacío | Opcional: exige `Authorization: Bearer` en register/unregister/test |
| `EXPO_ACCESS_TOKEN` | vacío | Opcional para Expo/iOS |
| `REALERT_MINUTES` | `30` | Reaviso mínimo con datos nuevos |
| `READING_RETENTION_HOURS` | `26` | Retención del buffer |

## Ejecución local

```bash
npm install
node server.js
```

Requiere Node 22 o superior. Para FCM directo en local hay que definir `FIREBASE_SERVICE_ACCOUNT_JSON`.

## Render gratuito: límites

- **Se duerme sin tráfico.** Un cronjob externo en cron-job.org (`INSAR Watch - Render keep-awake`) hace `GET` a `/health` cada 5 minutos (zona `America/Bogota`) para mantenerlo despierto. El workflow de GitHub Actions se retiró.
- **El disco es efímero.** En cada reinicio o redeploy se pierden los dispositivos registrados y el buffer hasta que la app se vuelva a abrir.
- Para vigilancia 24/7 sin esas limitaciones hace falta un plan always-on con disco persistente o una base de datos externa.

## Estado verificado

- `firebaseReady: true`.
- La app 1.3.0 se registró y Render envió alertas con `lastPushError: null`.
- En un emulador Android, con la app en segundo plano, el sistema reprodujo `raw/siren` desde una notificación FCM directa.
- Si se fuerza la detención desde Ajustes de Android, el sistema bloquea los push hasta abrir la app.
