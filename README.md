# INSAR Watch - servidor push

Servidor Node que consulta la API de sensores, evalúa las mismas ventanas de alerta que la app (1 hora y 24 horas, por `pitch` y `roll`) y envía notificaciones por Expo Push.

Reemplaza al backend anterior de Web Push/FCM con umbral de 1°. La app actual usa Expo Push y los endpoints nuevos.

## Servicio desplegado

```text
https://insarwatch-backend.onrender.com
```

Render despliega automáticamente desde `main` de este repositorio.

## Endpoints

| Método | Ruta | Uso |
|---|---|---|
| GET | `/health` | Estado del servicio |
| POST | `/register` | Registra el token de Expo y la configuración del dispositivo |
| POST | `/unregister` | Elimina un dispositivo |
| POST | `/test` | Envía un push de prueba a un dispositivo registrado |

La app los usa desde **Ajustes → Servidor push** con la URL base:

```text
https://insarwatch-backend.onrender.com
```

### Ejemplo de registro

```bash
curl -X POST https://insarwatch-backend.onrender.com/register \
  -H 'Content-Type: application/json' \
  -d '{
    "token": "ExponentPushToken[...]",
    "platform": "android",
    "channelId": "insar-alert-siren-v",
    "soundFile": "siren.wav",
    "minAlertClass": 4,
    "sensorSites": { "Slnia": "silvania" },
    "notificationsEnabled": true
  }'
```

## Variables de entorno

| Variable | Valor por defecto | Uso |
|---|---|---|
| `API_URL` | `https://monitoreosat.com/api/lecturas` | API de sensores; si queda la URL vieja `sensorinsar.ddns.net`, se migra automáticamente |
| `PORT` | `8787` (Render lo asigna) | Puerto HTTP |
| `POLL_SECONDS` | `20` | Frecuencia de consulta |
| `DATA_FILE` | `server/data/state.json` | Dispositivos, lecturas y deduplicación |
| `REGISTRATION_SECRET` | vacío | Opcional: exige `Authorization: Bearer` en register/unregister/test |
| `EXPO_ACCESS_TOKEN` | vacío | Opcional: límites más altos de Expo Push |
| `PUSH_ENDPOINT` | Expo Push | Endpoint de envío |
| `REALERT_MINUTES` | `30` | Reaviso mínimo con datos nuevos |
| `READING_RETENTION_HOURS` | `26` | Retención del buffer |
| `MAX_DEVICES` | `1000` | Límite de dispositivos |

## Ejecución local

No tiene dependencias externas; solo requiere Node 22 o superior.

```bash
API_URL=https://monitoreosat.com/api/lecturas \
DATA_FILE=/tmp/insar-state.json \
node server.js
```

## Render gratuito: límites importantes

- **Se duerme sin tráfico.** Render gratuito apaga el servicio tras unos 15 minutos sin peticiones. Si se duerme, deja de consultar sensores y no envía alertas. El workflow `.github/workflows/keep-awake.yml` hace un ping a `/health` cada 5 minutos para mantenerlo despierto.
- **El disco es efímero.** En cada reinicio o redeploy se pierde `state.json`, incluidos los dispositivos registrados. La app vuelve a registrarse cuando se abre; mientras esté cerrada no recibirá push tras un reinicio.
- Para vigilancia 24/7 sin esas dos limitaciones hace falta un servicio always-on con disco persistente (plan de pago de Render) o guardar el estado en una base de datos externa.

## Estado y seguridad

`state.json` guarda tokens de dispositivo, lecturas y deduplicación. No se versiona (está en `.gitignore`). En producción conviene:

- Ejecutar detrás de HTTPS (Render lo da).
- Definir `REGISTRATION_SECRET` si el servicio queda expuesto.
- Hacer copia del archivo de estado o usar disco persistente.
- No registrar tokens completos en los logs.

El envío a Android usa Expo Push; la credencial FCM V1 está configurada en EAS para `com.insarwatch.app`. El servidor no guarda llaves de Firebase.
