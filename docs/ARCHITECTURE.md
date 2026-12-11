# Arquitectura Alpha

Navegador → Supabase Auth para identidad; navegador → Asterisk mediante WSS para señalización y WebRTC para audio. Docker solo sirve el frontend en desarrollo. Vercel sirve dist en producción.

El diseño original de Downloads/STVoice Alpha.html se separó en index.html, src/styles.css e i18n.js. Se mantienen logo y mascota originales embebidos en CSS, colores, landing, navegación y traducciones. Se retiraron datos ficticios y acciones simuladas.

src/services/sip.js controla una sesión SIP, sus estados y medios. src/main.js mantiene el panel y audio fuera de la sustitución de vistas y enlaza controles y autenticación. src/services/supabase.js usa únicamente configuración pública.

Pendiente: tablas sts con tenant_id/RLS y una RPC con autorización administrativa, search_path seguro y transacción que inserte extensión, auth, AOR y endpoint en el esquema privado asterisk. No se declara aislamiento telefónico entre tenants; se usará un tenant controlado y números globales 104–199.
