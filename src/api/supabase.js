// Accès aux données via Supabase (vraie messagerie)
import { createClient } from '@supabase/supabase-js';
import { squareJpeg } from '../image.js';

const PROFILE_COLS = '*'; // toutes les colonnes : l'app reste compatible avec une base pas encore mise à jour

export function createSupabaseApi(cfg) {
  const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 20 } }
  });
  let uid = null;

  const fail = (error) => { if (error) throw new Error(translate(error.message)); };

  return {
    mode: 'supabase',

    async init(onAuth) {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user?.id || null;
      sb.auth.onAuthStateChange((_e, session) => {
        const next = session?.user?.id || null;
        if (next !== uid) { uid = next; onAuth(uid); }
      });
      return uid;
    },

    async signUp({ email, password, pseudo }) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { pseudo }, emailRedirectTo: location.origin + location.pathname } });
      fail(error);
      if (!data.session) return { needsConfirmation: true };
      uid = data.user.id;
      return { needsConfirmation: false };
    },

    async signIn({ email, password }) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      fail(error);
      uid = data.user.id;
    },

    async signOut() { await sb.auth.signOut(); uid = null; },

    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      fail(error);
    },

    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      fail(error);
    },

    async me() {
      const { data, error } = await sb.from('profiles').select(PROFILE_COLS).eq('id', uid).single();
      fail(error);
      const { data: u } = await sb.auth.getUser();
      return { ...data, email: u.user?.email || '' };
    },

    async updateProfile(patch) {
      const { error } = await sb.from('profiles').update(patch).eq('id', uid);
      fail(error);
    },

    async uploadAvatar(file) {
      const blob = await squareJpeg(file, 512);
      const path = `${uid}/avatar-${Date.now()}.jpg`;
      const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(/row-level security|Unauthorized|403/i.test(error.message)
        ? 'Envoi de la photo refusé par le serveur. As-tu lancé le fichier maj-2.sql dans Supabase ?'
        : translate(error.message));
      const { data } = sb.storage.from('avatars').getPublicUrl(path);
      await this.updateProfile({ avatar_url: data.publicUrl });
      return data.publicUrl;
    },

    async uploadFile(other, file) {
      const safe = file.name.normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80) || 'fichier';
      const path = `${uid}/${other}/${Date.now()}-${safe}`;
      const { error } = await sb.storage.from('files').upload(path, file, { contentType: file.type || 'application/octet-stream' });
      fail(error);
      return { path, name: file.name, size: file.size, type: file.type || '' };
    },

    async fileUrl(path) {
      const { data, error } = await sb.storage.from('files').createSignedUrl(path, 3600);
      fail(error);
      return data.signedUrl;
    },

    async heartbeat() {
      if (!uid) return;
      await sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', uid);
    },

    async listContacts() {
      const { data, error } = await sb.from('contacts')
        .select(`state, contact, profile:profiles!contacts_contact_fkey(${PROFILE_COLS})`)
        .eq('owner', uid);
      fail(error);
      return (data || []).filter((r) => r.profile).map((r) => ({ ...r.profile, state: r.state }));
    },

    async findUser(q) {
      const { data, error } = await sb.rpc('find_user', { q });
      fail(error);
      return data || [];
    },
    async requestContact(id) { const { data, error } = await sb.rpc('request_contact', { target: id }); fail(error); return data; },
    async respondContact(id, accept) { const { error } = await sb.rpc('respond_contact', { other: id, accept }); fail(error); },
    async removeContact(id) { const { error } = await sb.rpc('remove_contact', { other: id }); fail(error); },
    async blockContact(id) { const { error } = await sb.rpc('block_contact', { other: id }); fail(error); },
    async unblockContact(id) { const { error } = await sb.rpc('unblock_contact', { other: id }); fail(error); },

    async loadMessages(other, limit = 60) {
      const { data, error } = await sb.from('messages').select('*')
        .or(`and(sender.eq.${uid},recipient.eq.${other}),and(sender.eq.${other},recipient.eq.${uid})`)
        .order('created_at', { ascending: false }).limit(limit);
      fail(error);
      return (data || []).reverse();
    },

    async sendMessage(other, { kind, body = '', meta = {} }) {
      const { data, error } = await sb.from('messages').insert({ sender: uid, recipient: other, kind, body, meta }).select().single();
      fail(error);
      return data;
    },

    // ---------- Groupes ----------
    async listGroups() {
      const { data: mine, error } = await sb.from('group_members').select('group_id').eq('user_id', uid);
      if (error) { if (/group_members|does not exist|schema cache/i.test(error.message)) return []; fail(error); }
      const ids = (mine || []).map((r) => r.group_id);
      if (!ids.length) return [];
      const [{ data: gs, error: e1 }, { data: mem, error: e2 }] = await Promise.all([
        sb.from('groups').select('*').in('id', ids),
        sb.from('group_members').select('group_id, user_id').in('group_id', ids)
      ]);
      fail(e1); fail(e2);
      const uids = [...new Set((mem || []).map((m) => m.user_id))];
      const { data: profs, error: e3 } = await sb.from('profiles').select(PROFILE_COLS).in('id', uids);
      fail(e3);
      const byId = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      return (gs || []).map((g) => ({ ...g, members: (mem || []).filter((m) => m.group_id === g.id).map((m) => byId[m.user_id] || { id: m.user_id, pseudo: '?' }) }));
    },
    async createGroup(name, members) { const { data, error } = await sb.rpc('create_group', { p_name: name, p_members: members }); fail(error); return data; },
    async addGroupMembers(gid, members) { const { error } = await sb.rpc('add_group_members', { p_group: gid, p_members: members }); fail(error); },
    async renameGroup(gid, name) { const { error } = await sb.rpc('rename_group', { p_group: gid, p_name: name }); fail(error); },
    async leaveGroup(gid) { const { error } = await sb.rpc('leave_group', { p_group: gid }); fail(error); },
    async loadGroupMessages(gid, limit = 80) {
      const { data, error } = await sb.from('group_messages').select('*').eq('group_id', gid).order('created_at', { ascending: false }).limit(limit);
      fail(error);
      return (data || []).reverse();
    },
    async sendGroupMessage(gid, { kind, body = '', meta = {} }) {
      const { data, error } = await sb.from('group_messages').insert({ group_id: gid, sender: uid, kind, body, meta }).select().single();
      fail(error);
      return data;
    },

    async sendSignal(other, kind, payload = {}) {
      const { error } = await sb.from('signals').insert({ sender: uid, recipient: other, kind, payload });
      fail(error);
    },

    async registerPushToken(token, platform) { const { error } = await sb.rpc('register_push_token', { p_token: token, p_platform: platform }); fail(error); },
    async unregisterPushToken(token) { const { error } = await sb.rpc('unregister_push_token', { p_token: token }); fail(error); },

    async report(target, reason, messageId = null) {
      const { error } = await sb.from('reports').insert({ reporter: uid, target, reason, message_id: messageId });
      fail(error);
    },

    subscribe(h) {
      const ch = sb.channel('cvn-' + uid)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient=eq.${uid}` }, (p) => h.onMessage?.(p.new))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `sender=eq.${uid}` }, (p) => h.onMessage?.(p.new))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'signals', filter: `recipient=eq.${uid}` }, (p) => {
          h.onSignal?.(p.new);
          sb.from('signals').delete().eq('id', p.new.id).then(() => {});
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'contacts', filter: `owner=eq.${uid}` }, () => h.onContactsChanged?.())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_messages' }, (p) => h.onGroupMessage?.(p.new))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members', filter: `user_id=eq.${uid}` }, () => h.onGroupsChanged?.())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (p) => h.onProfileChanged?.(p.new))
        .subscribe((status) => h.onStatus?.(status));
      return () => { sb.removeChannel(ch); };
    }
  };
}

function translate(msg) {
  const m = String(msg || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse e-mail (regarde tes mails).';
  if (/User already registered/i.test(m)) return 'Un compte existe déjà avec cette adresse.';
  if (/Password should be at least/i.test(m)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/wizz_too_soon/.test(m)) return 'Doucement ! Tu peux envoyer un Wizz toutes les 10 secondes.';
  if (/wizz_disabled/.test(m)) return 'Cette personne a désactivé les Wizz.';
  if (/row-level security/i.test(m)) return 'Action refusée par le serveur (vous n\u2019êtes peut-être plus amis).';
  if (/mime type|not supported/i.test(m)) return 'Ce type de fichier n\u2019est pas accepté.';
  if (/maximum allowed size|too large|Payload too large/i.test(m)) return 'Fichier trop lourd.';
  if (/group_name/.test(m)) return 'Le nom du groupe doit faire entre 1 et 60 caractères.';
  if (/group_members/.test(m) && /raise|P0001|group_members$/.test(m)) return 'Choisis au moins un ami à mettre dans le groupe.';
  if (/group_full/.test(m)) return 'Un groupe ne peut pas dépasser 20 personnes.';
  if (/not_member/.test(m)) return 'Tu ne fais plus partie de ce groupe.';
  if (/create_group|group_messages|function .*group/i.test(m)) return 'Base de données pas à jour : lance le fichier maj-6-groupes.sql dans Supabase.';
  if (/pseudo_font/i.test(m)) return 'Base de données pas à jour : lance le fichier maj-4.sql dans Supabase.';
  if (/listenbrainz/i.test(m)) return /check/i.test(m) ? 'Pseudo ListenBrainz invalide.' : 'Base de données pas à jour : lance le fichier maj-3-musique.sql dans Supabase.';
  if (/pseudo_fx|column .* does not exist/i.test(m)) return 'Base de données pas à jour : lance le fichier maj-2.sql dans Supabase.';
  if (/rate limit/i.test(m)) return 'Trop de tentatives, réessaie dans quelques minutes.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Connexion impossible. Vérifie ta connexion Internet.';
  return m;
}
