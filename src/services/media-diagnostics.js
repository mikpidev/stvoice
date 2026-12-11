// Read-only WebRTC diagnostics. Never includes SDP, credentials, IPs or audio recordings.
export async function mediaDiagnostics(session, audio) {
  const pc = session?.sessionDescriptionHandler?.peerConnection;
  if (!pc) return { media: 'NO_PEER_CONNECTION' };
  const stats = await pc.getStats();
  const result = {
    connection: pc.connectionState,
    ice: pc.iceConnectionState,
    dtls: 'unknown',
    microphone: pc.getSenders().filter(s => s.track?.kind === 'audio').map(s => ({
      enabled: s.track.enabled, muted: s.track.muted, state: s.track.readyState,
    })),
    sent: 0, received: 0, microphoneLevel: null,
    playback: { paused: audio.paused, muted: audio.muted, volume: audio.volume },
  };
  stats.forEach(report => {
    if (report.type === 'transport' && report.dtlsState) result.dtls = report.dtlsState;
    if (report.kind !== 'audio' && report.mediaType !== 'audio') return;
    if (report.type === 'outbound-rtp') result.sent += report.packetsSent || 0;
    if (report.type === 'inbound-rtp') result.received += report.packetsReceived || 0;
    if (report.type === 'media-source' && typeof report.audioLevel === 'number') result.microphoneLevel = report.audioLevel;
  });
  return result;
}
