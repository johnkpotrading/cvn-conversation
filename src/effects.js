// Sons (générés, aucun fichier audio), vibration et notifications
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

let ctx = null;
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// Débloque l'audio au premier geste de l'utilisateur (exigence des navigateurs)
export function unlockAudio() { ac(); }

function tone(freq, start, dur, type = 'sine', vol = 0.2, endFreq) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.05);
}

const SOUNDS = {
  message: (v) => { tone(880, 0, 0.18, 'sine', 0.22 * v); tone(1318, 0.09, 0.28, 'sine', 0.18 * v); },
  bulle: (v) => { tone(400, 0, 0.12, 'sine', 0.25 * v, 900); },
  clochette: (v) => { tone(1568, 0, 0.5, 'triangle', 0.15 * v); tone(2093, 0.05, 0.6, 'triangle', 0.1 * v); },
  online: (v) => { tone(660, 0, 0.16, 'triangle', 0.18 * v); tone(880, 0.12, 0.16, 'triangle', 0.18 * v); tone(1175, 0.24, 0.3, 'triangle', 0.16 * v); },
  wizz: (v) => { for (let i = 0; i < 6; i++) tone(i % 2 ? 140 : 180, i * 0.09, 0.09, 'sawtooth', 0.12 * v); tone(520, 0.56, 0.2, 'square', 0.08 * v, 260); },
  call: (v) => { tone(784, 0, 0.35, 'sine', 0.2 * v); tone(988, 0.4, 0.35, 'sine', 0.2 * v); }
};

export function play(name, settings) {
  if (!settings.sound) return;
  const v = Math.max(0, Math.min(1, (settings.volume ?? 70) / 100));
  if (name === 'message' && settings.msgSound && SOUNDS[settings.msgSound]) name = settings.msgSound;
  if (name === 'message' && settings.msgSound === 'aucun') return;
  try { SOUNDS[name]?.(v); } catch (e) {}
}

export async function vibrateWizz() {
  try {
    if (Capacitor.isNativePlatform()) {
      for (let i = 0; i < 4; i++) { await Haptics.impact({ style: ImpactStyle.Heavy }); await new Promise((r) => setTimeout(r, 90)); }
      return;
    }
  } catch (e) {}
  try { navigator.vibrate?.([120, 60, 120, 60, 220]); } catch (e) {}
}

export function canNotify() { return typeof Notification !== 'undefined' && !Capacitor.isNativePlatform(); }
export async function askNotify() {
  if (!canNotify()) return false;
  if (Notification.permission === 'granted') return true;
  return (await Notification.requestPermission()) === 'granted';
}
export function notify(title, body, onClick) {
  if (!canNotify() || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    const n = new Notification(title, { body, icon: 'icons/icon-192.png', tag: 'cvn-' + title });
    n.onclick = () => { window.focus(); onClick?.(); n.close(); };
  } catch (e) {}
}
