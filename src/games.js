// Jeux à deux dans une conversation : Morpion, Dames (règles internationales 10×10), Uno.
// La logique est « pure » : chaque coup reçoit l'état et renvoie un nouvel état.
// Le joueur 0 est celui qui invite, le joueur 1 celui qui accepte.

export const GAMES = {
  morpion: { name: 'Morpion', emoji: '❌⭕', desc: 'Aligne 3 symboles' },
  dames: { name: 'Dames', emoji: '⚪⚫', desc: 'Règles internationales 10×10' },
  uno: { name: 'Uno', emoji: '🃏', desc: 'Débarrasse-toi de tes cartes' },
  p4: { name: 'Puissance 4', emoji: '🔴🟡', desc: 'Aligne 4 jetons' },
  navale: { name: 'Bataille navale', emoji: '🚢', desc: 'Coule la flotte adverse' }
};

const rnd = (n) => {
  const a = new Uint32Array(1);
  (globalThis.crypto || window.crypto).getRandomValues(a);
  return a[0] % n;
};
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ===================== Morpion =====================
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const morpion = {
  init(prev) {
    const starter = prev ? 1 - prev.starter : 0;
    return { b: Array(9).fill(null), turn: starter, starter, winner: null, line: null, score: prev?.score || [0, 0, 0] };
  },
  play(s, me, i) {
    if (s.winner !== null || s.turn !== me || s.b[i] !== null) return null;
    const b = s.b.slice(); b[i] = me;
    const line = LINES.find((l) => l.every((k) => b[k] === me)) || null;
    const full = b.every((x) => x !== null);
    const winner = line ? me : full ? 'draw' : null;
    const score = s.score.slice();
    if (winner === 'draw') score[2]++; else if (winner !== null) score[winner]++;
    return { ...s, b, line, winner, score, turn: winner === null ? 1 - me : s.turn };
  },
  resign(s, me) {
    const score = s.score.slice(); score[1 - me]++;
    return { ...s, winner: 1 - me, resigned: me, score };
  }
};

// ===================== Dames (internationales) =====================
// Plateau 10×10, cases foncées seulement. Le joueur 0 (blancs) part du bas et monte.
// Prise obligatoire, prise majoritaire, prises en arrière pour les pions, dames volantes.
export const N = 10;
const idx = (r, c) => r * N + c;
const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function damesBoard() {
  const b = Array(N * N).fill(null);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if ((r + c) % 2 !== 1) continue;
    if (r < 4) b[idx(r, c)] = { p: 1, k: false };
    else if (r > 5) b[idx(r, c)] = { p: 0, k: false };
  }
  return b;
}

// Toutes les prises possibles depuis une case (chemins complets)
function captures(b, from, piece) {
  const out = [];
  const walk = (pos, path, caps) => {
    const r = Math.floor(pos / N), c = pos % N;
    let found = false;
    for (const [dr, dc] of DIRS) {
      if (piece.k) {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc) && (b[idx(rr, cc)] === null || idx(rr, cc) === from)) { rr += dr; cc += dc; }
        if (!inside(rr, cc)) continue;
        const mid = idx(rr, cc);
        const m = b[mid];
        if (!m || m.p === piece.p || caps.includes(mid)) continue;
        rr += dr; cc += dc;
        while (inside(rr, cc) && (b[idx(rr, cc)] === null || idx(rr, cc) === from)) {
          found = true;
          walk(idx(rr, cc), [...path, idx(rr, cc)], [...caps, mid]);
          rr += dr; cc += dc;
        }
      } else {
        const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
        if (!inside(r2, c2)) continue;
        const mid = idx(r1, c1), land = idx(r2, c2);
        const m = b[mid];
        if (!m || m.p === piece.p || caps.includes(mid)) continue;
        if (b[land] !== null && land !== from) continue;
        found = true;
        walk(land, [...path, land], [...caps, mid]);
      }
    }
    if (!found && caps.length) out.push({ from, path, caps });
  };
  walk(from, [], []);
  return out;
}

export function damesMoves(b, player) {
  let caps = [];
  const simple = [];
  b.forEach((pc, i) => {
    if (!pc || pc.p !== player) return;
    caps = caps.concat(captures(b, i, pc));
    const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of DIRS) {
      if (!pc.k) {
        if (dr !== (player === 0 ? -1 : 1)) continue;
        if (inside(r + dr, c + dc) && b[idx(r + dr, c + dc)] === null) simple.push({ from: i, path: [idx(r + dr, c + dc)], caps: [] });
      } else {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc) && b[idx(rr, cc)] === null) { simple.push({ from: i, path: [idx(rr, cc)], caps: [] }); rr += dr; cc += dc; }
      }
    }
  });
  if (caps.length) {
    const max = Math.max(...caps.map((m) => m.caps.length));
    return caps.filter((m) => m.caps.length === max);
  }
  return simple;
}

export const dames = {
  init(prev) {
    return { b: damesBoard(), turn: 0, winner: null, last: null, score: prev?.score || [0, 0, 0] };
  },
  play(s, me, move) {
    if (s.winner !== null || s.turn !== me) return null;
    const legal = damesMoves(s.b, me).find((m) => m.from === move.from && m.path.join() === move.path.join());
    if (!legal) return null;
    const b = s.b.slice();
    const pc = { ...b[legal.from] };
    b[legal.from] = null;
    legal.caps.forEach((k) => { b[k] = null; });
    const to = legal.path[legal.path.length - 1];
    const row = Math.floor(to / N);
    if (!pc.k && ((me === 0 && row === 0) || (me === 1 && row === N - 1))) pc.k = true;
    b[to] = pc;
    const opp = 1 - me;
    const winner = damesMoves(b, opp).length ? null : me;
    const score = s.score.slice();
    if (winner !== null) score[winner]++;
    return { ...s, b, turn: winner === null ? opp : me, winner, last: { from: legal.from, path: legal.path, caps: legal.caps }, score };
  },
  resign(s, me) {
    const score = s.score.slice(); score[1 - me]++;
    return { ...s, winner: 1 - me, resigned: me, score };
  }
};

// ===================== Uno (2 joueurs) =====================
// Cartes : couleur (r, j, v, b) + valeur (0-9, S = passe, R = inversion, D = +2) ; W = joker, W4 = +4
export const UNO_COLORS = { r: '#e53935', j: '#fbc02d', v: '#43a047', b: '#1e88e5' };
export const UNO_NAMES = { r: 'Rouge', j: 'Jaune', v: 'Vert', b: 'Bleu' };
function unoDeck() {
  const d = [];
  for (const c of 'rjvb') {
    d.push(c + '0');
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'S', 'R', 'D']) d.push(c + v, c + v);
  }
  for (let i = 0; i < 4; i++) d.push('W', 'W4');
  return shuffle(d);
}
export const isWild = (card) => card[0] === 'W';
const val = (card) => (isWild(card) ? card : card.slice(1));
export const unoPlayable = (s, card) => isWild(card) || card[0] === s.color || val(card) === val(s.discard[s.discard.length - 1]);

function draw(s, who, n) {
  let deck = s.deck.slice(); let discard = s.discard.slice();
  const hands = s.hands.map((h) => h.slice());
  for (let i = 0; i < n; i++) {
    if (!deck.length) {
      const top = discard.pop();
      deck = shuffle(discard); discard = [top];
      if (!deck.length) break;
    }
    hands[who].push(deck.pop());
  }
  return { ...s, deck, discard, hands };
}

export const uno = {
  init(prev) {
    const starter = prev ? 1 - prev.starter : 0;
    let deck = unoDeck();
    const hands = [deck.splice(0, 7), deck.splice(0, 7)];
    // La première carte retournée est toujours un chiffre
    let k = deck.findIndex((c) => /^[rjvb][0-9]$/.test(c));
    const first = deck.splice(k, 1)[0];
    return { deck, discard: [first], hands, color: first[0], turn: starter, starter, drew: false, uno: [false, false], winner: null, log: 'La partie commence !', score: prev?.score || [0, 0] };
  },
  sayUno(s, me) {
    if (s.hands[me].length > 2 || s.winner !== null) return null;
    const u = s.uno.slice(); u[me] = true;
    return { ...s, uno: u, log: 'UNO !' };
  },
  play(s, me, i, chosen) {
    if (s.winner !== null || s.turn !== me) return null;
    const card = s.hands[me][i];
    if (!card || !unoPlayable(s, card)) return null;
    if (isWild(card) && !UNO_COLORS[chosen]) return null;
    let n = { ...s, hands: s.hands.map((h) => h.slice()), discard: [...s.discard, card], drew: false };
    n.hands[me].splice(i, 1);
    n.color = isWild(card) ? chosen : card[0];
    const opp = 1 - me;
    const v = val(card);
    let log = '';
    let again = false;
    if (v === 'S' || v === 'R') { again = true; log = v === 'S' ? 'Passe ton tour !' : 'Inversion : rejoue !'; }
    if (v === 'D') { n = draw(n, opp, 2); again = true; log = '+2 : l’adversaire pioche 2 cartes'; }
    if (v === 'W4') { n = draw(n, opp, 4); again = true; log = `+4 : l’adversaire pioche 4 cartes · couleur ${UNO_NAMES[chosen]}`; }
    if (v === 'W') log = `Joker : couleur ${UNO_NAMES[chosen]}`;
    // Oubli de dire UNO avant de poser l'avant-dernière carte : +2 cartes de pénalité
    if (n.hands[me].length === 1 && !s.uno[me]) { n = draw(n, me, 2); log = 'Oubli du UNO ! +2 cartes de pénalité'; }
    n.uno = [false, false];
    if (!n.hands[me].length) {
      const score = s.score.slice(); score[me]++;
      return { ...n, winner: me, score, log: 'UNO terminé !' };
    }
    return { ...n, turn: again ? me : opp, log };
  },
  pick(s, me) {
    if (s.winner !== null || s.turn !== me || s.drew) return null;
    return { ...draw(s, me, 1), drew: true, log: 'Pioche une carte' };
  },
  pass(s, me) {
    if (s.winner !== null || s.turn !== me || !s.drew) return null;
    return { ...s, drew: false, turn: 1 - me, log: 'Passe' };
  },
  resign(s, me) {
    const score = s.score.slice(); score[1 - me]++;
    return { ...s, winner: 1 - me, resigned: me, score };
  }
};

// ===================== Puissance 4 =====================
export const P4W = 7, P4H = 6;
export const p4 = {
  init(prev) {
    const starter = prev ? 1 - prev.starter : 0;
    return { b: Array(P4W * P4H).fill(null), turn: starter, starter, winner: null, line: null, last: null, score: prev?.score || [0, 0, 0] };
  },
  play(s, me, col) {
    if (s.winner !== null || s.turn !== me || col < 0 || col >= P4W) return null;
    let row = -1;
    for (let r = P4H - 1; r >= 0; r--) if (s.b[r * P4W + col] === null) { row = r; break; }
    if (row < 0) return null;
    const b = s.b.slice(); const i = row * P4W + col; b[i] = me;
    let line = null;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = [i];
      for (const sgn of [1, -1]) {
        let r = row + dr * sgn, c = col + dc * sgn;
        while (r >= 0 && r < P4H && c >= 0 && c < P4W && b[r * P4W + c] === me) { cells.push(r * P4W + c); r += dr * sgn; c += dc * sgn; }
      }
      if (cells.length >= 4) { line = cells; break; }
    }
    const full = b.every((x) => x !== null);
    const winner = line ? me : full ? 'draw' : null;
    const score = s.score.slice();
    if (winner === 'draw') score[2]++; else if (winner !== null) score[winner]++;
    return { ...s, b, line, last: i, winner, score, turn: winner === null ? 1 - me : s.turn };
  },
  resign(s, me) { const score = s.score.slice(); score[1 - me]++; return { ...s, winner: 1 - me, resigned: me, score }; }
};

// ===================== Bataille navale =====================
// Grille 10×10 par joueur, flottes placées au hasard : 5, 4, 3, 3 et 2 cases. On tire chacun son tour.
export const SHIPS = [5, 4, 3, 3, 2];
function randomFleet() {
  for (;;) {
    const used = new Set(); const fleet = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const h = rnd(2) === 0;
        const r = rnd(h ? 10 : 11 - len), c = rnd(h ? 11 - len : 10);
        const cells = [...Array(len).keys()].map((k) => (h ? r * 10 + c + k : (r + k) * 10 + c));
        // Les bateaux ne se touchent pas (même en diagonale)
        const near = cells.some((x) => { const rr = Math.floor(x / 10), cc = x % 10; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const r2 = rr + a, c2 = cc + b; if (r2 >= 0 && r2 < 10 && c2 >= 0 && c2 < 10 && used.has(r2 * 10 + c2)) return true; } return false; });
        if (!near) { cells.forEach((x) => used.add(x)); fleet.push(cells); placed = true; }
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return fleet;
  }
}
export const navale = {
  init(prev) {
    const starter = prev ? 1 - prev.starter : 0;
    return { fleets: [randomFleet(), randomFleet()], shots: [[], []], turn: starter, starter, winner: null, last: null, score: prev?.score || [0, 0] };
  },
  sunk(fleet, shots) { return fleet.map((ship) => ship.every((x) => shots.includes(x))); },
  play(s, me, i) {
    if (s.winner !== null || s.turn !== me || i < 0 || i > 99 || s.shots[me].includes(i)) return null;
    const shots = s.shots.map((x) => x.slice()); shots[me].push(i);
    const target = s.fleets[1 - me];
    const ship = target.findIndex((sh) => sh.includes(i));
    const hit = ship >= 0;
    const sunk = hit && target[ship].every((x) => shots[me].includes(x));
    const all = target.every((sh) => sh.every((x) => shots[me].includes(x)));
    const score = s.score.slice();
    if (all) score[me]++;
    return { ...s, shots, last: { by: me, i, hit, sunk }, winner: all ? me : null, score, turn: all ? me : 1 - me };
  },
  resign(s, me) { const score = s.score.slice(); score[1 - me]++; return { ...s, winner: 1 - me, resigned: me, score }; }
};

export const LOGIC = { morpion, dames, uno, p4, navale };
