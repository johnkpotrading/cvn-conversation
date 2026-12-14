import { useState } from 'preact/hooks';
import { html, Avatar, Pseudo, Dot, Icon, Logo, Win, GroupAvatar } from './common.js';
import { STATUSES, isOnline, hasCustom, statusLabel } from '../data.js';

export function ContactsPanel({ me, contacts, groups = [], onNewGroup, active, unread, onOpen, onStatus, onCustomStatus, onRespond, onAdd, onProfile, onSettings }) {
  const [q, setQ] = useState('');
  const [openOn, setOpenOn] = useState(true);
  const [openOff, setOpenOff] = useState(true);
  const [openGr, setOpenGr] = useState(true);
  const match = (c) => !q || c.pseudo.toLowerCase().includes(q.toLowerCase());
  const friends = contacts.filter((c) => c.state === 'accepted' && match(c));
  const online = friends.filter(isOnline).sort((a, b) => a.pseudo.localeCompare(b.pseudo));
  const offline = friends.filter((c) => !isOnline(c)).sort((a, b) => a.pseudo.localeCompare(b.pseudo));
  const incoming = contacts.filter((c) => c.state === 'incoming');
  const pending = contacts.filter((c) => c.state === 'requested');

  const row = (c, on) => html`<li>
    <button class=${'contact' + (active === c.id ? ' active' : '') + (on ? '' : ' off')} onClick=${() => onOpen(c.id)}>
      <span class="contact-av"><${Avatar} p=${c} size=${36} /><${Dot} p=${c} /></span>
      <span class="contact-txt">
        <span class="name-line"><${Pseudo} p=${c} />${on && (hasCustom(c) || c.status !== 'online') ? html`<span class="st-tag">(${statusLabel(c)})</span>` : null}</span>
        <span class="psm">${c.music ? '♪ ' + c.music : c.psm}</span>
      </span>
      ${unread[c.id] ? html`<span class="badge" aria-label=${unread[c.id] + ' nouveaux messages'}>${unread[c.id]}</span>` : null}
    </button>
  </li>`;

  return html`<${Win} title="CVN Conversation" cls="contacts-win" icon=${html`<${Logo} size=${20} />`}>
    <div class="me">
      <button class="me-av" onClick=${onProfile} aria-label="Modifier ma photo et mon profil"><${Avatar} p=${me} size=${64} /></button>
      <div class="me-txt">
        <button class="me-name" onClick=${onProfile} title="Modifier mon profil"><${Pseudo} p=${me} /></button>
        <div class="status-pick">
          <${Dot} color=${hasCustom(me) && me.status_color ? me.status_color : STATUSES[me.status]?.color} />
          <label class="sr" for="my-status">Mon statut</label>
          <select id="my-status" value=${hasCustom(me) ? 'custom' : me.status} onChange=${(e) => { const v = e.target.value; if (v === 'edit') { e.target.value = hasCustom(me) ? 'custom' : me.status; onCustomStatus(); } else if (v !== 'custom') onStatus(v); }}>
            ${Object.entries(STATUSES).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}
            ${hasCustom(me) ? html`<option value="custom">${me.status_text}</option>` : null}
            <option value="edit">✏️ Personnalisé…</option>
          </select>
        </div>
        <button class="me-psm" onClick=${onProfile}>${me.music ? '♪ ' + me.music : me.psm || 'Écris ton message perso…'}</button>
      </div>
      <div class="me-logo" title="CVN Conversation"><${Logo} size=${40} /></div>
    </div>
    <div class="search">
      <${Icon} name="search" size=${16} color="#5f7486" />
      <label class="sr" for="contact-search">Rechercher un contact</label>
      <input id="contact-search" placeholder="Rechercher un contact…" value=${q} onInput=${(e) => setQ(e.target.value)} />
    </div>
    <div class="clist">
      ${incoming.length ? html`<div class="group">Demandes d'ajout (${incoming.length})</div>
        <ul>${incoming.map((c) => html`<li class="request">
          <${Avatar} p=${c} size=${36} />
          <span class="contact-txt"><${Pseudo} p=${c} /><span class="psm">veut t'ajouter à ses amis</span></span>
          <span class="req-btns">
            <button class="btn-green sm" onClick=${() => onRespond(c.id, true)}>Accepter</button>
            <button class="btn sm" onClick=${() => onRespond(c.id, false)}>Refuser</button>
          </span>
        </li>`)}</ul>` : null}
      <div class="group-head">
        <button class="group" aria-expanded=${openGr} onClick=${() => setOpenGr(!openGr)}>${openGr ? '▾' : '▸'} Groupes (${groups.length})</button>
        <button class="chip new-group" onClick=${onNewGroup} title="Créer une conversation de groupe">＋ Nouveau groupe</button>
      </div>
      ${openGr ? html`<ul>${groups.filter((g) => !q || g.name.toLowerCase().includes(q.toLowerCase())).map((g) => html`<li>
        <button class=${'contact' + (active === 'g:' + g.id ? ' active' : '')} onClick=${() => onOpen('g:' + g.id)}>
          <span class="contact-av"><${GroupAvatar} g=${g} me=${me} size=${36} /></span>
          <span class="contact-txt"><b class="pseudo">${g.name}</b><span class="psm">${g.members.length} membres · ${g.members.filter((x) => x.id !== me.id && isOnline(x)).length} en ligne</span></span>
          ${unread['g:' + g.id] ? html`<span class="badge" aria-label=${unread['g:' + g.id] + ' nouveaux messages'}>${unread['g:' + g.id]}</span>` : null}
        </button></li>`)}</ul>` : null}
      <button class="group" aria-expanded=${openOn} onClick=${() => setOpenOn(!openOn)}>${openOn ? '▾' : '▸'} En ligne (${online.length})</button>
      ${openOn ? html`<ul>${online.map((c) => row(c, true))}</ul>` : null}
      <button class="group" aria-expanded=${openOff} onClick=${() => setOpenOff(!openOff)}>${openOff ? '▾' : '▸'} Hors ligne (${offline.length})</button>
      ${openOff ? html`<ul>${offline.map((c) => row(c, false))}</ul>` : null}
      ${pending.length ? html`<div class="group">En attente de réponse (${pending.length})</div>
        <ul>${pending.map((c) => html`<li class="pending"><${Avatar} p=${c} size=${30} /><${Pseudo} p=${c} /></li>`)}</ul>` : null}
      ${!friends.length && !incoming.length && !q ? html`<div class="empty">
        <p>Ta liste est vide pour l'instant.</p>
        <p>Ajoute tes amis avec leur adresse e-mail ou leur pseudo CVN.</p>
      </div>` : null}
    </div>
    <nav class="bottom-bar" aria-label="Menu principal">
      <button class="bb-btn add" onClick=${onAdd}><${Icon} name="userPlus" size=${22} /><span>Ajouter</span></button>
      <button class="bb-btn" onClick=${onProfile}><${Icon} name="user" size=${22} /><span>Profil</span></button>
      <button class="bb-btn gear" onClick=${onSettings} aria-label="Réglages de l'application" title="Réglages"><${Icon} name="gear" size=${24} /><span>Réglages</span></button>
    </nav>
  <//>`;
}
