import { useState } from 'preact/hooks';
import { html, Logo, Win, PasswordInput } from './common.js';

export function AuthScreen({ api, onLoggedIn, initialError = '' }) {
  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [status, setStatus] = useState('online');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(initialError);
  const [info, setInfo] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setInfo(''); setBusy(true);
    try {
      if (tab === 'login') {
        await api.signIn({ email, password });
        onLoggedIn(status);
      } else if (tab === 'signup') {
        if (!pseudo.trim()) throw new Error('Choisis un pseudo.');
        const r = await api.signUp({ email, password, pseudo: pseudo.trim() });
        if (r.needsConfirmation) { setInfo('Compte créé ! Clique sur le lien reçu par e-mail pour l’activer, puis connecte-toi.'); setTab('login'); }
        else onLoggedIn(status);
      } else {
        await api.resetPassword(email);
        setInfo('Si un compte existe avec cette adresse, un e-mail de réinitialisation vient de partir.');
        setTab('login');
      }
    } catch (e2) { setErr(e2.message || String(e2)); }
    setBusy(false);
  };

  return html`<div class="auth-wrap">
    <${Win} title="CVN Conversation" cls="auth-win">
      <form class="auth" onSubmit=${submit}>
        <div class="auth-brand">
          <${Logo} size=${128} />
          <div class="brand-name">CV<span>N</span></div>
          <div class="brand-sub">Conversation</div>
        </div>
        ${api.mode === 'demo' ? html`<p class="demo-note"><b>Mode démo :</b> les comptes restent dans ce navigateur. Ouvre un 2e onglet pour discuter entre deux comptes, ou ajoute « Alice ✿ » comme amie.</p>` : null}
        <div class="tabs" role="tablist">
          <button type="button" role="tab" aria-selected=${tab === 'login'} class=${tab === 'login' ? 'on' : ''} onClick=${() => { setTab('login'); setErr(''); }}>Connexion</button>
          <button type="button" role="tab" aria-selected=${tab === 'signup'} class=${tab === 'signup' ? 'on' : ''} onClick=${() => { setTab('signup'); setErr(''); }}>Créer un compte</button>
        </div>
        ${tab === 'signup' ? html`<label class="field"><span>Pseudo</span><input value=${pseudo} onInput=${(e) => setPseudo(e.target.value)} maxlength="30" placeholder="★ Ton pseudo ★" autocomplete="nickname" required /></label>` : null}
        <label class="field"><span>Adresse e-mail</span><input type="email" value=${email} onInput=${(e) => setEmail(e.target.value)} autocomplete="email" required /></label>
        ${tab !== 'forgot' ? html`<div class="field"><label for="auth-pw">Mot de passe</label><${PasswordInput} id="auth-pw" value=${password} onInput=${(e) => setPassword(e.target.value)} minlength="6" autocomplete=${tab === 'signup' ? 'new-password' : 'current-password'} required /></div>` : null}
        ${tab === 'login' ? html`<label class="field row"><span>Apparaître</span>
          <select value=${status} onChange=${(e) => setStatus(e.target.value)}>
            <option value="online">En ligne</option><option value="busy">Occupé</option><option value="away">Absent</option><option value="invisible">Hors ligne</option>
          </select></label>` : null}
        ${err ? html`<p class="msg err" role="alert">${err}</p>` : null}
        ${info ? html`<p class="msg ok" role="status">${info}</p>` : null}
        <button class="btn-green big" type="submit" disabled=${busy}>${busy ? 'Patiente…' : tab === 'login' ? 'Connexion' : tab === 'signup' ? 'Créer mon compte' : 'Envoyer le lien'}</button>
        <div class="auth-links">
          ${tab === 'login' ? html`<button type="button" class="link" onClick=${() => { setTab('forgot'); setErr(''); }}>Mot de passe oublié ?</button>` : null}
          ${tab === 'forgot' ? html`<button type="button" class="link" onClick=${() => setTab('login')}>Retour à la connexion</button>` : null}
        </div>
        ${tab === 'signup' ? html`<p class="small">En créant un compte, tu acceptes les règles de CVN : respect, pas de spam, pas de contenu illégal. Tu dois avoir au moins 15 ans.</p>` : null}
      </form>
    <//>
  </div>`;
}
