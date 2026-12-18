// Panneau « Vérifications API » — à utiliser APRÈS la migration 20261218193000 dans nexopix-id-tests.
// Lecture seule : uniquement des requêtes GET (PostgREST les exécute dans une transaction en lecture seule) et
// uniquement des fonctions déclarées STABLE. Aucune écriture, aucune migration, aucune clé secrète.
// Rien n'est enregistré : les résultats restent en mémoire et disparaissent à la fermeture de la page.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

const REST = `${SUPABASE_URL}/rest/v1`;
const STATUS = { ok: 'OK', ko: 'ÉCHEC', nt: 'NON TESTÉ' };

// une requête GET vers l'API de données ; renvoie un résumé, jamais le contenu brut
async function get(path, { token, profile } = {}) {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (profile) headers['Accept-Profile'] = profile;
  let r;
  try {
    r = await fetch(`${REST}/${path}`, { method: 'GET', headers, cache: 'no-store', credentials: 'omit' });
  } catch (e) {
    return { http: 0, network: String(e?.message || e) };
  }
  const text = await r.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  const err = body && !Array.isArray(body) && typeof body === 'object' ? body : null;
  return {
    http: r.status,
    code: err?.code ?? '',
    message: String(err?.message ?? '').slice(0, 140),
    hint: String(err?.hint ?? '').slice(0, 140),
    rows: Array.isArray(body) ? body : null,
  };
}

function describe(res) {
  if (res.http === 0) return `réseau indisponible (${res.network})`;
  const parts = [`HTTP ${res.http}`];
  if (res.code) parts.push(res.code);
  if (res.message) parts.push(res.message);
  if (res.hint) parts.push(res.hint);
  if (res.rows) parts.push(`${res.rows.length} élément(s)`);
  return parts.join(' · ');
}

// refus attendu : droit manquant (42501), renvoyé en 401 pour un visiteur, 403 pour un compte connecté
const refused = (res) => (res.http === 401 || res.http === 403) && res.code === '42501';
// schéma non exposé : PGRST106, HTTP 406 (message « Invalid schema » ou « The schema must be one of… » selon la version)
const notExposed = (res) => res.code === 'PGRST106' && res.http === 406;
const missingFn = (res) => res.code === 'PGRST202';

function verdictRefused(res) {
  if (refused(res)) return [STATUS.ok, describe(res)];
  if (res.http === 200) return [STATUS.ko, `ACCÈS ACCORDÉ alors qu'il devait être refusé · ${describe(res)}`];
  if (missingFn(res)) return [STATUS.ko, `fonction introuvable (migration absente ?) · ${describe(res)}`];
  return [STATUS.ko, `réponse inattendue · ${describe(res)}`];
}
function verdictNotExposed(res) {
  if (notExposed(res)) return [STATUS.ok, describe(res)];
  if (res.http === 200) return [STATUS.ko, `SCHÉMA ATTEINT par l'API · ${describe(res)}`];
  return [STATUS.ko, `PGRST106 attendu · ${describe(res)}`];
}
function verdictAllowed(res) {
  if (res.http === 200 && res.rows) return [STATUS.ok, describe(res)];
  if (missingFn(res)) return [STATUS.ko, `fonction introuvable (migration absente ?) · ${describe(res)}`];
  return [STATUS.ko, `accès attendu · ${describe(res)}`];
}

// les fonctions publiques autorisées qui ne modifient rien (STABLE : appel GET possible, lecture seule)
const PUBLIC_READ_FUNCTIONS = [
  'list_friends', 'list_friend_requests', 'list_blocked', 'list_linked_games', 'stack_nova_save_get', 'stack_nova_save_history',
];

export function initVerifApi({ getSession, ensureFresh, log }) {
  const $ = (id) => document.getElementById(id);
  const out = $('va-results');
  const btn = $('va-run');
  let last = null; // résultats en mémoire seulement
  let busy = false;

  function render(results, summary) {
    out.textContent = '';
    for (const r of results) {
      const li = document.createElement('li');
      li.className = r.status === STATUS.ok ? 'va-ok' : r.status === STATUS.ko ? 'va-ko' : 'va-nt';
      const badge = document.createElement('span');
      badge.className = 'va-badge';
      badge.textContent = r.status;
      const label = document.createElement('span');
      label.className = 'va-label';
      label.textContent = `${r.id} ${r.label}`;
      const detail = document.createElement('span');
      detail.className = 'va-detail';
      detail.textContent = r.detail;
      li.append(badge, label, detail);
      out.appendChild(li);
    }
    $('va-summary').textContent = summary;
    $('va-summary').className = `state ${results.some((r) => r.status === STATUS.ko) ? 'bad' : 'ok'}`;
  }

  async function run() {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    btn.textContent = 'Vérifications en cours…';
    const results = [];
    const add = (id, label, [status, detail]) => { results.push({ id, label, status, detail }); render(results, ''); };
    try {
      // 1. visiteur sans session (clé publique seule = rôle anon)
      add('V1', 'Visiteur sans session : lecture de public.profiles refusée', verdictRefused(await get('profiles?select=id&limit=1')));
      add('V2', 'Visiteur sans session : fonction list_friends refusée', verdictRefused(await get('rpc/list_friends')));
      // 2. schémas internes jamais atteignables par l'API
      add('V3', 'Schéma nexopix_api refusé (PGRST106), sans session', verdictNotExposed(await get('rpc/list_friends', { profile: 'nexopix_api' })));
      add('V4', 'Schéma nexopix_private refusé (PGRST106), sans session', verdictNotExposed(await get('rate_events?select=at&limit=1', { profile: 'nexopix_private' })));
      add('V5', 'Schéma stack_nova refusé (PGRST106), sans session', verdictNotExposed(await get('saves?select=revision&limit=1', { profile: 'stack_nova' })));
      // 3. avec la session Google de ce contexte
      const s = await ensureFresh();
      if (!s) {
        const why = [STATUS.nt, 'aucune session dans ce contexte : connectez-vous avec la méthode 1, puis relancez'];
        add('V6', 'Session Google : schéma nexopix_api refusé (PGRST106)', why);
        add('V7', 'Session Google : lecture de son propre profil', why);
        PUBLIC_READ_FUNCTIONS.forEach((fn, i) => add(`V${8 + i}`, `Session Google : fonction ${fn} accessible`, why));
        add('V14', 'Session Google : table friend_requests illisible directement', why);
      } else {
        const t = s.access_token;
        add('V6', 'Session Google : schéma nexopix_api refusé (PGRST106)', verdictNotExposed(await get('rpc/list_friends', { token: t, profile: 'nexopix_api' })));
        const me = await get('profiles?select=id', { token: t });
        if (me.http === 200 && me.rows) {
          const own = me.rows.length === 1 && me.rows[0]?.id === s.user.id;
          add('V7', 'Session Google : lecture de son propre profil, et de lui seul',
            [own ? STATUS.ok : STATUS.ko, `HTTP 200 · ${me.rows.length} ligne(s)${own ? ` · identifiant = celui de la session (${s.user.id.slice(0, 8)}…)` : ' · attendu : 1 ligne, la sienne'}`]);
        } else {
          add('V7', 'Session Google : lecture de son propre profil, et de lui seul', [STATUS.ko, describe(me)]);
        }
        for (const [i, fn] of PUBLIC_READ_FUNCTIONS.entries()) {
          add(`V${8 + i}`, `Session Google : fonction ${fn} accessible`, verdictAllowed(await get(`rpc/${fn}`, { token: t })));
        }
        add('V14', 'Session Google : table friend_requests illisible directement', verdictRefused(await get('friend_requests?select=id&limit=1', { token: t })));
      }
    } finally {
      const n = (st) => results.filter((r) => r.status === st).length;
      const summary = `${n(STATUS.ok)} OK · ${n(STATUS.ko)} ÉCHEC · ${n(STATUS.nt)} NON TESTÉ`;
      render(results, summary);
      last = { at: new Date().toISOString(), results, summary };
      log(`Vérifications API : ${summary}`, n(STATUS.ko) ? 'e' : 'o');
      busy = false;
      btn.disabled = false;
      btn.textContent = 'Relancer les vérifications API';
    }
  }

  btn.addEventListener('click', run);
  // pour le rapport copié : uniquement statuts et détails techniques (aucune donnée personnelle)
  return {
    reportLines() {
      if (!last) return ['Vérifications API : non lancées'];
      return [`Vérifications API (${last.at}) : ${last.summary}`, ...last.results.map((r) => `  ${r.status} ${r.id} ${r.label} — ${r.detail}`)];
    },
  };
}
