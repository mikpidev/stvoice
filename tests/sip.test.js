import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Phone } from '../src/services/sip.js';
import { Web } from 'sip.js';
class Manager {
  static instances = 0;
  constructor(server, options) { Manager.instances++; this.delegate = options.delegate; }
  async connect() { this.delegate.onServerConnect(); }
  async register(options) { this.registration = options; }
  async unregister() { this.delegate.onUnregistered(); }
  async disconnect() { this.delegate.onServerDisconnect(); }
  async call(destination) { this.destination=destination; this.delegate.onCallCreated({remoteIdentity:{uri:{user:'101'}}}); }
  async hangup() { this.delegate.onCallHangup(); }
  async answer() { this.delegate.onCallAnswered(); }
  mute() {}
  unmute() {}
}
const config = {server:'wss://localhost:8089/ws',domain:'localhost',extension:'103',password:'test-only'};
const audio = () => ({play:async()=>{},srcObject:null});
test('register status waits for server confirmation and duplicate connects are ignored', async()=>{
 const phone=new Phone(audio(),Manager); const before=Manager.instances;
 await Promise.all([phone.connect(config),phone.connect(config)]);
 assert.equal(Manager.instances,before+1); assert.equal(phone.registered,false); assert.equal(phone.state,'REGISTERING');
 phone.user.delegate.onRegistered(); assert.equal(phone.state,'REGISTERED');
 await phone.disconnect(); assert.equal(phone.user,null); assert.equal(phone.state,'DISCONNECTED');
});
test('rejects external destinations and prevents concurrent calls',async()=>{
 const phone=new Phone(audio(),Manager); await phone.connect(config); phone.user.delegate.onRegistered();
 await assert.rejects(()=>phone.call('+50312345678')); await phone.call('999');
 assert.equal(phone.user.destination,'sip:999@localhost'); await assert.rejects(()=>phone.call('101'));
 await phone.hangup(); assert.equal(phone.session,null); assert.equal(phone.state,'CALL_ENDED');
});
test('inbound caller, answer, mute and logout cleanup use session events',async()=>{
 const phone=new Phone(audio(),Manager); await phone.connect(config); phone.user.delegate.onRegistered();
 phone.user.delegate.onCallReceived({remoteIdentity:{uri:{user:'102'}}}); assert.equal(phone.peer,'102'); assert.equal(phone.state,'RINGING');
 await phone.answer(); assert.equal(phone.state,'IN_CALL'); assert.ok(phone.answeredAt);
 phone.mute(); assert.equal(phone.muted,true); await phone.disconnect(); assert.equal(phone.session,null); assert.equal(phone.muted,false); assert.equal(phone.registered,false);
});
test('REGISTER rejection is not reported as registered',async()=>{
 const phone=new Phone(audio(),Manager); await phone.connect(config);
 phone.user.registration.requestDelegate.onReject({message:{statusCode:403}});
 assert.equal(phone.registered,false); assert.equal(phone.state,'ERROR'); assert.match(phone.error,/403/);
});

test('real SIP.js constructor receives the WSS URL when a timeout is configured', async t => {
 // Only the browser event target and network operations are replaced. The real
 // SessionManager, UserAgent and Transport constructors validate the options.
 const previousWindow = globalThis.window;
 globalThis.window = {addEventListener() {}};
 t.after(() => { if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow; });
 let actualServer;
 class LocalManager extends Web.SessionManager {
   async connect() { actualServer = this.userAgent.transport.server; }
   async register() {}
   async disconnect() {}
 }
 const phone = new Phone(audio(), LocalManager);
 await phone.connect(config);
 assert.equal(actualServer, config.server);
 assert.equal(phone.state, 'REGISTERING');
 assert.equal(phone.busy, false);
 await phone.disconnect();
});

test('constructor failure releases controls and permits a new connection attempt', async () => {
 let attempts = 0;
 class RecoverableManager extends Manager {
   constructor(...args) {
     if (++attempts === 1) throw new Error('Invalid WebSocket Server URL');
     super(...args);
   }
 }
 const phone = new Phone(audio(), RecoverableManager);
 await phone.connect(config);
 assert.equal(phone.state, 'ERROR');
 assert.equal(phone.busy, false);
 assert.equal(phone.user, null);
 await phone.connect(config);
 assert.equal(attempts, 2);
 assert.equal(phone.state, 'REGISTERING');
 assert.equal(phone.error, '');
 await phone.disconnect();
});
