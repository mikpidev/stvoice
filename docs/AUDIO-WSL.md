# Audio WebRTC local: Windows y WSL mirrored

## Diagnóstico y corrección

El navegador captaba micrófono (track live, enabled, audioLevel > 0), pero mostraba connection=failed, ICE disconnected, DTLS new y 0 paquetes RTP. Asterisk contestaba 999 con Echo sin recibir RTP.

La negociación SDP anunciaba la dirección IPv4 de la interfaz local para medios; WSS utilizaba localhost. Una prueba UDP independiente confirmó que el retorno WSL → Windows funcionaba por 127.0.0.1, pero expiraba por la IP de la interfaz local.

Se añadió al archivo del usuario `%UserProfile%\.wslconfig`, preservando su configuración y guardando una copia:

```ini
[wsl2]
networkingMode=mirrored

[experimental]
hostAddressLoopback=true
```

Microsoft documenta este ajuste para conectar host y WSL usando las direcciones IPv4 asignadas al host: https://learn.microsoft.com/en-us/windows/wsl/wsl-config#experimental-settings

Después del reinicio autorizado, la misma prueba UDP recibió respuesta por ambas rutas. Asterisk y los contenedores que estaban activos se recuperaron. No se modificaron credenciales, extensiones, certificados ni reglas de firewall. La prueba UDP confirma la corrección de esa ruta; la confirmación auditiva del eco desde el navegador debe registrarse por separado.

## Aplicación en otro equipo

Este ajuste es propio del entorno de WSL, no de Vercel. Revisar el modo de red y demostrar el fallo antes de cambiarlo. Guardar una copia de .wslconfig, coordinar la interrupción de todos los servicios WSL/Docker, detener las bases de datos ordenadamente y reiniciar WSL. Recuperar los servicios previamente activos.

## Reversión

Restaurar el archivo de respaldo a .wslconfig y reiniciar WSL durante una interrupción acordada; después recuperar los servicios que estaban activos.
