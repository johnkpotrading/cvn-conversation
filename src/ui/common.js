import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';
import { statusColor, ink, fontCss, FONTS } from '../data.js';
import { graphemes } from '../pseudo-tools.js';

export const html = htm.bind(h);

// Logo : un visage d'homme bleu et un visage de femme émeraude
let logoSeq = 0;
export function Logo({ size = 40 }) {
  const p = 'lg' + (logoSeq++ % 1000);
  return html`<svg width=${size} height=${size * 100 / 120} viewBox="0 0 120 100" role="img" aria-label="CVN Conversation">
    <defs>
      <radialGradient id=${p + 'b'} cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#9ad8ff"/><stop offset=".55" stop-color="#1e7fd8"/><stop offset="1" stop-color="#0b4a96"/></radialGradient>
      <radialGradient id=${p + 'e'} cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8af2cb"/><stop offset=".55" stop-color="#10b981"/><stop offset="1" stop-color="#04694c"/></radialGradient>
      <linearGradient id=${p + 'g'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <circle cx="42" cy="46" r="32" fill=${`url(#${p}b)`}/>
    <ellipse cx="38" cy="38" rx="17" ry="6" fill=${`url(#${p}g)`} opacity=".55"/>
    <path d="M11 44 C9 22 24 10 42 10 C52 6 62 8 66 14 C72 20 75 30 73 42 C68 32 58 28 46 31 C36 28 22 32 11 44Z" fill="#0a3f80"/>
    <path d="M23 38 h10 M43 38 h10" stroke="#08305e" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="28" cy="46" r="3.8" fill="#08305e"/><circle cx="48" cy="46" r="3.8" fill="#08305e"/>
    <path d="M25 56 Q37 68 50 56" fill="none" stroke="#08305e" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M52 66 C50 40 64 30 80 30 C97 30 110 42 108 66 C107 78 110 86 115 92 C104 97 96 93 94 86 L66 86 C64 93 56 97 45 92 C50 86 53 78 52 66Z" fill="#04694c" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="80" cy="64" r="25" fill=${`url(#${p}e)`}/>
    <path d="M56 62 C56 44 68 37 82 37 C96 37 105 47 104 62 C100 52 92 46 84 46 C78 53 66 57 56 62Z" fill="#035c42"/>
    <path d="M66 59 Q71 56 75 58.5 M85 58.5 Q89 56 94 59" stroke="#03452f" stroke-width="2" stroke-linecap="round" fill="none"/>
    <circle cx="71" cy="65" r="3.4" fill="#03452f"/><circle cx="89" cy="65" r="3.4" fill="#03452f"/>
    <circle cx="66" cy="72" r="3.5" fill="#f9a8d4" opacity=".75"/><circle cx="94" cy="72" r="3.5" fill="#f9a8d4" opacity=".75"/>
    <path d="M74 75 Q80 80 86 75" fill="none" stroke="#be185d" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

// Pseudo affiché lettre par lettre avec ses couleurs et ses styles (gras, italique, souligné, barré)
export function fxStyle(fx, color) {
  const f = fx || '';
  const deco = [f.includes('u') ? 'underline' : '', f.includes('s') ? 'line-through' : ''].filter(Boolean).join(' ');
  return { color, fontWeight: f.includes('b') ? 800 : undefined, fontStyle: f.includes('i') ? 'italic' : undefined, textDecoration: deco || undefined };
}
export function Pseudo({ p, cls = '', fallback = '#13283a' }) {
  const text = p?.pseudo || '';
  const colors = Array.isArray(p?.pseudo_colors) ? p.pseudo_colors : [];
  const fx = Array.isArray(p?.pseudo_fx) ? p.pseudo_fx : [];
  const font = p?.pseudo_font ? { fontFamily: fontCss(p.pseudo_font) } : {};
  const fcls = 'pseudo ' + cls + (FONTS[p?.pseudo_font]?.small ? ' tiny-font' : '');
  if (!colors.length && !fx.length) return html`<span class=${fcls} style=${{ color: ink(fallback), ...font }}>${text}</span>`;
  return html`<span class=${fcls} style=${font}>${graphemes(text).map((ch, i) => html`<span style=${fxStyle(fx[i], ink(colors[i] || fallback))}>${ch}</span>`)}</span>`;
}

export function Avatar({ p, size = 40, ring = true }) {
  const initial = (Array.from((p?.pseudo || '?').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, ''))[0] || '?').toUpperCase();
  return html`<span class=${'avatar' + (ring ? ' ring' : '')} style=${{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.42) + 'px' }}>
    ${p?.avatar_url ? html`<img src=${p.avatar_url} alt="" />` : html`<span aria-hidden="true">${initial}</span>`}
  </span>`;
}

// Avatar d'un groupe : les photos de 2 ou 3 membres empilées
export function GroupAvatar({ g, me, size = 40 }) {
  const others = (g.members || []).filter((x) => x.id !== me?.id).slice(0, 3);
  const k = Math.round(size * 0.62);
  return html`<span class="group-avatar" style=${{ width: size + 'px', height: size + 'px' }}>
    ${others.map((p, i) => html`<span class="ga-i" style=${{ left: i * (size - k) / Math.max(1, others.length - 1) + 'px', top: (i % 2) * (size - k) + 'px', zIndex: 3 - i }}><${Avatar} p=${p} size=${k} ring=${false} /></span>`)}
  </span>`;
}

export function Dot({ p, color }) {
  return html`<span class="dot" style=${{ background: color || statusColor(p) }}></span>`;
}

export function Smiley({ s, size = 22 }) {
  return html`<svg class="smiley" width=${size} height=${size} viewBox="0 0 24 24" role="img" aria-label=${s.title}>
    <path d=${s.base} fill=${s.fill} stroke=${s.stroke} stroke-width="1.5"/>
    ${s.eyes ? html`<path d=${s.eyes} fill=${s.ink} stroke=${s.ink} stroke-width="2.4" stroke-linecap="round"/>` : null}
    ${s.mouth ? html`<path d=${s.mouth} fill=${s.mfill} stroke=${s.ink} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` : null}
  </svg>`;
}

// Champ mot de passe avec l'œil pour l'afficher / le masquer
export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return html`<span class="pw-field">
    <input ...${props} type=${show ? 'text' : 'password'} autocapitalize="off" spellcheck="false" />
    <button type="button" class="pw-eye" aria-label=${show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed=${show} onClick=${() => setShow(!show)}><${Icon} name=${show ? 'eyeOff' : 'eye'} size=${20} /></button>
  </span>`;
}

export const ICON_PATHS = {
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 110 6 3 3 0 010-6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10.6 10.6 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4.1M6.6 6.6C3.7 8.3 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4M9.9 9.9a3 3 0 004.2 4.2',
  palette: 'M12 3a9 9 0 100 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.1 0-.9.7-1.6 1.6-1.6H17a4 4 0 004-4c0-4.9-4-8.7-9-8.7zM7.5 11.5a1 1 0 100-2 1 1 0 000 2zM10.5 7.5a1 1 0 100-2 1 1 0 000 2zM15 7.5a1 1 0 100-2 1 1 0 000 2z',
  user: 'M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6',
  userPlus: 'M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6',
  video: 'M12 2.5a7 7 0 110 14 7 7 0 010-14zM12 6.5a3 3 0 110 6 3 3 0 010-6zM7.5 21.5h9M12 16.5v5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
  clip: 'M21 12l-8.5 8.5a5 5 0 01-7-7L14 5a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 8',
  image: 'M3 6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 16l5-5 4 4 3-3 6 6M16 9.5h.01',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  back: 'M15 5l-7 7 7 7',
  send: 'M4 12l16-8-6 16-3-7z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  close: 'M6 6l12 12M18 6L6 18',
  game: 'M7 7h10a5 5 0 014.8 6.4l-1.1 3.8a2.5 2.5 0 01-4.3.9L14.5 16h-5l-1.9 2.1a2.5 2.5 0 01-4.3-.9l-1.1-3.8A5 5 0 017 7zM8 10v4M6 12h4M15.5 11h.01M17.5 13h.01',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  mic: 'M9 5a3 3 0 016 0v6a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4',
  slash: 'M3 3l18 18',
  hangup: 'M3 15c5-4.5 13-4.5 18 0l-2.3 2.6-3.4-1.6.2-2.5a12 12 0 00-7 0l.2 2.5-3.4 1.6z',
  logout: 'M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  file: 'M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9zM14 3v6h6',
  check: 'M5 12l5 5 9-11',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z'
};
export function Icon({ name, size = 20, color = 'currentColor', width = 2 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke=${color} stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${ICON_PATHS[name]}/></svg>`;
}
export const BoltIcon = ({ size = 16 }) => html`<svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true"><path d=${ICON_PATHS.bolt} fill="#34d399" stroke="#047857" stroke-width="2" stroke-linejoin="round"/></svg>`;

// Fenêtre façon Vista (verre + barre de titre)
export function Win({ title, cls = '', onClose, children, icon }) {
  return html`<section class=${'win ' + cls}>
    <header class="win-title">
      ${onClose ? html`<button class="win-back" aria-label="Retour" onClick=${onClose}><${Icon} name="back" size=${24} /></button>` : null}
      ${icon}
      <span class="win-title-text">${title}</span>
      ${onClose ? html`<button class="win-close" aria-label="Fermer" onClick=${onClose}>✕</button>` : null}
    </header>
    <div class="win-body">${children}</div>
  </section>`;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return html`<div class="modal-back" onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div class=${'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label=${title}>
      <${Win} title=${title} onClose=${onClose}>${children}<//>
    </div>
  </div>`;
}

export function Switch({ on, onChange, label }) {
  return html`<button class=${'switch' + (on ? ' on' : '')} role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} onClick=${() => onChange(!on)}><span></span></button>`;
}

export function VideoEl({ stream, muted, cls }) {
  const ref = useRef();
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null; }, [stream]);
  return html`<video ref=${ref} class=${cls} autoplay playsinline muted=${muted}></video>`;
}

// Émoticône « mal aux oreilles » du Wizz
const EARS = [["M28,20 l7,9 M60,10 v11 M92,20 l-7,9", null, "#F43F5E", 5], ["M20,64 a40,40 0 1,0 80,0 a40,40 0 1,0 -80,0 z", "#FCD34D", "#B45309", 4], ["M36,50 L50,57 L36,64", null, "#78350F", 5], ["M84,50 L70,57 L84,64", null, "#78350F", 5], ["M44,84 Q60,70 76,84 Q60,98 44,84 z", "#78350F", "#78350F", 2], ["M50,83 Q60,79 70,83", null, "#FDE68A", 3], ["M4,64 a13,18 0 1,0 26,0 a13,18 0 1,0 -26,0 z", "#FCD34D", "#B45309", 4], ["M10,56 h11 M9,64 h12 M10,72 h11", null, "#B45309", 3], ["M90,64 a13,18 0 1,0 26,0 a13,18 0 1,0 -26,0 z", "#FCD34D", "#B45309", 4], ["M99,56 h11 M98,64 h12 M99,72 h11", null, "#B45309", 3], ["M94,32 q7,9 0,14 q-7,-5 0,-14 z", "#60A5FA", "#2563EB", 1.5]];
export function EarsSmiley({ size = 18 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 120 120" role="img" aria-label="Mal aux oreilles">${EARS.map(([d, f, st, w]) => html`<path d=${d} fill=${f || 'none'} stroke=${st} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round"/>`)}</svg>`;
}
