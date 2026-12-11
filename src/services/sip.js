import { Web } from 'sip.js';

export class Phone extends EventTarget {
  user = null;
  session = null;
  state = 'DISCONNECTED';
  registered = false;
  busy = false;
  peer = '';
  answeredAt = null;
  muted = false;
  error = '';
  constructor(audio, Factory = Web.SessionManager) { super(); this.audio = audio; this.Factory = Factory; }
  emit(state = this.state) {
    this.state = state;
    this.dispatchEvent(new Event('change'));
  }
  fail(error) {
    this.error = error?.name === 'NotAllowedError'
      ? 'Permite el micrófono en el navegador / Allow microphone access.'
      : `${error?.message || error}. Revisa WSS, certificado TLS, permisos de red local y credenciales SIP / Check WSS, TLS trust, local network permissions and SIP credentials.`;
    this.emit('ERROR');
  }
  async connect({server, domain, extension, password}) {
    if (this.user || this.busy) return;
    if (!/^wss:\/\//.test(server) || !/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(domain) || !/^1\d{2}$/.test(extension) || !password) throw new Error('Configuración SIP inválida / Invalid SIP settings');
    this.busy = true;
    this.error = '';
    this.domain = domain;
    this.extension = extension;
    this.emit('CONNECTING');
    let user;
    try {
      user = new this.Factory(server, {
      maxSimultaneousSessions: 1,
      sendDTMFUsingSessionDescriptionHandler: true,
      aor: `sip:${extension}@${domain}`,
      media: {constraints: {audio: true, video: false}, remote: {audio: this.audio}},
      userAgentOptions: {
        authorizationUsername: extension, authorizationPassword: password,
        logLevel: 'error', logConfiguration: false,
        // SessionManager only supplies its server default when transportOptions is absent.
        transportOptions: {server, connectionTimeout: 10},
      },
      delegate: {
        onServerConnect: () => { if (this.user === user) this.emit('REGISTERING'); },
        onRegistered: () => { if (this.user !== user) return; this.registered = true; this.error = ''; this.emit('REGISTERED'); },
        onUnregistered: () => { if (this.user !== user) return; this.registered = false; this.emit('DISCONNECTED'); },
        onServerDisconnect: () => { if (this.user !== user) return; this.registered = false; this.emit('DISCONNECTED'); },
        onCallCreated: session => { this.session = session; this.emit(); },
        onCallReceived: session => { this.session = session; this.peer = session.remoteIdentity.uri.user || 'Unknown'; this.answeredAt = null; this.emit('RINGING'); },
        onCallAnswered: () => { this.answeredAt = Date.now(); this.emit('IN_CALL'); this.audio.play().catch(() => { this.error = 'Pulsa Reproducir audio / Press Play audio'; this.emit(); }); },
        onCallHangup: () => { this.session = null; this.answeredAt = null; this.muted = false; this.emit('CALL_ENDED'); },
      },
    });
    this.user = user;
      await user.connect();
      if (this.stopping || this.user !== user) return;
      this.emit('REGISTERING');
      await user.register({requestDelegate: {onReject: response => this.fail(new Error(`SIP REGISTER ${response.message.statusCode}`))}});
    } catch (e) { if (user) await user.disconnect().catch(() => {}); this.user = null; this.registered = false; this.fail(e); }
    finally { this.busy = false; this.emit(); }
  }
  async disconnect() {
    if (this.stopping) return this.stopping;
    this.stopping = this.stop();
    try { await this.stopping; } finally { this.stopping = null; }
  }
  async stop() {
    this.busy = true;
    this.emit();
    const user = this.user;
    try {
      if (this.session) await user.hangup(this.session);
      if (user) await user.unregister();
    } finally {
      try { if (user) await user.disconnect(); }
      finally { this.user = null; this.session = null; this.registered = false; this.busy = false; this.answeredAt = null; this.muted = false; this.audio.srcObject = null; this.emit('DISCONNECTED'); }
    }
  }
  async call(destination) {
    if (!this.registered || this.session || this.busy) throw new Error('SIP no disponible / SIP not ready');
    if (!/^(1\d{2}|999)$/.test(destination)) throw new Error('Solo extensiones 100–199 o eco 999 / Internal calls only');
    this.peer = destination; this.answeredAt = null; this.error = ''; this.busy = true; this.emit('CALLING');
    try { await this.user.call(`sip:${destination}@${this.domain}`, {}, {requestDelegate: {onReject: response => this.fail(new Error(`SIP INVITE ${response.message.statusCode}`))}}); }
    catch (e) { this.fail(e); }
    finally { this.busy = false; this.emit(); }
  }
  async answer() { if (this.state !== 'RINGING' || this.busy) return; this.busy = true; this.emit(); try { await this.user.answer(this.session); } finally { this.busy = false; this.emit(); } }
  async hangup() { if (this.busy || !this.session) return; this.busy = true; this.emit(); try { await this.user.hangup(this.session); } finally { this.busy = false; this.emit(); } }
  mute() { if (this.state !== 'IN_CALL') return; this.muted ? this.user.unmute(this.session) : this.user.mute(this.session); this.muted = !this.muted; this.emit(); }
  async digit(value) { if (this.state === 'IN_CALL') await this.user.sendDTMF(this.session, value); }
}

