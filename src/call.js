// Appels audio / vidéo en direct (WebRTC), signalisation via la table « signals »
export class CallManager {
  constructor(api, iceServers, onChange) {
    this.api = api;
    this.iceServers = iceServers && iceServers.length ? iceServers : [{ urls: 'stun:stun.l.google.com:19302' }];
    this.onChange = onChange;
    this.reset();
  }

  reset() {
    this.state = 'idle'; // idle | outgoing | incoming | connecting | active | ended
    this.peer = null; this.callId = null; this.video = true;
    this.pc = null; this.local = null; this.remote = null;
    this.pendingIce = []; this.offer = null; this.startedAt = null;
    this.mic = true; this.cam = true; this.reason = '';
  }

  emit() { this.onChange?.({ ...this.snapshot() }); }
  snapshot() {
    return { state: this.state, peer: this.peer, video: this.video, local: this.local, remote: this.remote,
      mic: this.mic, cam: this.cam, startedAt: this.startedAt, reason: this.reason };
  }

  async media(video) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Ce navigateur ne permet pas les appels.');
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false });
    } catch (e) {
      if (video) { try { this.cam = false; return await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e2) {} }
      throw new Error('Accès au micro ou à la caméra refusé. Autorise-le dans ton navigateur.');
    }
  }

  makePc() {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.remote = new MediaStream();
    pc.ontrack = (e) => { e.streams[0]?.getTracks().forEach((t) => { if (!this.remote.getTracks().includes(t)) this.remote.addTrack(t); }); this.emit(); };
    pc.onicecandidate = (e) => { if (e.candidate) this.api.sendSignal(this.peer, 'call-ice', { callId: this.callId, candidate: e.candidate.toJSON() }).catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') { this.state = 'active'; this.startedAt = this.startedAt || Date.now(); this.emit(); }
      if (pc.connectionState === 'failed') this.finish('La connexion a échoué (réseau trop restrictif).', true);
    };
    this.local.getTracks().forEach((t) => pc.addTrack(t, this.local));
    return pc;
  }

  async start(peer, video = true) {
    if (this.state !== 'idle' && this.state !== 'ended') return;
    this.reset();
    this.peer = peer; this.video = video; this.callId = Math.random().toString(36).slice(2) + Date.now();
    this.state = 'outgoing'; this.emit();
    try {
      this.local = await this.media(video); this.emit();
      this.pc = this.makePc();
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await this.api.sendSignal(peer, 'call-offer', { callId: this.callId, video, sdp: offer.sdp });
      this.timeout = setTimeout(() => { if (this.state === 'outgoing') { this.api.sendSignal(peer, 'call-end', { callId: this.callId }).catch(() => {}); this.finish('Pas de réponse.'); } }, 40000);
    } catch (e) { this.finish(e.message, false); }
  }

  async accept() {
    if (this.state !== 'incoming') return;
    this.state = 'connecting'; this.emit();
    try {
      this.local = await this.media(this.video); this.emit();
      this.pc = this.makePc();
      await this.pc.setRemoteDescription({ type: 'offer', sdp: this.offer });
      await this.flushIce();
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await this.api.sendSignal(this.peer, 'call-answer', { callId: this.callId, sdp: answer.sdp });
    } catch (e) { this.api.sendSignal(this.peer, 'call-end', { callId: this.callId }).catch(() => {}); this.finish(e.message, false); }
  }

  decline() {
    if (this.state !== 'incoming') return;
    this.api.sendSignal(this.peer, 'call-decline', { callId: this.callId }).catch(() => {});
    this.finish('Appel refusé.');
  }

  hangUp() {
    if (this.state === 'idle' || this.state === 'ended') return;
    if (this.peer) this.api.sendSignal(this.peer, 'call-end', { callId: this.callId }).catch(() => {});
    this.finish('Appel terminé.');
  }

  async flushIce() {
    const list = this.pendingIce; this.pendingIce = [];
    for (const c of list) { try { await this.pc.addIceCandidate(c); } catch (e) {} }
  }

  async onSignal(sig) {
    const p = sig.payload || {};
    if (sig.kind === 'call-offer') {
      if (this.state !== 'idle' && this.state !== 'ended') { this.api.sendSignal(sig.sender, 'call-decline', { callId: p.callId, reason: 'busy' }).catch(() => {}); return; }
      this.reset();
      this.peer = sig.sender; this.callId = p.callId; this.video = !!p.video; this.offer = p.sdp;
      this.state = 'incoming'; this.emit();
      this.timeout = setTimeout(() => { if (this.state === 'incoming') this.finish('Appel manqué.'); }, 45000);
      return;
    }
    if (p.callId && p.callId !== this.callId) return;
    if (sig.kind === 'call-answer' && this.pc && this.state === 'outgoing') {
      this.state = 'connecting'; this.emit();
      await this.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp });
      await this.flushIce();
    } else if (sig.kind === 'call-ice') {
      if (this.pc && this.pc.remoteDescription) { try { await this.pc.addIceCandidate(p.candidate); } catch (e) {} }
      else this.pendingIce.push(p.candidate);
    } else if (sig.kind === 'call-decline') {
      this.finish(p.reason === 'busy' ? 'Ton ami est déjà en appel.' : (p.reason || 'Appel refusé.'));
    } else if (sig.kind === 'call-end') {
      this.finish(this.state === 'incoming' ? 'Appel manqué.' : 'Appel terminé.');
    }
  }

  toggleMic() { this.mic = !this.mic; this.local?.getAudioTracks().forEach((t) => (t.enabled = this.mic)); this.emit(); }
  toggleCam() { this.cam = !this.cam; this.local?.getVideoTracks().forEach((t) => (t.enabled = this.cam)); this.emit(); }

  finish(reason, notifyPeer) {
    clearTimeout(this.timeout);
    if (notifyPeer && this.peer) this.api.sendSignal(this.peer, 'call-end', { callId: this.callId }).catch(() => {});
    try { this.pc?.close(); } catch (e) {}
    this.local?.getTracks().forEach((t) => t.stop());
    const dur = this.startedAt ? Date.now() - this.startedAt : 0;
    const peer = this.peer;
    this.pc = null; this.local = null; this.remote = null;
    this.state = 'ended'; this.reason = reason; this.peer = peer; this.duration = dur;
    this.emit();
    clearTimeout(this.endTimer);
    this.endTimer = setTimeout(() => { if (this.state === 'ended') { this.reset(); this.emit(); } }, 3500);
  }
}
