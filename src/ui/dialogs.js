import { useState, useRef } from 'preact/hooks';
import { html, Modal, Avatar, Pseudo, Switch, Icon, Dot } from './common.js';
import { PSEUDO_PALETTE, DECOS, STATUSES } from '../data.js';

// ---------- Ajouter un contact ----------
export function AddContact({ api, onClose, toast }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState({});
  const search = async (e) => {
    e.preventDefault(); if (!q.trim()) return;
    setBusy(true);
    try { setRes(await api.findUser(q)); } catch (e2) { toast(e2.message, 'err'); }
    setBusy(false);
  };
  const add = async (u) => {
    try {
      const r = await api.requestContact(u.id);
      setDone({ ...done, [u.id]: r });
    } catch (e) { toast(e.message, 'err'); }
  };
  return html`<${Modal} title="Ajouter un contact" onClose=${onClose}>
    <form class="dlg" onSubmit=${search}>
      <label class="field"><span>Adresse e-mail ou pseudo exact de ton ami</span>
        <input value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="ex. alice@mail.fr" autofocus /></label>
      <button class="btn-green" type="submit" disabled=${busy}>${busy ? 'Recherche…' : 'Rechercher'}</button>
      ${res && !res.length ? html`<p class="msg">Personne trouvée. Vérifie l'orthographe, ou invite ton ami à créer son compte CVN.</p>` : null}
      ${res && res.length ? html`<ul class="found">${res.map((u) => html`<li>
        <${Avatar} p=${u} size=${40} /><${Pseudo} p=${u} />
        ${done[u.id] === 'accepted' ? html`<span class="ok-txt">Vous êtes amis !</span>`
          : done[u.id] ? html`<span class="ok-txt">Demande envoyée</span>`
          : html`<button type="button" class="btn-green sm" onClick=${() => add(u)}>Ajouter</button>`}
      </li>`)}</ul>` : null}
      <p class="small">Ton ami recevra une demande et devra l'accepter avant que vous puissiez discuter.</p>
    </form>
  <//>`;
}

// ---------- Mon profil ----------
export function ProfileDialog({ api, me, onClose, onSaved, toast }) {
  const [chars, setChars] = useState(Array.from(me.pseudo));
  const [colors, setColors] = useState(() => Array.from(me.pseudo).map((_, i) => me.pseudo_colors?.[i] || '#1d6fd6'));
  const [sel, setSel] = useState(0);
  const [psm, setPsm] = useState(me.psm || '');
  const [music, setMusic] = useState(me.music || '');
  const [status, setStatus] = useState(me.status);
  const [avatar, setAvatar] = useState(me.avatar_url);
  const [busy, setBusy] = useState(false);
  const fileIn = useRef();

  const setText = (t) => {
    const cs = Array.from(t).slice(0, 30);
    setColors((old) => cs.map((_, i) => old[i] || '#1d6fd6'));
    setChars(cs); setSel((s) => Math.max(0, Math.min(s, cs.length - 1)));
  };
  const paint = (hex) => { const n = [...colors]; n[sel] = hex; setColors(n); setSel(Math.min(sel + 1, chars.length - 1)); };
  const rainbow = () => { const r = ['#dc2626', '#ea580c', '#f59e0b', '#65a30d', '#10b981', '#0891b2', '#1d6fd6', '#7c3aed', '#db2777']; let k = 0; setColors(chars.map((ch) => (ch === ' ' ? '#13283a' : r[k++ % r.length]))); };
  const pseudo = chars.join('');
  const preview = { pseudo, pseudo_colors: colors };

  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Choisis une image.', 'err');
    if (f.size > 2 * 1024 * 1024) return toast('Image trop lourde (2 Mo maximum).', 'err');
    setBusy(true);
    try { setAvatar(await api.uploadAvatar(f)); toast('Photo mise à jour !'); onSaved(); } catch (e2) { toast(e2.message, 'err'); }
    setBusy(false);
  };
  const save = async () => {
    if (!pseudo.trim()) return toast('Ton pseudo ne peut pas être vide.', 'err');
    setBusy(true);
    try {
      await api.updateProfile({ pseudo, pseudo_colors: colors, psm: psm.slice(0, 60), music: music.slice(0, 80), status });
      onSaved(); onClose(); toast('Profil enregistré.');
    } catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };

  return html`<${Modal} title="Mon profil" onClose=${onClose} wide>
    <div class="profile-dlg">
      <div class="pcol">
        <div class="frame big"><${Avatar} p=${{ ...preview, avatar_url: avatar }} size=${168} ring=${false} /></div>
        <button class="btn" onClick=${() => fileIn.current?.click()} disabled=${busy}>Changer ma photo…</button>
        <input ref=${fileIn} type="file" accept="image/*" hidden onChange=${upload} />
        <div class="pop-title">Mon statut</div>
        ${Object.entries(STATUSES).map(([k, v]) => html`<button class=${'status-btn' + (status === k ? ' sel' : '')} onClick=${() => setStatus(k)}><${Dot} color=${v.color} />${v.label}</button>`)}
      </div>
      <div class="pmain">
        <div class="pop-title">Aperçu chez tes amis</div>
        <div class="preview-card"><${Dot} color=${STATUSES[status].color} /><div><${Pseudo} p=${preview} cls="big" /><div class="psm">${music ? '♪ ' + music : psm}</div></div></div>
        <label class="field"><span>Mon pseudo</span><input value=${pseudo} maxlength="30" onInput=${(e) => setText(e.target.value)} /></label>
        <div class="deco-row"><span class="small">Ajouter :</span>${DECOS.map((d) => html`<button class="cell sq" onClick=${() => setText(d + ' ' + pseudo.trim() + ' ' + d)}>${d}</button>`)}</div>
        <div class="pop-title row-between"><span>Couleurs : clique une lettre, puis une couleur</span>
          <span><button class="chip rainbow" onClick=${rainbow}>Arc-en-ciel</button> <button class="chip" onClick=${() => setColors(chars.map(() => colors[sel] || '#1d6fd6'))}>Une seule couleur</button></span></div>
        <div class="letters">${chars.map((ch, i) => html`<button class=${'letter' + (i === sel ? ' sel' : '')} style=${{ color: colors[i] }} onClick=${() => setSel(i)} aria-label=${'Lettre ' + ch}>${ch === ' ' ? '␣' : ch}</button>`)}</div>
        <div class="swatches">${PSEUDO_PALETTE.map((x) => html`<button class="sw" style=${{ background: x.hex }} aria-label=${x.label} onClick=${() => paint(x.hex)}></button>`)}</div>
        <label class="field"><span>Message perso <small>(${psm.length}/60)</small></span><input value=${psm} maxlength="60" onInput=${(e) => setPsm(e.target.value)} placeholder="Halo CE ce soir, qui est chaud ?" /></label>
        <label class="field"><span>Ce que j'écoute <small>(remplace le message perso si rempli)</small></span><input value=${music} maxlength="80" onInput=${(e) => setMusic(e.target.value)} placeholder="Linkin Park – Numb" /></label>
        <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn-green" onClick=${save} disabled=${busy}>Enregistrer</button></div>
      </div>
    </div>
  <//>`;
}

// ---------- Réglages ----------
export function SettingsDialog({ api, me, settings, setSettings, contacts, onClose, onUnblock, onLogout, toast, onAskNotify, canNotify, onMeChanged, push = {}, pushReady, isNative, overlayOk, onPushOn, onPushOff, onOverlay, onNotifSettings, onTestWizz }) {
  const [sec, setSec] = useState('gen');
  const [pw, setPw] = useState('');
  const s = settings;
  const set = (k, v) => setSettings({ ...s, [k]: v });
  const blocked = contacts.filter((c) => c.state === 'blocked');
  const row = (label, desc, control) => html`<div class="set-row"><div><b>${label}</b><span>${desc}</span></div>${control}</div>`;
  const tog = (k, label, desc) => row(label, desc, html`<${Switch} on=${!!s[k]} label=${label} onChange=${(v) => set(k, v)} />`);
  const exportData = async () => {
    const data = { profil: me, contacts: contacts.map((c) => ({ pseudo: c.pseudo, etat: c.state })), conversations: {} };
    for (const c of contacts.filter((x) => x.state === 'accepted')) data.conversations[c.pseudo] = await api.loadMessages(c.id, 5000);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'mes-donnees-cvn.json'; a.click();
  };
  const SECS = [['gen', 'Général'], ['wizz', 'Wizz et alertes'], ['sons', 'Sons'], ['priv', 'Confidentialité'], ['compte', 'Compte']];
  return html`<${Modal} title="Réglages" onClose=${onClose} wide>
    <div class="settings">
      <nav>${SECS.map(([k, n]) => html`<button class=${sec === k ? 'on' : ''} onClick=${() => setSec(k)}>${n}</button>`)}</nav>
      <div class="set-body">
        ${sec === 'wizz' ? html`<h3>Wizz et alertes</h3>
          <div class="pop-title">Notifications sur cet appareil</div>
          ${!pushReady ? html`<p class="small">Les notifications ne sont pas encore configurées sur ce serveur CVN (Firebase).</p>`
            : push.state === 'unsupported' ? html`<p class="small">Ce navigateur ne gère pas les notifications. Sur iPhone, installe d'abord CVN sur l'écran d'accueil (Partager → Sur l'écran d'accueil).</p>`
            : html`${row(isNative ? 'Recevoir les notifications' : 'Notifications sur ce navigateur',
                push.state === 'granted' && s.push !== false ? 'Activées : messages, Wizz et appels arrivent même quand CVN est fermée.'
                  : push.state === 'denied' ? (isNative ? 'Bloquées dans les réglages Android.' : 'Bloquées par le navigateur : clique le cadenas à gauche de l’adresse pour les autoriser.')
                  : 'Désactivées.',
                push.state === 'denied' && isNative ? html`<button class="btn" onClick=${onNotifSettings}>Ouvrir les réglages</button>`
                  : push.state === 'granted' && s.push !== false ? html`<button class="btn" onClick=${onPushOff}>Désactiver</button>`
                  : html`<button class="btn-green sm" onClick=${onPushOn}>Activer</button>`)}
              ${push.error ? html`<p class="msg err">${push.error}</p>` : null}
              ${isNative ? row('Notifications des messages', 'Une notification pour chaque nouveau message.', html`<${Switch} on=${s.pushMessages !== false} label="Notifications des messages" onChange=${(v) => set('pushMessages', v)} />`) : null}`}
          ${isNative ? html`
            ${row('Wizz en popup au milieu de l’écran', 'Quand CVN est fermée : une fenêtre WIZZ ! s’affiche par-dessus tes applis et vibre. Sinon : simple notification « WIZZ ».',
              html`<${Switch} on=${s.wizzPopup !== false} label="Wizz en popup" onChange=${(v) => set('wizzPopup', v)} />`)}
            ${s.wizzPopup !== false && !overlayOk ? html`<div class="msg">Pour la popup, Android demande l'autorisation « Afficher par-dessus les autres applis ». <button class="btn sm" onClick=${onOverlay}>Autoriser</button></div>` : null}
            ${row('Tester le Wizz', 'Montre ce que tes amis verront quand ils reçoivent un Wizz.', html`<button class="btn" onClick=${onTestWizz}>Tester</button>`)}`
          : html`<p class="small">Sur PC, le Wizz arrive comme une notification « WIZZ ! » qui reste affichée jusqu'à ce que tu cliques dessus.</p>`}
          <div class="pop-title" style="margin-top:12px">Quand CVN est ouverte</div>
          ${row('Recevoir les Wizz', 'Tes amis peuvent t’envoyer des Wizz.', html`<${Switch} on=${me.accept_wizz !== false} label="Recevoir les Wizz" onChange=${async (v) => { try { await api.updateProfile({ accept_wizz: v }); onMeChanged(); } catch (e) { toast(e.message, 'err'); } }} />`)}
          ${tog('vibrate', 'Faire vibrer l’écran lors d’un Wizz', 'Désactive-le si les secousses te dérangent : la conversation s’ouvrira quand même.')}
          ${tog('openOnWizz', 'Ouvrir la conversation quand je reçois un Wizz', 'Comme à l’époque : la fenêtre passe devant.')}
          ${tog('notifyOnline', 'M’avertir quand un ami se connecte', 'Petite bulle en bas de l’écran.')}
` : null}
        ${sec === 'sons' ? html`<h3>Sons</h3>
          ${tog('sound', 'Activer les sons', 'Coupe tous les sons de CVN d’un coup.')}
          ${row('Volume', '', html`<input type="range" min="0" max="100" value=${s.volume} onInput=${(e) => set('volume', +e.target.value)} aria-label="Volume" />`)}
          ${row('Son des nouveaux messages', '', html`<select value=${s.msgSound} onChange=${(e) => set('msgSound', e.target.value)}><option value="message">Ding classique</option><option value="bulle">Bulle</option><option value="clochette">Clochette</option><option value="aucun">Aucun</option></select>`)}` : null}
        ${sec === 'gen' ? html`<h3>Général</h3>
          ${row('Thème', 'Clair, sombre, ou comme ton appareil.', html`<select value=${s.theme} onChange=${(e) => set('theme', e.target.value)} aria-label="Thème"><option value="auto">Automatique</option><option value="clair">Clair</option><option value="sombre">Sombre</option></select>`)}
          ${tog('enterSends', 'Entrée envoie le message', 'Maj + Entrée pour aller à la ligne.')}
          ${tog('showTyping', 'Montrer quand j’écris', 'Tes amis voient « est en train d’écrire… ».')}` : null}
        ${sec === 'priv' ? html`<h3>Confidentialité et sécurité</h3>
          <p class="small">Personne ne peut t'écrire sans que tu aies accepté sa demande. Pour signaler quelqu'un, ouvre la conversation puis « … » › Signaler un abus.</p>
          <div class="pop-title">Contacts bloqués (${blocked.length})</div>
          ${blocked.length ? html`<ul class="found">${blocked.map((c) => html`<li><${Avatar} p=${c} size=${32} /><${Pseudo} p=${c} /><button class="btn sm" onClick=${() => onUnblock(c.id)}>Débloquer</button></li>`)}</ul>` : html`<p class="small">Aucun.</p>`}` : null}
        ${sec === 'compte' ? html`<h3>Mon compte</h3>
          ${row('Adresse e-mail', me.email || '', null)}
          <div class="set-row"><div><b>Nouveau mot de passe</b><span>6 caractères minimum.</span></div>
            <span class="inline"><input type="password" value=${pw} onInput=${(e) => setPw(e.target.value)} aria-label="Nouveau mot de passe" autocomplete="new-password" />
            <button class="btn" onClick=${async () => { if (pw.length < 6) return toast('6 caractères minimum.', 'err'); try { await api.updatePassword(pw); setPw(''); toast('Mot de passe changé.'); } catch (e) { toast(e.message, 'err'); } }}>Changer</button></span></div>
          ${row('Mes données', 'Télécharge ton profil, tes contacts et tes conversations.', html`<button class="btn" onClick=${exportData}>Télécharger</button>`)}
          ${row('Déconnexion', '', html`<button class="btn" onClick=${onLogout}>Me déconnecter</button>`)}` : null}
      </div>
    </div>
  <//>`;
}

// ---------- Signaler ----------
export function ReportDialog({ c, onClose, onSend }) {
  const [reason, setReason] = useState('');
  const [block, setBlock] = useState(true);
  return html`<${Modal} title="Signaler un abus" onClose=${onClose}>
    <div class="dlg">
      <p>Tu signales <${Pseudo} p=${c} />. L'équipe CVN examinera ton signalement.</p>
      <label class="field"><span>Que s'est-il passé ?</span><textarea rows="4" maxlength="1000" value=${reason} onInput=${(e) => setReason(e.target.value)} placeholder="Harcèlement, spam, contenu choquant…"></textarea></label>
      <label class="check"><input type="checkbox" checked=${block} onChange=${() => setBlock(!block)} /> Bloquer aussi cette personne</label>
      <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn-red" disabled=${!reason.trim()} onClick=${() => onSend(reason.trim(), block)}>Envoyer le signalement</button></div>
    </div>
  <//>`;
}

export function ConfirmDialog({ title, text, okLabel, danger, onOk, onClose }) {
  return html`<${Modal} title=${title} onClose=${onClose}>
    <div class="dlg"><p>${text}</p><div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class=${danger ? 'btn-red' : 'btn-green'} onClick=${() => { onOk(); onClose(); }}>${okLabel}</button></div></div>
  <//>`;
}

// ---------- Autorisation de la popup Wizz (Android) ----------
export function OverlayDialog({ onAllow, onSimple, onClose }) {
  return html`<${Modal} title="Popup Wizz" onClose=${onClose}>
    <div class="dlg">
      <p><b>Pour que le Wizz s'affiche en grand au milieu de l'écran</b>, même quand tu es dans une autre appli, Android demande une autorisation spéciale.</p>
      <p class="small">Dans l'écran qui va s'ouvrir, active <b>« Autoriser l'affichage par-dessus d'autres applis »</b> pour CVN Conversation, puis reviens dans CVN.</p>
      <div class="dlg-foot"><button class="btn" onClick=${onSimple}>Non, notification simple</button><button class="btn-green" onClick=${onAllow}>Autoriser</button></div>
    </div>
  <//>`;
}
