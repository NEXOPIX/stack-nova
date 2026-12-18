// Page de test NEXOPIX ID — essais de connexion Google sur iPhone (Safari et application installée).
// Stockage : uniquement les clés « nxtest.* ». Réseau : uniquement le projet Supabase de TEST (et Google pour la méthode 2).
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, GOOGLE_CLIENT_ID } from './config.js';
import { randomString, challengeS256, sha256Hex } from './pkce.js';
import { initVerifApi } from './verif-api.js';

// ------------------------------------------------------------------ 0. bonne page ?
// Sur un appareil où le jeu publié est installé, son service worker (portée /stack-nova/) répond à la première visite
// avec SA page, qui charge ce script. On installe alors le service worker de ce dossier et on recharge une seule fois.
if (!document.querySelector('meta[name="nxtest"]')) {
  document.documentElement.style.background = '#0e0c22';
  if ('serviceWorker' in navigator && !sessionStorage.getItem('nxtest.reloaded')) {
    sessionStorage.setItem('nxtest.reloaded', '1');
    try {
      await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
    } catch { /* sans service worker : la page reste telle quelle */ }
    location.reload();
  }
  await new Promise(() => {});
}
sessionStorage.removeItem('nxtest.reloaded');

// ------------------------------------------------------------------ 1. stockage isolé
const K = { ctx: 'nxtest.ctx', pkce: 'nxtest.pkce', session: 'nxtest.session', log: 'nxtest.log', nonce: 'nxtest.nonce' };
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* rien */ } },
};

const $ = (id) => document.getElementById(id);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const KIND = standalone ? 'Application installée (écran d’accueil)' : 'Navigateur (Safari ou autre)';

let ctx = store.get(K.ctx);
if (!ctx) { ctx = { id: randomString(4).slice(0, 6).toUpperCase(), kind: standalone ? 'app' : 'web', t: Date.now() }; store.set(K.ctx, ctx); }

// ------------------------------------------------------------------ 2. journal
function log(msg, cls = '') {
  const list = store.get(K.log) ?? [];
  list.push({ t: new Date().toISOString(), ctx: ctx.id, kind: standalone ? 'app' : 'web', msg, cls });
  store.set(K.log, list.slice(-60));
  renderLog();
}
function renderLog() {
  const ol = $('log');
  ol.textContent = '';
  for (const e of (store.get(K.log) ?? []).slice().reverse()) {
    const li = document.createElement('li');
    li.textContent = `${new Date(e.t).toLocaleTimeString('fr-FR')} [${e.kind === 'app' ? 'app' : 'web'} ${e.ctx}] ${e.msg}`;
    if (e.cls) li.className = e.cls;
    ol.appendChild(li);
  }
}

// ------------------------------------------------------------------ 3. appels Supabase Auth (projet de test)
async function auth(path, { method = 'GET', body, token } = {}) {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 200) }; }
  if (!r.ok) {
    const why = data?.error_description || data?.msg || data?.message || data?.error || `HTTP ${r.status}`;
    throw new Error(`${r.status} ${why}`);
  }
  return data;
}

function maskEmail(e) {
  if (!e || !e.includes('@')) return '—';
  const [u, d] = e.split('@');
  return `${u.slice(0, 1)}***@${d}`;
}

function saveSession(data, method, startedCtx) {
  const s = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + (data.expires_in ?? 0),
    user: { id: data.user?.id ?? '', email: data.user?.email ?? '', provider: data.user?.app_metadata?.provider ?? '' },
    method, started: startedCtx, ctx: ctx.id, kind: standalone ? 'app' : 'web',
  };
  store.set(K.session, s);
  return s;
}

// ------------------------------------------------------------------ 4. méthode 1 : redirection + PKCE
const HERE = location.origin + location.pathname;

// un seul départ à la fois : un second toucher pendant le départ remplacerait le secret PKCE du premier
// (Google terminerait alors le premier départ avec un secret qui n'est plus le bon)
const M1_LABEL = $('m1').textContent;
let m1Busy = false;
function m1Ready() { m1Busy = false; $('m1').disabled = false; $('m1').textContent = M1_LABEL; }
window.addEventListener('pageshow', (e) => { if (e.persisted) m1Ready(); }); // retour arrière depuis Google

$('m1').addEventListener('click', async () => {
  const pending = store.get(K.pkce);
  if (m1Busy || (pending && Date.now() - pending.t < 8000)) { log('Méthode 1 : second toucher ignoré (un départ est déjà en cours)'); return; }
  m1Busy = true;
  $('m1').disabled = true;
  $('m1').textContent = 'Connexion en cours…';
  const verifier = randomString(48);
  store.set(K.pkce, { verifier, ctx: ctx.id, kind: standalone ? 'app' : 'web', t: Date.now() });
  const q = new URLSearchParams({ provider: 'google', redirect_to: HERE, code_challenge: await challengeS256(verifier), code_challenge_method: 's256' });
  log('Méthode 1 : départ vers Google (secret PKCE gardé dans ce contexte)');
  location.assign(`${SUPABASE_URL}/auth/v1/authorize?${q}`);
});

async function handleReturn() {
  const p = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.slice(1));
  const code = p.get('code');
  const err = p.get('error_description') || p.get('error') || h.get('error_description') || h.get('error');
  if (!code && !err) return;
  history.replaceState(null, '', HERE); // le code ne reste jamais dans l'adresse
  if (err) { log(`Retour de connexion avec une erreur : ${err}`, 'e'); return; }
  const pk = store.get(K.pkce);
  if (!pk) {
    log('Retour de connexion ARRIVÉ DANS CE CONTEXTE, mais la connexion a été commencée ailleurs : aucun secret PKCE ici, aucune session créée.', 'e');
    return;
  }
  store.del(K.pkce); // à usage unique
  try {
    const data = await auth('token?grant_type=pkce', { method: 'POST', body: { auth_code: code, code_verifier: pk.verifier } });
    const s = saveSession(data, 'Méthode 1 · redirection PKCE', pk.ctx);
    log(`Méthode 1 : session créée dans ce contexte (commencée dans ${pk.ctx}${pk.ctx === ctx.id ? ', le même' : ', un AUTRE contexte'})`, 'o');
    void s;
  } catch (e) {
    log(`Méthode 1 : échange du code refusé (${e.message})`, 'e');
  }
}

// ------------------------------------------------------------------ 5. méthode 2 : fenêtre Google + jeton d'identité
function loadGsi() {
  return new Promise((ok, ko) => {
    if (window.google?.accounts?.id) { ok(); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => ok();
    s.onerror = () => ko(new Error('script Google non chargé'));
    document.head.appendChild(s);
  });
}

if (!GOOGLE_CLIENT_ID) {
  // cette mise en ligne : méthode 1 uniquement (la méthode 2 demande l'ID client et d'élargir la politique de sécurité)
  $('m2').hidden = true;
  $('m2').disabled = true;
}
$('m2').addEventListener('click', async () => {
  if (!GOOGLE_CLIENT_ID) return;
  try {
    await loadGsi();
    const raw = randomString(24);
    store.set(K.nonce, { raw, ctx: ctx.id });
    const google = window.google;
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: await sha256Hex(raw), // Google reçoit l'empreinte, Supabase le nonce brut
      use_fedcm_for_prompt: true,
      callback: async (resp) => {
        const n = store.get(K.nonce);
        store.del(K.nonce);
        try {
          const data = await auth('token?grant_type=id_token', { method: 'POST', body: { provider: 'google', id_token: resp.credential, nonce: n?.raw } });
          saveSession(data, 'Méthode 2 · fenêtre Google', n?.ctx ?? '?');
          log('Méthode 2 : session créée dans ce contexte', 'o');
        } catch (e) { log(`Méthode 2 : jeton refusé (${e.message})`, 'e'); }
        render();
      },
    });
    $('gsi-slot').textContent = '';
    google.accounts.id.renderButton($('gsi-slot'), { theme: 'filled_black', size: 'large', text: 'signin_with', locale: 'fr' });
    log('Méthode 2 : bouton Google affiché, touchez-le');
  } catch (e) { log(`Méthode 2 : ${e.message}`, 'e'); }
});

// ------------------------------------------------------------------ 6. vérifier, renouveler, se déconnecter
$('verify').addEventListener('click', async () => {
  const s = store.get(K.session);
  if (!s) { log('Vérification : aucune session dans ce contexte'); return; }
  try {
    const u = await auth('user', { token: s.access_token });
    log(`Vérification : Supabase reconnaît le compte ${String(u.id).slice(0, 8)}…`, 'o');
  } catch (e) { log(`Vérification refusée (${e.message})`, 'e'); }
});

async function refresh(reason) {
  const s = store.get(K.session);
  if (!s) return;
  try {
    const data = await auth('token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
    saveSession(data, s.method, s.started);
    log(`Session renouvelée (${reason})`, 'o');
  } catch (e) { log(`Renouvellement refusé (${e.message})`, 'e'); }
  render();
}
$('refresh').addEventListener('click', () => refresh('à la demande'));

// panneau « Vérifications API » : session renouvelée si elle expire dans moins d'une minute
const verifApi = initVerifApi({
  getSession: () => store.get(K.session),
  ensureFresh: async () => {
    const s = store.get(K.session);
    if (s && s.expires_at - Math.floor(Date.now() / 1000) < 60) await refresh('avant les vérifications API');
    return store.get(K.session);
  },
  log,
});

$('logout').addEventListener('click', async () => {
  const s = store.get(K.session);
  if (!s) { log('Déconnexion : aucune session ici'); return; }
  try { await auth('logout', { method: 'POST', token: s.access_token }); } catch (e) { log(`Déconnexion côté serveur : ${e.message}`, 'e'); }
  store.del(K.session);
  log('Déconnecté : session effacée de ce contexte');
  render();
});

// ------------------------------------------------------------------ 7. rapport et nettoyage
$('copy').addEventListener('click', async () => {
  const s = store.get(K.session);
  const lines = [
    'RAPPORT TEST NEXOPIX ID',
    `Date : ${new Date().toISOString()}`,
    `Contexte : ${KIND} · ${ctx.id}`,
    `Navigateur : ${navigator.userAgent}`,
    `Session : ${s ? `oui · ${s.method} · compte ${s.user.id.slice(0, 8)} · commencée dans ${s.started} · enregistrée dans ${s.ctx}` : 'non'}`,
    'Journal :',
    ...(store.get(K.log) ?? []).map((e) => `  ${e.t} [${e.kind} ${e.ctx}] ${e.msg}`),
    ...verifApi.reportLines(),
  ];
  try { await navigator.clipboard.writeText(lines.join('\n')); $('copy-note').textContent = 'Rapport copié : collez-le dans la conversation.'; }
  catch { $('copy-note').textContent = 'Copie impossible ici : faites une capture d’écran.'; }
});

$('wipe').addEventListener('click', () => {
  for (const k of Object.values(K)) store.del(k);
  $('copy-note').textContent = 'Données de cette page de test effacées (rien d’autre).';
  location.replace(HERE);
});

// ------------------------------------------------------------------ 8. affichage
function render() {
  $('ctx-kind').textContent = KIND;
  $('ctx-kind').className = standalone ? 'kind-app' : 'kind-web';
  $('ctx-id').textContent = ctx.id;
  $('ctx-ua').textContent = navigator.userAgent;
  const s = store.get(K.session);
  const st = $('session-state');
  if (!s) { st.textContent = 'Aucune session dans ce contexte'; st.className = 'state'; $('session-details').hidden = true; return; }
  const left = s.expires_at - Math.floor(Date.now() / 1000);
  st.textContent = left > 0 ? 'Connecté dans ce contexte' : 'Session expirée (renouvellement en cours)';
  st.className = `state ${left > 0 ? 'ok' : 'bad'}`;
  $('session-details').hidden = false;
  $('s-user').textContent = `${s.user.id.slice(0, 8)}…`;
  $('s-provider').textContent = s.user.provider || '—';
  $('s-email').textContent = maskEmail(s.user.email);
  $('s-method').textContent = s.method;
  $('s-started').textContent = s.started;
  $('s-ctx').textContent = `${s.ctx} (${s.kind === 'app' ? 'application installée' : 'navigateur'})`;
  $('s-exp').textContent = `${new Date(s.expires_at * 1000).toLocaleTimeString('fr-FR')} (dans ${Math.max(0, left)} s)`;
}

// renouvellement automatique une minute avant l'expiration
setInterval(() => {
  const s = store.get(K.session);
  if (s && s.expires_at - Math.floor(Date.now() / 1000) < 60) refresh('automatique');
  else render();
}, 15000);

// ------------------------------------------------------------------ 9. démarrage
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
log(`Page ouverte (${KIND})`);
await handleReturn();
{
  const s = store.get(K.session);
  if (s && s.expires_at - Math.floor(Date.now() / 1000) < 60) await refresh('au lancement');
}
render();
