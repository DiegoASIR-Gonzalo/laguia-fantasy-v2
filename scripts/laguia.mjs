#!/usr/bin/env node
// LAGUÍA por comandos: lee tu liga en JSON completo y ejecuta solo las
// acciones que confirmes expresamente con --confirmar.
//
// Vinculación: en la web, Ajustes → «Vincular asistente por comandos»
// genera un código de 5 minutos. Después:
//   node scripts/laguia.mjs vincular <codigo>
//
// El token se guarda en ~/.config/laguia/token.json (0600) o en
// LAGUIA_TOKEN. LAGUIA_URL cambia la base (defecto: producción).
import {mkdir, readFile, writeFile, chmod} from 'node:fs/promises';
import {homedir} from 'node:os';
import {dirname, join} from 'node:path';
import {webcrypto} from 'node:crypto';

const BASE = (process.env.LAGUIA_URL || 'https://laguiafantasy.vercel.app').replace(/\/$/, '');
const TOKEN_FILE = process.env.LAGUIA_TOKEN_FILE || join(homedir(), '.config', 'laguia', 'token.json');
const args = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const [k, v] = a.slice(2).split('=', 2);
    flags[k] = v ?? (args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true);
  } else positional.push(a);
}
const command = positional[0] || 'ayuda';
const wantJson = Boolean(flags.json);

async function loadToken() {
  if (process.env.LAGUIA_TOKEN) return process.env.LAGUIA_TOKEN;
  try { return JSON.parse(await readFile(TOKEN_FILE, 'utf8')).token || null; }
  catch { return null; }
}
async function saveToken(token, expiresAt) {
  await mkdir(dirname(TOKEN_FILE), {recursive: true});
  await writeFile(TOKEN_FILE, JSON.stringify({token, expiresAt, base: BASE}, null, 2) + '\n', {mode: 0o600});
  await chmod(TOKEN_FILE, 0o600).catch(() => {});
}

async function request(path, {method = 'GET', body, auth = true} = {}) {
  const token = auth ? await loadToken() : null;
  if (auth && !token) throw new Error('No hay token de asistente. Vincula tu cuenta: en la web, Ajustes → «Vincular asistente por comandos», y luego: node scripts/laguia.mjs vincular <codigo>');
  const res = await fetch(BASE + path, {
    method,
    headers: {
      accept: 'application/json',
      ...(body ? {'content-type': 'application/json'} : {}),
      ...(token ? {authorization: 'Bearer ' + token} : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const rotated = res.headers.get('x-laguia-assistant-token');
  if (rotated && !process.env.LAGUIA_TOKEN) await saveToken(rotated, null).catch(() => {});
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `LAGUÍA respondió ${res.status} en ${path}`);
  return data;
}

const dataPath = path => request('/api/assistant/data?path=' + encodeURIComponent(path));
const list = raw => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of ['leagues', 'players', 'playerTeams', 'teamPlayers', 'roster', 'squad', 'market', 'standing', 'standings', 'teams', 'items', 'data', 'content', 'results', 'entries']) {
    if (Array.isArray(raw[k])) return raw[k];
    if (raw[k] && typeof raw[k] === 'object') { const v = list(raw[k]); if (v.length) return v; }
  }
  return [];
};
const teamIdOf = league => String(league.team?.id ?? league.myTeam?.id ?? league.userTeam?.id ?? league.ownTeam?.id ?? league.teamId ?? league.myTeamId ?? league.userTeamId ?? '');
const leagueIdOf = league => String(league.id ?? league.leagueId ?? league.league?.id ?? '');
const money = n => n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString('es-ES') + ' €';
const master = row => row.playerMaster ?? row.playerTeam?.playerMaster ?? row.player?.playerMaster ?? row.player ?? {};
const playerName = row => master(row).name ?? row.name ?? row.playerName ?? 'Jugador';
const playerId = row => String(master(row).id ?? row.playerId ?? row.id ?? '');
const slotId = row => String((row.playerTeam ?? row).playerTeamId ?? (row.playerTeam ?? row).id ?? '');

async function leagues() {
  const raw = await dataPath('/v1/competition/1/leagues');
  return {raw, leagues: list(raw)};
}
async function pickLeague(wanted) {
  const {raw, leagues: all} = await leagues();
  if (!all.length) throw new Error('No aparecen ligas en tu cuenta.');
  const league = wanted
    ? all.find(l => leagueIdOf(l) === String(wanted) || String(l.name || '').toLowerCase() === String(wanted).toLowerCase())
    : all[0];
  if (!league) throw new Error('Liga no encontrada: ' + wanted + '. Ligas: ' + all.map(l => `${l.name} (${leagueIdOf(l)})`).join(', '));
  return {raw, league, leagueId: leagueIdOf(league), teamId: teamIdOf(league)};
}

// Todo lo que la web puede mostrar de la liga activa, en crudo y completo:
// ligas, clasificación, plantilla propia y rivales si se pide, saldo, once,
// mercado con pujas/ofertas/tiempos, actividad, recompensa, jornada,
// calendario, catálogo, equipos, probabilidades de titularidad de
// FútbolFantasy y variación diaria de valor de plantilla y mercado.
async function todo(wanted, {rivales = false} = {}) {
  const {raw: leaguesRaw, league, leagueId, teamId} = await pickLeague(wanted);
  const base = '/v1/competition/1';
  const [session, standing, roster, moneyRaw, lineup, market, activity, reward, week, calendar, catalogue, teamsMaster, titularidad] =
    await Promise.all([
      request('/api/assistant/session'),
      dataPath(`${base}/leagues/${leagueId}/standing`),
      dataPath(`${base}/leagues/${leagueId}/teams/${teamId}`),
      dataPath(`${base}/teams/${teamId}/money`),
      dataPath(`${base}/teams/${teamId}/lineup`),
      dataPath(`${base}/league/${leagueId}/market`),
      dataPath(`${base}/leagues/${leagueId}/activity/0`).catch(e => ({error: e.message})),
      request('/api/assistant/league?id=' + encodeURIComponent(leagueId)),
      dataPath(`${base}/week/current`),
      dataPath(`${base}/calendar`),
      dataPath(`${base}/players`),
      dataPath('/v3/teams-master'),
      request('/api/ff', {auth: false}).catch(e => ({error: e.message})),
    ]);
  let plantillasRivales;
  if (rivales) {
    plantillasRivales = {};
    for (const row of list(standing)) {
      const rivalId = String(row.teamId ?? row.team?.id ?? row.id ?? '');
      if (rivalId && rivalId !== teamId) {
        plantillasRivales[rivalId] = await dataPath(`${base}/leagues/${leagueId}/teams/${rivalId}`)
          .catch(e => ({error: e.message}));
      }
    }
  }
  const rivalItems = plantillasRivales ? Object.values(plantillasRivales).flatMap(r => list(r)) : [];
  const ids = [...new Set([...list(roster), ...list(market), ...rivalItems].map(playerId).filter(Boolean))];
  const dailyChanges = {};
  for (let i = 0; i < ids.length; i += 40) {
    const part = await request('/api/daily-changes?ids=' + ids.slice(i, i + 40).join(','), {auth: false}).catch(() => null);
    Object.assign(dailyChanges, part?.changes || {});
  }
  const out = {
    generadoEn: new Date().toISOString(),
    sesion: session,
    ligaSeleccionada: {leagueId, teamId, liga: league},
    ligas: leaguesRaw,
    clasificacion: standing,
    miPlantilla: roster,
    miSaldo: moneyRaw,
    miOnce: lineup,
    mercado: market,
    actividad: activity,
    recompensaDiaria: reward,
    jornadaActual: week,
    calendario: calendar,
    catalogoJugadores: catalogue,
    equipos: teamsMaster,
    probabilidadesTitularidad: titularidad,
    variacionDiariaValor: dailyChanges,
  };
  if (plantillasRivales) out.plantillasRivales = plantillasRivales;
  return out;
}

function print(data, human) {
  if (wantJson || !human) console.log(JSON.stringify(data, null, 2));
  else console.log(human);
}

const ACTIONS = {
  bid: 'pujar',
  offer: 'hacer una oferta',
  clause: 'pagar la cláusula',
  'list-player': 'poner a la venta',
  'raise-clause': 'subir la cláusula',
  shield: 'blindar',
  'unlist-player': 'retirar al jugador del mercado',
  'accept-offer': 'aceptar la oferta recibida y vender al jugador',
  'reject-offer': 'rechazar la oferta recibida',
  'cancel-offer': 'cancelar tu oferta',
  'cancel-bid': 'cancelar tu puja',
};

const b64urlToBytes = s => Uint8Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
const bytesToB64url = b => Buffer.from(b).toString('base64url');

// Vinculación por enlace: genera un enlace único, el usuario lo abre en su
// navegador con la sesión conectada y aprueba con un clic. El código viaja
// cifrado (ECDH P-256 + HKDF + AES-GCM) a través de un relay público
// (ntfy.sh) que solo ve texto cifrado en un tema aleatorio de un solo uso.
async function vincularEnlace() {
  const subtle = webcrypto.subtle;
  const pair = await subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const topic = 'laguia-' + bytesToB64url(webcrypto.getRandomValues(new Uint8Array(18)));
  const publicKey = bytesToB64url(await subtle.exportKey('raw', pair.publicKey));
  console.log('Abre este enlace en el navegador donde tienes LAGUÍA conectado y aprueba la vinculación:');
  console.log(`${BASE}/#vincular=${topic}.${publicKey}`);
  console.log('Esperando aprobación (5 minutos)…');
  const deadline = Date.now() + 300000;
  let since = Math.floor(Date.now() / 1000) - 5;
  const parts = {};
  while (Date.now() < deadline) {
    const res = await fetch(`${BASE}/api/assistant/relay?topic=${encodeURIComponent(topic)}&since=${since}`, {headers: {accept: 'application/json'}}).catch(() => null);
    if (res?.ok) {
      const {messages = []} = await res.json().catch(() => ({}));
      for (const message of messages) {
        const event = {message};
        try {
          let payload = JSON.parse(event.message);
          if (typeof payload.part === 'number') {
            parts[payload.part] = payload.data;
            if (Object.keys(parts).length < payload.total) continue;
            payload = JSON.parse(Object.keys(parts).sort((a, b) => a - b).map(k => parts[k]).join(''));
          }
          const webKey = await subtle.importKey('raw', b64urlToBytes(payload.pub), {name: 'ECDH', namedCurve: 'P-256'}, false, []);
          const secret = await subtle.deriveBits({name: 'ECDH', public: webKey}, pair.privateKey, 256);
          const hkdf = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
          const key = await subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode(topic), info: new TextEncoder().encode('laguia-vincular')}, hkdf, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
          const code = new TextDecoder().decode(await subtle.decrypt({name: 'AES-GCM', iv: b64urlToBytes(payload.iv)}, key, b64urlToBytes(payload.ct)));
          const {token, expiresAt} = await request('/api/assistant/exchange', {method: 'POST', body: {code}, auth: false});
          await saveToken(token, expiresAt);
          console.log(`Asistente vinculado. Token guardado en ${TOKEN_FILE} (solo lectura para tu usuario), válido hasta ${expiresAt}.`);
          return;
        } catch { /* mensaje ajeno o corrupto: seguir esperando */ }
      }
    }
    await new Promise(r => setTimeout(r, 3000));
  }
  throw new Error('Nadie aprobó la vinculación en 5 minutos. Genera otro enlace con: node scripts/laguia.mjs vincular-enlace');
}

// Ficha completa de un jugador: valor, cláusula, alza/baja, últimos
// partidos, titularidad y de quién es. Busca por nombre o id.
async function fichaJugador(wanted) {
  if (!wanted) throw new Error('Uso: node scripts/laguia.mjs jugador <nombre o id>');
  const data = await todo(null, {rivales: true});
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = norm(wanted);
  const catalogue = list(data.catalogoJugadores);
  const matches = catalogue.filter(pl => String(pl.id) === String(wanted)
    || norm(pl.nickname).includes(query) || norm(pl.name).includes(query));
  if (!matches.length) throw new Error(`No encuentro a «${wanted}» en el catálogo.`);
  const fichas = matches.slice(0, 5).map(pl => {
    const id = String(pl.id);
    let dueno = 'libre / mercado LALIGA';
    let clausula = null, blindado = null, bloqueoClausula = null, ficha = null;
    const buscar = (items, nombre) => {
      for (const it of list(items)) {
        if (playerId(it) === id) {
          dueno = nombre;
          clausula = it.buyoutClause ?? null;
          blindado = it.isShielded ?? null;
          bloqueoClausula = it.buyoutClauseLockedEndTime ?? null;
          ficha = it.playerTeamId ?? null;
        }
      }
    };
    buscar(data.miPlantilla, 'tuyo');
    for (const [teamId, plantilla] of Object.entries(data.plantillasRivales || {})) {
      const row = list(data.clasificacion).find(r => String(r.teamId ?? r.team?.id ?? r.id ?? '') === teamId);
      buscar(plantilla, 'rival: ' + (row?.team?.manager?.managerName || row?.managerName || teamId));
    }
    const anuncio = list(data.mercado).find(it => playerId(it) === id);
    const variacion = data.variacionDiariaValor?.[id] ?? null;
    const titularidad = data.probabilidadesTitularidad?.players?.[id] ?? null;
    return {
      id, nombre: pl.name || pl.nickname, apodo: pl.nickname,
      posicion: pl.position || pl.positionId, estado: pl.playerStatus,
      valorMercado: Number(pl.marketValue) || null,
      variacionHoy: variacion,
      tendencia: variacion == null ? null : variacion > 0 ? 'al alza' : variacion < 0 ? 'a la baja' : 'estable',
      clausula, blindado, bloqueoClausula, ficha, dueno,
      enMercado: anuncio ? {anuncioId: anuncio.id, precio: anuncio.salePrice, pujas: anuncio.numberOfBids, expira: anuncio.expirationDate} : null,
      puntos: pl.points, media: pl.averagePoints,
      ultimosPartidos: (pl.weekPoints || []).slice(-5),
      titularidad,
      saldo: data.miSaldo?.teamMoney ?? null,
    };
  });
  const human = fichas.map(f => [
    `${f.apodo} (${f.nombre}) · ${f.dueno}${f.estado && f.estado !== 'ok' ? ' · ' + f.estado : ''}`,
    `Valor de mercado: ${money(f.valorMercado)}${f.variacionHoy != null ? ` (${f.tendencia}, ${f.variacionHoy > 0 ? '+' : ''}${money(f.variacionHoy)} hoy)` : ''}`,
    f.clausula ? `Cláusula: ${money(f.clausula)}${f.blindado ? ' · blindado' : ''}${f.bloqueoClausula && Date.parse(f.bloqueoClausula) > Date.now() ? ' · bloqueada hasta ' + f.bloqueoClausula : ' · desbloqueada'}` : 'Sin cláusula (no es de ningún mánager)',
    f.enMercado ? `En el mercado: ${money(f.enMercado.precio)} · ${f.enMercado.pujas ?? 0} pujas · expira ${f.enMercado.expira}` : '',
    `Puntos: ${f.puntos} · media ${Number(f.media || 0).toFixed(2)}`,
    `Últimos partidos: ${f.ultimosPartidos.map(w => `J${w.weekNumber}: ${w.points}`).join(' · ') || 'sin datos'}`,
    f.titularidad ? `Titularidad: ${f.titularidad.p}% (jornada ${f.titularidad.w} vs ${f.titularidad.rival})` : 'Titularidad: sin dato',
  ].filter(Boolean).join('\n')).join('\n\n');
  print(fichas.length === 1 ? fichas[0] : fichas, human);
}

async function main() {
  switch (command) {
    case 'vincular': {
      const code = positional[1];
      if (!code) throw new Error('Uso: node scripts/laguia.mjs vincular <codigo>. El código se genera en la web, en Ajustes → «Vincular asistente por comandos», y caduca en 5 minutos.');
      const {token, expiresAt} = await request('/api/assistant/exchange', {method: 'POST', body: {code}, auth: false});
      await saveToken(token, expiresAt);
      console.log(`Asistente vinculado. Token guardado en ${TOKEN_FILE} (solo lectura para tu usuario), válido hasta ${expiresAt}.`);
      break;
    }
    case 'vincular-enlace':
      await vincularEnlace();
      break;
    case 'jugador':
      await fichaJugador(positional.slice(1).join(' '));
      break;
    case 'sesion':
      print(await request('/api/assistant/session'));
      break;
    case 'ligas': {
      const {raw, leagues: all} = await leagues();
      print(raw, all.map(l => `${l.name || 'Liga'} · id ${leagueIdOf(l)} · equipo ${teamIdOf(l)}`).join('\n'));
      break;
    }
    case 'todo':
    case 'resumen': {
      const data = await todo(positional[1], {rivales: Boolean(flags.rivales)});
      const standing = list(data.clasificacion);
      const me = standing.find(r => String(r.teamId ?? r.team?.id ?? r.id ?? '') === data.ligaSeleccionada.teamId);
      const balance = data.miSaldo?.teamMoney ?? data.miSaldo?.balance ?? data.miSaldo?.money;
      print(data, [
        `Liga: ${data.ligaSeleccionada.liga.name || data.ligaSeleccionada.leagueId}`,
        me ? `Posición: ${me.position ?? me.rank ?? '?'} de ${standing.length} · ${me.points ?? me.totalPoints ?? '?'} puntos` : '',
        `Saldo: ${money(balance)}`,
        `Plantilla: ${list(data.miPlantilla).length} jugadores · Mercado: ${list(data.mercado).length} anuncios`,
        `Recompensa diaria: ${JSON.stringify(data.recompensaDiaria?.reward ?? data.recompensaDiaria)}`,
        'Usa --json para ver TODA la información en crudo (cláusulas, blindajes, tiempos, probabilidades…).',
      ].filter(Boolean).join('\n'));
      break;
    }
    case 'plantilla': {
      const {leagueId, teamId} = await pickLeague(positional[1]);
      const roster = await dataPath(`/v1/competition/1/leagues/${leagueId}/teams/${teamId}`);
      print(roster, list(roster).map(r => {
        const slot = r.playerTeam ?? r;
        const clause = slot.buyoutClause ?? slot.releaseClause ?? slot.clauseValue;
        const shield = slot.shieldedEndDate && Date.parse(slot.shieldedEndDate) > Date.now() ? ` · blindado hasta ${slot.shieldedEndDate}` : '';
        return `${playerName(r)} · valor ${money(master(r).marketValue ?? r.marketValue)} · cláusula ${money(clause)}${shield} · jugador ${playerId(r)} · ficha ${slotId(r)}`;
      }).join('\n'));
      break;
    }
    case 'mercado': {
      const {leagueId} = await pickLeague(positional[1]);
      const market = await dataPath(`/v1/competition/1/league/${leagueId}/market`);
      print(market, list(market).map(r => {
        const bids = r.numberOfBids ?? r.bidsCount ?? r.bidCount ?? '';
        const until = r.expirationDate ?? r.endDate ?? r.offerExpirationDate ?? '';
        return `${playerName(r)} · precio ${money(r.salePrice ?? master(r).marketValue)} · pujas ${bids} · hasta ${until} · jugador ${playerId(r)} · anuncio ${r.id ?? ''}`;
      }).join('\n'));
      break;
    }
    case 'clasificacion': {
      const {leagueId} = await pickLeague(positional[1]);
      const standing = await dataPath(`/v1/competition/1/leagues/${leagueId}/standing`);
      print(standing, list(standing).map((r, i) => `${r.position ?? i + 1}. ${r.team?.name ?? r.name ?? r.managerName ?? r.teamId ?? r.id} · ${r.points ?? r.totalPoints ?? '?'} pts`).join('\n'));
      break;
    }
    case 'once': {
      const {teamId} = await pickLeague(positional[1]);
      print(await dataPath(`/v1/competition/1/teams/${teamId}/lineup`));
      break;
    }
    case 'recompensa': {
      const {leagueId} = await pickLeague(positional[1]);
      print(await request('/api/assistant/league?id=' + encodeURIComponent(leagueId)));
      break;
    }
    case 'reclamar-recompensa': {
      const {leagueId, league} = await pickLeague(positional[1]);
      if (!flags.confirmar) throw new Error(`No se ha reclamado nada. Esto reclamaría la recompensa diaria de «${league.name || leagueId}». Repite con --confirmar solo si el usuario lo ha pedido expresamente.`);
      print(await request('/api/assistant/league', {method: 'POST', body: {action: 'reward', leagueId}}));
      break;
    }
    case 'accion': {
      const action = positional[1];
      if (!ACTIONS[action]) throw new Error('Acciones: ' + Object.keys(ACTIONS).join(', '));
      const {leagueId} = await pickLeague(flags.liga);
      const amount = Number(flags.importe);
      const body = {
        action, leagueId,
        playerId: flags.jugador ? String(flags.jugador) : undefined,
        amount: Number.isSafeInteger(amount) ? amount : undefined,
        listingId: flags.anuncio ? String(flags.anuncio) : undefined,
        previousBidId: flags['puja-anterior'] ? String(flags['puja-anterior']) : undefined,
        sellerId: flags.vendedor ? String(flags.vendedor) : undefined,
        slotId: flags.ficha ? String(flags.ficha) : undefined,
        previousClause: flags['clausula-anterior'] ? Number(flags['clausula-anterior']) : undefined,
        offerId: flags.oferta ? String(flags.oferta) : undefined,
        bidId: flags.puja ? String(flags.puja) : undefined,
      };
      const required = {
        'unlist-player': ['anuncio'],
        'accept-offer': ['anuncio', 'oferta', 'importe'],
        'reject-offer': ['anuncio', 'oferta'],
        'cancel-offer': ['anuncio', 'oferta'],
        'cancel-bid': ['anuncio', 'puja'],
      }[action];
      if (required) {
        const missing = required.filter(k => !flags[k]);
        if (missing.length) throw new Error('Faltan flags: ' + missing.map(k => '--' + k).join(', ') + '. Los IDs salen del JSON de todo/mercado.');
      }
      if (!flags.confirmar) throw new Error(`No se ha ejecutado nada. Esto va a ${ACTIONS[action]}: ${JSON.stringify(body)}. Repite con --confirmar solo si el usuario lo ha pedido expresamente, con ese jugador y ese importe.`);
      print(await request('/api/assistant/league', {method: 'POST', body}));
      break;
    }
    default:
      console.log(`LAGUÍA por comandos

  vincular-enlace                Genera un enlace; el usuario aprueba con un clic
  vincular <codigo>              Canjea el código de Ajustes (5 min) por el token
  jugador <nombre o id>          Ficha: valor, cláusula, tendencia, forma
  sesion                         Estado de la sesión vinculada
  ligas                          Tus ligas y equipos
  todo [liga] [--rivales]        TODA la información de la liga en JSON
  resumen [liga]                 Resumen; con --json, todo en crudo
  plantilla [liga]               Plantilla con valor, cláusula y blindajes
  mercado [liga]                 Mercado con precios, pujas y tiempos
  clasificacion [liga]           Clasificación
  once [liga]                    Once guardado
  recompensa [liga]              Estado de la recompensa diaria
  reclamar-recompensa [liga] --confirmar
  accion <bid|offer|clause|list-player|raise-clause|shield> --jugador ID --importe N
         [--anuncio ID] [--puja-anterior ID] [--vendedor ID] [--ficha ID]
         [--clausula-anterior N] [--liga ID] --confirmar
  accion unlist-player --anuncio ID [--jugador ID] --confirmar
  accion accept-offer --anuncio ID --oferta ID --importe N --confirmar
  accion reject-offer|cancel-offer --anuncio ID --oferta ID --confirmar
  accion cancel-bid --anuncio ID --puja ID --confirmar

Añade --json a cualquier comando de lectura para la salida completa en crudo.
Las acciones que cambian tu liga exigen --confirmar y el sí expreso del usuario.`);
  }
}

main().catch(error => { console.error('Error: ' + error.message); process.exit(1); });
