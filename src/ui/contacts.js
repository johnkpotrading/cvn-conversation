import { useState } from 'preact/hooks';
import { html, Avatar, Pseudo, Dot, Icon, Logo, Win } from './common.js';
import { STATUSES, isOnline } from '../data.js';

export function ContactsPanel({ me, contacts, active, unread, onOpen, onStatus, onRespond, onAdd, onProfile, onSettings, onLogout, dark, onToggleTheme }) {
  const [q, setQ] = useState('');
  const [openOn, setOpenOn] = useState(true);
  const [openOff, setOpenOff] = useState(true);
  const [menu, setMenu] = useState(false);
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
        <${Pseudo} p=${c} />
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
          <${Dot} color=${STATUSES[me.status]?.color} />
          <label class="sr" for="my-status">Mon statut</label>
          <select id="my-status" value=${me.status} onChange=${(e) => onStatus(e.target.value)}>
            ${Object.entries(STATUSES).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}
          </select>
        </div>
        <button class="me-psm" onClick=${onProfile}>${me.music ? '♪ ' + me.music : me.psm || 'Écris ton message perso…'}</button>
      </div>
      <div class="me-menu">
        <button class="icon-btn" aria-label="Menu" aria-expanded=${menu} onClick=${() => setMenu(!menu)}><${Icon} name="more" size=${22} width=${3} /></button>
        ${menu ? html`<div class="menu" onClick=${() => setMenu(false)}>
          <button onClick=${onProfile}><${Icon} name="user" size=${16} /> Mon profil</button>
          <button onClick=${onSettings}><${Icon} name="gear" size=${16} /> Réglages</button>
          <button onClick=${onToggleTheme}><${Icon} name=${dark ? 'sun' : 'moon'} size=${16} /> ${dark ? 'Thème clair' : 'Thème sombre'}</button>
          <button onClick=${onLogout}><${Icon} name="logout" size=${16} /> Me déconnecter</button>
        </div>` : null}
      </div>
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
    <div class="clist-foot">
      <button class="btn grow" onClick=${onAdd}><${Icon} name="userPlus" size=${16} /> Ajouter un contact</button>
      <button class="btn icon" aria-label="Réglages" title="Réglages" onClick=${onSettings}><${Icon} name="gear" size=${18} /></button>
    </div>
  <//>`;
}
