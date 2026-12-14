import { useState, useRef } from 'preact/hooks';
import { html, Modal, Avatar, Pseudo, Switch, Icon, Dot, PasswordInput } from './common.js';
import { STATUSES, PALETTES, CUSTOM_PRESETS, STATUS_COLORS } from '../data.js';
import { graphemes } from '../pseudo-tools.js';
import { PseudoEditor } from './pseudo-editor.js';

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
// Statut personnalisé : texte libre + couleur de la pastille + disponibilité réelle
export function CustomStatusEditor({ value, onChange }) {
  const v = value;
  return html`<div class="cst">
    <label class="field"><span>Mon statut <small>(${[...v.text].length}/40)</small></span>
      <input value=${v.text} maxlength="40" placeholder="Parti manger 🍔" onInput=${(e) => onChange({ ...v, text: e.target.value })} /></label>
    <div class="cst-presets">${CUSTOM_PRESETS.map((t) => html`<button type="button" class="chip" onClick=${() => onChange({ ...v, text: t })}>${t}</button>`)}</div>
    <div class="pop-title">Couleur de la pastille</div>
    <div class="swatches">${STATUS_COLORS.map((c) => html`<button type="button" class=${'sw round' + (v.color === c ? ' sel' : '')} style=${{ background: c }} aria-label=${'Couleur ' + c} onClick=${() => onChange({ ...v, color: c })}></button>`)}
      <label class="pe-picker small-pick" title="Autre couleur"><input type="color" value=${v.color} onInput=${(e) => onChange({ ...v, color: e.target.value })} /></label></div>
    <label class="field row"><span>Je suis</span><select value=${v.base} onChange=${(e) => onChange({ ...v, base: e.target.value })}>
      <option value="online">Disponible</option><option value="busy">Occupé</option><option value="away">Absent</option></select></label>
  </div>`;
}

export function CustomStatusDialog({ me, onClose, onSave }) {
  const [v, setV] = useState({ text: me.status_text || '', color: me.status_color || '#7c3aed', base: me.status === 'invisible' ? 'online' : me.status || 'online' });
  const ok = v.text.trim().length > 0;
  return html`<${Modal} title="Statut personnalisé" onClose=${onClose}>
    <div class="dlg">
      <div class="preview-card"><${Dot} color=${v.color} /><div><b>${me.pseudo}</b> <span class="st-tag">(${v.text.trim() || '…'})</span></div></div>
      <${CustomStatusEditor} value=${v} onChange=${setV} />
      <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn-green" disabled=${!ok} onClick=${() => onSave(v)}>Utiliser ce statut</button></div>
    </div>
  <//>`;
}

export function ProfileDialog({ api, me, onClose, onSaved, toast, nowPlaying }) {
  const [pv, setPv] = useState(() => {
    const g = graphemes(me.pseudo);
    return { text: me.pseudo, colors: g.map((_, i) => me.pseudo_colors?.[i] || '#1d6fd6'), fx: g.map((_, i) => me.pseudo_fx?.[i] || ''), font: me.pseudo_font || 0 };
  });
  const [psm, setPsm] = useState(me.psm || '');
  const [music, setMusic] = useState(me.music || '');
  const [lbUser, setLbUser] = useState(me.listenbrainz_user || '');
  const [status, setStatus] = useState(me.status_text && me.status !== 'invisible' ? 'custom' : me.status);
  const [cst, setCst] = useState({ text: me.status_text || '', color: me.status_color || '#7c3aed', base: me.status === 'invisible' ? 'online' : me.status || 'online' });
  const [avatar, setAvatar] = useState(me.avatar_url);
  const [busy, setBusy] = useState(false);
  const fileIn = useRef();
  const preview = { pseudo: pv.text, pseudo_colors: pv.colors, pseudo_fx: pv.fx, pseudo_font: pv.font };

  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Choisis une image.', 'err');
    setBusy(true);
    try { setAvatar(await api.uploadAvatar(f)); toast('Photo mise à jour !'); onSaved(); } catch (e2) { toast(e2.message, 'err'); }
    setBusy(false);
  };
  const save = async () => {
    if (!pv.text.trim()) return toast('Ton pseudo ne peut pas être vide.', 'err');
    setBusy(true);
    try {
      const n = graphemes(pv.text).length;
      if (status === 'custom' && !cst.text.trim()) { setBusy(false); return toast('Écris ton statut personnalisé.', 'err'); }
      const patch = { pseudo: pv.text, pseudo_colors: pv.colors.slice(0, n), psm: psm.slice(0, 60),
        ...(status === 'custom' ? { status: cst.base, status_text: cst.text.trim().slice(0, 40), status_color: cst.color } : { status, ...(me.status_text ? { status_text: '' } : {}) }) };
      // ListenBrainz : on accepte le pseudo seul ou le lien du profil (listenbrainz.org/user/pseudo)
      let lb = lbUser.trim().replace(/^.*listenbrainz\.org\/user\//i, '').replace(/[/?#].*$/, '');
      try { lb = decodeURIComponent(lb); } catch { /* garde tel quel */ }
      lb = lb.trim();
      if (lb && !/^[A-Za-z0-9_. -]{1,64}$/.test(lb)) { setBusy(false); return toast('Pseudo ListenBrainz invalide (lettres, chiffres, espace, _ . - seulement).', 'err'); }
      if ((lb || null) !== (me.listenbrainz_user || null)) patch.listenbrainz_user = lb || null;
      if (lb) { if (!me.listenbrainz_user) patch.music = ''; }
      else if (me.listenbrainz_user) patch.music = '';
      else patch.music = music.slice(0, 160);
      if ((pv.font || 0) !== (me.pseudo_font || 0)) patch.pseudo_font = pv.font || 0;
      const fx = pv.fx.slice(0, n);
      if (fx.some(Boolean)) patch.pseudo_fx = fx;
      else if ((me.pseudo_fx || []).some(Boolean)) patch.pseudo_fx = [];
      await api.updateProfile(patch);
      onSaved(); onClose(); toast('Profil enregistré.');
    } catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };

  return html`<${Modal} title="Mon profil" onClose=${onClose} wide>
    <div class="profile-dlg">
      <div class="pcol">
        <div class="frame big"><${Avatar} p=${{ ...preview, avatar_url: avatar }} size=${168} ring=${false} /></div>
        <button class="btn" onClick=${() => fileIn.current?.click()} disabled=${busy}>${busy ? 'Envoi…' : 'Changer ma photo…'}</button>
        <input ref=${fileIn} type="file" accept="image/*" hidden onChange=${upload} />
        <div class="pop-title">Mon statut</div>
        ${Object.entries(STATUSES).map(([k, v]) => html`<button class=${'status-btn' + (status === k ? ' sel' : '')} onClick=${() => setStatus(k)}><${Dot} color=${v.color} />${v.label}</button>`)}
        <button class=${'status-btn' + (status === 'custom' ? ' sel' : '')} onClick=${() => setStatus('custom')}><${Dot} color=${cst.color} />${status === 'custom' && cst.text.trim() ? cst.text : '✏️ Personnalisé…'}</button>
        ${status === 'custom' ? html`<${CustomStatusEditor} value=${cst} onChange=${setCst} />` : null}
      </div>
      <div class="pmain">
        <div class="pop-title">Aperçu chez tes amis</div>
        <div class="preview-card"><${Dot} color=${status === 'custom' ? cst.color : STATUSES[status].color} /><div><${Pseudo} p=${preview} cls="big" /><div class="psm">${music ? '♪ ' + music : psm}</div></div></div>
        <${PseudoEditor} value=${pv} onChange=${setPv} />
        <label class="field"><span>Message perso <small>(${psm.length}/60)</small></span><input value=${psm} maxlength="60" onInput=${(e) => setPsm(e.target.value)} placeholder="Halo CE ce soir, qui est chaud ?" /></label>
        <label class="field"><span>Ma musique en direct avec ListenBrainz <small>(Spotify, Deezer, lecteur du téléphone…)</small></span><input value=${lbUser} maxlength="120" onInput=${(e) => setLbUser(e.target.value)} placeholder="Ton pseudo ListenBrainz (laisser vide pour écrire à la main)" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
        ${lbUser.trim() ? html`<p class="small">♪ Ce que tu écoutes s'affichera tout seul chez tes amis (mise à jour en 30 secondes à 1 minute).</p>`
          : html`<label class="field"><span>Ce que j'écoute <small>(affiché à la place du message perso si rempli)</small></span><input value=${music} maxlength="160" onInput=${(e) => setMusic(e.target.value)} placeholder="Linkin Park – Numb" /></label>`}
        <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn-green" onClick=${save} disabled=${busy}>Enregistrer</button></div>
      </div>
    </div>
  <//>`;
}

// ---------- Réglages ----------
export function SettingsDialog({ api, me, settings, setSettings, contacts, onClose, onUnblock, onLogout, toast, onAskNotify, canNotify, onMeChanged, push = {}, pushReady, isNative, overlayOk, onPushOn, onPushOff, onOverlay, onNotifSettings, onTestWizz, musicAccess, onNowPlaying, onMusicAccess, onPreviewSound }) {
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
  const SECS = [['gen', 'Général'], ['look', 'Apparence'], ['wizz', 'Wizz et alertes'], ['sons', 'Sons'], ['priv', 'Confidentialité'], ['compte', 'Compte']];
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
          ${row('Style des sons', 'CVN Rétro : nos sons façon MSN, recréés et remixés. Synthé doux : petits bips discrets.', html`<select value=${s.soundPack || 'retro'} onChange=${(e) => set('soundPack', e.target.value)} aria-label="Style des sons"><option value="retro">CVN Rétro (façon MSN)</option><option value="synthe">Synthé doux</option></select>`)}
          ${row('Écouter', '', html`<span class="inline">${[['message', 'Message'], ['online', 'Connexion'], ['wizz', 'Wizz'], ['call', 'Appel']].map(([k, n]) => html`<button class="btn sm" onClick=${() => onPreviewSound?.(k)}>▶ ${n}</button>`)}</span>`)}
          ${row('Son des nouveaux messages', '', html`<select value=${s.msgSound} onChange=${(e) => set('msgSound', e.target.value)}><option value="message">Son CVN (selon le style)</option><option value="bulle">Bulle</option><option value="clochette">Clochette</option><option value="aucun">Aucun</option></select>`)}` : null}
        ${sec === 'gen' ? html`<h3>Général</h3>
          <p class="small">♪ Pour afficher automatiquement ce que tu écoutes (Spotify, Deezer, lecteur du téléphone) : Mon profil → « Ma musique en direct avec ListenBrainz ».</p>
          ${row('Appels webcam', 'Mode MSN : deux petits carrés (ton ami en haut à droite, toi en bas à droite), la conversation reste visible. Plein écran : comme les applis d\u2019appel vidéo actuelles.',
            html`<select value=${s.callMode || 'msn'} onChange=${(e) => set('callMode', e.target.value)} aria-label="Mode des appels webcam"><option value="msn">Mode MSN (petits carrés)</option><option value="full">Plein écran</option></select>`)}
          ${tog('enterSends', 'Entrée envoie le message', 'Maj + Entrée pour aller à la ligne.')}
          ${tog('showTyping', 'Montrer quand j’écris', 'Tes amis voient « est en train d’écrire… ».')}` : null}
        ${sec === 'look' ? html`<h3>Apparence</h3>
          ${row('Thème', 'Clair, sombre, ou comme ton appareil.', html`<select value=${s.theme} onChange=${(e) => set('theme', e.target.value)} aria-label="Thème"><option value="auto">Automatique</option><option value="clair">Clair</option><option value="sombre">Sombre</option></select>`)}
          <div class="pop-title" style="margin-top:12px">Couleurs de CVN</div>
          <div class="pal-grid">
            ${PALETTES.map((pl) => html`<button class=${'pal' + ((s.palette || 'vista') === pl.id ? ' sel' : '')} onClick=${() => set('palette', pl.id)} aria-pressed=${(s.palette || 'vista') === pl.id}>
              <span class="pal-sw" style=${{ background: `linear-gradient(135deg, ${pl.g.join(',')})` }}></span><span>${pl.name}</span></button>`)}
            <button class=${'pal' + (s.palette === 'perso' ? ' sel' : '')} onClick=${() => set('palette', 'perso')} aria-pressed=${s.palette === 'perso'}>
              <span class="pal-sw" style=${{ background: `linear-gradient(135deg, ${(s.customPal || ['#ff3399', '#7c3aed', '#0ea5e9']).join(',')})` }}></span><span>Mes couleurs</span></button>
          </div>
          ${s.palette === 'perso' ? html`<div class="pe-row wrap" style="margin-top:8px">
            ${[0, 1, 2].map((i) => html`<label class="pe-picker"><input type="color" value=${(s.customPal || ['#ff3399', '#7c3aed', '#0ea5e9'])[i]} onInput=${(e) => { const c = [...(s.customPal || ['#ff3399', '#7c3aed', '#0ea5e9'])]; c[i] = e.target.value; set('customPal', c); }} /><span>${['Début', 'Milieu', 'Fin'][i]}</span></label>`)}
          </div>` : null}
          <p class="small">Les couleurs changent les en-têtes, le fond d'écran et les fenêtres. Elles ne sont visibles que par toi.</p>` : null}
        ${sec === 'priv' ? html`<h3>Confidentialité et sécurité</h3>
          <p class="small">Personne ne peut t'écrire sans que tu aies accepté sa demande. Pour signaler quelqu'un, ouvre la conversation puis « … » › Signaler un abus.</p>
          <div class="pop-title">Contacts bloqués (${blocked.length})</div>
          ${blocked.length ? html`<ul class="found">${blocked.map((c) => html`<li><${Avatar} p=${c} size=${32} /><${Pseudo} p=${c} /><button class="btn sm" onClick=${() => onUnblock(c.id)}>Débloquer</button></li>`)}</ul>` : html`<p class="small">Aucun.</p>`}` : null}
        ${sec === 'compte' ? html`<h3>Mon compte</h3>
          ${row('Adresse e-mail', me.email || '', null)}
          <div class="set-row"><div><b>Nouveau mot de passe</b><span>6 caractères minimum.</span></div>
            <span class="inline"><${PasswordInput} value=${pw} onInput=${(e) => setPw(e.target.value)} aria-label="Nouveau mot de passe" autocomplete="new-password" />
            <button class="btn" onClick=${async () => { if (pw.length < 6) return toast('6 caractères minimum.', 'err'); try { await api.updatePassword(pw); setPw(''); toast('Mot de passe changé.'); } catch (e) { toast(e.message, 'err'); } }}>Changer</button></span></div>
          ${row('Mes données', 'Télécharge ton profil, tes contacts et tes conversations.', html`<button class="btn" onClick=${exportData}>Télécharger</button>`)}
` : null}
        ${sec === 'compte' ? html`<div class="logout-zone"><button class="btn-red logout-btn" onClick=${() => { if (window.confirm('Te déconnecter de CVN ?')) onLogout(); }}><${Icon} name="logout" size=${18} color="#fff" /> Se déconnecter</button></div>` : null}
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

// ---------- Groupes ----------
function FriendPicker({ friends, sel, setSel }) {
  const [q, setQ] = useState('');
  const list = friends.filter((f) => !q || f.pseudo.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return html`<div class="fpick">
    <input class="fpick-q" placeholder="Rechercher un ami…" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Rechercher un ami" />
    <ul class="fpick-list">${list.map((f) => html`<li><label class=${'fpick-row' + (sel.includes(f.id) ? ' on' : '')}>
      <input type="checkbox" checked=${sel.includes(f.id)} onChange=${() => toggle(f.id)} />
      <${Avatar} p=${f} size=${32} /><${Pseudo} p=${f} /></label></li>`)}
      ${!list.length ? html`<li class="small">Aucun ami ${q ? 'trouvé' : 'à ajouter'}.</li>` : null}</ul>
  </div>`;
}

export function CreateGroupDialog({ friends, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [sel, setSel] = useState([]);
  const [busy, setBusy] = useState(false);
  const ok = name.trim() && sel.length >= 1;
  return html`<${Modal} title="Nouvelle conversation de groupe" onClose=${onClose}>
    <div class="dlg">
      <label class="field"><span>Nom du groupe</span><input value=${name} maxlength="60" placeholder="Les potes du collège 🎒" onInput=${(e) => setName(e.target.value)} /></label>
      <div class="pop-title">Qui veux-tu inviter ? (${sel.length} sélectionné${sel.length > 1 ? 's' : ''}, 19 maximum)</div>
      <${FriendPicker} friends=${friends} sel=${sel} setSel=${(v) => setSel(v.slice(0, 19))} />
      <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button>
        <button class="btn-green" disabled=${!ok || busy} onClick=${async () => { setBusy(true); await onCreate(name.trim(), sel); setBusy(false); }}>Créer le groupe</button></div>
    </div>
  <//>`;
}

export function GroupInviteDialog({ group, friends, onClose, onInvite }) {
  const [sel, setSel] = useState([]);
  const [busy, setBusy] = useState(false);
  const avail = friends.filter((f) => !group.members.some((m) => m.id === f.id));
  const room = 20 - group.members.length;
  return html`<${Modal} title=${'Inviter dans « ' + group.name + ' »'} onClose=${onClose}>
    <div class="dlg">
      <p class="small">Encore ${Math.max(0, room)} place${room > 1 ? 's' : ''} (20 personnes maximum). Les personnes invitées verront aussi les anciens messages du groupe.</p>
      <${FriendPicker} friends=${avail} sel=${sel} setSel=${(v) => setSel(v.slice(0, Math.max(0, room)))} />
      <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button>
        <button class="btn-green" disabled=${!sel.length || busy} onClick=${async () => { setBusy(true); await onInvite(sel); setBusy(false); }}>Inviter</button></div>
    </div>
  <//>`;
}

export function GroupRenameDialog({ group, onClose, onSave }) {
  const [name, setName] = useState(group.name);
  return html`<${Modal} title="Renommer le groupe" onClose=${onClose}>
    <div class="dlg">
      <label class="field"><span>Nouveau nom</span><input value=${name} maxlength="60" onInput=${(e) => setName(e.target.value)} /></label>
      <div class="dlg-foot"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn-green" disabled=${!name.trim()} onClick=${() => onSave(name.trim())}>Renommer</button></div>
    </div>
  <//>`;
}
