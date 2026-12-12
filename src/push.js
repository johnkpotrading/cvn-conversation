// Notifications (messages, Wizz, appels) : Android via l'appli, PC/Mac/iPhone via le navigateur
import { Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

export const isNative = Capacitor.isNativePlatform();
export const Cvn = registerPlugin('Cvn');
const TOKEN_KEY = 'cvn_push_token';

export function pushConfigured(cfg) {
  const f = cfg.firebase || {};
  return isNative ? !!f.enabled || !!f.apiKey : !!(f.apiKey && f.projectId && f.messagingSenderId && f.appId && f.vapidKey);
}

export async function pushStatus(cfg) {
  if (!pushConfigured(cfg)) return 'unconfigured';
  if (isNative) {
    try { const p = await PushNotifications.checkPermissions(); return p.receive === 'granted' ? 'granted' : p.receive === 'denied' ? 'denied' : 'prompt'; } catch (e) { return 'unsupported'; }
  }
  if (typeof Notification === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}

async function nativeToken() {
  let p = await PushNotifications.checkPermissions();
  if (p.receive !== 'granted') p = await PushNotifications.requestPermissions();
  if (p.receive !== 'granted') throw new Error('Notifications refusées. Active-les dans les réglages Android de CVN.');
  return await new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, v) => { if (!done) { done = true; fn(v); } };
    PushNotifications.addListener('registration', (t) => finish(resolve, t.value));
    PushNotifications.addListener('registrationError', (e) => finish(reject, new Error('Inscription aux notifications impossible : ' + (e?.error || 'erreur inconnue'))));
    PushNotifications.register().catch((e) => finish(reject, e));
    setTimeout(() => finish(reject, new Error('Pas de réponse de Firebase. Vérifie la connexion Internet.')), 20000);
  });
}

async function webToken(cfg) {
  const { initializeApp, getApps } = await import('firebase/app');
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) throw new Error('Ce navigateur ne gère pas les notifications. Sur iPhone, installe d’abord CVN sur l’écran d’accueil.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications bloquées par le navigateur. Clique le cadenas à gauche de l’adresse pour les autoriser.');
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('sw.js'));
  await navigator.serviceWorker.ready;
  const f = cfg.firebase;
  const app = getApps()[0] || initializeApp({ apiKey: f.apiKey, projectId: f.projectId, messagingSenderId: f.messagingSenderId, appId: f.appId, authDomain: f.authDomain });
  return await getToken(getMessaging(app), { vapidKey: f.vapidKey, serviceWorkerRegistration: reg });
}

// Active les notifications sur cet appareil et enregistre l'appareil sur le serveur
export async function enablePush(api, cfg) {
  if (!pushConfigured(cfg)) throw new Error('Les notifications ne sont pas encore configurées (Firebase).');
  const token = isNative ? await nativeToken() : await webToken(cfg);
  if (!token) throw new Error('Aucun jeton reçu.');
  await api.registerPushToken(token, isNative ? 'android' : 'web');
  try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
  return token;
}

export async function disablePush(api) {
  let token = null;
  try { token = localStorage.getItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  if (token) await api.unregisterPushToken(token).catch(() => {});
  if (isNative) await PushNotifications.unregister().catch(() => {});
}

// Réglages lus par l'appli Android quand elle est fermée
export function syncNativePrefs(settings) {
  if (!isNative) return;
  Cvn.setPrefs({ wizzPopup: settings.wizzPopup !== false, vibrate: settings.vibrate !== false, messages: settings.pushMessages !== false }).catch(() => {});
}

export async function canDrawOverlays() {
  if (!isNative) return false;
  try { return (await Cvn.canDrawOverlays()).value; } catch (e) { return false; }
}
