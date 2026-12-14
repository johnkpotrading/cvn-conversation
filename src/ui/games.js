// Fenêtre de jeu dans la conversation (comme les « Activités » de MSN) : Morpion, Dames, Uno
import { useState } from 'preact/hooks';
import { html, Pseudo, Icon } from './common.js';
import { GAMES, LOGIC, N, damesMoves, unoPlayable, isWild, UNO_COLORS, UNO_NAMES, P4W, P4H } from '../games.js';

// ---------- Morpion ----------
function Morpion({ s, me, onPlay }) {
  const mark = (v) => (v === 0 ? html`<span class="ttt-x">✕</span>` : v === 1 ? html`<span class="ttt-o">◯</span>` : null);
  return html`<div class="ttt">
    ${s.b.map((v, i) => html`<button class=${'ttt-cell' + (s.line?.includes(i) ? ' win' : '')} disabled=${v !== null || s.turn !== me || s.winner !== null}
      aria-label=${'Case ' + (i + 1) + (v === null ? ' libre' : v === me ? ' : toi' : ' : adversaire')} onClick=${() => onPlay(LOGIC.morpion.play(s, me, i))}>${mark(v)}</button>`)}
  </div>`;
}

// ---------- Dames ----------
function Dames({ s, me, onPlay }) {
  const [sel, setSel] = useState(null); // { from, steps: [] }
  const myTurn = s.turn === me && s.winner === null;
  const moves = myTurn ? damesMoves(s.b, me) : [];
  const movable = new Set(moves.map((m) => m.from));
  const cand = sel ? moves.filter((m) => m.from === sel.from && sel.steps.every((x, k) => m.path[k] === x)) : [];
  const next = new Set(cand.map((m) => m.path[sel.steps.length]).filter((x) => x !== undefined));
  const willTake = new Set(sel && sel.steps.length ? cand[0]?.caps.slice(0, sel.steps.length) : []);
  const tap = (i) => {
    if (!myTurn) return;
    if (movable.has(i) && (!sel || !sel.steps.length)) { setSel(sel?.from === i ? null : { from: i, steps: [] }); return; }
    if (sel && next.has(i)) {
      const steps = [...sel.steps, i];
      const done = cand.find((m) => m.path.length === steps.length && m.path.every((x, k) => x === steps[k]));
      if (done) { setSel(null); onPlay(LOGIC.dames.play(s, me, done)); } else setSel({ ...sel, steps });
    }
  };
  const order = [...Array(N * N).keys()];
  if (me === 1) order.reverse();
  const lastSet = new Set(s.last ? [s.last.from, ...s.last.path] : []);
  const mustTake = moves.length && moves[0].caps.length;
  return html`<div class="dames-wrap">
    <div class="dames" role="grid" aria-label="Damier">
      ${order.map((i) => {
        const r = Math.floor(i / N), c = i % N;
        if ((r + c) % 2 !== 1) return html`<div class="dsq light"></div>`;
        const pc = s.b[i];
        const cls = 'dsq dark' + (lastSet.has(i) ? ' last' : '') + (sel?.from === i ? ' sel' : '') + (next.has(i) ? ' target' : '') + (movable.has(i) && !sel ? ' can' : '') + (willTake.has(i) ? ' taken' : '') + (sel?.steps.includes(i) ? ' step' : '');
        return html`<button class=${cls} onClick=${() => tap(i)} aria-label=${pc ? (pc.p === me ? 'Mon ' : 'Adverse ') + (pc.k ? 'dame' : 'pion') : next.has(i) ? 'Aller ici' : 'Case vide'}>
          ${pc ? html`<span class=${'dpc ' + (pc.p === 0 ? 'w' : 'b') + (pc.k ? ' k' : '')}>${pc.k ? '♛' : ''}</span>` : null}
        </button>`;
      })}
    </div>
    ${myTurn && mustTake ? html`<p class="small center">Prise obligatoire${mustTake > 1 ? ` : ${mustTake} pièces à prendre` : ''} !</p>` : null}
    ${sel && sel.steps.length ? html`<p class="small center">Continue la rafle… <button class="link" onClick=${() => setSel(null)}>Recommencer</button></p>` : null}
  </div>`;
}

// ---------- Uno ----------
const SYM = { S: '⊘', R: '⇄', D: '+2' };
export function UnoCard({ card, small, back, onClick, playable, dim }) {
  if (back) return html`<span class=${'uno-card back' + (small ? ' sm' : '')}><span class="uno-oval">UNO</span></span>`;
  const wild = isWild(card);
  const label = wild ? (card === 'W4' ? '+4' : '★') : SYM[card.slice(1)] || card.slice(1);
  const style = wild ? {} : { '--uc': UNO_COLORS[card[0]] };
  const Tag = onClick ? 'button' : 'span';
  return html`<${Tag} class=${'uno-card' + (wild ? ' wild' : '') + (small ? ' sm' : '') + (playable ? ' ok' : '') + (dim ? ' dim' : '')} style=${style} onClick=${onClick}
    aria-label=${wild ? (card === 'W4' ? 'Joker +4' : 'Joker') : UNO_NAMES[card[0]] + ' ' + (SYM[card.slice(1)] ? { S: 'passe', R: 'inversion', D: '+2' }[card.slice(1)] : card.slice(1))}>
    <span class="uno-corner">${label}</span><span class="uno-oval">${label}</span>
  </${Tag}>`;
}

function Uno({ s, me, onPlay }) {
  const [choose, setChoose] = useState(null); // index de la carte joker en attente de couleur
  const myTurn = s.turn === me && s.winner === null;
  const hand = s.hands[me];
  const opp = s.hands[1 - me];
  const top = s.discard[s.discard.length - 1];
  const play = (i) => {
    if (!myTurn) return;
    if (isWild(hand[i])) { setChoose(i); return; }
    onPlay(LOGIC.uno.play(s, me, i));
  };
  return html`<div class="uno">
    <div class="uno-opp">${opp.slice(0, 14).map(() => html`<${UnoCard} back small />`)}${opp.length > 14 ? html`<span class="small">+${opp.length - 14}</span>` : null}<span class="uno-count">${opp.length} carte${opp.length > 1 ? 's' : ''}</span></div>
    <div class="uno-table">
      <button class="uno-pile" disabled=${!myTurn || s.drew} onClick=${() => onPlay(LOGIC.uno.pick(s, me))} aria-label="Piocher une carte"><${UnoCard} back /><span>Piocher</span></button>
      <div class="uno-top"><${UnoCard} card=${top} /><span class="uno-color" style=${{ background: UNO_COLORS[s.color] }}>${UNO_NAMES[s.color]}</span></div>
    </div>
    <p class="uno-log">${s.log}</p>
    <div class="uno-hand">${hand.map((card, i) => html`<${UnoCard} card=${card} playable=${myTurn && unoPlayable(s, card)} dim=${myTurn && !unoPlayable(s, card)} onClick=${myTurn && unoPlayable(s, card) ? () => play(i) : undefined} />`)}</div>
    <div class="uno-btns">
      <button class=${'btn-red uno-say' + (s.uno[me] ? ' on' : '')} disabled=${hand.length > 2 || s.winner !== null} onClick=${() => onPlay(LOGIC.uno.sayUno(s, me))}>UNO !</button>
      ${myTurn && s.drew ? html`<button class="btn" onClick=${() => onPlay(LOGIC.uno.pass(s, me))}>Passer</button>` : null}
    </div>
    ${choose !== null ? html`<div class="uno-choose" role="dialog" aria-label="Choisir une couleur">
      <b>Choisis la couleur</b>
      <div>${Object.entries(UNO_COLORS).map(([k, col]) => html`<button style=${{ background: col }} onClick=${() => { const i = choose; setChoose(null); onPlay(LOGIC.uno.play(s, me, i, k)); }}>${UNO_NAMES[k]}</button>`)}</div>
      <button class="link" onClick=${() => setChoose(null)}>Annuler</button>
    </div>` : null}
  </div>`;
}

// ---------- Puissance 4 ----------
function Puissance4({ s, me, onPlay }) {
  const myTurn = s.turn === me && s.winner === null;
  const colFull = (c) => s.b[c] !== null;
  return html`<div class="p4-wrap">
    <div class="p4" role="grid" aria-label="Grille de Puissance 4">
      ${[...Array(P4W).keys()].map((c) => html`<button class="p4-col" disabled=${!myTurn || colFull(c)} aria-label=${'Jouer dans la colonne ' + (c + 1)} onClick=${() => onPlay(LOGIC.p4.play(s, me, c))}>
        ${[...Array(P4H).keys()].map((r) => { const i = r * P4W + c; const v = s.b[i];
          return html`<span class=${'p4-cell' + (v === 0 ? ' red' : v === 1 ? ' yel' : '') + (s.line?.includes(i) ? ' win' : '') + (s.last === i ? ' drop' : '')} style=${s.last === i ? { '--r': r } : null}></span>`; })}
      </button>`)}
    </div>
    <p class="small center">Tu as les jetons ${me === 0 ? html`<b style="color:#dc2626">rouges</b>` : html`<b style="color:#ca8a04">jaunes</b>`}. Touche une colonne pour lâcher ton jeton.</p>
  </div>`;
}

// ---------- Bataille navale ----------
function NavGrid({ shots, fleet, showShips, onShoot, disabled, label, big }) {
  const sunkCells = new Set();
  fleet.forEach((ship) => { if (ship.every((x) => shots.includes(x))) ship.forEach((x) => sunkCells.add(x)); });
  const shipCells = new Set(fleet.flat());
  return html`<div class=${'nav-grid' + (big ? ' big' : '')} role="grid" aria-label=${label}>
    ${[...Array(100).keys()].map((i) => {
      const shot = shots.includes(i); const isShip = shipCells.has(i);
      const cls = 'nav-cell' + (showShips && isShip ? ' ship' : '') + (shot ? (isShip ? ' hit' : ' miss') : '') + (sunkCells.has(i) ? ' sunk' : '');
      const content = shot ? (isShip ? '✹' : '•') : '';
      return onShoot ? html`<button class=${cls} disabled=${disabled || shot} onClick=${() => onShoot(i)} aria-label=${'Tirer en ' + 'ABCDEFGHIJ'[Math.floor(i / 10)] + ((i % 10) + 1)}>${content}</button>`
        : html`<span class=${cls}>${content}</span>`;
    })}
  </div>`;
}
function Navale({ s, me, onPlay }) {
  const myTurn = s.turn === me && s.winner === null;
  const opp = 1 - me;
  const sunkOpp = LOGIC.navale.sunk(s.fleets[opp], s.shots[me]).filter(Boolean).length;
  const sunkMine = LOGIC.navale.sunk(s.fleets[me], s.shots[opp]).filter(Boolean).length;
  const l = s.last;
  const msg = !l ? 'Tire sur la flotte ennemie !' : l.by === me ? (l.sunk ? 'Touché… coulé ! 💥' : l.hit ? 'Touché ! 🔥' : 'Dans l’eau… 💧') : (l.sunk ? 'Ton ami a coulé un de tes bateaux !' : l.hit ? 'Ton ami t’a touché !' : 'Ton ami a tiré dans l’eau.');
  return html`<div class="navale">
    <p class="uno-log">${msg}</p>
    <div class="nav-title">Flotte ennemie <span class="small">(${sunkOpp}/5 coulés)</span></div>
    <${NavGrid} big shots=${s.shots[me]} fleet=${s.fleets[opp]} showShips=${s.winner !== null} onShoot=${(i) => onPlay(LOGIC.navale.play(s, me, i))} disabled=${!myTurn} label="Flotte ennemie" />
    <div class="nav-title">Ma flotte <span class="small">(${sunkMine}/5 coulés)</span></div>
    <${NavGrid} shots=${s.shots[opp]} fleet=${s.fleets[me]} showShips=${true} label="Ma flotte" />
  </div>`;
}

// ---------- Fenêtre commune ----------
export function GamePane({ game, me, peer, onState, onAccept, onDecline, onClose, onRematch, onResign }) {
  const [min, setMin] = useState(false);
  const info = GAMES[game.type];
  const s = game.s;
  const myIdx = game.me;
  const over = s && s.winner !== null && s.winner !== undefined;
  const scoreTxt = s?.score ? `${s.score[myIdx]} – ${s.score[1 - myIdx]}` + ((game.type === 'morpion' || game.type === 'p4') && s.score[2] ? ` (nuls : ${s.score[2]})` : '') : '';
  let headline = '';
  if (game.status === 'active' && s) {
    if (over) headline = s.winner === 'draw' ? 'Match nul !' : s.resigned !== undefined ? (s.resigned === myIdx ? 'Tu as abandonné.' : 'Ton ami a abandonné : tu gagnes !') : s.winner === myIdx ? 'Tu as gagné ! 🎉' : 'Perdu… revanche ?';
    else headline = s.turn === myIdx ? 'À toi de jouer !' : 'Au tour de ton ami…';
  }
  const play = (ns) => { if (ns) onState(ns); };
  return html`<section class=${'game-pane' + (min ? ' min' : '')} aria-label=${'Jeu : ' + info.name}>
    <header class="game-head">
      <span class="game-emoji" aria-hidden="true">${info.emoji}</span>
      <div class="game-title"><b>${info.name}</b>${headline ? html`<span class=${'game-turn' + (game.status === 'active' && !over && s.turn === myIdx ? ' mine' : '')}>${headline}</span>` : null}</div>
      ${scoreTxt && game.status === 'active' ? html`<span class="game-score" title="Score (toi – ton ami)">${scoreTxt}</span>` : null}
      <button class="icon-btn sm game-min" onClick=${() => setMin(!min)} aria-label=${min ? 'Agrandir le jeu' : 'Réduire le jeu'}>${min ? '▾' : '▴'}</button>
      <button class="icon-btn sm" onClick=${onClose} aria-label="Fermer le jeu"><${Icon} name="close" size=${16} /></button>
    </header>
    ${min ? null : html`<div class="game-body">
      ${game.status === 'inviting' ? html`<div class="game-msg"><p>Invitation envoyée à <${Pseudo} p=${peer} />…</p><p class="small">La partie commence dès qu'il accepte.</p><button class="btn" onClick=${onClose}>Annuler l'invitation</button></div>` : null}
      ${game.status === 'invited' ? html`<div class="game-msg"><p><${Pseudo} p=${peer} /> t'invite à jouer au <b>${info.name}</b> !</p><div class="row-gap center"><button class="btn-green" onClick=${onAccept}>Jouer</button><button class="btn" onClick=${onDecline}>Refuser</button></div></div>` : null}
      ${game.status === 'declined' ? html`<div class="game-msg"><p><${Pseudo} p=${peer} /> a refusé l'invitation.</p><button class="btn" onClick=${onClose}>Fermer</button></div>` : null}
      ${game.status === 'left' ? html`<div class="game-msg"><p><${Pseudo} p=${peer} /> a quitté la partie.</p><button class="btn" onClick=${onClose}>Fermer</button></div>` : null}
      ${game.status === 'active' && s ? html`
        ${game.type === 'morpion' ? html`<${Morpion} s=${s} me=${myIdx} onPlay=${play} />` : null}
        ${game.type === 'dames' ? html`<${Dames} s=${s} me=${myIdx} onPlay=${play} />` : null}
        ${game.type === 'uno' ? html`<${Uno} s=${s} me=${myIdx} onPlay=${play} />` : null}
        ${game.type === 'p4' ? html`<${Puissance4} s=${s} me=${myIdx} onPlay=${play} />` : null}
        ${game.type === 'navale' ? html`<${Navale} s=${s} me=${myIdx} onPlay=${play} />` : null}
        <div class="game-foot">
          ${over ? html`<button class="btn-green sm" onClick=${onRematch}>Rejouer</button>` : html`<button class="btn sm" onClick=${onResign}>Abandonner</button>`}
          ${game.type === 'dames' ? html`<span class="small">Tu as les ${myIdx === 0 ? 'blancs (tu commences)' : 'noirs'}</span>` : null}
          ${game.type === 'morpion' ? html`<span class="small">Tu joues les ${myIdx === 0 ? '✕' : '◯'}</span>` : null}
        </div>` : null}
    </div>`}
  </section>`;
}

export function GameMenu({ onPick }) {
  return html`<div class="menu right game-menu">
    ${Object.entries(GAMES).map(([k, g]) => html`<button onClick=${() => onPick(k)}><span class="gm-emoji">${g.emoji}</span><span><b>${g.name}</b><small>${g.desc}</small></span></button>`)}
  </div>`;
}
