import { useEffect, useState } from 'preact/hooks';
import { html, Avatar, Pseudo, Icon, VideoEl, ICON_PATHS } from './common.js';

function useTimer(call) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const dur = call?.startedAt ? Math.floor((now - call.startedAt) / 1000) : 0;
  return String(Math.floor(dur / 60)).padStart(2, '0') + ':' + String(dur % 60).padStart(2, '0');
}
const statusText = (call, timer) => (call.state === 'outgoing' ? 'Appel en cours…' : call.state === 'connecting' ? 'Connexion…' : call.state === 'ended' ? call.reason : timer);
const hasVideo = (s) => !!s && s.getVideoTracks().length > 0;

// Boutons micro / webcam / agrandir-réduire / raccrocher
function Controls({ call, mgr, small, onToggleFull, full }) {
  const sz = small ? 18 : 22;
  return html`<div class=${'call-ctl' + (small ? ' small' : '')}>
    <button class=${'round' + (call.mic ? '' : ' off')} onClick=${() => mgr.toggleMic()} aria-label=${call.mic ? 'Couper le micro' : 'Réactiver le micro'} title=${call.mic ? 'Couper le micro' : 'Réactiver le micro'}>
      <svg width=${sz} height=${sz} viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d=${ICON_PATHS.mic}/>${call.mic ? null : html`<path d="M3 3l18 18"/>`}</svg></button>
    ${call.video ? html`<button class=${'round' + (call.cam ? '' : ' off')} onClick=${() => mgr.toggleCam()} aria-label=${call.cam ? 'Couper la webcam' : 'Réactiver la webcam'} title=${call.cam ? 'Couper la webcam' : 'Réactiver la webcam'}>
      <svg width=${sz} height=${sz} viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d=${ICON_PATHS.video}/>${call.cam ? null : html`<path d="M3 3l18 18"/>`}</svg></button>` : null}
    ${onToggleFull ? html`<button class="round" onClick=${onToggleFull} aria-label=${full ? 'Réduire (mode MSN)' : 'Plein écran'} title=${full ? 'Réduire (mode MSN)' : 'Plein écran'}>
      <svg width=${sz} height=${sz} viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${full ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}/></svg></button>` : null}
    <button class="round red wide" onClick=${() => mgr.hangUp()} aria-label="Raccrocher" title="Raccrocher"><${Icon} name="hangup" size=${small ? 22 : 28} color="#fff" width=${2.2} /></button>
  </div>`;
}

// Petit carré vidéo (ou photo si pas de webcam)
function Square({ stream, p, muted, label, mirror }) {
  return html`<div class="cam-square">
    ${hasVideo(stream) ? html`<${VideoEl} stream=${stream} muted=${muted} cls=${mirror ? 'mirror' : ''} />` : html`<div class="cam-off"><${Avatar} p=${p} size=${64} ring=${false} /></div>`}
    ${!muted && stream && !hasVideo(stream) ? html`<${VideoEl} stream=${stream} cls="hidden-audio" />` : null}
    <span>${label}</span>
  </div>`;
}

// Appel entrant + mode plein écran
export function CallView({ call, peer, mgr, full, onToggleFull }) {
  const timer = useTimer(call);
  if (!call || call.state === 'idle') return null;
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
  if (!full) return null;

  return html`<div class="call" role="dialog" aria-label="Appel en cours">
    <div class="call-stage">
      ${hasVideo(call.remote) ? html`<${VideoEl} stream=${call.remote} cls="remote" />` : html`<div class="call-peer"><${Avatar} p=${peer} size=${140} /></div>`}
      ${!hasVideo(call.remote) && call.remote ? html`<${VideoEl} stream=${call.remote} cls="hidden-audio" />` : null}
      <div class="call-top">
        <${Pseudo} p=${peer} cls="big light" fallback="#ffffff" />
        <span class="pill">${statusText(call, timer)}</span>
      </div>
      ${call.local && call.video ? html`<div class="pip">${call.cam ? html`<${VideoEl} stream=${call.local} muted=${true} cls="mirror" />` : html`<div class="pip-off">Webcam coupée</div>`}<span>Moi</span></div>` : null}
      ${call.state !== 'ended' ? html`<${Controls} call=${call} mgr=${mgr} full=${true} onToggleFull=${onToggleFull} />` : null}
    </div>
  </div>`;
}

// Mode MSN : les deux webcams dans des petits carrés, la conversation reste visible
export function CallDock({ call, me, peer, mgr, onToggleFull }) {
  const timer = useTimer(call);
  return html`<div class="call-dock" aria-label="Appel en cours">
    <div class="dock-peer"><${Square} stream=${call.remote} p=${peer} label=${statusText(call, timer)} /></div>
    ${call.state !== 'ended' ? html`<div class="dock-ctl"><${Controls} call=${call} mgr=${mgr} small=${true} full=${false} onToggleFull=${onToggleFull} /></div>` : html`<div></div>`}
    <div class="dock-me"><${Square} stream=${call.cam ? call.local : null} p=${me} muted=${true} mirror=${true} label="Moi" /></div>
  </div>`;
}

// Appel en cours alors qu'on regarde une autre conversation : petite fenêtre flottante
export function CallMini({ call, peer, mgr, onOpen }) {
  const timer = useTimer(call);
  if (!call || call.state === 'idle' || call.state === 'incoming') return null;
  return html`<div class="call-mini" role="dialog" aria-label="Appel en cours">
    <button class="mini-video" onClick=${onOpen} aria-label="Retourner à l'appel">
      ${hasVideo(call.remote) ? html`<${VideoEl} stream=${call.remote} />` : html`<${Avatar} p=${peer} size=${56} />`}
      ${call.remote && !hasVideo(call.remote) ? html`<${VideoEl} stream=${call.remote} cls="hidden-audio" />` : null}
    </button>
    <div class="mini-info"><${Pseudo} p=${peer} /><span class="small">${statusText(call, timer)}</span></div>
    ${call.state !== 'ended' ? html`<button class="round red" onClick=${() => mgr.hangUp()} aria-label="Raccrocher"><${Icon} name="hangup" size=${22} color="#fff" width=${2.2} /></button>` : null}
  </div>`;
}
