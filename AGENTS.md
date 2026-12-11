# STVoice Alpha constraints

- Vanilla JavaScript, HTML/CSS, Vite, Node 22, SIP.js and Supabase Auth. No Clerk or additional frameworks.
- Prioritize real browser calls using static extension 103. Validate outbound, inbound and bidirectional audio before optional modules.
- Reuse the original STVoice Alpha branding, logo, mascot and EN/ES design.
- Never reinstall Asterisk or overwrite static extensions 101–103. Core runs in WSL2, WSS localhost:8089/ws, context internal.
- Extension 104 must first be provisioned through the portal. Dynamic range 104–199 is globally unique; this Alpha is not telephony multitenant.
- Inspect existing asterisk tables before writing provisioning migrations. Never expose that schema to the public Data API.
- Tenant-owned business records require tenant_id and RLS. Provisioning requires authenticated administrative membership and an atomic transaction.
- Never commit secrets or expose privileged keys in VITE_* variables. SIP passwords are entered in the UI and held in memory only.
- Never disable TLS verification, use insecure browser flags or publicly expose telephony ports.
- Keep SIP and remote audio alive across navigation; unregister and terminate calls on logout.
- Never display fictional registration states, call records or metrics as real data.
- Run meaningful available checks and report untested real-world behavior accurately.
