# Verificación

## Ejecutado

- Verificado por HTTP que Vite entrega la corrección `transportOptions: {server, connectionTimeout: 10}`. Se comprobó que una edición desde Windows invalida el módulo servido sin reiniciar, con sondeo habilitado en Compose.

- Asterisk 22.5.2 responde en WSL2.
- HTTPS 8089 y ruta /ws están activos.
- Endpoint estático 103 existe con transport-wss, context internal y webrtc=yes; sin registro observado.
- npm run build funciona, también dentro del contenedor Node 22.
- Seis pruebas SIP pasan en Node 22: registro confirmado, prevención de duplicados/destinos externos, llamada entrante/limpieza, rechazo REGISTER, URL WSS con el constructor real de SIP.js y recuperación después de un error de inicialización.
- Esas pruebas usan un adaptador simulado de transporte, no validan llamadas ni audio.
- El certificado de Asterisk no es de confianza para Windows: cURL devuelve SEC_E_UNTRUSTED_ROOT sin omitir TLS.

## Pendiente de validación humana y credenciales

### Incidencia de audio en la primera prueba real

El usuario logró llamar al 999 y ver IN_CALL. Se observó en el Core el canal PJSIP/103-00000004 en estado Up, aplicación Echo, códec ulaw y medios sendrecv. Dos mediciones a los 47 y 50 segundos mostraron cero paquetes RTP recibidos y transmitidos. No se considera validado el audio bidireccional.

Se añadió «Diagnóstico de audio» al teléfono: consulta getStats de WebRTC, estados ICE/DTLS, estado del micrófono, contadores RTP y reproducción. No recopila credenciales, SDP, direcciones IP ni grabaciones. Ocho pruebas y build pasan en Node 22. El diagnóstico requiere una nueva llamada y no constituye por sí mismo una corrección de la conectividad.

### Secuencia de comprobación

1. Resolver confianza del certificado local de Asterisk y comprobar nombres SAN para localhost. No desactivar TLS globalmente.
2. Abrir localhost:5173 y entrar a «Prueba local del WebPhone» (solo desarrollo).
3. Introducir contraseña SIP 103, conectar, esperar REGISTERED. Comprobar en el Core: pjsip show contacts.
4. Marcar 999; permitir micrófono y confirmar que se oye el eco.
5. Llamar 101 y verificar audio en ambos sentidos.
6. Desde 102 llamar a 103. Contestar, silenciar/reactivar y colgar. Repetir rechazando una llamada entrante.
7. Cancelar una llamada saliente antes de contestar.
8. Durante la llamada cambiar de módulo y volver al teléfono; confirmar continuidad y temporizador.
9. Desconectar y confirmar retirada del registro; probar credenciales incorrectas y recuperación.
10. Crear cuenta Supabase con un email propio, confirmar correo, iniciar sesión, recargar y salir. No se crearon cuentas de prueba automáticamente.

## Fases posteriores

Inspeccionar esquema técnico existente, implementar tenants/RLS y create_extension transaccional. Crear 104 por portal, verificar pjsip show endpoint 104 y registro/llamada. Después implementar directorio, historial real y métricas. No hay migraciones propuestas sin inspección previa.

