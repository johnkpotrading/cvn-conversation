// Données partagées : smileys, clins d'œil, GIF, polices, couleurs, fonds, statuts
export const FACE = 'M12 2a10 10 0 110 20 10 10 0 010-20z';
export const HEART = 'M12 21s-8.5-5.2-8.5-11.2A4.6 4.6 0 0112 7.1a4.6 4.6 0 018.5 2.7C20.5 15.8 12 21 12 21z';
const SMILE = 'M8 14.5c1 1.5 2.4 2.2 4 2.2s3-.7 4-2.2';
const DOTS = 'M8.5 9.5h.01M15.5 9.5h.01';
const Y = { fill: '#fcd34d', stroke: '#b45309', ink: '#78350f', mfill: 'none' };

export const SMILEYS = [
  { code: ':)', title: 'Sourire', ...Y, base: FACE, eyes: DOTS, mouth: SMILE },
  { code: ':D', title: 'Rire', ...Y, base: FACE, eyes: DOTS, mouth: 'M7.5 13.5h9a4.5 4.5 0 01-9 0z', mfill: '#78350f' },
  { code: ';)', title: 'Clin d’œil', ...Y, base: FACE, eyes: 'M7.3 9.5h2.6M15.5 9.5h.01', mouth: SMILE },
  { code: ':p', title: 'Langue', ...Y, base: FACE, eyes: DOTS, mouth: 'M8 14h8M10.5 14v2.2a1.5 1.5 0 003 0V14', mfill: '#f472b6' },
  { code: ':(', title: 'Triste', ...Y, base: FACE, eyes: DOTS, mouth: 'M8 17c1-1.5 2.4-2.2 4-2.2s3 .7 4 2.2' },
  { code: ':o', title: 'Surpris', ...Y, base: FACE, eyes: DOTS, mouth: 'M12 13.3a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z', mfill: '#78350f' },
  { code: '8)', title: 'Lunettes de soleil', ...Y, base: FACE, eyes: 'M6.5 9.5h4M13.5 9.5h4M10.5 9.5h3', mouth: SMILE },
  { code: ':@', title: 'En colère', fill: '#fca5a5', stroke: '#b91c1c', ink: '#7f1d1d', mfill: 'none', base: FACE, eyes: 'M7.5 8l2.5 1.3M16.5 8L14 9.3M8.8 11h.01M15.2 11h.01', mouth: 'M8.5 17c1-1.2 2.2-1.8 3.5-1.8s2.5.6 3.5 1.8' },
  { code: ':$', title: 'Rougit', fill: '#fdba74', stroke: '#c2410c', ink: '#7c2d12', mfill: 'none', base: FACE, eyes: DOTS + 'M6.5 13h.01M17.5 13h.01', mouth: 'M10 15.2h4' },
  { code: ':*', title: 'Bisou', ...Y, base: FACE, eyes: 'M7.3 9.5h2.6M14.1 9.5h2.6', mouth: 'M12 13.6a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4z', mfill: '#db2777' },
  { code: '|-)', title: 'Fatigué', ...Y, base: FACE, eyes: 'M7.3 10h2.6M14.1 10h2.6', mouth: 'M10 15.5h4' },
  { code: '(L)', title: 'Cœur', fill: '#f43f5e', stroke: '#9f1239', ink: '#9f1239', mfill: 'none', base: HEART, eyes: '', mouth: '' }
];
const ALIASES = { ':P': ':p', ':d': ':D', ':O': ':o', '(l)': '(L)', ':-)': ':)', ':-D': ':D', ';-)': ';)', ':-(': ':(', ':-p': ':p', ':-P': ':p' };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TOKENS = [...Object.keys(ALIASES), ...SMILEYS.map((s) => s.code)].sort((a, b) => b.length - a.length);
const RE = new RegExp(TOKENS.map(esc).join('|'), 'g');

// Découpe un texte en morceaux texte / smiley
export function parseSmileys(text) {
  const out = [];
  let last = 0;
  text.replace(RE, (m, i) => {
    // ne pas transformer "8)" collé à un chiffre ou une lettre (ex. "2018)")
    if (m === '8)' && i > 0 && /[\w]/.test(text[i - 1])) return m;
    if (i > last) out.push({ t: text.slice(last, i) });
    out.push({ s: SMILEYS.find((x) => x.code === (ALIASES[m] || m)) });
    last = i + m.length;
    return m;
  });
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

const STAR = 'M12 2.5l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20l1.4-6.4L2.7 9.2l6.5-.7z';
const BOLT = 'M13.5 2L4.5 13.5h6.5L9.5 22l10-12h-6.6z';
const NOTE = 'M9 18.5a2.5 2.5 0 11-2-2.45V5l11-2v11.5a2.5 2.5 0 11-2-2.45V6.3l-7 1.3z';
const BUBBLE = 'M12 3a9 9 0 110 18 9 9 0 010-18zm-3 4.5a2 2 0 100 4 2 2 0 000-4z';
export const WINKS = [
  { id: 'coeurs', name: 'Cœurs', color: '#f43f5e', d: HEART },
  { id: 'etoiles', name: 'Étoiles', color: '#fbbf24', d: STAR },
  { id: 'tonnerre', name: 'Tonnerre', color: '#38bdf8', d: BOLT },
  { id: 'musique', name: 'Musique', color: '#a78bfa', d: NOTE },
  { id: 'bulles', name: 'Bulles', color: '#34d399', d: BUBBLE },
  { id: 'rire', name: 'Mort de rire', color: '#fcd34d', d: FACE },
  // Nouveaux clins d'œil (émojis) : « rain » = ça tombe du ciel, sinon ça monte
  { id: 'anniv', name: 'Joyeux anniversaire', e: '🎂', rain: true },
  { id: 'fete', name: 'C’est la fête', e: '🎉', rain: true },
  { id: 'billets', name: 'Pluie de billets', e: '💸', rain: true },
  { id: 'neige', name: 'Il neige', e: '❄️', rain: true },
  { id: 'rose', name: 'Une rose pour toi', e: '🌹' },
  { id: 'bisous', name: 'Gros bisous', e: '💋' },
  { id: 'feu', name: 'Ça chauffe', e: '🔥' },
  { id: 'sante', name: 'Santé !', e: '🍻' },
  { id: 'bouh', name: 'Bouh !', e: '👻' },
  { id: 'papillons', name: 'Papillons', e: '🦋' },
  { id: 'licorne', name: 'Licorne magique', e: '🦄' },
  { id: 'dodo', name: 'Bonne nuit', e: '😴' }
];

export const GIFS = [
  { id: 'lol', label: 'LOL', bg: 'linear-gradient(135deg, #f472b6, #a855f7)' },
  { id: 'gg', label: 'GG !', bg: 'linear-gradient(135deg, #22c55e, #0ea5e9)' },
  { id: 'bisous', label: 'Bisous', bg: 'linear-gradient(135deg, #fb7185, #f97316)' },
  { id: 'omg', label: 'OMG', bg: 'linear-gradient(135deg, #f59e0b, #ef4444)' },
  { id: '20h', label: '20h ?', bg: 'linear-gradient(135deg, #3b82f6, #10b981)' },
  { id: 'dodo', label: 'Dodo', bg: 'linear-gradient(135deg, #6366f1, #0f172a)' },
  { id: 'wesh', label: 'Wesh !', bg: 'linear-gradient(135deg, #14b8a6, #1d4ed8)' },
  { id: 'mdr', label: 'MDR', bg: 'linear-gradient(135deg, #e11d48, #fbbf24)' },
  { id: 'bye', label: 'Bye !', bg: 'linear-gradient(135deg, #64748b, #0ea5e9)' }
];

// L'ordre compte (les messages enregistrent le numéro de la police) : on ajoute toujours à la fin
export const FONTS = [
  { name: 'Segoe UI', css: '"Segoe UI", Tahoma, "Noto Sans", sans-serif' },
  { name: 'Comic Sans MS', css: '"Comic Sans MS", "Comic Neue", "Chalkboard SE", cursive' },
  { name: 'Georgia', css: 'Georgia, "Times New Roman", serif' },
  { name: 'Courier New', css: '"Courier New", Courier, monospace' },
  { name: 'Trebuchet MS', css: '"Trebuchet MS", "Noto Sans", sans-serif' },
  { name: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  { name: 'Pacifico', css: 'Pacifico, cursive' },
  { name: 'Dancing Script', css: '"Dancing Script", cursive' },
  { name: 'Lobster', css: 'Lobster, cursive' },
  { name: 'Satisfy', css: 'Satisfy, cursive' },
  { name: 'Caveat', css: 'Caveat, cursive' },
  { name: 'Indie Flower', css: '"Indie Flower", cursive' },
  { name: 'Permanent Marker', css: '"Permanent Marker", cursive' },
  { name: 'Bangers', css: 'Bangers, Impact, sans-serif' },
  { name: 'Righteous', css: 'Righteous, sans-serif' },
  { name: 'Orbitron', css: 'Orbitron, sans-serif' },
  { name: 'Pixel 8-bit', css: '"Press Start 2P", monospace', small: true },
  { name: 'Machine à écrire', css: '"Special Elite", "Courier New", monospace' },
  { name: 'Halloween', css: 'Creepster, cursive' }
];
export const fontCss = (i) => (FONTS[i] || FONTS[0]).css;

// Couleurs de l'application (en-têtes, fond d'écran, fenêtres). g = dégradé des en-têtes, bg = fond d'écran
export const PALETTES = [
  { id: 'vista', name: 'Vista (bleu & émeraude)', g: ['#0d5fae', '#0b7d9a', '#059669'], bg: ['#03203a', '#064663', '#03392d'] },
  { id: 'ocean', name: 'Océan', g: ['#1e40af', '#0284c7', '#06b6d4'], bg: ['#071a3d', '#0b3a6b', '#06424f'] },
  { id: 'emeraude', name: 'Émeraude', g: ['#065f46', '#059669', '#34d399'], bg: ['#022c22', '#064e3b', '#0a3d2e'] },
  { id: 'rose', name: 'Rose bonbon', g: ['#be185d', '#db2777', '#f472b6'], bg: ['#3b0a24', '#6b1240', '#3d0f3a'] },
  { id: 'violet', name: 'Galaxie', g: ['#4c1d95', '#7c3aed', '#c026d3'], bg: ['#160b33', '#2e1065', '#3b0a45'] },
  { id: 'sunset', name: 'Coucher de soleil', g: ['#c2410c', '#ea580c', '#db2777'], bg: ['#3a1206', '#6b2410', '#4a0d2e'] },
  { id: 'feu', name: 'Feu', g: ['#991b1b', '#dc2626', '#f59e0b'], bg: ['#2b0707', '#5a1010', '#3d2306'] },
  { id: 'citron', name: 'Menthe citron', g: ['#15803d', '#65a30d', '#ca8a04'], bg: ['#0a2a14', '#1f3d0c', '#3a2e05'] },
  { id: 'graphite', name: 'Graphite', g: ['#1f2937', '#374151', '#64748b'], bg: ['#0b0f16', '#1a222e', '#10151c'] },
  { id: 'arcenciel', name: 'Arc-en-ciel', g: ['#7c3aed', '#2563eb', '#059669', '#ca8a04', '#dc2626'], bg: ['#1a0b33', '#0b2a4a', '#3a0d0d'] }
];


export const COLORS = [
  { hex: '#13283a', label: 'Noir' }, { hex: '#1d6fd6', label: 'Bleu' }, { hex: '#059669', label: 'Émeraude' }, { hex: '#db2777', label: 'Rose' },
  { hex: '#7c3aed', label: 'Violet' }, { hex: '#ea580c', label: 'Orange' }, { hex: '#dc2626', label: 'Rouge' }, { hex: '#0891b2', label: 'Turquoise' }
];

export const PSEUDO_PALETTE = [
  { hex: '#13283a', label: 'Noir' }, { hex: '#1d6fd6', label: 'Bleu' }, { hex: '#0891b2', label: 'Turquoise' }, { hex: '#10b981', label: 'Émeraude' },
  { hex: '#65a30d', label: 'Vert pomme' }, { hex: '#f59e0b', label: 'Or' }, { hex: '#ea580c', label: 'Orange' }, { hex: '#dc2626', label: 'Rouge' },
  { hex: '#db2777', label: 'Rose' }, { hex: '#7c3aed', label: 'Violet' }
];
export const DECOS = ['★', '☆', '✿', '♥', '♪', '~', '•', '¤', 'ღ', '✧'];

export const BGS = [
  { id: 'blanc', name: 'Uni', css: '#ffffff', dark: '#0f1922' },
  { id: 'emeraude', name: 'Émeraude', css: 'linear-gradient(180deg, #ffffff, #d1fae5)', dark: 'linear-gradient(180deg, #0f1922, #0a3a2d)' },
  { id: 'ciel', name: 'Ciel', css: 'linear-gradient(180deg, #eff6ff, #bfdbfe)', dark: 'linear-gradient(180deg, #0f1922, #12305a)' },
  { id: 'aurore', name: 'Aurore', css: 'radial-gradient(circle at 90% 10%, #fbcfe8, #ffffff 55%), #ffffff', dark: 'radial-gradient(circle at 90% 10%, #4a1d3a, #0f1922 55%), #0f1922' },
  { id: 'bulles', name: 'Bulles', css: 'radial-gradient(circle at 20% 30%, #a7f3d0 0 12%, transparent 13%), radial-gradient(circle at 75% 65%, #bfdbfe 0 16%, transparent 17%), radial-gradient(circle at 55% 15%, #fde68a 0 7%, transparent 8%), #f8fbff',
    dark: 'radial-gradient(circle at 20% 30%, #0d4a3a 0 12%, transparent 13%), radial-gradient(circle at 75% 65%, #17345e 0 16%, transparent 17%), radial-gradient(circle at 55% 15%, #4a3d12 0 7%, transparent 8%), #0f1922' },
  { id: 'soleil', name: 'Coucher de soleil', css: 'linear-gradient(180deg, #fff7ed, #fed7aa 70%, #fecaca)', dark: 'linear-gradient(180deg, #0f1922, #3b2414 70%, #4a1c1c)' }
];

// Thème : clair ou sombre (réglage de chaque utilisateur)
export const isDark = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
// En thème sombre, le « noir » devient clair pour rester lisible
export function ink(c) {
  if (!isDark()) return c;
  const v = (c || '').toLowerCase();
  if (!v || v === '#13283a' || v === '#000000' || v === '#000') return '#e6eef5';
  if (v === '#1d6fd6') return '#6cb2ff';
  if (v === '#c0267a') return '#f472b6';
  if (v === '#7c3aed') return '#a78bfa';
  if (v === '#1d4ed8') return '#7aa7ff';
  return c;
}

export const STATUSES = {
  online: { label: 'En ligne', color: '#10b981' },
  busy: { label: 'Occupé', color: '#dc2626' },
  away: { label: 'Absent', color: '#f59e0b' },
  invisible: { label: 'Apparaître hors ligne', color: '#9ca3af' }
};

export const ONLINE_WINDOW_MS = 100000;
export function isOnline(p) {
  if (!p || p.status === 'invisible') return false;
  return Date.now() - Date.parse(p.last_seen || 0) < ONLINE_WINDOW_MS;
}
export function shownStatus(p) { return isOnline(p) ? p.status : 'offline'; }
// Statut personnalisé (« Parti manger », « Au téléphone »…) : un texte et une couleur choisis par la personne
export const hasCustom = (p) => !!(p?.status_text && p.status !== 'invisible');
export function statusColor(p) { const s = shownStatus(p); if (s === 'offline') return '#b8c2cc'; return hasCustom(p) && /^#[0-9a-f]{6}$/i.test(p.status_color || '') ? p.status_color : STATUSES[s].color; }
export function statusLabel(p) { const s = shownStatus(p); if (s === 'offline') return 'Hors ligne'; return hasCustom(p) ? p.status_text : STATUSES[s].label; }
export const CUSTOM_PRESETS = ['Parti manger 🍔', 'Au téléphone 📞', 'De retour dans 5 min ⏳', 'En train de jouer 🎮', 'Au boulot 💼', 'Sous la douche 🚿', 'Dodo bientôt 😴', 'Ne pas déranger ⛔'];
export const STATUS_COLORS = ['#10b981', '#dc2626', '#f59e0b', '#1d6fd6', '#7c3aed', '#db2777', '#0891b2', '#64748b'];

export function fmtSize(n) {
  if (n < 1024) return n + ' o';
  if (n < 1048576) return (n / 1024).toFixed(0) + ' Ko';
  return (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
}
export function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
