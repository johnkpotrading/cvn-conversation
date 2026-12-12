import { useEffect, useState } from 'preact/hooks';
import { html, Avatar, Pseudo, Icon, VideoEl } from './common.js';

export function CallView({ call, peer, mgr }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!call || call.state === 'idle') return null;
  const dur = call.startedAt ? Math.floor((now - call.startedAt) / 1000) : 0;
  const timer = String(Math.floor(dur / 60)).padStart(2, '0') + ':' + String(dur % 60).padStart(2, '0');
  const kind = call.video ? 'vidéo' : 'audio';

  if (call.state === 'incoming') {
    return html`<div class="call-ring" role="alertdialog" aria-label="Appel entrant">
      <${Avatar} p=${peer} size=${72} />
      <div><${Pseudo} p=${peer} cls="big" /><div class="small">t'appelle en ${kind}…</div></div>
      <div class="ring-btns">
        <button class="round green" onClick=${() => mgr.accept()} aria-label="Décrocher"><${Icon} name=${call.video ? 'video' : 'phone'} size=${24} color="#fff" /></button>
        <button class="round red" onClick=${() => mgr.decline()} aria-label="Refuser"><${Icon} name="hangup" size=${26} color="#fff" width=${2.2} /></button>
      </div>
    </div>`;
  }

  const hasRemoteVideo = call.remote && call.remote.getVideoTracks().length > 0;
  return html`<div class="call" role="dialog" aria-label="Appel en cours">
    <div class="call-stage">
      ${hasRemoteVideo ? html`<${VideoEl} stream=${call.remote} cls="remote" />` : html`<div class="call-peer"><${Avatar} p=${peer} size=${140} /></div>`}
      ${!hasRemoteVideo && call.remote ? html`<${VideoEl} stream=${call.remote} cls="hidden-audio" />` : null}
      <div class="call-top">
        <${Pseudo} p=${peer} cls="big light" fallback="#ffffff" />
        <span class="pill">${call.state === 'outgoing' ? 'Appel en cours…' : call.state === 'connecting' ? 'Connexion…' : call.state === 'ended' ? call.reason : timer}</span>
      </div>
      ${call.local && call.video ? html`<div class="pip">${call.cam ? html`<${VideoEl} stream=${call.local} muted=${true} />` : html`<div class="pip-off">Caméra coupée</div>`}<span>Moi</span></div>` : null}
      ${call.state !== 'ended' ? html`<div class="call-ctl">
        <button class=${'round' + (call.mic ? '' : ' off')} onClick=${() => mgr.toggleMic()} aria-label=${call.mic ? 'Couper le micro' : 'Réactiver le micro'}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 5a3 3 0 016 0v6a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4"/>${call.mic ? null : html`<path d="M3 3l18 18"/>`}</svg></button>
        ${call.video ? html`<button class=${'round' + (call.cam ? '' : ' off')} onClick=${() => mgr.toggleCam()} aria-label=${call.cam ? 'Couper la caméra' : 'Réactiver la caméra'}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 7a1 1 0 011-1h12a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1zM16 10l6-3v10l-6-3z"/>${call.cam ? null : html`<path d="M3 3l18 18"/>`}</svg></button>` : null}
        <button class="round red wide" onClick=${() => mgr.hangUp()} aria-label="Raccrocher"><${Icon} name="hangup" size=${28} color="#fff" width=${2.2} /></button>
      </div>` : null}
    </div>
  </div>`;
}
