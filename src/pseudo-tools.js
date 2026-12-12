// Outils du pseudo : découpage en lettres, polices fantaisie, couleurs, dégradés

// Découpe en « lettres » visibles (gère les émojis et accents composés)
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('fr', { granularity: 'grapheme' }) : null;
export function graphemes(text) {
  if (!text) return [];
  return seg ? Array.from(seg.segment(text), (s) => s.segment) : Array.from(text);
}
export const codePoints = (text) => Array.from(text || '').length;
export const MAX_PSEUDO = 100;

// ---------- Polices fantaisie (Unicode) ----------
const UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', LO = 'abcdefghijklmnopqrstuvwxyz', DG = '0123456789';
function mathFont(upStart, loStart, dgStart, exceptions = {}) {
  const m = {};
  for (let i = 0; i < 26; i++) {
    m[UP[i]] = exceptions[UP[i]] || String.fromCodePoint(upStart + i);
    m[LO[i]] = exceptions[LO[i]] || String.fromCodePoint(loStart + i);
  }
  if (dgStart) for (let i = 0; i < 10; i++) m[DG[i]] = String.fromCodePoint(dgStart + i);
  return m;
}
function listFont(up, lo, dg) {
  const m = {}; const U = Array.from(up), L = Array.from(lo), D = dg ? Array.from(dg) : [];
  for (let i = 0; i < 26; i++) { m[UP[i]] = U[i]; m[LO[i]] = L[i]; }
  D.forEach((d, i) => { m[DG[i]] = d; });
  return m;
}
export const FANCY = [
  { id: 'normal', name: 'Normal', map: null },
  { id: 'gras', name: 'Gras', map: mathFont(0x1D400, 0x1D41A, 0x1D7CE) },
  { id: 'italique', name: 'Italique', map: mathFont(0x1D434, 0x1D44E, 0, { h: 'ℎ' }) },
  { id: 'grasital', name: 'Gras italique', map: mathFont(0x1D468, 0x1D482, 0) },
  { id: 'script', name: 'Manuscrite', map: mathFont(0x1D4D0, 0x1D4EA, 0) },
  { id: 'gothique', name: 'Gothique', map: mathFont(0x1D56C, 0x1D586, 0) },
  { id: 'contour', name: 'Contour', map: mathFont(0x1D538, 0x1D552, 0x1D7D8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }) },
  { id: 'bulles', name: 'Bulles', map: listFont('ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ', 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ', '⓪①②③④⑤⑥⑦⑧⑨') },
  { id: 'carres', name: 'Carrés', map: listFont('🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉', '🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉') },
  { id: 'large', name: 'Large', map: mathFont(0xFF21, 0xFF41, 0xFF10) },
  { id: 'petitescaps', name: 'Petites majuscules', map: listFont('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ', 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ') },
  { id: 'machine', name: 'Machine à écrire', map: mathFont(0x1D670, 0x1D68A, 0x1D7F6) }
];
// Table inverse : n'importe quelle lettre fantaisie → lettre normale
const BACK = {};
for (const f of FANCY) if (f.map) for (const [k, v] of Object.entries(f.map)) if (!(v in BACK)) BACK[v] = k;
export function toPlain(ch) { return BACK[ch] || ch; }
export function applyFont(ch, fontId) {
  const plain = toPlain(ch);
  const f = FANCY.find((x) => x.id === fontId);
  return f && f.map ? f.map[plain] || plain : plain;
}

// ---------- Symboles à insérer ----------
export const SYMBOLS = [
  { name: 'Étoiles', items: ['★', '☆', '✦', '✧', '✩', '✪', '✫', '✬', '✭', '✮', '✯', '✰', '⋆', '⭐', '🌟', '✨', '💫', '☄'] },
  { name: 'Cœurs', items: ['♥', '♡', '❤', '❥', '❣', 'ღ', '💕', '💖', '💗', '💘', '💙', '💚', '💛', '💜', '🖤', '🤍', '💔', '❦'] },
  { name: 'Fleurs', items: ['✿', '❀', '❁', '✾', '✽', '❃', '❋', '⚘', '🌸', '🌺', '🌼', '🌹', '🍀', '☘', '🌴', '🌙', '☼', '☾'] },
  { name: 'Musique', items: ['♪', '♫', '♬', '♩', '🎵', '🎶', '🎧', '🎸', '🎤', '🎹', '🥁', '📻'] },
  { name: 'Déco', items: ['•', '°', '¤', 'º', '·', '˚', '~', '≈', '∞', '†', '‡', '§', '¶', '✝', '☯', '☮', '☠', '⚡', 'ϟ', '♛', '♚', '♔', '♕', '☀', '☁', '☂', '☃', '⚔', '✌', 'ツ', '㋡', '☺', '☻', '✔', '✖', '➳', '➹', '⇝', '♤', '♧', '♢', '♠', '♣', '♦'] },
  { name: 'Cadres', items: ['꧁', '꧂', '『', '』', '【', '】', '「', '」', '《', '》', '〖', '〗', '╰☆', '☆╮', '★彡', '彡★', '-=', '=-', '.•°', '°•.', '~*~', 'xX_', '_Xx', '(¯`·.', '.·´¯)', '»', '«', '⋆｡°', '°｡⋆'] },
  { name: 'Émojis', items: ['😎', '😂', '😍', '😜', '🥰', '😈', '👑', '🔥', '🎮', '⚽', '🏀', '🍕', '🦋', '🐱', '🐶', '🦄', '👽', '💀', '🌈', '💎', '🚀', '🎉', '🍓', '☕'] }
];

// ---------- Couleurs ----------
export const BIG_PALETTE = [
  '#000000', '#13283a', '#374151', '#6b7280', '#9ca3af', '#d1d5db', '#ffffff',
  '#7f1d1d', '#dc2626', '#ef4444', '#f87171', '#fb7185', '#f43f5e', '#be123c',
  '#7c2d12', '#ea580c', '#f97316', '#fb923c', '#f59e0b', '#fbbf24', '#facc15',
  '#3f6212', '#65a30d', '#84cc16', '#22c55e', '#10b981', '#059669', '#047857',
  '#134e4a', '#0d9488', '#14b8a6', '#06b6d4', '#0891b2', '#0ea5e9', '#38bdf8',
  '#1e3a8a', '#1d4ed8', '#1d6fd6', '#3b82f6', '#6366f1', '#4f46e5', '#312e81',
  '#4c1d95', '#7c3aed', '#8b5cf6', '#a855f7', '#c026d3', '#d946ef', '#db2777',
  '#ec4899', '#f472b6', '#c0267a', '#9d174d', '#a16207', '#854d0e', '#5b3a29'
];
const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
function parseHex(h) {
  const v = (h || '#000').replace('#', '');
  const f = v.length === 3 ? v.split('').map((c) => c + c).join('') : v.padEnd(6, '0');
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}
export function mix(a, b, t) {
  const A = parseHex(a), B = parseHex(b);
  return '#' + hex2(A[0] + (B[0] - A[0]) * t) + hex2(A[1] + (B[1] - A[1]) * t) + hex2(A[2] + (B[2] - A[2]) * t);
}
// Dégradé à travers plusieurs couleurs, n étapes
export function gradient(stops, n) {
  if (n <= 1) return [stops[0]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(t));
    out.push(mix(stops[k], stops[k + 1], t - k));
  }
  return out;
}
export const RAINBOW = ['#dc2626', '#ea580c', '#f59e0b', '#65a30d', '#10b981', '#0891b2', '#1d6fd6', '#7c3aed', '#db2777'];
export const isHex = (h) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test((h || '').trim());

// Garde les couleurs/styles des lettres non modifiées quand on retape le pseudo
export function realign(oldG, newG, arr, fill) {
  let p = 0;
  while (p < oldG.length && p < newG.length && oldG[p] === newG[p]) p++;
  let q = 0;
  while (q < oldG.length - p && q < newG.length - p && oldG[oldG.length - 1 - q] === newG[newG.length - 1 - q]) q++;
  const inserted = newG.length - p - q;
  const before = arr.slice(0, p);
  const after = arr.slice(oldG.length - q);
  const filler = typeof fill === 'function' ? fill(before[before.length - 1]) : fill;
  return [...before, ...Array(Math.max(0, inserted)).fill(filler), ...after].slice(0, newG.length);
}
