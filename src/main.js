import { L } from './i18n.js';
import { Phone } from './services/sip.js';
import { mediaDiagnostics } from './services/media-diagnostics.js';
import { supabase } from './services/supabase.js';

const $ = s => document.querySelector(s);
let lang = localStorage.getItem('stvoice-language') || 'es';
let session = null;
let page = 'phone';
let authMode = 'login';
let diagnostic = false;
const t = k => L[lang][k] || k;
const tr = (es, en) => lang === 'es' ? es : en;
const safe = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const audio = document.createElement('audio');
audio.autoplay = true;
audio.controls = true;
audio.id = 'remote-audio';
audio.setAttribute('aria-label', 'Audio remoto / Remote audio');
document.body.append(audio);
const phone = new Phone(audio);
const panel = document.createElement('section');
panel.id = 'phone-panel';
panel.className = 'card phone-panel';
panel.hidden = true;
panel.innerHTML = `
  <form id="sip-settings" class="sip-settings">
    <label>WSS<input name="server" type="url" required value="${safe(import.meta.env.VITE_SIP_WS_URL || 'wss://localhost:8089/ws')}"></label>
    <label data-label="domain">Dominio SIP<input name="domain" required value="${safe(import.meta.env.VITE_SIP_DOMAIN || 'localhost')}"></label>
    <label data-label="extension">Extensión<input name="extension" required value="103" inputmode="numeric" pattern="1[0-9]{2}"></label>
    <label data-label="password">Contraseña SIP<input name="password" required type="password" autocomplete="off"></label>
    <button id="connect" class="btn pri" type="submit">Conectar</button>
    <button id="disconnect" class="btn" type="button">Desconectar</button>
  </form>
  <div class="phone-status"><b id="sip-state" role="status"></b><span id="peer"></span><time id="duration">00:00</time></div>
  <p id="sip-error" role="alert"></p>
  <form id="dial-form"><label id="destination-label" for="destination">Destino</label><input id="destination" inputmode="numeric" pattern="(1[0-9]{2}|999)" value="999" required>
  <div class="dialpad">${'123456789*0#'.split('').map(d=>`<button type="button" class="btn" data-digit="${d}">${d}</button>`).join('')}</div>
  <div class="tools"><button id="call" class="btn pri" type="submit">Llamar</button><button id="answer" class="btn" type="button">Contestar</button><button id="hangup" class="btn" type="button">Colgar</button><button id="mute" class="btn" type="button">Silenciar</button><button id="play-audio" class="btn" type="button">Reproducir audio</button></div></form>
  <p id="phone-help" class="muted"></p>
  <details><summary id="media-summary">Diagnóstico de audio</summary>
  <p id="media-hint">Durante la llamada, habla y observa si aumentan los paquetes.</p>
  <pre id="media-diagnostics" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details>`;
document.body.append(panel);
const banner = document.createElement('div');
banner.className = 'call-banner';
banner.hidden = true;
banner.innerHTML = '<button class="btn pri" id="return-phone"></button>';
document.body.append(banner);

function toast(message) { $('#toast').textContent = message; $('#toast').classList.add('on'); setTimeout(()=>$('#toast').classList.remove('on'),5000); }
async function action(fn) { try { await fn(); } catch(e) { phone.fail(e); } }
function show(view) {
  if (view === 'land') { location.assign('/'); return; }
  if (view === 'app' && !session && !diagnostic) view = 'auth';
  document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on', e.id === `v-${view}`));
  panel.hidden = view !== 'app' || page !== 'phone';
  audio.hidden = panel.hidden;
  paint();
}
function phoneText() {
  const labels = {domain:tr('Dominio SIP','SIP domain'),extension:tr('Extensión','Extension'),password:tr('Contraseña SIP','SIP password')};
  panel.querySelectorAll('[data-label]').forEach(el=>el.firstChild.textContent=labels[el.dataset.label]);
  $('#connect').textContent=tr('Conectar y registrar','Connect and register');
  $('#disconnect').textContent=tr('Desconectar','Disconnect');
  $('#destination-label').textContent=tr('Destino','Destination');
  $('#call').textContent=tr('Llamar','Call');
  $('#answer').textContent=tr('Contestar','Answer');
  $('#play-audio').textContent=tr('Reproducir audio','Play audio');
  $('#media-summary').textContent=tr('Diagnóstico de audio','Audio diagnostics');
  $('#media-hint').textContent=tr('Durante la llamada, habla y observa si aumentan los paquetes.','During the call, speak and check whether packet counts increase.');
  $('#phone-help').textContent=tr('Prueba primero el eco 999. Después llama a 101 y recibe una llamada de 102. La contraseña SIP se conserva solo en memoria.','First try echo 999. Then call 101 and receive a call from 102. The SIP password is kept in memory only.');
  updatePhone();
}
function updatePhone() {
  $('#sip-state').textContent=phone.state;
  $('#peer').textContent=phone.peer;
  $('#sip-error').textContent=phone.error;
  $('#connect').disabled=!!phone.user || phone.busy;
  $('#disconnect').disabled=!phone.user || phone.busy;
  panel.querySelectorAll('#sip-settings input').forEach(e=>e.disabled=!!phone.user || phone.busy);
  $('#call').disabled=!phone.registered || !!phone.session || phone.busy;
  $('#answer').disabled=phone.state !== 'RINGING' || phone.busy;
  $('#hangup').disabled=!phone.session || phone.busy;
  $('#mute').disabled=phone.state !== 'IN_CALL';
  $('#mute').textContent=phone.muted ? tr('Activar micrófono','Unmute') : tr('Silenciar','Mute');
  $('#hangup').textContent=phone.state==='RINGING'?tr('Rechazar','Reject'):phone.state==='CALLING'?tr('Cancelar','Cancel'):tr('Colgar','Hang up');
  banner.hidden=!['RINGING','CALLING','IN_CALL'].includes(phone.state) || !panel.hidden;
  $('#return-phone').textContent=`${t('phone')}: ${phone.state} ${phone.peer}`;
}
phone.addEventListener('change', updatePhone);
let mediaReadPending = false;
setInterval(async () => {
  if (mediaReadPending || !panel.querySelector('details').open) return;
  mediaReadPending = true;
  const activeSession = phone.session;
  try {
    const report = await mediaDiagnostics(activeSession, audio);
    if (phone.session === activeSession) $('#media-diagnostics').textContent = JSON.stringify(report, null, 2);
  } catch { $('#media-diagnostics').textContent = tr('No se pudieron leer las estadísticas.','Could not read media statistics.'); }
  finally { mediaReadPending = false; }
}, 1000);
setInterval(()=>{const seconds=phone.answeredAt?Math.floor((Date.now()-phone.answeredAt)/1000):0;$('#duration').textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;},1000);
$('#sip-settings').onsubmit=e=>{e.preventDefault();const form=e.currentTarget;const values=Object.fromEntries(new FormData(form));form.elements.password.value='';action(()=>phone.connect(values));};
$('#dial-form').onsubmit=e=>{e.preventDefault();action(()=>phone.call($('#destination').value.trim()));};
$('#disconnect').onclick=()=>action(()=>phone.disconnect());
$('#answer').onclick=()=>action(()=>phone.answer());
$('#hangup').onclick=()=>action(()=>phone.hangup());
$('#mute').onclick=()=>action(()=>phone.mute());
$('#play-audio').onclick=()=>action(async()=>{await audio.play();phone.error='';phone.emit();});
$('#return-phone').onclick=()=>{page='phone';show('app');};
panel.querySelectorAll('[data-digit]').forEach(b=>b.onclick=()=>{if(phone.state==='IN_CALL')action(()=>phone.digit(b.dataset.digit));else $('#destination').value+=b.dataset.digit;});

const nav=['phone','dashboard','extensions','contacts','calls','profile','cq','aa','voicemail','trunks','numbers','ai','recording','analytics','billing'];
Object.assign(L.es,{profile:'Perfil',numbers:'Números telefónicos',recording:'Grabación',billing:'Facturación'});
Object.assign(L.en,{profile:'Profile',numbers:'Phone Numbers',recording:'Call Recording',billing:'Billing'});
function renderAuth() {
  $('#v-auth .panel').innerHTML=`<div class="brand"><span class="logo"></span>STVoice <span class="badge">Alpha</span></div><h2>${authMode==='login'?t('login'):tr('Crear cuenta','Create account')}</h2><form id="auth-form"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>${tr('Contraseña','Password')}<input name="password" type="password" minlength="6" required autocomplete="${authMode==='login'?'current-password':'new-password'}"></label><button class="btn pri" id="auth-submit">${authMode==='login'?t('login'):tr('Registrarse','Register')}</button><p id="auth-result" role="status"></p></form><button class="btn" id="auth-toggle">${authMode==='login'?tr('Crear cuenta','Create account'):t('login')}</button><small>Supabase Auth</small><button class="btn" data-go="land">${t('back')}</button>`;
  $('#auth-toggle').onclick=()=>{authMode=authMode==='login'?'register':'login';renderAuth();};
  $('#auth-form').onsubmit=async e=>{e.preventDefault();const button=$('#auth-submit');button.disabled=true;const values=Object.fromEntries(new FormData(e.currentTarget));try{if(!supabase)throw new Error(tr('Configura las variables de Supabase.','Configure the Supabase environment variables.'));const result=authMode==='login'?await supabase.auth.signInWithPassword(values):await supabase.auth.signUp(values);if(result.error)throw result.error;$('#auth-result').textContent=tr('Revisa tu correo para confirmar la cuenta.','Check your email to confirm your account.');if(result.data.session){session=result.data.session;diagnostic=false;show('app');}}catch(error){$('#auth-result').textContent=error.message;}finally{button.disabled=false;}};
}
function paint() {
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('.lang').forEach(e=>e.innerHTML=['en','es'].map(l=>`<button data-l="${l}" class="${l===lang?'on':''}">${l.toUpperCase()}</button>`).join(''));
  $('#feats').innerHTML=[['WebPhone',tr('Llamadas internas desde tu navegador.','Internal calls from your browser.')],['Supabase Auth',tr('Tu cuenta y sesión protegidas.','Your account and session secured.')]].map(([a,b])=>`<div class="card"><h3>${a}</h3><p>${b}</p></div>`).join('');
  const demo=document.querySelector('[data-t="demo"]');
  demo.hidden=!import.meta.env.DEV;demo.textContent=tr('Prueba local del WebPhone','Local WebPhone test');demo.dataset.go='diagnostic';
  $('#side').innerHTML=`<div class="brand"><span class="logo"></span>STVoice</div>`+nav.map(n=>`<button class="ni ${n===page?'on':''}" data-page="${n}">${t(n)}</button>`).join('')+`<button class="btn" id="logout">${session?tr('Cerrar sesión','Log out'):t('back')}</button>`;
  $('#logout').onclick=async()=>{if(phone.busy)return;try{await phone.disconnect();if(supabase && session){const {error}=await supabase.auth.signOut();if(error)throw error;}session=null;diagnostic=false;show('land');}catch(e){toast(e.message);}};
  $('#title').textContent=t(page);
  $('.av').textContent=session?'ST':'—';
  $('.top input').hidden=true;$('.top [data-toast]').hidden=true;
  const main=$('#main');
  // Move the existing panel out before replacing module content, preserving SIP and media.
  document.body.append(panel);
  main.replaceChildren();
  if(page==='phone'){main.append(panel);panel.hidden=!$('#v-app').classList.contains('on');}
  else { panel.hidden=true;const text=page==='profile'?(session?.user.email || tr('Prueba local sin sesión','Local test without a session')):['dashboard','extensions','contacts','calls'].includes(page)?tr('Pendiente de conectar los datos de aplicación. Primero validaremos las llamadas reales.','Application data connection pending. Real calls are the first validation step.'):t('cs');main.innerHTML=`<div class="card"><h3>${t(page)}</h3><p>${safe(text)}</p></div>`; }
  audio.hidden=panel.hidden;
  phoneText();
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.l){lang=b.dataset.l;localStorage.setItem('stvoice-language',lang);paint();renderAuth();}else if(b.dataset.page){page=b.dataset.page;show('app');}else if(b.dataset.go){if(b.dataset.go==='diagnostic' && import.meta.env.DEV){diagnostic=true;page='phone';show('app');}else{if(b.dataset.go==='auth')renderAuth();show(b.dataset.go);}}});
$('#bot').onclick=()=>{const el=$('#say');el.textContent=tr('Prueba el eco 999 para comprobar micrófono y audio.','Try echo 999 to check microphone and audio.');el.classList.toggle('on');};
authMode = location.hash === '#register' ? 'register' : 'login';
renderAuth();paint();
if (import.meta.env.DEV && location.hash === '#phone') {
  diagnostic = true;
  show('app');
} else show('auth');
if(supabase){
  supabase.auth.onAuthStateChange((event,newSession)=>{session=newSession;if(event==='SIGNED_OUT' || (!newSession && event==='TOKEN_REFRESHED')){action(()=>phone.disconnect());diagnostic=false;show('auth');}else if(newSession){diagnostic=false;show('app');}});
  supabase.auth.getSession().then(({data,error})=>{if(error)toast(error.message);session=data.session;if(session)show('app');});
}

