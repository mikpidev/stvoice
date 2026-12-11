import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediaDiagnostics } from '../src/services/media-diagnostics.js';
test('diagnostics separate audio from video and exclude network addresses', async () => {
  const reports = new Map([
    ['transport', {type:'transport', dtlsState:'connected'}],
    ['out', {type:'outbound-rtp', kind:'audio', packetsSent:30}],
    ['in', {type:'inbound-rtp', kind:'audio', packetsReceived:25}],
    ['video', {type:'outbound-rtp', kind:'video', packetsSent:1000}],
    ['mic', {type:'media-source', kind:'audio', audioLevel:0.2}],
    ['candidate', {type:'local-candidate', address:'192.0.2.1'}],
  ]);
  const pc = {connectionState:'connected', iceConnectionState:'completed', getStats:async()=>reports,
    getSenders:()=>[{track:{kind:'audio',enabled:true,muted:false,readyState:'live'}}]};
  const report = await mediaDiagnostics({sessionDescriptionHandler:{peerConnection:pc}}, {paused:false,muted:false,volume:1});
  assert.equal(report.sent,30); assert.equal(report.received,25);
  assert.equal(report.dtls,'connected'); assert.equal(report.microphoneLevel,0.2);
  assert.equal(report.microphone[0].state,'live');
  assert.ok(!JSON.stringify(report).includes('192.0.2.1'));
});
test('no call does not produce fabricated packet or connection statistics', async () => {
  assert.deepEqual(await mediaDiagnostics(null, {}), {media:'NO_PEER_CONNECTION'});
});
