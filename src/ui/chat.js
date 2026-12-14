import { GamePane, GameMenu } from './games.js';
import { useState, useRef, useEffect, useLayoutEffect } from 'preact/hooks';
import { html, Avatar, Pseudo, Dot, Icon, Smiley, BoltIcon, Win, EarsSmiley } from './common.js';
import { CallDock } from './callview.js';
import { SMILEYS, WINKS, GIFS, FONTS, COLORS, BGS, parseSmileys, statusLabel, fmtSize, fmtTime, isDark, ink } from '../data.js';

const DEFAULT_STYLE = { font: 0, color: '#13283a', bold: false, italic: false };
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

function styleOf(st) {
  const s = { ...DEFAULT_STYLE, ...(st || {}) };
  return { fontFamily: (FONTS[s.font] || FONTS[0]).css, color: ink(s.color), fontWeight: s.bold ? 700 : 400, fontStyle: s.italic ? 'italic' : 'normal' };
}

function FileMsg({ api, meta }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState('');
  const isImg = /^image\//.test(meta.type || '');
  useEffect(() => { let ok = true; api.fileUrl(meta.path).then((u) => ok && setUrl(u)).catch((e) => ok && setErr(e.message)); return () => { ok = false; }; }, [meta.path]);
  if (isImg && url) return html`<a href=${url} target="_blank" rel="noopener" class="img-msg"><img src=${url} alt=${meta.name} loading="lazy" /></a>`;
  return html`<div class="file-msg">
    <${Icon} name="file" size=${28} color="#0e5fa8" width=${1.8} />
    <div><b>${meta.name}</b><span>${fmtSize(meta.size || 0)}${err ? ' · ' + err : ''}</span></div>
    ${url ? html`<a class="btn sm" href=${url} download=${meta.name} target="_blank" rel="noopener"><${Icon} name="download" size=${14} /> Ouvrir</a>` : null}
  </div>`;
}

function Body({ m }) {
  return html`<div class="body" style=${styleOf(m.meta?.style)}>${parseSmileys(m.body).map((p) => (p.s ? html`<${Smiley} s=${p.s} />` : p.t))}</div>`;
}

export function ChatPanel({ api, me, c, messages, typing, settings, shake, wink, dockCall, mgr, onToggleCallFull, game, gameHandlers = {}, onStartGame, onSend, onWizz, onWink, onGif, onFile, onTyping, onCall, onBack, onBlock, onRemove, onReport, onClose }) {
  const [draft, setDraft] = useState('');
  const [menu, setMenu] = useState(null);
  const [tab, setTab] = useState('emo');
  const [more, setMore] = useState(false);
  const [gmenu, setGmenu] = useState(false);
  const [st, setSt] = useState(() => load('cvn_style', DEFAULT_STYLE));
  const [bg, setBg] = useState(() => load('cvn_bg_' + c.id, 'blanc'));
  const [customBg, setCustomBg] = useState(() => load('cvn_bgimg_' + c.id, null));
  const scroller = useRef(); const input = useRef(); const fileIn = useRef(); const bgIn = useRef();
  const winRef = useRef();

  useEffect(() => { setBg(load('cvn_bg_' + c.id, 'blanc')); setCustomBg(load('cvn_bgimg_' + c.id, null)); setDraft(''); setMenu(null); setMore(false); }, [c.id]);
  useLayoutEffect(() => { const s = scroller.current; if (s) s.scrollTop = s.scrollHeight; }, [messages.length, c.id]);
  useEffect(() => {
    if (!shake || Date.now() - shake > 1500) return;
    const el = winRef.current; if (!el) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    const t = setTimeout(() => el.classList.remove('shake'), 800);
    return () => clearTimeout(t);
  }, [shake]);

  const setStyle = (p) => { const n = { ...st, ...p }; setSt(n); store('cvn_style', n); };
  const pickBg = (id) => { setBg(id); store('cvn_bg_' + c.id, id); setMenu(null); };
  const toggle = (name) => setMenu(menu === name ? null : name);
  const send = () => {
    const t = draft.trim(); if (!t) return;
    onSend(t, st); setDraft(''); setMenu(null); input.current?.focus();
  };
  const addSmiley = (code) => { setDraft((d) => (d && !/\s$/.test(d) ? d + ' ' : d) + code + ' '); input.current?.focus(); };
  const importBg = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const img = new Image(); const r = new FileReader();
    r.onload = () => { img.src = r.result; };
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/jpeg', 0.8);
      setCustomBg(url); store('cvn_bgimg_' + c.id, url); pickBg('perso');
    };
    r.readAsDataURL(f); e.target.value = '';
  };
  const dark = isDark();
  const bgOf = (b) => (dark ? b.dark : b.css);
  const bgCss = bg === 'perso' && customBg ? `center / cover no-repeat url("${customBg}")` : bgOf(BGS.find((b) => b.id === bg) || BGS[0]);

  // Regroupe les messages consécutifs d'une même personne
  let prev = null;
  const items = messages.map((m) => {
    const mine = m.sender === me.id;
    const who = mine ? me : c;
    const head = !(prev && prev.sender === m.sender && prev.kind !== 'wizz' && prev.kind !== 'wink' && m.kind === prev.kind && Date.parse(m.created_at) - Date.parse(prev.created_at) < 300000);
    prev = m;
    if (m.kind === 'wizz') return html`<div class="sys wizz" key=${m.id}><${EarsSmiley} size=${22} />${mine ? 'Vous avez envoyé un Wizz !' : html`<${Pseudo} p=${c} /> vous a envoyé un Wizz !`}<time>${fmtTime(m.created_at)}</time></div>`;
    if (m.kind === 'wink') {
      const w = WINKS.find((x) => x.id === m.body) || WINKS[0];
      return html`<div class="sys" key=${m.id}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d=${w.d} fill=${w.color}/></svg>${mine ? `Vous avez envoyé le clin d'œil « ${w.name} »` : html`<${Pseudo} p=${c} /> vous envoie le clin d'œil « ${w.name} »`}<time>${fmtTime(m.created_at)}</time></div>`;
    }
    return html`<div class=${'msg-item' + (mine ? ' mine' : '')} key=${m.id}>
      ${head ? html`<div class="who"><${Pseudo} p=${who} fallback=${mine ? '#1d6fd6' : '#c0267a'} /> <span>${m.kind === 'gif' ? 'envoie un GIF' : m.kind === 'file' ? 'envoie un fichier' : 'dit'} :</span><time>${fmtTime(m.created_at)}</time></div>` : null}
      ${m.kind === 'text' ? html`<${Body} m=${m} />` : null}
      ${m.kind === 'gif' ? (() => { const g = GIFS.find((x) => x.id === m.body) || GIFS[0]; return html`<div class="gif" style=${{ background: g.bg }}><b>${g.label}</b><span>GIF</span></div>`; })() : null}
      ${m.kind === 'file' ? html`<${FileMsg} api=${api} meta=${m.meta} />` : null}
    </div>`;
  });

  const w = wink ? WINKS.find((x) => x.id === wink.id) : null;

  return html`<div class="chat-wrap" ref=${winRef}>
  <${Win} cls="chat-win" onClose=${onClose} title=${html`<${Pseudo} p=${c} /> — Conversation`}>
    <div class="chat-head">
      <button class="icon-btn back" aria-label="Retour aux contacts" onClick=${onBack}><${Icon} name="back" size=${24} /></button>
      <span class="chat-av"><${Avatar} p=${c} size=${44} /><${Dot} p=${c} /></span>
      <div class="chat-id">
        <${Pseudo} p=${c} cls="big" />
        <span class="psm">${typing ? html`<i>est en train d'écrire…</i>` : statusLabel(c) + (c.music ? ' · ♪ ' + c.music : c.psm ? ' · ' + c.psm : '')}</span>
      </div>
      <button class="tool" onClick=${() => onCall(true)} title="Appel webcam"><${Icon} name="video" size=${22} /><span>Webcam</span></button>
      <button class="tool" onClick=${() => onCall(false)} title="Appel audio"><${Icon} name="phone" size=${22} /><span>Appel</span></button>
      <div class="me-menu">
        <button class="tool" onClick=${() => setGmenu(!gmenu)} title="Jouer avec ton ami" aria-expanded=${gmenu}><${Icon} name="game" size=${22} /><span>Jeux</span></button>
        ${gmenu ? html`<div onClick=${() => setGmenu(false)}><${GameMenu} onPick=${(k) => onStartGame?.(k)} /></div>` : null}
      </div>
      <div class="me-menu">
        <button class="icon-btn" aria-label="Plus d'options" aria-expanded=${more} onClick=${() => setMore(!more)}><${Icon} name="more" size=${22} width=${3} /></button>
        ${more ? html`<div class="menu right" onClick=${() => setMore(false)}>
          <button onClick=${onReport}>Signaler un abus</button>
          <button onClick=${onRemove}>Retirer de mes amis</button>
          <button class="danger" onClick=${onBlock}>Bloquer</button>
        </div>` : null}
      </div>
    </div>
    <div class=${'chat-main' + (dockCall ? ' calling' : '') + (game ? ' gaming' : '')}>
      ${dockCall ? html`<${CallDock} call=${dockCall} me=${me} peer=${c} mgr=${mgr} onToggleFull=${onToggleCallFull} />` : null}
      ${game ? html`<${GamePane} key=${game.gid} game=${game} me=${me} peer=${c} ...${gameHandlers} />` : null}

      <div class="chat-col">
        <div class="history" ref=${scroller} style=${{ background: bgCss }} aria-live="polite">
          ${messages.length ? items : html`<div class="hello">Dis bonjour à <${Pseudo} p=${c} /> ! Envoie un message, un smiley… ou un Wizz.</div>`}
        </div>
        ${w ? html`<div class="wink-layer" key=${wink.key} aria-hidden="true">
          <svg class="wink-pop" viewBox="0 0 24 24"><path d=${w.d} fill=${w.color} stroke="#fff" stroke-width=".8" stroke-linejoin="round"/></svg>
          ${[6, 18, 30, 42, 54, 66, 78, 88].map((l, i) => html`<svg class="wink-float" viewBox="0 0 24 24" style=${{ left: l + '%', width: 28 + (i % 3) * 14 + 'px', height: 28 + (i % 3) * 14 + 'px', animationDelay: i * 0.12 + 's' }}><path d=${w.d} fill=${w.color} opacity=".85"/></svg>`)}
        </div>` : null}
        <div class="compose">
          <div class="fmt-bar">
            <button class=${'fmt' + (menu === 'font' ? ' on' : '')} onClick=${() => toggle('font')} aria-label="Police" title="Police"><b class="fmt-a">A</b><span class="lbl">Police</span></button>
            <button class=${'fmt' + (menu === 'smileys' ? ' on' : '')} onClick=${() => toggle('smileys')} title="Émoticônes et GIF"><${Smiley} s=${SMILEYS[0]} size=${17} /><span class="lbl">Smileys</span></button>
            <button class=${'fmt' + (menu === 'winks' ? ' on' : '')} onClick=${() => toggle('winks')} title="Clins d'œil animés"><${Smiley} s=${SMILEYS[2]} size=${17} /><span class="lbl">Clin d'œil</span></button>
            <button class=${'fmt' + (menu === 'bg' ? ' on' : '')} onClick=${() => toggle('bg')} title="Fond de la conversation"><${Icon} name="image" size=${17} color="#0e5fa8" /><span class="lbl">Fonds</span></button>
            <button class="fmt" onClick=${() => fileIn.current?.click()} aria-label="Envoyer un fichier" title="Envoyer un fichier ou une photo"><${Icon} name="clip" size=${17} color="#0e5fa8" /><span class="lbl">Fichier</span></button>
            <button class="fmt wizz" onClick=${() => { setMenu(null); onWizz(); }} title="Envoyer un Wizz"><${BoltIcon} size=${17} /><span class="lbl">WIZZ</span></button>
            <input ref=${fileIn} type="file" hidden onChange=${(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
          </div>
          <div class="input-row">
            <label class="sr" for="draft">Ton message</label>
            <textarea id="draft" ref=${input} value=${draft} placeholder="Écris ton message…" rows="2" maxlength="4000" style=${styleOf(st)}
              onInput=${(e) => { setDraft(e.target.value); onTyping(); }}
              onKeyDown=${(e) => { if (e.key === 'Enter' && !e.shiftKey && settings.enterSends) { e.preventDefault(); send(); } }}></textarea>
            <button class="btn-send" onClick=${send} aria-label="Envoyer"><span class="lbl">Envoyer</span><span class="ico"><${Icon} name="send" size=${20} color="#fff" width=${2.4} /></span></button>
          </div>

          ${menu === 'font' ? html`<div class="pop">
            <div class="pop-title">Police</div>
            <div class="grid2">${FONTS.map((f, i) => html`<button class=${'cell' + (st.font === i ? ' sel' : '')} style=${{ fontFamily: f.css }} onClick=${() => setStyle({ font: i })}>${f.name}</button>`)}</div>
            <div class="pop-title">Couleur</div>
            <div class="swatches">${COLORS.map((x) => html`<button class=${'sw' + (st.color === x.hex ? ' sel' : '')} style=${{ background: ink(x.hex) }} aria-label=${x.label} onClick=${() => setStyle({ color: x.hex })}></button>`)}</div>
            <div class="row-gap">
              <button class=${'cell sq' + (st.bold ? ' sel' : '')} style="font-weight:800" onClick=${() => setStyle({ bold: !st.bold })} aria-label="Gras">G</button>
              <button class=${'cell sq' + (st.italic ? ' sel' : '')} style="font-style:italic" onClick=${() => setStyle({ italic: !st.italic })} aria-label="Italique">I</button>
              <div class="preview" style=${styleOf(st)}>Aperçu de mon texte</div>
            </div>
          </div>` : null}

          ${menu === 'smileys' ? html`<div class="pop">
            <div class="pop-tabs">
              <button class=${tab === 'emo' ? 'on' : ''} onClick=${() => setTab('emo')}>Émoticônes</button>
              <button class=${tab === 'gif' ? 'on' : ''} onClick=${() => setTab('gif')}>GIF</button>
            </div>
            ${tab === 'emo' ? html`<div class="grid6">${SMILEYS.map((s) => html`<button class="cell smi" title=${s.title} onClick=${() => addSmiley(s.code)}><${Smiley} s=${s} size=${28} /><span>${s.code}</span></button>`)}</div>`
              : html`<div class="grid3">${GIFS.map((g) => html`<button class="gif-btn" style=${{ background: g.bg }} onClick=${() => { setMenu(null); onGif(g.id); }}>${g.label}</button>`)}</div>`}
          </div>` : null}

          ${menu === 'winks' ? html`<div class="pop">
            <div class="pop-title">Clins d'œil animés : ils s'affichent en grand chez ton ami</div>
            <div class="grid3">${WINKS.map((x) => html`<button class="cell wink" onClick=${() => { setMenu(null); onWink(x.id); }}><svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true"><path d=${x.d} fill=${x.color} stroke="rgba(0,0,0,.2)" stroke-width=".6"/></svg>${x.name}</button>`)}</div>
          </div>` : null}

          ${menu === 'bg' ? html`<div class="pop">
            <div class="pop-title">Fond de la conversation (visible par toi)</div>
            <div class="grid3">
              ${BGS.map((b) => html`<button class=${'bg-btn' + (bg === b.id ? ' sel' : '')} onClick=${() => pickBg(b.id)}><span style=${{ background: bgOf(b) }}></span>${b.name}</button>`)}
              ${customBg ? html`<button class=${'bg-btn' + (bg === 'perso' ? ' sel' : '')} onClick=${() => pickBg('perso')}><span style=${{ background: `center / cover url("${customBg}")` }}></span>Mon image</button>` : null}
            </div>
            <button class="btn dashed" onClick=${() => bgIn.current?.click()}>+ Importer ma propre image</button>
            <input ref=${bgIn} type="file" accept="image/*" hidden onChange=${importBg} />
          </div>` : null}
        </div>
      </div>
      <aside class=${'side-avs' + (dockCall || game ? ' in-call' : '')}>
        <div class="frame pink"><${Avatar} p=${c} size=${132} ring=${false} /></div>
        <div class="frame"><${Avatar} p=${me} size=${132} ring=${false} /></div>
      </aside>
    </div>
  <//>
  </div>`;
}
