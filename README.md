# STVoice Alpha 0.1.0

Implementación inicial de la ruta crítica: entorno Docker, diseño original, WebPhone SIP.js y formularios Supabase Auth. El aprovisionamiento, asociación de tenants y módulos de datos siguen pendientes; las pantallas lo indican y no muestran datos ficticios.

## Desarrollo

Copiar `.env.example` a `.env.local` y completar la clave pública de Supabase. Nunca poner contraseñas SIP, claves service-role ni contraseñas PostgreSQL en variables VITE_*.

```sh
docker compose up -d --build
docker compose logs -f
```

Abrir http://localhost:5173 para la landing. El portal está en /portal.html; sus enlaces de login y registro están conectados desde la landing. El puerto se publica únicamente en 127.0.0.1. Código en bind mount y node_modules en volumen independiente. Al arrancar, npm ci sincroniza el volumen con el lockfile.

Compose activa `STVOICE_USE_POLLING=1` para que Vite detecte cambios realizados desde Windows en el bind mount. Esto evita servir módulos antiguos cuando Docker/WSL2 no propaga eventos del sistema de archivos.

```sh
docker compose exec stvoice-dev sh
docker compose exec stvoice-dev npm run build
docker compose exec stvoice-dev node --test tests/sip.test.js
```

Incluye Node 22, npm, Vite, SIP.js, Supabase SDK, Git, cURL, psql y CA certificates. No contiene ni reinstala Asterisk.

Sin Docker, usar Node 22:

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Preview usa http://localhost:4173. Para pruebas SIP antes de disponer de una cuenta, la landing de desarrollo incluye «WebPhone · prueba local» (/portal.html#phone). Ese acceso no se incluye en el build de producción. El portal de producción requiere sesión Supabase.

## WebPhone

El navegador conecta directamente al Core, no a través del contenedor. Configuración inicial: wss://localhost:8089/ws, dominio localhost, usuario 103. Introducir la contraseña SIP en el formulario; no se persiste. El controlador usa la API pública SessionManager de SIP.js (base de SimpleUser) para disponer del identificador del llamante y limitar la concurrencia a una llamada.

Probar primero 999, después 101 y una llamada entrante desde 102. Ver docs/TESTING.md. El registro solo se muestra tras confirmación SIP. El audio y el controlador permanecen activos entre módulos. Se termina la sesión SIP al salir del portal.

TLS debe ser válido y de confianza para el navegador. No se desactiva la verificación. El certificado autofirmado actual requiere revisar su confianza local antes de una demostración.

## Supabase

`.env.local` contiene configuración local y está excluido de Git y del contexto Docker. Vite lo lee mediante el bind mount. Auth implementa registro por email, login, logout y persistencia de sesión. El usuario debe confirmar su correo si el proyecto lo requiere. Aún no hay creación ni asociación de tenant o perfil empresarial.

No se han aplicado migraciones ni se han modificado los esquemas existentes. Antes de implementar create_extension, inspeccionar asterisk.ps_endpoints, ps_auths y ps_aors mediante acceso autorizado al servidor. Reservar 101–103; 104 debe crearse por primera vez desde el portal. Nunca exponer el esquema asterisk mediante la Data API.

## Vercel

Importar el repositorio con runtime Node 22, build `npm run build` y salida `dist`. Configurar las cuatro variables VITE_* de `.env.example` en Vercel. En Supabase Auth, configurar Site URL y redirecciones autorizadas para el dominio elegido. `vercel.json` ya configura el build.

No se ha publicado una instancia de Vercel. El frontend es compilable y está preparado para importar; la Alpha completa aún requiere validar llamadas y completar el aprovisionamiento.

En Vercel, localhost sigue siendo la máquina del navegador. La demo SIP inicial es local al portátil con Asterisk; no hay acceso remoto al Core. Deben comprobarse TLS, micrófono y permisos de red local desde el origen Vercel. No exponer puertos SIP/RTP, AMI ni ARI para resolverlo.

## Red local Windows / WSL

La corrección comprobada del retorno UDP se documenta en [docs/AUDIO-WSL.md](docs/AUDIO-WSL.md). La confianza TLS y la comprobación audible de una llamada son verificaciones independientes.

