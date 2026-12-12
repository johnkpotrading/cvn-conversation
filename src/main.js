import { render } from 'preact';
import { html } from './ui/common.js';
import { App } from './app.js';
import { createSupabaseApi } from './api/supabase.js';
import { createDemoApi } from './api/demo.js';

const cfg = window.CVN_CONFIG || {};
const real = cfg.supabaseUrl && cfg.supabaseAnonKey && !/COLLE|VOTRE|TON_/i.test(cfg.supabaseUrl + cfg.supabaseAnonKey);
const api = real ? createSupabaseApi(cfg) : createDemoApi();
document.body.dataset.view = 'list';
render(html`<${App} api=${api} cfg=${cfg} />`, document.getElementById('app'));

// Version web installable : cache hors ligne (pas dans l'APK, inutile)
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor?.isNativePlatform?.()) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
