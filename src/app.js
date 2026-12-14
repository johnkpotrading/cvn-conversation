import { useState, useEffect, useRef, useCallback } from 'preact/hooks';
import { html, Logo, Pseudo } from './ui/common.js';
import { AuthScreen } from './ui/auth.js';
import { ContactsPanel } from './ui/contacts.js';
import { ChatPanel } from './ui/chat.js';
import { AddContact, ProfileDialog, SettingsDialog, ReportDialog, ConfirmDialog, OverlayDialog, CustomStatusDialog, CreateGroupDialog, GroupInviteDialog, GroupRenameDialog } from './ui/dialogs.js';
import { CallView, CallMini } from './ui/callview.js';
import { CallManager } from './call.js';
import { GAMES, LOGIC } from './games.js';
import { play, vibrateWizz, notify, askNotify, canNotify, unlockAudio } from './effects.js';
import { isOnline, PALETTES } from './data.js';
import { App as CapApp } from '@capacitor/app';
import { isNative, Cvn, pushConfigured, pushStatus, enablePush, disablePush, syncNativePrefs, canDrawOverlays } from './push.js';

const DEFAULT_SETTINGS = { theme: 'auto', nowPlaying: false, callMode: 'msn', push: true, wizzPopup: true, pushMessages: true, vibrate: true, openOnWizz: true, notifyOnline: true, sound: true, volume: 70, msgSound: 'message', soundPack: 'retro', palette: 'vista', enterSends: true, showTyping: true };
const loadSettings = () => { try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('cvn_settings') || '{}') }; } catch (e) { return { ...DEFAULT_SETTINGS }; } };

export function App({ api, cfg }) {
  const [phase, setPhase] = useState('loading');
  const [me, setMe] = useState(null);
  const [groups, setGroups] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [msgs, setMsgs] = useState({});
  const [active, setActive] = useState(null);
  const [unread, setUnread] = useState({});
  const [typing, setTyping] = useState({});
  const [settings, setSettingsState] = useState(loadSettings);
  const [modal, setModalRaw] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [shake, setShake] = useState(0);
  const [wink, setWink] = useState(null);
  const [call, setCall] = useState(null);
  const [callExpand, setCallFull] = useState(null); // null = selon le réglage
  const [, setTick] = useState(0);
  const [netOk, setNetOk] = useState(true);
  const [authErr, setAuthErr] = useState('');
  const [push, setPush] = useState({ state: 'unknown', error: '' });
  const [overlayOk, setOverlayOk] = useState(true);
  const [pushBanner, setPushBanner] = useState(false);

  // Thème clair / sombre, appliqué avant l'affichage
  const [sysDark, setSysDark] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)'); if (!mq) return;
    const f = (e) => setSysDark(e.matches); mq.addEventListener?.('change', f);
    return () => mq.removeEventListener?.('change', f);
  }, []);
  const dark = settings.theme === 'sombre' || (settings.theme === 'auto' && sysDark);
  const root = document.documentElement;
  if (root.dataset.theme !== (dark ? 'dark' : 'light')) {
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = dark ? 'dark' : 'light';
  }
  // Couleurs de l'application (dégradés), appliquées en variables CSS
  const pal = settings.palette === 'perso'
    ? { g: settings.customPal || ['#ff3399', '#7c3aed', '#0ea5e9'] }
    : PALETTES.find((x) => x.id === settings.palette) || PALETTES[0];
  const palKey = JSON.stringify([pal.g, pal.bg, dark]);
  if (root.dataset.pal !== palKey) {
    root.dataset.pal = palKey;
    const g = pal.g;
    const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f)); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
    const bg = pal.bg || [shade(g[0], 0.22), shade(g[Math.floor(g.length / 2)], 0.35), shade(g[g.length - 1], 0.22)];
    const st = root.style;
    st.setProperty('--hdr', `linear-gradient(160deg, ${g.map((c, i) => `${c} ${Math.round((i / (g.length - 1)) * 100)}%`).join(', ')})`);
    st.setProperty('--c1', g[0]);
    st.setProperty('--c2', g[g.length - 1]);
    st.setProperty('--bgimg', `radial-gradient(ellipse at 15% 95%, ${g[g.length - 1]}73, transparent 50%), radial-gradient(ellipse at 85% 5%, ${g[0]}80, transparent 55%), linear-gradient(160deg, ${bg[0]} 0%, ${bg[1]} 50%, ${bg[2]} 100%)`);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#06121c' : g[0]);
  }
  const toggleTheme = () => setSettings({ ...settings, theme: dark ? 'clair' : 'sombre' });

  // ---------- Jeux (une partie par ami, échangée par signaux) ----------
  const [games, setGamesRaw] = useState({});
  const gamesRef = useRef({});
  const gameKey = () => 'cvn_games_' + (R.current.me?.id || '');
  const setGames = (fn) => {
    setGamesRaw((g) => {
      const n = typeof fn === 'function' ? fn(g) : fn;
      gamesRef.current = n;
      try { localStorage.setItem(gameKey(), JSON.stringify(n)); } catch (e) {}
      return n;
    });
  };
  const gameSend = (peer, payload) => api.sendSignal(peer, 'game', payload).catch((e) => toast('Jeu : ' + e.message, 'err'));
  const putGame = (peer, g) => setGames((all) => { const n = { ...all }; if (g) n[peer] = g; else delete n[peer]; return n; });
  const startGame = (peer, type) => {
    const cur = gamesRef.current[peer];
    if (cur && cur.status === 'active' && cur.s && cur.s.winner === null && !window.confirm('Une partie est déjà en cours avec cet ami. La remplacer ?')) return;
    if (cur && cur.status === 'active') gameSend(peer, { op: 'quit', gid: cur.gid });
    const g = { gid: (crypto.randomUUID?.() || String(Math.random()).slice(2)), type, peer, me: 0, status: 'inviting', v: 1, s: LOGIC[type].init() };
    putGame(peer, g);
    gameSend(peer, { op: 'invite', gid: g.gid, type, v: g.v, s: g.s });
  };
  const gameHandlersFor = (peer) => {
    const g = games[peer];
    if (!g) return {};
    const pushState = (s) => { const n = { ...g, s, v: g.v + 1, status: 'active' }; putGame(peer, n); gameSend(peer, { op: 'state', gid: g.gid, type: g.type, v: n.v, s }); };
    return {
      onState: pushState,
      onAccept: () => { putGame(peer, { ...g, status: 'active' }); gameSend(peer, { op: 'accept', gid: g.gid }); },
      onDecline: () => { putGame(peer, null); gameSend(peer, { op: 'decline', gid: g.gid }); },
      onRematch: () => pushState(LOGIC[g.type].init(g.s)),
      onResign: () => { if (window.confirm('Abandonner la partie ?')) pushState(LOGIC[g.type].resign(g.s, g.me)); },
      onClose: () => {
        const playing = g.status === 'active' && g.s && g.s.winner === null;
        if (playing && !window.confirm('Quitter la partie en cours ?')) return;
        if (g.status === 'inviting' || g.status === 'active') gameSend(peer, { op: 'quit', gid: g.gid });
        putGame(peer, null);
      }
    };
  };
  const onGameSignal = (from, p) => {
    if (!p || !p.op) return;
    const g = gamesRef.current[from];
    const contact = R.current.contacts.find((x) => x.id === from);
    if (p.op === 'invite') {
      if (!GAMES[p.type] || !LOGIC[p.type]) return;
      putGame(from, { gid: p.gid, type: p.type, peer: from, me: 1, status: 'invited', v: p.v || 1, s: p.s });
      play('online', R.current.settings);
      if (R.current.active !== from) {
        toast(html`<${Pseudo} p=${contact || { pseudo: 'Un ami' }} /> t'invite à jouer au ${GAMES[p.type].name} !`, 'online', () => openChat(from));
        setUnread((u) => ({ ...u, [from]: (u[from] || 0) + 1 }));
      }
      notify((contact?.pseudo || 'CVN') + ' t’invite à jouer', GAMES[p.type].name, () => openChat(from));
      return;
    }
    if (!g || g.gid !== p.gid) { if (p.op === 'sync' || p.op === 'state') gameSend(from, { op: 'gone', gid: p.gid }); return; }
    if (p.op === 'accept') putGame(from, { ...g, status: 'active' });
    else if (p.op === 'decline') putGame(from, { ...g, status: 'declined' });
    else if (p.op === 'quit' || p.op === 'gone') { if (g.status === 'invited') putGame(from, null); else putGame(from, { ...g, status: 'left' }); }
    else if (p.op === 'state') {
      // À version égale (deux coups en même temps), l'état de celui qui a invité fait foi
      if ((p.v || 0) > g.v || ((p.v || 0) === g.v && g.me === 1 && JSON.stringify(p.s) !== JSON.stringify(g.s))) {
        putGame(from, { ...g, s: p.s, v: p.v, status: 'active' });
        if (p.s && p.s.turn === g.me && p.s.winner === null && R.current.active !== from) toast(html`<${Pseudo} p=${contact || { pseudo: 'Ton ami' }} /> a joué : à toi !`, 'online', () => openChat(from));
      } else if ((p.v || 0) < g.v) gameSend(from, { op: 'state', gid: g.gid, type: g.type, v: g.v, s: g.s });
    } else if (p.op === 'sync') {
      if ((p.v || 0) < g.v) gameSend(from, { op: 'state', gid: g.gid, type: g.type, v: g.v, s: g.s });
    }
  };
  useEffect(() => {
    if (phase !== 'app' || !me?.id) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('cvn_games_' + me.id) || '{}') || {}; } catch (e) {}
    gamesRef.current = saved; setGamesRaw(saved);
    // Resynchronise les parties en cours (un coup a pu arriver pendant que l'app était fermée)
    Object.values(saved).forEach((g) => { if (g.status === 'active' || g.status === 'inviting') api.sendSignal(g.peer, 'game', { op: 'sync', gid: g.gid, v: g.v }).catch(() => {}); });
  }, [phase, me?.id]);

  const R = useRef({});
  R.current = { me, contacts, groups, active, settings, msgs, modal, call };
  // ---------- Navigation (bouton retour Android, retour du navigateur) ----------
  const ignorePop = useRef(0);
  const singlePane = () => window.matchMedia('(max-width: 599px)').matches;
  const setModal = (m) => {
    if (!isNative) {
      if (m && !R.current.modal) history.pushState({ cvn: 'modal' }, '');
      if (!m && R.current.modal && history.state?.cvn === 'modal') { ignorePop.current++; history.back(); }
    }
    setModalRaw(m);
  };
  const closeChatUI = () => {
    document.body.dataset.view = 'list'; setActive(null);
    try { localStorage.removeItem('cvn_last_chat'); } catch (e) {}
  };
  const loaded = useRef(new Set());
  const lastTyping = useRef(0);
  const mgr = useRef(null);
  if (!mgr.current) mgr.current = new CallManager(api, cfg.iceServers, (s) => { setCall(s); if (s.state === 'outgoing' || s.state === 'incoming') setCallFull(null); });

  const setSettings = (s) => { setSettingsState(s); try { localStorage.setItem('cvn_settings', JSON.stringify(s)); } catch (e) {} };
  const toast = useCallback((text, kind = 'info', onClick) => {
    const id = Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, kind, onClick }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'err' ? 6000 : 4500);
  }, []);
  const name = (id) => R.current.contacts.find((c) => c.id === id) || { pseudo: '?' };

  // ---------- Chargement ----------
  const refreshMe = async () => { const m = await api.me(); setMe(m); return m; };
  const refreshContacts = async () => { const list = await api.listContacts(); setContacts(list); return list; };
  const refreshGroups = async () => { try { const list = await api.listGroups(); setGroups(list); return list; } catch (e) { return []; } };
  const groupOf = (key) => (typeof key === 'string' && key.startsWith('g:') ? groups.find((g) => 'g:' + g.id === key) : null);

  const enter = async (status) => {
    try {
      let m = await refreshMe();
      if (status && status !== m.status) { await api.updateProfile({ status }); m = await refreshMe(); }
      await api.heartbeat();
      await refreshContacts();
      await refreshGroups();
      setPhase('app');
    } catch (e) { setAuthErr('Connexion réussie, mais ton profil n\u2019a pas pu être chargé : ' + e.message); setPhase('auth'); }
  };

  useEffect(() => {
    api.init((uid) => { if (!uid) { setPhase('auth'); setMe(null); } }).then((uid) => (uid ? enter() : setPhase('auth')));
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
  }, []);

  // ---------- Temps réel ----------
  useEffect(() => {
    if (phase !== 'app' || !me) return;
    const onMessage = (m) => {
      const { me: my, active: act, settings: st } = R.current;
      const other = m.sender === my.id ? m.recipient : m.sender;
      setMsgs((all) => {
        const list = all[other] || [];
        if (list.some((x) => x.id === m.id)) return all;
        return { ...all, [other]: [...list, m] };
      });
      if (m.sender === my.id) return;
      setTyping((t) => ({ ...t, [other]: 0 }));
      const who = name(other).pseudo;
      const visible = act === other && !document.hidden;
      let opened = false;
      if (m.kind === 'wizz') {
        play('wizz', st);
        if (st.openOnWizz) { openChat(other); opened = true; }
        if (st.vibrate) { setShake(Date.now()); vibrateWizz(); }
        notify(who + ' vous a envoyé un Wizz !', 'Ouvre CVN', () => openChat(other));
      } else {
        play('message', st);
        if (m.kind === 'wink' && (act === other || st.openOnWizz)) { if (act !== other) { openChat(other); opened = true; } setWink({ id: m.body, key: m.id }); }
        notify(who, m.kind === 'text' ? m.body.slice(0, 120) : 'Nouveau message', () => openChat(other));
      }
      if (!visible && !opened) setUnread((u) => ({ ...u, [other]: (u[other] || 0) + 1 }));
    };
    const onGroupMessage = (m) => {
      const { me: my, active: act, settings: st } = R.current;
      const key = 'g:' + m.group_id;
      setMsgs((all) => {
        const list = all[key] || [];
        if (list.some((x) => x.id === m.id)) return all;
        return { ...all, [key]: [...list, m] };
      });
      if (m.kind === 'system') { refreshGroups(); return; }
      if (m.sender === my.id) return;
      const g = R.current.groups.find((x) => x.id === m.group_id);
      const from = g?.members.find((x) => x.id === m.sender)?.pseudo || 'Quelqu’un';
      const visible = act === key && !document.hidden;
      if (m.kind === 'wizz') {
        play('wizz', st);
        if (visible && st.vibrate && my.accept_wizz !== false) { setShake(Date.now()); vibrateWizz(); }
      } else {
        play('message', st);
        if (m.kind === 'wink' && act === key) setWink({ id: m.body, key: m.id });
      }
      notify(g?.name || 'Groupe', from + ' : ' + (m.kind === 'text' ? m.body.slice(0, 120) : m.kind === 'wizz' ? 'Wizz !' : 'nouveau message'), () => openChat(key));
      if (!visible) setUnread((u) => ({ ...u, [key]: (u[key] || 0) + 1 }));
    };
    const onSignal = (s) => {
      if (s.kind === 'typing') setTyping((t) => ({ ...t, [s.sender]: Date.now() }));
      else if (s.kind === 'game') onGameSignal(s.sender, s.payload);
      else {
        if (s.kind === 'call-offer') play('call', R.current.settings);
        mgr.current.onSignal(s);
      }
    };
    const onProfileChanged = (p) => {
      setGroups((gs) => gs.map((g) => (g.members.some((x) => x.id === p.id) ? { ...g, members: g.members.map((x) => (x.id === p.id ? { ...x, ...p } : x)) } : g)));
      if (p.id === R.current.me?.id) { setMe((m) => ({ ...m, ...p })); return; }
      setContacts((list) => list.map((c) => {
        if (c.id !== p.id) return c;
        const next = { ...c, ...p };
        if (c.state === 'accepted' && !isOnline(c) && isOnline(next) && R.current.settings.notifyOnline) {
          toast(html`<${Pseudo} p=${next} /> vient de se connecter`, 'online', () => openChat(c.id));
          play('online', R.current.settings);
        }
        return next;
      }));
    };
    const unsub = api.subscribe({
      onMessage, onSignal, onProfileChanged, onGroupMessage,
      onGroupsChanged: () => refreshGroups(),
      onContactsChanged: () => refreshContacts().catch(() => {}),
      onStatus: (s) => setNetOk(s === 'SUBSCRIBED')
    });
    const hb = setInterval(() => api.heartbeat().catch(() => {}), 45000);
    const tk = setInterval(() => setTick((n) => n + 1), 20000);
    const rc = setInterval(() => { refreshContacts().catch(() => {}); refreshGroups(); }, 120000);
    const vis = () => { if (!document.hidden) { api.heartbeat().catch(() => {}); refreshContacts().catch(() => {}); refreshGroups(); const a = R.current.active; if (a) setUnread((u) => ({ ...u, [a]: 0 })); } };
    document.addEventListener('visibilitychange', vis);
    return () => { unsub(); clearInterval(hb); clearInterval(tk); clearInterval(rc); document.removeEventListener('visibilitychange', vis); };
  }, [phase, me?.id]);

  // ---------- Notifications ----------
  const refreshPush = async () => {
    const st = await pushStatus(cfg);
    setPush((p) => ({ ...p, state: st }));
    if (isNative) setOverlayOk(await canDrawOverlays());
    return st;
  };
  const turnOnPush = async (silent) => {
    try {
      await enablePush(api, cfg);
      setPush({ state: 'granted', error: '' });
      setPushBanner(false);
      if (!silent) toast('Notifications activées sur cet appareil.');
      if (isNative && R.current.settings.wizzPopup !== false && !(await canDrawOverlays())) {
        let asked = false; try { asked = localStorage.getItem('cvn_overlay_asked') === '1'; } catch (e) {}
        if (!asked) { try { localStorage.setItem('cvn_overlay_asked', '1'); } catch (e) {} setModal({ t: 'overlay' }); }
      }
    } catch (e) {
      setPush({ state: await pushStatus(cfg), error: e.message });
      if (!silent) toast(e.message, 'err');
    }
  };
  const turnOffPush = async () => { await disablePush(api); setPush({ state: 'off', error: '' }); };

  useEffect(() => { syncNativePrefs(settings); }, [settings.wizzPopup, settings.vibrate, settings.pushMessages]);

  // ---------- « Ce que j'écoute » automatique (Android) ----------
  const [musicAccess, setMusicAccess] = useState(true);
  useEffect(() => {
    if (true || phase !== 'app' || !isNative || !settings.nowPlaying) return; // lecture auto désactivée (Play Protect)
    let stop = false; let last = null;
    const tick = async () => {
      if (stop || document.hidden) return;
      try {
        const r = await Cvn.getNowPlaying();
        setMusicAccess(!!r.access);
        if (!r.access) return;
        const text = r.playing ? (r.artist ? r.artist + ' – ' + r.title : r.title).slice(0, 160) : '';
        if (text !== last && text !== (R.current.me?.music || '')) { await api.updateProfile({ music: text }); setMe((m) => ({ ...m, music: text })); }
        last = text;
      } catch (e) {}
    };
    tick();
    const t = setInterval(tick, 20000);
    const vis = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [phase, settings.nowPlaying]);
  const toggleNowPlaying = async (on) => {
    setSettings({ ...R.current.settings, nowPlaying: on });
    if (!on) { try { await api.updateProfile({ music: '' }); setMe((m) => ({ ...m, music: '' })); } catch (e) {} return; }
    try { const r = await Cvn.musicAccess(); setMusicAccess(!!r.value); if (!r.value) Cvn.openMusicAccessSettings(); } catch (e) {}
  };

  useEffect(() => {
    if (phase !== 'app' || !me) return;
    (async () => {
      const st = await refreshPush();
      if (st === 'unconfigured' || st === 'unsupported' || settings.push === false) return;
      if (isNative || st === 'granted') turnOnPush(true);
      else if (st === 'prompt') { let no = false; try { no = localStorage.getItem('cvn_push_banner_no') === '1'; } catch (e) {} if (!no) setPushBanner(true); }
    })();
    // Conversation demandée par une notification ou la popup Wizz
    const openFromNotif = (id) => { if (id && (R.current.contacts.some((c) => c.id === id) || R.current.groups.some((g) => 'g:' + g.id === id))) openChat(id); else if (id) setTimeout(() => openChat(id), 1500); };
    const params = new URLSearchParams(location.search);
    let fromNotif = false;
    if (params.get('chat')) { fromNotif = true; openFromNotif(params.get('chat')); history.replaceState(null, '', location.pathname); }
    // Reprend la conversation ouverte avant la fermeture (moins de 6 h)
    if (!fromNotif) {
      try {
        const last = JSON.parse(localStorage.getItem('cvn_last_chat') || 'null');
        if (last && Date.now() - last.t < 6 * 3600 * 1000 && (R.current.contacts.some((c) => c.id === last.id && c.state === 'accepted') || R.current.groups.some((g) => 'g:' + g.id === last.id))) openChat(last.id);
      } catch (e) {}
    }
    const onSw = (e) => { if (e.data?.type === 'open-chat') openFromNotif(e.data.chat); };
    navigator.serviceWorker?.addEventListener('message', onSw);
    let sub = null;
    if (isNative) {
      Cvn.getLaunchChat().then((r) => openFromNotif(r?.chat)).catch(() => {});
      Cvn.addListener('openChat', (r) => openFromNotif(r?.chat)).then((h) => { sub = h; }).catch(() => {});
    }
    const vis = () => { if (!document.hidden && isNative) { Cvn.clearNotifications().catch(() => {}); canDrawOverlays().then(setOverlayOk); Cvn.musicAccess().then((r) => setMusicAccess(!!r.value)).catch(() => {}); } };
    document.addEventListener('visibilitychange', vis); vis();
    return () => { navigator.serviceWorker?.removeEventListener('message', onSw); sub?.remove?.(); document.removeEventListener('visibilitychange', vis); };
  }, [phase, me?.id]);

  // ---------- Actions ----------
  async function openChat(id) {
    if (!isNative && history.state?.cvn !== 'chat') history.pushState({ cvn: 'chat' }, '');
    try { localStorage.setItem('cvn_last_chat', JSON.stringify({ id, t: Date.now() })); } catch (e) {}
    setActive(id);
    setUnread((u) => ({ ...u, [id]: 0 }));
    document.body.dataset.view = 'chat';
    if (!loaded.current.has(id)) {
      loaded.current.add(id);
      try {
        const list = id.startsWith('g:') ? await api.loadGroupMessages(id.slice(2)) : await api.loadMessages(id);
        setMsgs((all) => {
          const live = (all[id] || []).filter((m) => !list.some((x) => x.id === m.id));
          return { ...all, [id]: [...list, ...live] };
        });
      } catch (e) { loaded.current.delete(id); toast(e.message, 'err'); }
    }
  }
  const back = () => {
    closeChatUI();
    if (!isNative && history.state?.cvn === 'chat') { ignorePop.current++; history.back(); }
  };
  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current > 0) { ignorePop.current--; return; }
      if (R.current.modal) setModalRaw(null);
      else if (R.current.active) closeChatUI();
    };
    window.addEventListener('popstate', onPop);
    let h = null;
    if (isNative) {
      CapApp.addListener('backButton', () => {
        if (R.current.modal) setModalRaw(null);
        else if (R.current.call && R.current.call.state !== 'idle' && R.current.call.state !== 'ended' && R.current.settings.callMode === 'full') setCallFull(false);
        else if (R.current.active && singlePane()) closeChatUI();
        else CapApp.minimizeApp().catch(() => {});
      }).then((x) => { h = x; }).catch(() => {});
    }
    return () => { window.removeEventListener('popstate', onPop); h?.remove?.(); };
  }, []);

  const pushMine = (m) => setMsgs((all) => { const k = m.group_id ? 'g:' + m.group_id : m.recipient; const l = all[k] || []; return l.some((x) => x.id === m.id) ? all : { ...all, [k]: [...l, m] }; });
  const sendKind = async (kind, body, meta) => {
    try {
      const m = active.startsWith('g:') ? await api.sendGroupMessage(active.slice(2), { kind, body, meta: { ...(meta || {}), from: me.pseudo } }) : await api.sendMessage(active, { kind, body, meta });
      pushMine(m); return true;
    } catch (e) { toast(e.message, 'err'); return false; }
  };
  const onSend = (text, style) => sendKind('text', text, { style });
  const onWizz = async () => { if (await sendKind('wizz', '')) { play('wizz', settings); if (settings.vibrate) setShake(Date.now()); } };
  const onWink = async (id) => { if (await sendKind('wink', id)) setWink({ id, key: Date.now() }); };
  const onGif = (id) => sendKind('gif', id);
  const onFile = async (f) => {
    if (f.size > 10 * 1024 * 1024) return toast('Fichier trop lourd (10 Mo maximum).', 'err');
    toast('Envoi de « ' + f.name + ' »…');
    try { const meta = await api.uploadFile(active, f); await sendKind('file', '', meta); } catch (e) { toast(e.message, 'err'); }
  };
  const onTyping = () => {
    if (!settings.showTyping || !active || active.startsWith('g:')) return;
    const now = Date.now();
    if (now - lastTyping.current > 3000) { lastTyping.current = now; api.sendSignal(active, 'typing').catch(() => {}); }
  };
  const onCall = (video) => {
    const c = contacts.find((x) => x.id === active);
    if (!c) return;
    if (!isOnline(c)) toast('Ton ami semble hors ligne, il ne recevra peut-être pas l’appel.');
    mgr.current.start(active, video);
  };
  const setStatus = async (status) => {
    const patch = { status, ...(me.status_text ? { status_text: '' } : {}) };
    try { await api.updateProfile(patch); setMe({ ...me, ...patch }); } catch (e) { toast(e.message, 'err'); }
  };
  const saveCustomStatus = async (v) => {
    const patch = { status: v.base, status_text: v.text.trim().slice(0, 40), status_color: v.color };
    try { await api.updateProfile(patch); setMe({ ...me, ...patch }); setModal(null); toast('Statut mis à jour.'); } catch (e) { toast(e.message, 'err'); }
  };
  const respond = async (id, ok) => { try { await api.respondContact(id, ok); await refreshContacts(); if (ok) toast('Vous êtes maintenant amis !'); } catch (e) { toast(e.message, 'err'); } };
  const logout = async () => { mgr.current.hangUp(); await disablePush(api).catch(() => {}); await api.signOut(); setModal(null); setPhase('auth'); setMe(null); setContacts([]); setGroups([]); setMsgs({}); setActive(null); loaded.current.clear(); };

  // Efface l'indicateur « écrit… » au bout de 6 s
  useEffect(() => {
    const t = setInterval(() => setTyping((ty) => { let ch = false; const n = { ...ty }; for (const k in n) if (n[k] && Date.now() - n[k] > 6000) { n[k] = 0; ch = true; } return ch ? n : ty; }), 2000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (wink) { const t = setTimeout(() => setWink(null), 2400); return () => clearTimeout(t); } }, [wink]);
  useEffect(() => { const n = Object.values(unread).reduce((a, b) => a + b, 0); document.title = (n ? `(${n}) ` : '') + 'CVN Conversation'; }, [unread]);

  if (phase === 'loading') return html`<div class="splash"><${Logo} size=${120} /><p>Chargement…</p></div>`;
  if (phase === 'auth') return html`<${AuthScreen} api=${api} initialError=${authErr} onLoggedIn=${(st) => { setAuthErr(''); setPhase('loading'); enter(st); }} />`;

  const group = groupOf(active);
  const c = group ? { id: active, pseudo: group.name, isGroup: true } : contacts.find((x) => x.id === active && x.state === 'accepted');
  const friendsList = contacts.filter((x) => x.state === 'accepted');
  const createGroup = async (name, ids) => {
    try { const gid = await api.createGroup(name, ids); await refreshGroups(); setModal(null); openChat('g:' + gid); } catch (e) { toast(e.message, 'err'); }
  };
  const peer = call?.peer ? contacts.find((x) => x.id === call.peer) || { pseudo: 'Ami' } : null;
  const callIsFull = callExpand ?? (settings.callMode === 'full');
  const dockCall = !group && call && !callIsFull && call.peer === c?.id && call.state !== 'idle' && call.state !== 'incoming' ? call : null;

  return html`<div class="desk">
    ${api.mode === 'demo' ? html`<div class="demo-bar">Mode démo : rien n'est envoyé sur Internet. Ajoute ta base Supabase dans config.js pour la vraie messagerie.</div>` : null}
    ${pushBanner ? html`<div class="push-bar"><span>Active les notifications pour recevoir les messages et les Wizz même quand CVN est fermée.</span>
      <button class="btn-green sm" onClick=${() => turnOnPush(false)}>Activer</button>
      <button class="link" onClick=${() => { setPushBanner(false); try { localStorage.setItem('cvn_push_banner_no', '1'); } catch (e) {} }}>Plus tard</button></div>` : null}
    ${!netOk ? html`<div class="demo-bar warn">Connexion au serveur perdue… reconnexion en cours.</div>` : null}
    <div class="panes">
      <${ContactsPanel} me=${me} contacts=${contacts} groups=${groups} onNewGroup=${() => setModal({ t: 'newgroup' })} active=${active} unread=${unread}
        onOpen=${openChat} onStatus=${setStatus} onCustomStatus=${() => setModal({ t: 'status' })} onRespond=${respond}
        onAdd=${() => setModal({ t: 'add' })} onProfile=${() => setModal({ t: 'profile' })} onSettings=${() => setModal({ t: 'settings' })} onLogout=${logout}
        dark=${dark} onToggleTheme=${toggleTheme} />
      ${c ? html`<${ChatPanel} key=${c.id} api=${api} me=${me} c=${c} messages=${msgs[c.id] || []} typing=${typing[c.id] && Date.now() - typing[c.id] < 6000}
          settings=${settings} shake=${shake} wink=${wink} dockCall=${dockCall} mgr=${mgr.current} onToggleCallFull=${() => setCallFull(true)}
          game=${group ? null : games[c.id]} gameHandlers=${group ? {} : gameHandlersFor(c.id)} onStartGame=${(k) => startGame(c.id, k)}
          group=${group} onGroupInvite=${() => setModal({ t: 'groupadd' })} onGroupRename=${() => setModal({ t: 'grouprename' })}
          onGroupLeave=${() => setModal({ t: 'confirm', title: 'Quitter le groupe', text: `Quitter « ${group?.name} » ? Tu ne recevras plus ses messages.`, ok: 'Quitter', danger: true, fn: async () => { await api.leaveGroup(group.id); back(); refreshGroups(); setMsgs((all) => { const n = { ...all }; delete n[active]; return n; }); loaded.current.delete(active); } })}
          onSend=${onSend} onWizz=${onWizz} onWink=${onWink} onGif=${onGif} onFile=${onFile} onTyping=${onTyping} onCall=${onCall}
          onBack=${back} onClose=${back}
          onReport=${() => setModal({ t: 'report', c })}
          onRemove=${() => setModal({ t: 'confirm', title: 'Retirer de mes amis', text: `Retirer ${c.pseudo} de ta liste ? Vous ne pourrez plus vous écrire.`, ok: 'Retirer', danger: true, fn: async () => { await api.removeContact(c.id); back(); refreshContacts(); } })}
          onBlock=${() => setModal({ t: 'confirm', title: 'Bloquer', text: `Bloquer ${c.pseudo} ? Cette personne ne pourra plus te contacter ni te retrouver.`, ok: 'Bloquer', danger: true, fn: async () => { await api.blockContact(c.id); back(); refreshContacts(); } })} />`
        : html`<section class="welcome"><${Logo} size=${150} /><div class="brand-name light">CV<span>N</span></div><div class="brand-sub">Conversation</div><p>Choisis un ami dans ta liste pour discuter.</p></section>`}
    </div>

    ${modal?.t === 'add' ? html`<${AddContact} api=${api} toast=${toast} onClose=${() => { setModal(null); refreshContacts(); }} />` : null}
    ${modal?.t === 'profile' ? html`<${ProfileDialog} api=${api} me=${me} toast=${toast} nowPlaying=${false} onSaved=${refreshMe} onClose=${() => setModal(null)} />` : null}
    ${modal?.t === 'overlay' ? html`<${OverlayDialog} onClose=${() => setModal(null)} onAllow=${() => { Cvn.openOverlaySettings().catch(() => {}); setModal(null); }}
        onSimple=${() => { setSettings({ ...settings, wizzPopup: false }); setModal(null); }} />` : null}
    ${modal?.t === 'newgroup' ? html`<${CreateGroupDialog} friends=${friendsList} onClose=${() => setModal(null)} onCreate=${createGroup} />` : null}
    ${modal?.t === 'groupadd' && group ? html`<${GroupInviteDialog} group=${group} friends=${friendsList} onClose=${() => setModal(null)}
        onInvite=${async (ids) => { try { await api.addGroupMembers(group.id, ids); await refreshGroups(); setModal(null); toast('Invitation envoyée !'); } catch (e) { toast(e.message, 'err'); } }} />` : null}
    ${modal?.t === 'grouprename' && group ? html`<${GroupRenameDialog} group=${group} onClose=${() => setModal(null)}
        onSave=${async (n) => { try { await api.renameGroup(group.id, n); await refreshGroups(); setModal(null); } catch (e) { toast(e.message, 'err'); } }} />` : null}
    ${modal?.t === 'status' ? html`<${CustomStatusDialog} me=${me} onClose=${() => setModal(null)} onSave=${saveCustomStatus} />` : null}
    ${modal?.t === 'settings' ? html`<${SettingsDialog} onPreviewSound=${(k) => { unlockAudio(); play(k, { ...settings, sound: true }); }} api=${api} me=${me} contacts=${contacts} settings=${settings} setSettings=${setSettings} toast=${toast}
        push=${push} pushReady=${pushConfigured(cfg)} isNative=${isNative} overlayOk=${overlayOk}
        onPushOn=${() => { setSettings({ ...settings, push: true }); turnOnPush(false); }} onPushOff=${() => { setSettings({ ...settings, push: false }); turnOffPush(); }}
        onOverlay=${() => Cvn.openOverlaySettings().catch(() => {})} onNotifSettings=${() => Cvn.openNotificationSettings().catch(() => {})}
        onTestWizz=${() => Cvn.testWizz({ name: me.pseudo }).catch((e) => toast(e.message, 'err'))}
        musicAccess=${musicAccess} onNowPlaying=${toggleNowPlaying} onMusicAccess=${() => Cvn.openMusicAccessSettings().catch(() => {})}
        canNotify=${canNotify()} onAskNotify=${async () => toast((await askNotify()) ? 'Notifications activées.' : 'Notifications refusées par le navigateur.')}
        onMeChanged=${refreshMe} onUnblock=${async (id) => { await api.unblockContact(id); refreshContacts(); }} onLogout=${logout} onClose=${() => setModal(null)} />` : null}
    ${modal?.t === 'report' ? html`<${ReportDialog} c=${modal.c} onClose=${() => setModal(null)} onSend=${async (reason, block) => {
        try { await api.report(modal.c.id, reason); if (block) { await api.blockContact(modal.c.id); back(); refreshContacts(); } toast('Merci, ton signalement a été envoyé.'); } catch (e) { toast(e.message, 'err'); }
        setModal(null); }} />` : null}
    ${modal?.t === 'confirm' ? html`<${ConfirmDialog} title=${modal.title} text=${modal.text} okLabel=${modal.ok} danger=${modal.danger} onOk=${() => modal.fn().catch((e) => toast(e.message, 'err'))} onClose=${() => setModal(null)} />` : null}

    <${CallView} call=${call} peer=${peer} mgr=${mgr.current} full=${callIsFull} onToggleFull=${() => setCallFull(!callIsFull)} />
    ${call && !callIsFull && call.state !== 'idle' && call.state !== 'incoming' && active !== call.peer ? html`<${CallMini} call=${call} peer=${peer} mgr=${mgr.current} onOpen=${() => openChat(call.peer)} />` : null}

    <div class="toasts" aria-live="polite">${toasts.map((t) => html`<button class=${'toast ' + t.kind} key=${t.id} onClick=${() => { t.onClick?.(); setToasts((all) => all.filter((x) => x.id !== t.id)); }}>
      ${t.kind === 'online' ? html`<${Logo} size=${30} />` : null}<span>${t.text}</span></button>`)}</div>
  </div>`;
}
