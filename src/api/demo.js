import { squareJpeg } from '../image.js';
// Mode démo : tout est stocké dans ce navigateur (aucun serveur).
// Ouvre deux onglets pour discuter entre deux comptes, ou parle aux amis fictifs.
const KEY = 'cvn_demo_db_v1';
const SESSION = 'cvn_demo_session';
const EVT = 'cvn_demo_evt';

const BOTS = [
  { email: 'alice@demo.cvn', pseudo: 'Alice ✿', colors: ['#c0267a','#c0267a','#c0267a','#c0267a','#c0267a','#13283a','#f472b6'], psm: 'Halo CE à 20h, soyez prêts', status: 'online' },
  { email: 'maxime@demo.cvn', pseudo: 'xX_Maxime_Xx', colors: [], psm: "J'veux BioShock !", status: 'online' },
  { email: 'julie@demo.cvn', pseudo: '~ Julie ~', colors: [], psm: 'La vie est belle', status: 'away' }
];
const BOT_LINES = [
  'Haha trop bien :D', 'Grave ! T’as vu le dernier épisode ?', 'Attends j’arrive, je mange :p', 'Mdr ;)',
  'Ça me rappelle trop le collège 8)', 'On se fait une partie ce soir ?', 'Ok ça roule (L)', 'Nooon sérieux ? :o'
];

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());
const now = () => new Date().toISOString();

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.users) return d; } catch (e) {}
  const d = { users: [], contacts: [], messages: [], signals: [], seq: 1 };
  for (const b of BOTS) {
    const id = uuid();
    d.users.push({ id, email: b.email, password: 'demo', bot: true,
      profile: { id, pseudo: b.pseudo, pseudo_colors: b.colors, psm: b.psm, music: '', status: b.status, avatar_url: null, accept_wizz: true, last_seen: now() } });
  }
  save(d);
  return d;
}
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
// Les autres onglets sont prévenus via l'événement « storage », qui arrive après l'écriture des données
function emit(evt) {
  try { localStorage.setItem(EVT, JSON.stringify({ evt, r: Math.random() })); } catch (e) {}
  local.forEach((f) => f(evt));
}
const local = new Set();

export function createDemoApi() {
  let uid = null;
  try { uid = sessionStorage.getItem(SESSION); } catch (e) {}
  const db = () => load();
  const profile = (d, id) => d.users.find((u) => u.id === id)?.profile;
  const row = (d, o, c) => d.contacts.find((r) => r.owner === o && r.contact === c);
  const setRow = (d, o, c, state) => { const r = row(d, o, c); if (r) r.state = state; else d.contacts.push({ owner: o, contact: c, state }); };
  const delRow = (d, o, c) => { d.contacts = d.contacts.filter((r) => !(r.owner === o && r.contact === c)); };
  const friends = (d, a, b) => row(d, a, b)?.state === 'accepted' && row(d, b, a)?.state === 'accepted';
  const isBot = (d, id) => !!d.users.find((u) => u.id === id)?.bot;
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  function gsys(d, gid, text) {
    d.gmessages = d.gmessages || [];
    const g = (d.groups || []).find((x) => x.id === gid);
    const m = { id: d.seq++, group_id: gid, sender: uid, kind: 'system', body: text, meta: {}, created_at: now() };
    d.gmessages.push(m); save(d);
    emit({ type: 'gmsg', row: m, ids: g ? g.members : [] });
  }

  function insertMessage(d, m) {
    const msg = { id: d.seq++, created_at: now(), body: '', meta: {}, ...m };
    d.messages.push(msg);
    save(d);
    emit({ type: 'message', row: msg });
    return msg;
  }

  async function botReact(botId, toId, kind) {
    await delay(900 + Math.random() * 900);
    const d = db();
    if (!friends(d, botId, toId)) return;
    emit({ type: 'signal', row: { sender: botId, recipient: toId, kind: 'typing', payload: {} } });
    await delay(1400);
    const d2 = db();
    if (kind === 'wizz' && Math.random() < 0.5) insertMessage(d2, { sender: botId, recipient: toId, kind: 'wizz' });
    else insertMessage(d2, { sender: botId, recipient: toId, kind: 'text', body: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)], meta: {} });
  }

  return {
    mode: 'demo',

    async init(onAuth) {
      this._onAuth = onAuth;
      return uid;
    },

    async signUp({ email, password, pseudo }) {
      const d = db();
      email = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
      if (password.length < 6) throw new Error('Le mot de passe doit faire au moins 6 caractères.');
      if (d.users.some((u) => u.email === email)) throw new Error('Un compte existe déjà avec cette adresse.');
      const id = uuid();
      d.users.push({ id, email, password, profile: { id, pseudo: (pseudo || email.split('@')[0]).slice(0, 30), pseudo_colors: [], psm: '', music: '', status: 'online', avatar_url: null, accept_wizz: true, last_seen: now() } });
      save(d);
      uid = id; try { sessionStorage.setItem(SESSION, id); } catch (e) {}
      return { needsConfirmation: false };
    },

    async signIn({ email, password }) {
      const u = db().users.find((x) => x.email === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error('E-mail ou mot de passe incorrect.');
      uid = u.id; try { sessionStorage.setItem(SESSION, u.id); } catch (e) {}
    },

    async signOut() { uid = null; try { sessionStorage.removeItem(SESSION); } catch (e) {} },
    async resetPassword() { throw new Error('En mode démo, les mails ne sont pas envoyés.'); },
    async updatePassword(pw) { const d = db(); const u = d.users.find((x) => x.id === uid); u.password = pw; save(d); },

    async me() {
      const d = db(); const u = d.users.find((x) => x.id === uid);
      if (!u) { uid = null; throw new Error('Session expirée.'); }
      return { ...u.profile, email: u.email };
    },

    async updateProfile(patch) {
      const d = db(); const u = d.users.find((x) => x.id === uid);
      Object.assign(u.profile, patch); save(d);
      emit({ type: 'profile', row: u.profile });
    },

    async uploadAvatar(file) {
      const blob = await squareJpeg(file, 160, 0.85);
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
      await this.updateProfile({ avatar_url: url });
      return url;
    },

    async uploadFile(other, file) {
      if (file.size > 3 * 1024 * 1024) throw new Error('En mode démo, les fichiers sont limités à 3 Mo.');
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      return { path: url, name: file.name, size: file.size, type: file.type || '' };
    },
    async fileUrl(path) { return path; },

    async heartbeat() {
      if (!uid) return;
      const d = db(); const u = d.users.find((x) => x.id === uid); if (!u) return;
      u.profile.last_seen = now();
      for (const b of d.users) if (b.bot) b.profile.last_seen = now();
      save(d);
      emit({ type: 'profile', row: u.profile });
    },

    async listContacts() {
      const d = db();
      return d.contacts.filter((r) => r.owner === uid).map((r) => ({ ...profile(d, r.contact), state: r.state })).filter((p) => p.id);
    },

    async findUser(q) {
      const d = db(); q = q.trim().toLowerCase();
      return d.users.filter((u) => u.id !== uid && (u.email === q || u.profile.pseudo.toLowerCase() === q) && row(d, u.id, uid)?.state !== 'blocked')
        .map((u) => ({ id: u.id, pseudo: u.profile.pseudo, pseudo_colors: u.profile.pseudo_colors, avatar_url: u.profile.avatar_url }));
    },

    async requestContact(target) {
      const d = db();
      if (row(d, target, uid)?.state === 'blocked') return 'requested';
      if (row(d, uid, target)?.state === 'incoming' || isBot(d, target)) {
        setRow(d, uid, target, 'accepted'); setRow(d, target, uid, 'accepted');
        save(d); emit({ type: 'contacts', ids: [uid, target] });
        return 'accepted';
      }
      setRow(d, uid, target, 'requested');
      if (!row(d, target, uid)) d.contacts.push({ owner: target, contact: uid, state: 'incoming' });
      save(d); emit({ type: 'contacts', ids: [uid, target] });
      return 'requested';
    },

    async respondContact(other, accept) {
      const d = db();
      if (row(d, uid, other)?.state !== 'incoming') return;
      if (accept) { setRow(d, uid, other, 'accepted'); setRow(d, other, uid, 'accepted'); }
      else { delRow(d, uid, other); if (row(d, other, uid)?.state === 'requested') delRow(d, other, uid); }
      save(d); emit({ type: 'contacts', ids: [uid, other] });
    },
    async removeContact(other) { const d = db(); delRow(d, uid, other); if (row(d, other, uid)?.state !== 'blocked') delRow(d, other, uid); save(d); emit({ type: 'contacts', ids: [uid, other] }); },
    async blockContact(other) { const d = db(); setRow(d, uid, other, 'blocked'); if (row(d, other, uid)?.state !== 'blocked') delRow(d, other, uid); save(d); emit({ type: 'contacts', ids: [uid, other] }); },
    async unblockContact(other) { const d = db(); if (row(d, uid, other)?.state === 'blocked') delRow(d, uid, other); save(d); emit({ type: 'contacts', ids: [uid, other] }); },

    async loadMessages(other, limit = 60) {
      return db().messages.filter((m) => (m.sender === uid && m.recipient === other) || (m.sender === other && m.recipient === uid)).slice(-limit);
    },

    async sendMessage(other, { kind, body = '', meta = {} }) {
      const d = db();
      if (!friends(d, uid, other)) throw new Error('Action impossible : vous n’êtes pas (ou plus) amis.');
      if (kind === 'wizz') {
        if (profile(d, other)?.accept_wizz === false) throw new Error('Cette personne a désactivé les Wizz.');
        const last = d.messages.filter((m) => m.kind === 'wizz' && m.sender === uid && m.recipient === other).pop();
        if (last && Date.now() - Date.parse(last.created_at) < 10000) throw new Error('Doucement ! Tu peux envoyer un Wizz toutes les 10 secondes.');
      }
      const msg = insertMessage(d, { sender: uid, recipient: other, kind, body, meta });
      if (isBot(d, other)) botReact(other, uid, kind);
      return msg;
    },

    // ---------- Groupes (démo) ----------
    async listGroups() {
      const d = db();
      return (d.groups || []).filter((g) => g.members.includes(uid)).map((g) => ({ id: g.id, name: g.name, created_by: g.created_by, created_at: g.created_at, members: g.members.map((id) => profile(d, id)).filter(Boolean) }));
    },
    async createGroup(name, members) {
      const d = db(); d.groups = d.groups || []; d.gmessages = d.gmessages || [];
      name = (name || '').trim();
      if (!name || name.length > 60) throw new Error('Le nom du groupe doit faire entre 1 et 60 caractères.');
      const ok = [...new Set(members)].filter((m) => m !== uid && friends(d, uid, m)).slice(0, 19);
      if (!ok.length) throw new Error('Choisis au moins un ami à mettre dans le groupe.');
      const g = { id: uuid(), name, created_by: uid, created_at: now(), members: [uid, ...ok] };
      d.groups.push(g);
      gsys(d, g.id, profile(d, uid).pseudo + ' a créé le groupe « ' + name + ' »');
      emit({ type: 'groups', ids: g.members });
      return g.id;
    },
    async addGroupMembers(gid, members) {
      const d = db(); const g = (d.groups || []).find((x) => x.id === gid);
      if (!g || !g.members.includes(uid)) throw new Error('Tu ne fais plus partie de ce groupe.');
      const added = [];
      for (const m of members) {
        if (g.members.length >= 20) throw new Error('Un groupe ne peut pas dépasser 20 personnes.');
        if (friends(d, uid, m) && !g.members.includes(m)) { g.members.push(m); added.push(profile(d, m).pseudo); }
      }
      if (added.length) gsys(d, gid, profile(d, uid).pseudo + ' a invité ' + added.join(', '));
      emit({ type: 'groups', ids: g.members });
    },
    async renameGroup(gid, name) {
      const d = db(); const g = (d.groups || []).find((x) => x.id === gid);
      name = (name || '').trim();
      if (!g || !g.members.includes(uid)) throw new Error('Tu ne fais plus partie de ce groupe.');
      if (!name || name.length > 60) throw new Error('Le nom du groupe doit faire entre 1 et 60 caractères.');
      g.name = name; gsys(d, gid, profile(d, uid).pseudo + ' a renommé le groupe en « ' + name + ' »');
      emit({ type: 'groups', ids: g.members });
    },
    async leaveGroup(gid) {
      const d = db(); const g = (d.groups || []).find((x) => x.id === gid);
      if (!g || !g.members.includes(uid)) return;
      gsys(d, gid, profile(d, uid).pseudo + ' a quitté le groupe');
      const d2 = db(); const g2 = d2.groups.find((x) => x.id === gid);
      const ids = g2.members.slice();
      g2.members = g2.members.filter((x) => x !== uid);
      if (!g2.members.length) d2.groups = d2.groups.filter((x) => x.id !== gid);
      save(d2); emit({ type: 'groups', ids });
    },
    async loadGroupMessages(gid, limit = 80) {
      const d = db(); return (d.gmessages || []).filter((m) => m.group_id === gid).slice(-limit);
    },
    async sendGroupMessage(gid, { kind, body = '', meta = {} }) {
      const d = db(); const g = (d.groups || []).find((x) => x.id === gid);
      if (!g || !g.members.includes(uid)) throw new Error('Tu ne fais plus partie de ce groupe.');
      if (kind === 'wizz') {
        const last = (d.gmessages || []).filter((m) => m.group_id === gid && m.kind === 'wizz' && m.sender === uid).pop();
        if (last && Date.now() - Date.parse(last.created_at) < 10000) throw new Error('Doucement ! Tu peux envoyer un Wizz toutes les 10 secondes.');
      }
      const m = { id: d.seq++, group_id: gid, sender: uid, kind, body, meta, created_at: now() };
      d.gmessages = d.gmessages || []; d.gmessages.push(m); save(d);
      emit({ type: 'gmsg', row: m, ids: g.members });
      const bot = g.members.find((x) => x !== uid && isBot(d, x));
      if (bot && kind === 'text' && Math.random() < 0.7) setTimeout(() => {
        const d2 = db(); const g2 = (d2.groups || []).find((x) => x.id === gid); if (!g2 || !g2.members.includes(bot)) return;
        const r = { id: d2.seq++, group_id: gid, sender: bot, kind: 'text', body: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)], meta: {}, created_at: now() };
        d2.gmessages.push(r); save(d2); emit({ type: 'gmsg', row: r, ids: g2.members });
      }, 1600 + Math.random() * 1500);
      return m;
    },

    async sendSignal(other, kind, payload = {}) {
      const d = db();
      if (!friends(d, uid, other)) return;
      emit({ type: 'signal', row: { id: uuid(), sender: uid, recipient: other, kind, payload, created_at: now() } });
      if (kind === 'call-offer' && isBot(d, other)) setTimeout(() => emit({ type: 'signal', row: { sender: other, recipient: uid, kind: 'call-decline', payload: { reason: 'Alice n’a pas de webcam en mode démo' } } }), 2500);
    },

    async report() { await delay(300); },
    async registerPushToken() {},
    async unregisterPushToken() {},

    subscribe(h) {
      const f = (e) => {
        if (!uid) return;
        if (e.type === 'message' && (e.row.recipient === uid || e.row.sender === uid)) h.onMessage?.(e.row);
        else if (e.type === 'signal' && e.row.recipient === uid) h.onSignal?.(e.row);
        else if (e.type === 'contacts' && e.ids.includes(uid)) h.onContactsChanged?.();
        else if (e.type === 'profile') h.onProfileChanged?.(e.row);
        else if (e.type === 'gmsg' && e.ids.includes(uid)) h.onGroupMessage?.(e.row);
        else if (e.type === 'groups' && e.ids.includes(uid)) h.onGroupsChanged?.();
      };
      const onStorage = (ev) => { if (ev.key === EVT && ev.newValue) { try { f(JSON.parse(ev.newValue).evt); } catch (e) {} } };
      window.addEventListener('storage', onStorage);
      local.add(f);
      h.onStatus?.('SUBSCRIBED');
      return () => { window.removeEventListener('storage', onStorage); local.delete(f); };
    }
  };
}
