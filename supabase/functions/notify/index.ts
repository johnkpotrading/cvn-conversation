// =====================================================================
//  CVN Conversation : fonction d'envoi des notifications (Supabase Edge Function « notify »)
//  Appelée automatiquement par la base de données à chaque message, Wizz ou appel.
//  Secrets à définir dans Supabase > Edge Functions > Secrets :
//    CVN_PUSH_SECRET            → la valeur affichée par notifications.sql
//    FIREBASE_SERVICE_ACCOUNT   → tout le contenu du fichier JSON « compte de service » Firebase
// =====================================================================

type Target = { token: string; platform: 'android' | 'web' };

const SECRET = Deno.env.get('CVN_PUSH_SECRET') ?? '';
let SA: { project_id: string; client_email: string; private_key: string } | null = null;
try { SA = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') ?? ''); } catch { SA = null; }

let cached: { token: string; exp: number } | null = null;

function b64url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Jeton d'accès Google (valable 1 h), signé avec la clé du compte de service
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  if (!SA) throw new Error('FIREBASE_SERVICE_ACCOUNT manquant ou invalide');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify({
    iss: SA.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const pem = SA.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + b64url(sig) })
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Connexion Google refusée : ' + JSON.stringify(j));
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

async function send(at: string, t: Target, data: Record<string, string>) {
  const urgent = data.type !== 'message';
  // Messages « data » uniquement : c'est l'app (Android) ou le service worker (PC) qui affiche la notification
  const message = {
    token: t.token,
    data,
    android: { priority: 'HIGH', ttl: urgent ? '120s' : '86400s' },
    webpush: { headers: { Urgency: 'high', TTL: urgent ? '120' : '86400' } }
  };
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${SA!.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  });
  if (r.ok) return { ok: true };
  const err = await r.text();
  return { ok: false, token: t.token, status: r.status, dead: r.status === 404 || /UNREGISTERED/.test(err), err: err.slice(0, 300) };
}

// Supprime les appareils qui n'existent plus (appli désinstallée…)
async function forget(tokens: string[]) {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key || !tokens.length) return;
  const list = tokens.map((t) => '"' + t.replace(/"/g, '') + '"').join(',');
  await fetch(`${url}/rest/v1/push_tokens?token=in.(${encodeURIComponent(list)})`, {
    method: 'DELETE',
    headers: { apikey: key, Authorization: 'Bearer ' + key }
  }).catch(() => {});
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('CVN notify OK');
  if (!SECRET || req.headers.get('x-cvn-secret') !== SECRET) return new Response('forbidden', { status: 403 });
  try {
    const { tokens, data } = await req.json() as { tokens: Target[]; data: Record<string, unknown> };
    if (!Array.isArray(tokens) || !tokens.length || !data) return Response.json({ sent: 0 });
    const strData = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v ?? '')]));
    const at = await accessToken();
    const results = await Promise.all(tokens.slice(0, 20).map((t) => send(at, t, strData)));
    await forget(results.filter((r) => !r.ok && r.dead).map((r) => r.token as string));
    const failed = results.filter((r) => !r.ok);
    if (failed.length) console.log('Échecs :', JSON.stringify(failed));
    return Response.json({ sent: results.length - failed.length, failed: failed.length });
  } catch (e) {
    console.error(e);
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
