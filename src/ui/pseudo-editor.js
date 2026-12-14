import { useState, useRef } from 'preact/hooks';
import { html, fxStyle } from './common.js';
import { ink, FONTS, fontCss } from '../data.js';
import { graphemes, codePoints, MAX_PSEUDO, FANCY, applyFont, SYMBOLS, BIG_PALETTE, gradient, RAINBOW, isHex, realign } from '../pseudo-tools.js';

const DEFAULT_COLOR = '#1d6fd6';

// Éditeur de pseudo complet, comme sur MSN : texte libre, symboles, polices, couleurs, dégradés, styles
export function PseudoEditor({ value, onChange }) {
  const { text, colors, fx } = value;
  const pfont = value.font || 0;
  const ff = { fontFamily: fontCss(pfont) };
  const letters = graphemes(text);
  const [sel, setSel] = useState([]); // indices des lettres sélectionnées ; vide = tout le pseudo
  const [tab, setTab] = useState('couleurs');
  const [symCat, setSymCat] = useState(0);
  const [custom, setCustom] = useState('#ff3399');
  const [hex, setHex] = useState('#ff3399');
  const [gA, setGA] = useState('#1d6fd6');
  const [gB, setGB] = useState('#10b981');
  const [gC, setGC] = useState('');
  const input = useRef();
  const caret = useRef(null);

  const targets = () => (sel.length ? [...sel].sort((a, b) => a - b) : letters.map((_, i) => i));
  const set = (patch) => onChange({ ...value, text, colors, fx, ...patch });

  const setText = (t) => {
    let g = graphemes(t);
    while (codePoints(g.join('')) > MAX_PSEUDO) g = g.slice(0, -1);
    const nt = g.join('');
    const nc = realign(letters, g, colors.slice(0, letters.length), (prev) => prev || DEFAULT_COLOR);
    const nf = realign(letters, g, fx.slice(0, letters.length), (prev) => prev || '');
    setSel((s) => s.filter((i) => i < g.length));
    onChange({ ...value, text: nt, colors: nc, fx: nf });
  };

  const insert = (sym) => {
    const el = input.current;
    const pos = caret.current ?? (el ? el.selectionStart : text.length) ?? text.length;
    const t = text.slice(0, pos) + sym + text.slice(pos);
    caret.current = pos + sym.length;
    setText(t);
    setTimeout(() => { if (el) { el.focus(); el.setSelectionRange(caret.current, caret.current); } }, 0);
  };

  const paint = (fnOrColor) => {
    const idx = targets(); const nc = letters.map((_, i) => colors[i] || DEFAULT_COLOR);
    idx.forEach((i, k) => { nc[i] = typeof fnOrColor === 'function' ? fnOrColor(k, idx.length) : fnOrColor; });
    set({ colors: nc });
  };
  const applyGradient = () => {
    const stops = [gA, gB, gC].filter(isHex);
    const g = gradient(stops.length >= 2 ? stops : [gA, gB], targets().length);
    paint((k) => g[k]);
  };
  const toggleFx = (flag) => {
    const idx = targets();
    const allOn = idx.every((i) => (fx[i] || '').includes(flag));
    const nf = letters.map((_, i) => fx[i] || '');
    idx.forEach((i) => { nf[i] = allOn ? nf[i].replace(flag, '') : nf[i].includes(flag) ? nf[i] : nf[i] + flag; });
    set({ fx: nf });
  };
  const font = (id) => {
    const idx = new Set(targets());
    const g = letters.map((ch, i) => (idx.has(i) ? applyFont(ch, id) : ch));
    // la police ne change pas le nombre de lettres : couleurs et styles restent en place
    onChange({ text: g.join(''), colors, fx });
  };
  const toggleSel = (i) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  const fxOn = (flag) => { const idx = targets(); return idx.length > 0 && idx.every((i) => (fx[i] || '').includes(flag)); };

  const preview = { pseudo: text, pseudo_colors: colors, pseudo_fx: fx };
  const count = codePoints(text);

  return html`<div class="pseudo-ed">
    <div class="pe-previews">
      <div class="pe-prev light"><span class="pseudo big" style=${ff}>${letters.map((ch, i) => html`<span style=${fxStyle(fx[i], colors[i] || DEFAULT_COLOR)}>${ch}</span>`)}</span></div>
      <div class="pe-prev dark"><span class="pseudo big" style=${ff}>${letters.map((ch, i) => html`<span style=${fxStyle(fx[i], (colors[i] || DEFAULT_COLOR).toLowerCase() === '#13283a' ? '#e6eef5' : colors[i] || DEFAULT_COLOR)}>${ch}</span>`)}</span></div>
    </div>

    <label class="field"><span>Mon pseudo <small>(${count}/${MAX_PSEUDO} : lettres, chiffres, symboles, émojis, tout est permis)</small></span>
      <input ref=${input} value=${text} maxlength="400" autocomplete="off" spellcheck="false"
        onInput=${(e) => { caret.current = e.target.selectionStart; setText(e.target.value); }}
        onClick=${(e) => { caret.current = e.target.selectionStart; }} onKeyUp=${(e) => { caret.current = e.target.selectionStart; }} /></label>

    <div class="pe-tabs" role="tablist">
      ${[['couleurs', 'Couleurs'], ['degrade', 'Dégradés'], ['styles', 'Styles'], ['ecriture', 'Écriture'], ['polices', 'Lettres'], ['symboles', 'Symboles']].map(([k, n]) => html`<button role="tab" aria-selected=${tab === k} class=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${n}</button>`)}
    </div>

    <div class="pe-letters-head">
      <span class="small">${sel.length ? `${sel.length} lettre(s) sélectionnée(s)` : 'Touche des lettres pour ne modifier qu’elles (sinon : tout le pseudo)'}</span>
      <span><button class="chip" onClick=${() => setSel(letters.map((_, i) => i))}>Tout</button> <button class="chip" onClick=${() => setSel([])}>Aucune</button></span>
    </div>
    <div class="letters">${letters.map((ch, i) => html`<button class=${'letter' + (sel.includes(i) ? ' sel' : '')} style=${fxStyle(fx[i], ink(colors[i] || DEFAULT_COLOR))} onClick=${() => toggleSel(i)} aria-pressed=${sel.includes(i)} aria-label=${'Lettre ' + ch}>${ch === ' ' ? '␣' : ch}</button>`)}</div>

    ${tab === 'couleurs' ? html`<div class="pe-panel">
      <div class="pe-palette">${BIG_PALETTE.map((c) => html`<button class="sw" style=${{ background: c }} aria-label=${'Couleur ' + c} onClick=${() => paint(c)}></button>`)}</div>
      <div class="pe-row">
        <label class="pe-picker" title="Choisir n'importe quelle couleur"><input type="color" value=${custom} onInput=${(e) => { setCustom(e.target.value); setHex(e.target.value); }} /><span>Toutes les couleurs</span></label>
        <input class="pe-hex" value=${hex} maxlength="7" aria-label="Code couleur" onInput=${(e) => { setHex(e.target.value); if (isHex(e.target.value)) setCustom(e.target.value); }} />
        <button class="btn-green sm" onClick=${() => paint(isHex(hex) ? hex : custom)}>Appliquer</button>
      </div>
      <div class="pe-row wrap">
        <button class="chip rainbow" onClick=${() => paint((k) => RAINBOW[k % RAINBOW.length])}>Arc-en-ciel</button>
        <button class="chip" onClick=${() => paint(() => BIG_PALETTE[7 + Math.floor(Math.random() * (BIG_PALETTE.length - 7))])}>Aléatoire</button>
        <button class="chip" onClick=${() => paint((k) => (k % 2 ? gB : gA))}>Alterné</button>
      </div>
    </div>` : null}

    ${tab === 'degrade' ? html`<div class="pe-panel">
      <p class="small">Choisis 2 ou 3 couleurs : elles se fondent d'une lettre à l'autre.</p>
      <div class="pe-row wrap">
        <label class="pe-picker"><input type="color" value=${gA} onInput=${(e) => setGA(e.target.value)} /><span>Début</span></label>
        ${gC ? html`<label class="pe-picker"><input type="color" value=${gC} onInput=${(e) => setGC(e.target.value)} /><span>Milieu</span></label>` : html`<button class="chip" onClick=${() => setGC('#f59e0b')}>+ Couleur du milieu</button>`}
        <label class="pe-picker"><input type="color" value=${gB} onInput=${(e) => setGB(e.target.value)} /><span>Fin</span></label>
        ${gC ? html`<button class="chip" onClick=${() => setGC('')}>Retirer le milieu</button>` : null}
      </div>
      <div class="pe-gradbar" style=${{ background: `linear-gradient(90deg, ${[gA, gC, gB].filter(isHex).join(',')})` }}></div>
      <div class="pe-row wrap">
        <button class="btn-green sm" onClick=${applyGradient}>Appliquer le dégradé</button>
        ${[['#1d6fd6', '#10b981', ''], ['#f43f5e', '#f59e0b', ''], ['#7c3aed', '#ec4899', ''], ['#0ea5e9', '#7c3aed', '#ec4899'], ['#22c55e', '#facc15', '#ef4444'], ['#000000', '#6b7280', '']].map(([a, b, c]) => html`<button class="pe-preset" style=${{ background: `linear-gradient(90deg, ${[a, c, b].filter(Boolean).join(',')})` }} aria-label="Dégradé prêt à l'emploi" onClick=${() => { setGA(a); setGB(b); setGC(c); }}></button>`)}
      </div>
    </div>` : null}

    ${tab === 'styles' ? html`<div class="pe-panel">
      <div class="pe-row wrap">
        <button class=${'cell sq' + (fxOn('b') ? ' sel' : '')} style="font-weight:800" onClick=${() => toggleFx('b')} aria-label="Gras">G</button>
        <button class=${'cell sq' + (fxOn('i') ? ' sel' : '')} style="font-style:italic" onClick=${() => toggleFx('i')} aria-label="Italique">I</button>
        <button class=${'cell sq' + (fxOn('u') ? ' sel' : '')} style="text-decoration:underline" onClick=${() => toggleFx('u')} aria-label="Souligné">S</button>
        <button class=${'cell sq' + (fxOn('s') ? ' sel' : '')} style="text-decoration:line-through" onClick=${() => toggleFx('s')} aria-label="Barré">B</button>
        <button class="chip" onClick=${() => set({ fx: letters.map(() => '') })}>Enlever tous les styles</button>
      </div>
      <p class="small">G = gras · I = italique · S = souligné · B = barré. Ils s'appliquent aux lettres sélectionnées.</p>
    </div>` : null}

    ${tab === 'ecriture' ? html`<div class="pe-panel">
      <div class="pe-fonts">${FONTS.map((f, i) => html`<button class=${'cell' + (pfont === i ? ' sel' : '')} style=${{ fontFamily: f.css, fontSize: f.small ? '11px' : '16px' }} onClick=${() => set({ font: i })}>${f.name}</button>`)}</div>
      <p class="small">La police d'écriture s'applique à tout ton pseudo, chez tous tes amis.</p>
    </div>` : null}

    ${tab === 'polices' ? html`<div class="pe-panel">
      <div class="pe-fonts">${FANCY.map((f) => html`<button class="cell" onClick=${() => font(f.id)}>${graphemes(f.name).map((ch) => applyFont(ch, f.id)).join('')}</button>`)}</div>
      <p class="small">Les polices transforment les lettres A-Z et les chiffres. « Normal » remet les lettres d'origine.</p>
    </div>` : null}

    ${tab === 'symboles' ? html`<div class="pe-panel">
      <div class="pe-symcats">${SYMBOLS.map((c, i) => html`<button class=${'chip' + (symCat === i ? ' on' : '')} onClick=${() => setSymCat(i)}>${c.name}</button>`)}</div>
      <div class="pe-syms">${SYMBOLS[symCat].items.map((s) => html`<button class="cell" onClick=${() => insert(s)}>${s}</button>`)}</div>
      <p class="small">Le symbole s'ajoute là où se trouve le curseur dans le pseudo.</p>
    </div>` : null}
  </div>`;
}
