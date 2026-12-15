import {footballFantasyPlayer, footballFantasyTeam} from './futbolfantasy.js';

const API='https://fantasy-api.llt-services.com/api';
const IDP='https://login.laliga.es/laligadspprob2c.onmicrosoft.com/oauth2/v2.0/';
const POLICY='B2C_1A_5ULAIP_PARAMETRIZED_SIGNIN';
const CLIENT='af88bcff-1157-40a0-b579-030728aacf0b';
const REDIRECT='authredirect://com.lfp.laligafantasy';
const encoder=new TextEncoder();
const inflight=new Map();
const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=str=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
const cookies=request=>Object.fromEntries((request.headers.get('cookie')||'').split(';').map(s=>{const i=s.indexOf('=');return i>0?[s.slice(0,i).trim(),s.slice(i+1)]:['','']}).filter(x=>x[0]));
async function key(env){if(!env.SESSION_SECRET)throw Object.assign(Error('El servicio de conexión necesita configuración.'),{status:503});return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encoder.encode(env.SESSION_SECRET)),{name:'AES-GCM'},false,['encrypt','decrypt'])}
export async function seal(obj,env){const iv=crypto.getRandomValues(new Uint8Array(12));const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('laguia-v2-session')},await key(env),encoder.encode(JSON.stringify(obj)));return b64(iv)+'.'+b64(payload)}
export async function unseal(text,env){try{if(!text||text.length>25000)return null;const [iv,payload]=text.split('.');const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:encoder.encode('laguia-v2-session')},await key(env),unb64(payload));const decoded=JSON.parse(new TextDecoder().decode(data));if(decoded.until<Date.now())return null;return decoded}catch{return null}}
function cookie(name,value,maxAge){return `${name}=${value}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.max(0,Math.floor(maxAge))}; Priority=High`}
function clearSession(headers){for(let i=0;i<6;i++)headers.append('set-cookie',cookie('__Secure-lg_s'+i,'',0));headers.append('set-cookie',cookie('__Secure-lg_p','',0))}
async function setSession(headers,session,env){const payload=await seal(session,env);const pieces=payload.match(/.{1,3300}/g)||[];if(pieces.length>6)throw Error('La respuesta de acceso es demasiado grande.');for(let i=0;i<6;i++)headers.append('set-cookie',cookie('__Secure-lg_s'+i,pieces[i]||'',pieces[i]?(session.until-Date.now())/1000:0));headers.append('set-cookie',cookie('__Secure-lg_p','',0))}
function claims(token){try{return JSON.parse(new TextDecoder().decode(unb64(token.split('.')[1])))}catch{return {}}}
function identity(raw){const c=claims(raw.id_token||raw.access_token||'');return {name:c.name||c.given_name||'',userId:c.sub||c.oid||'',email:c.email||c.emails?.[0]||''}}
function expiry(raw){const token=raw.access_token||raw.id_token;return Number(raw.expires_on)*1000||Number(claims(token||'').exp)*1000||Date.now()+(Number(raw.expires_in)||3600)*1000}
async function tokenRequest(values,fetcher){const response=await fetcher(IDP+'token?p='+POLICY,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','accept':'application/json'},body:new URLSearchParams({client_id:CLIENT,scope:'openid offline_access',...values}),signal:AbortSignal.timeout(20000)});const raw=await response.json();if(!response.ok||!(raw.access_token||raw.id_token)){const error=Error(response.status>=500?'LALIGA no responde ahora. Vuelve a intentarlo.':'LALIGA no ha aceptado la autorización. Abre un acceso nuevo y vuelve a conectar.');error.status=response.status>=500?502:401;throw error}return raw}
async function refreshSession(session,fetcher){if(session.expires>=Date.now()+180000)return session;if(!session.refresh)return null;const digest=b64(await crypto.subtle.digest('SHA-256',encoder.encode(session.refresh)));let work=inflight.get(digest);if(!work){work=(async()=>{const fresh=await tokenRequest({grant_type:'refresh_token',refresh_token:session.refresh},fetcher);return {...session,access:fresh.access_token||fresh.id_token,refresh:fresh.refresh_token||session.refresh,expires:expiry(fresh)}})();inflight.set(digest,work);work.finally(()=>{setTimeout(()=>inflight.delete(digest),5000)}).catch(()=>{})}try{return await work}catch(error){if(error.status===401)return null;throw error}}
async function sessionFrom(request,env,fetcher,headers){const jar=cookies(request);let sealed='';for(let i=0;i<6;i++)sealed+=jar['__Secure-lg_s'+i]||'';let session=await unseal(sealed,env);if(!session)return null;const user=request.headers.get('oai-authenticated-user-id')||'';if(session.owner&&user!==session.owner)return null;
 const fresh=await refreshSession(session,fetcher);if(!fresh){clearSession(headers);return null}if(fresh!==session)await setSession(headers,fresh,env);return fresh;
}
// Token de asistente: la sesión sellada con SESSION_SECRET, para usar LAGUÍA
// por comandos sin navegador. Se obtiene con un código de vinculación de
// 5 minutos generado desde la web con la sesión ya iniciada.
async function assistantSession(request,env,fetcher,headers){const auth=request.headers.get('authorization')||'';const token=auth.startsWith('Bearer ')?auth.slice(7).trim():'';const payload=await unseal(token,env);if(!payload||payload.kind!=='assistant'||!payload.session)return null;const fresh=await refreshSession(payload.session,fetcher);if(!fresh)return null;if(fresh!==payload.session)headers.set('x-laguia-assistant-token',await seal({kind:'assistant',session:fresh,until:fresh.until},env));return fresh}
function sessionInfo(s){return {authenticated:!!s,...(s?{managerName:s.managerName,userId:s.userId,expiresAt:new Date(s.until).toISOString(),tokenExpiresAt:new Date(s.expires).toISOString(),renewable:!!s.refresh,remember:s.remember}:{} )}}
async function official(path,session,fetcher,options={}){return fetcher(API+path+(path.includes('?')?'&':'?')+'x-lang=es',{method:options.method||'GET',headers:{'x-app':'2','x-lang':'es','accept':'application/json','referer':'https://fantasy.laliga.com/',...(session?{authorization:'Bearer '+session.access}:{}),...(options.body?{'content-type':'application/json'}:{})},body:options.body?JSON.stringify(options.body):undefined,signal:AbortSignal.timeout(20000)})}
const safeId=id=>/^[a-zA-Z0-9_-]{1,100}$/.test(String(id));
function list(raw,depth=0){if(Array.isArray(raw))return raw;if(!raw||typeof raw!=='object'||depth>4)return [];for(const k of ['leagues','players','playerTeams','teamPlayers','roster','squad','market','standing','standings','teams','rewards','items','data','content','results','entries']){if(Array.isArray(raw[k]))return raw[k];if(raw[k]&&typeof raw[k]==='object'){const values=list(raw[k],depth+1);if(values.length)return values}}return []}
function teamFor(league){return String(league.team?.id??league.myTeam?.id??league.userTeam?.id??league.ownTeam?.id??league.teamId??league.myTeamId??league.userTeamId??'')}
async function verifyOwnTeam(teamId,session,fetcher){const response=await official('/v1/competition/1/leagues',session,fetcher);if(!response.ok)throw Object.assign(Error('No se pudo verificar tu equipo. Actualiza tus ligas.'),{status:403});const leagues=list(await response.json());const league=leagues.find(l=>teamFor(l)===teamId);if(!league)throw Object.assign(Error('Esta operación solo está disponible para tu propio equipo.'),{status:403});return league}
const competition = '/v1/competition/1';
const leagueActionsInFlight = new Set();
const fail = (status, message) => Object.assign(Error(message), {status});
const numeric = value => (typeof value !== 'string' && typeof value !== 'number') || value === ''
  ? null : Number.isFinite(Number(value)) ? Number(value) : null;
const positiveAmount = value => Number.isSafeInteger(value) && value > 0;
const validId = value => typeof value === 'string' && safeId(value);
const masterOf = row => row.playerMaster ?? row.playerTeam?.playerMaster ?? row.player?.playerMaster ?? row.player ?? {};
const standingTeamId = row => String(row.teamId ?? row.team?.id ?? row.id ?? '');
const playerSlot = row => row.playerTeam ?? row;

function rosterEntry(roster, playerId, slotId) {
  return list(roster).find(row =>
    String(playerSlot(row).playerTeamId ?? playerSlot(row).id ?? '') === slotId &&
    String(masterOf(row).id ?? row.playerId ?? '') === playerId);
}

async function upstreamJson(response) {
  return response.json().catch(() => null);
}

function deepNumber(node, keys, depth = 3) {
  if (!node || typeof node !== 'object' || depth < 0) return null;
  for (const key of keys) {
    const value = numeric(node[key]);
    if (value !== null) return value;
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === 'object') {
      const found = deepNumber(value, keys, depth - 1);
      if (found !== null) return found;
    }
  }
  return null;
}

function rewardPlan(data, type) {
  let items = list(data);
  if (!items.length && data && typeof data === 'object') {
    const array = Object.values(data).find(value => Array.isArray(value) && value.some(item => item && typeof item === 'object'));
    if (array) items = array;
  }
  const pool = items.length ? items : data && typeof data === 'object' ? [data] : [];
  const wanted = String(type || '').toLowerCase();
  const typeOf = item => String(item?.leagueType ?? item?.type ?? item?.league?.type ?? item?.discr ?? '').toLowerCase();
  const limitOf = item => deepNumber(item, ['dailyLimit', 'daily_limit', 'limit']);
  const typed = pool.filter(item => typeOf(item));
  const matching = wanted ? pool.filter(item => typeOf(item) === wanted) : [];
  // Si el catálogo distingue tipos, solo vale el plan de este tipo: nunca el de otra liga.
  let chosen = null;
  if (matching.length) chosen = matching.find(item => limitOf(item) !== null) ?? null;
  else if (!typed.length) chosen = pool.find(item => limitOf(item) !== null) ?? (pool.length === 1 ? pool[0] : null);
  return chosen
    ? {limit: limitOf(chosen), money: deepNumber(chosen, ['money', 'amount', 'dailyMoney', 'rewardMoney'])}
    : {limit: null, money: null};
}

async function playerDailyChange(id, fetcher) {
  let response;
  try {
    response = await fetcher(API + competition + '/player/' + encodeURIComponent(id) + '/market-value?x-lang=es', {
      headers: {'x-app': '2', 'x-lang': 'es', accept: 'application/json'},
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    return null;
  }
  if (!response?.ok) return null;
  const rows = await upstreamJson(response);
  if (!Array.isArray(rows)) return null;
  const byDay = new Map();
  for (const row of rows) {
    const day = String(row?.date ?? row?.timestamp ?? row?.day ?? '').slice(0, 10);
    const value = numeric(row?.marketValue ?? row?.value ?? row?.price);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && value !== null) byDay.set(day, value);
  }
  const days = [...byDay.keys()].sort();
  if (days.length < 2) return null;
  const last = days.at(-1);
  const previous = days.at(-2);
  const gap = (Date.parse(last) - Date.parse(previous)) / 86400000;
  return gap >= 1 && gap <= 3 ? byDay.get(last) - byDay.get(previous) : null;
}

async function gameRead(path, session, fetcher) {
  const response = await official(path, session, fetcher);
  if (response.status === 401) throw fail(401, 'Tu acceso ha caducado. Conecta de nuevo tu cuenta.');
  if (!response.ok) throw fail(502, 'No se pudo verificar la información con LALIGA. Actualiza e inténtalo de nuevo.');
  const value = await upstreamJson(response);
  if (value === null) throw fail(502, 'LALIGA no ha devuelto información válida.');
  return value;
}

async function leagueMember(id, session, fetcher) {
  const leagues = list(await gameRead(competition + '/leagues', session, fetcher));
  const league = leagues.find(row => String(row.id ?? row.leagueId ?? row.league?.id ?? '') === id);
  if (!league) throw fail(403, 'Tu cuenta no pertenece a esa liga.');

  let teamId = teamFor(league);
  if (!teamId) {
    const [me, standings] = await Promise.all([
      gameRead('/v4/user/me', session, fetcher),
      gameRead(competition + '/leagues/' + id + '/standing', session, fetcher),
    ]);
    const userId = String(me.id ?? me.userId ?? '');
    const own = list(standings).find(row =>
      row.isMyTeam === true || (userId && String(row.userId ?? row.team?.manager?.id ?? '') === userId));
    teamId = own ? standingTeamId(own) : '';
  }
  if (!safeId(teamId)) throw fail(403, 'LALIGA no ha identificado tu equipo en esta liga.');
  return {id, teamId, league};
}

async function leagueReward(member, session, fetcher) {
  const {id, teamId, league} = member;
  const [status, catalogue] = await Promise.all([
    official(competition + '/league/' + id + '/team/' + teamId + '/check-daily-reward', session, fetcher),
    official(competition + '/daily-reward', session, fetcher).catch(() => null),
  ]);
  if (status.status === 401) throw fail(401, 'Tu acceso ha caducado. Conecta de nuevo tu cuenta.');
  const progress = await upstreamJson(status);
  const type = league.isPremium === true ? 'premium' :
    String(league.leagueType ?? league.type ?? league.discr ?? league.league?.type ?? '').toLowerCase();
  const plan = catalogue?.ok ? rewardPlan(await upstreamJson(catalogue), type) : {limit: null, money: null};
  const limit = plan.limit;
  const count = numeric(progress?.dailyRewardsRedeemed);
  if (String(progress?.errorCode) === '050.01.04') return {available: false, remaining: 0, claimed: limit};
  if (!status.ok || count === null) return {available: null};
  const remaining = limit === null ? null : Math.max(0, limit - count);
  return {available: remaining === null || remaining > 0, remaining, claimed: count, amount: plan.money};
}

const rewardErrors = {
  '050.01.04': 'Ya has reclamado todas las recompensas de hoy en esta liga.',
  '050.01.05': 'La recompensa diaria todavía no está disponible.',
};

async function claimDailyReward(member, session, fetcher) {
  const {id, teamId} = member;
  const path = competition + '/league/' + id + '/team/daily-reward';
  const response = await official(path, session, fetcher, {
    method: 'POST',
    body: {rewardedAdType: 'dailyreward', rewardedAd: 1, teamId},
  }).catch(() => {
    throw fail(502, 'No se pudo confirmar la recompensa. Comprueba el saldo antes de reintentarlo.');
  });
  if (response.status === 401) throw fail(401, 'Tu acceso ha caducado. Conecta de nuevo tu cuenta.');
  if (!response.ok) {
    const error = await upstreamJson(response);
    throw fail(409, rewardErrors[String(error?.errorCode ?? '')] ||
      'LALIGA no ha aceptado la recompensa. Inténtalo de nuevo más tarde.');
  }
  // Devuelve el estado ya actualizado para saber cuántas quedan sin otra ronda de peticiones.
  let reward = null;
  try { reward = await leagueReward(member, session, fetcher); } catch {}
  return {reward};
}

function bidRecord(listing) {
  const detail = listing.bid ?? listing.myBid ?? listing.offer ?? listing.myOffer;
  if (['cancelled', 'rejected', 'expired', 'outdated'].includes(detail?.status)) return '';
  return String(detail?.id ?? listing.bidId ?? listing.myBidId ?? '');
}

async function marketAction(input, member, session, fetcher) {
  const {id, teamId} = member;
  const {action, listingId, playerId, amount, previousBidId} = input;
  if (!validId(listingId) || (previousBidId !== undefined && !validId(previousBidId))) {
    throw fail(400, 'No se ha identificado el anuncio o la puja.');
  }
  const marketPath = competition + '/league/' + id + '/market';
  const market = list(await gameRead(marketPath, session, fetcher));
  const listing = market.find(row => String(row.id) === listingId && String(masterOf(row).id ?? '') === playerId);
  if (!listing || Date.parse(listing.expirationDate) <= Date.now()) {
    throw fail(409, 'El anuncio ya no está disponible. Actualiza el mercado.');
  }
  if (String(listing.sellerTeam?.id ?? listing.sellerTeamId ?? '') === teamId) {
    throw fail(400, 'El jugador está en tu equipo.');
  }

  const previous = bidRecord(listing);
  if (action === 'offer') {
    if (listing.discr !== 'marketPlayerTeam') throw fail(409, 'El anuncio ya no admite ofertas.');
    if (previous) throw fail(409, 'Ya tienes una oferta pendiente por este jugador.');
    return {path: marketPath + '/' + listingId + '/offer', method: 'POST', body: {money: amount}};
  }

  if (listing.discr !== 'marketPlayerLeague') throw fail(409, 'El anuncio ya no admite pujas.');
  if ((previousBidId ?? '') !== previous) throw fail(409, 'Tu puja ha cambiado. Actualiza el mercado antes de repetirla.');
  const minimum = Math.max(numeric(listing.salePrice) ?? 0, numeric(masterOf(listing).marketValue) ?? 0);
  if (amount < minimum) throw fail(409, 'El importe es inferior al mínimo actual de ' + minimum.toLocaleString('es-ES') + ' €.');
  const path = marketPath + '/' + listingId + '/bid';
  return {path: previous ? path + '/' + previous : path, method: previous ? 'PUT' : 'POST', body: {money: amount}};
}

async function marketManageAction(input, member, session, fetcher) {
  const {id, teamId} = member;
  const {action, listingId, playerId, amount, offerId, bidId} = input;
  if (!validId(listingId)) throw fail(400, 'No se ha identificado el anuncio.');
  if ((action === 'accept-offer' || action === 'reject-offer' || action === 'cancel-offer') && !validId(offerId)) {
    throw fail(400, 'No se ha identificado la oferta.');
  }
  if (action === 'cancel-bid' && !validId(bidId)) throw fail(400, 'No se ha identificado la puja.');
  const marketPath = competition + '/league/' + id + '/market';
  const market = list(await gameRead(marketPath, session, fetcher));
  const listing = market.find(row => String(row.id) === listingId &&
    (!playerId || String(masterOf(row).id ?? row.playerId ?? '') === playerId));
  if (!listing) throw fail(409, 'El anuncio ya no está disponible. Actualiza el mercado.');
  const seller = String(listing.sellerTeam?.id ?? listing.sellerTeamId ?? '');
  const own = seller === teamId;
  if (action === 'unlist-player') {
    if (!own) throw fail(409, 'Ese anuncio no es de tu equipo.');
    return {path: marketPath + '/' + listingId + '/delete', method: 'DELETE'};
  }
  if (action === 'accept-offer' || action === 'reject-offer') {
    if (!own) throw fail(409, 'Solo puedes responder a ofertas por jugadores de tu equipo.');
    const offers = list(listing.offers ?? listing.receivedOffers ?? []);
    const offer = offers.find(row => String(row.id ?? row.offer?.id ?? '') === offerId);
    if (offers.length && !offer) throw fail(409, 'La oferta ya no está disponible. Actualiza el mercado.');
    if (action === 'accept-offer' && offer) {
      const offerAmount = numeric(offer.money ?? offer.amount ?? offer.offerMoney ?? offer.offer?.money);
      if (offerAmount !== null && offerAmount !== amount) {
        throw fail(409, 'El importe de la oferta ha cambiado. Actualiza el mercado.');
      }
    }
    return {
      path: marketPath + '/' + listingId + '/offer/' + offerId + (action === 'accept-offer' ? '/accept' : '/reject'),
      method: 'POST',
      ...(action === 'accept-offer' ? {body: {offerMoney: amount}} : {}),
    };
  }
  if (own) throw fail(400, 'El jugador está en tu equipo.');
  const previous = bidRecord(listing);
  if (action === 'cancel-offer') {
    if (listing.discr !== 'marketPlayerTeam') throw fail(409, 'El anuncio ya no admite ofertas.');
    if (previous !== offerId) throw fail(409, 'Tu oferta ha cambiado. Actualiza el mercado.');
    return {path: marketPath + '/' + listingId + '/offer/' + offerId + '/cancel', method: 'DELETE'};
  }
  if (listing.discr !== 'marketPlayerLeague') throw fail(409, 'El anuncio ya no admite pujas.');
  if (previous !== bidId) throw fail(409, 'Tu puja ha cambiado. Actualiza el mercado.');
  return {path: marketPath + '/' + listingId + '/bid/' + bidId + '/cancel', method: 'DELETE'};
}

// Oferta directa por un jugador rival que NO está anunciado en el mercado:
// upstream la clave es la ficha (playerTeamId), no un anuncio.
async function directOfferAction(input, member, session, fetcher) {
  const {id, teamId} = member;
  const {sellerId, slotId, playerId, amount} = input;
  if (!validId(sellerId) || !validId(slotId)) throw fail(400, 'Falta el equipo rival o la ficha del jugador.');
  if (sellerId === teamId) throw fail(400, 'El jugador ya está en tu equipo.');
  const leaguePath = competition + '/leagues/' + id;
  const [standings, roster, money] = await Promise.all([
    gameRead(leaguePath + '/standing', session, fetcher),
    gameRead(leaguePath + '/teams/' + sellerId, session, fetcher),
    gameRead(competition + '/teams/' + teamId + '/money', session, fetcher),
  ]);
  if (!list(standings).some(row => standingTeamId(row) === sellerId)) {
    throw fail(409, 'El equipo del jugador ya no figura en esta liga.');
  }
  if (!rosterEntry(roster, playerId, slotId)) {
    throw fail(409, 'El jugador ya no está en ese equipo. Vuelve a abrir la plantilla rival.');
  }
  const balance = numeric(money.teamMoney ?? money.balance ?? money.money ?? money.availableMoney);
  if (balance === null) throw fail(502, 'No se ha podido comprobar el saldo de tu equipo.');
  if (balance < amount) throw fail(409, 'Tu saldo actual no cubre la oferta.');
  return {
    path: competition + '/league/' + id + '/market/direct-offer',
    method: 'POST',
    body: {playerId: slotId, money: amount},
  };
}

async function clauseAction(input, member, session, fetcher) {
  const {id, teamId} = member;
  const {sellerId, slotId, playerId, amount} = input;
  if (!validId(sellerId) || !validId(slotId)) throw fail(400, 'Falta el equipo rival o la ficha del jugador.');
  if (sellerId === teamId) throw fail(400, 'El jugador ya está en tu equipo.');
  const leaguePath = competition + '/leagues/' + id;
  const [standings, roster, money] = await Promise.all([
    gameRead(leaguePath + '/standing', session, fetcher),
    gameRead(leaguePath + '/teams/' + sellerId, session, fetcher),
    gameRead(competition + '/teams/' + teamId + '/money', session, fetcher),
  ]);
  if (!list(standings).some(row => standingTeamId(row) === sellerId)) {
    throw fail(409, 'El equipo del jugador ya no figura en esta liga.');
  }
  const player = rosterEntry(roster, playerId, slotId);
  const slot = player?.playerTeam ?? player;
  const currentPrice = numeric(slot?.buyoutClause ?? slot?.releaseClause ?? slot?.clauseValue);
  if (!positiveAmount(currentPrice) || currentPrice !== amount) {
    throw fail(409, 'La propiedad o el importe de la cláusula ha cambiado. Vuelve a abrir la plantilla rival.');
  }
  if ([true, 'true', 1, '1'].includes(slot.isShielded) || Date.parse(slot.shieldedEndDate) > Date.now()) {
    throw fail(409, 'El jugador está blindado.');
  }
  if (Date.parse(slot.buyoutClauseLockedEndTime) > Date.now()) {
    throw fail(409, 'La cláusula todavía está bloqueada.');
  }
  const balance = numeric(money.teamMoney ?? money.balance ?? money.money ?? money.availableMoney);
  if (balance === null) throw fail(502, 'No se ha podido comprobar el saldo de tu equipo.');
  if (balance < amount) throw fail(409, 'Tu saldo actual no cubre la cláusula.');
  return {
    path: competition + '/league/' + id + '/buyout/' + slotId + '/pay',
    method: 'POST',
    body: {buyoutClauseToPay: amount},
  };
}

const writeErrors = {
  '030.01.17': 'Los clausulazos se reabren cuando empieza la jornada.',
  '030.01.99': 'Ya tienes una oferta pendiente por este jugador.',
};

async function ownPlayerAction(input, member, session, fetcher) {
  const {id, teamId, league} = member;
  const {action, playerId, slotId, amount, previousClause} = input;
  if (!validId(slotId)) throw fail(400, 'No se ha identificado al jugador de tu plantilla.');
  const leaguePath = competition + '/league/' + id;
  const selling = action === 'list-player';
  const shielding = action === 'shield';
  const contextPath = selling ? leaguePath + '/market' : shielding ? competition + '/leagues/' + id + '/teams/' + teamId : competition + '/teams/' + teamId + '/money';
  const [roster, context] = await Promise.all([
    gameRead(competition + '/leagues/' + id + '/teams/' + teamId, session, fetcher),
    gameRead(contextPath, session, fetcher),
  ]);
  const player = rosterEntry(roster, playerId, slotId);
  if (!player) throw fail(409, 'El jugador ya no está en tu plantilla. Actualiza la liga.');
  const slot = playerSlot(player);
  if (shielding) {
    if ([true, 'true', 1, '1'].includes(slot.isShielded) || Date.parse(slot.shieldedEndDate) > Date.now()) {
      throw fail(409, 'El jugador ya está blindado.');
    }
    const clause = numeric(slot.buyoutClause ?? slot.releaseClause ?? slot.clauseValue);
    if (!positiveAmount(clause)) throw fail(409, 'Solo se puede blindar a un jugador con la cláusula activa.');
    if (Date.parse(slot.buyoutClauseLockedEndTime) > Date.now()) {
      throw fail(409, 'La cláusula todavía está bloqueada; no hace falta blindaje.');
    }
    // Mismo flujo que la app oficial tras el anuncio: PUT con la ficha.
    return {
      path: leaguePath + '/shield/player',
      method: 'PUT',
      body: {playerId: slotId, rewardedAdType: 'Blindaje', rewardedAd: 1},
    };
  }
  if (selling) {
    const minimum = numeric(masterOf(player).marketValue ?? player.marketValue);
    if (!positiveAmount(minimum)) throw fail(502, 'No se ha podido comprobar el valor de mercado.');
    if (amount < minimum) throw fail(409, 'El precio de salida es inferior al valor de mercado actual.');
    const isActive = row => !(Date.parse(row.expirationDate) <= Date.now());
    const rosterListing = slot.playerMarket ?? player.playerMarket;
    const alreadyListed = (rosterListing?.id && isActive(rosterListing)) || list(context).some(row =>
      String(row.sellerTeam?.id ?? row.sellerTeamId ?? '') === teamId &&
      String(masterOf(row).id ?? row.playerId ?? '') === playerId && isActive(row));
    if (alreadyListed) throw fail(409, 'El jugador ya está anunciado en tu mercado.');
    return {path: leaguePath + '/market/sell', method: 'POST', body: {playerId: slotId, salePrice: amount}};
  }

  const currentClause = numeric(slot.buyoutClause ?? slot.releaseClause ?? slot.clauseValue);
  if (league.config?.features?.buyoutClause === false || !positiveAmount(currentClause)) {
    throw fail(409, 'El jugador no tiene una cláusula que puedas subir.');
  }
  if (currentClause !== previousClause) throw fail(409, 'La cláusula ha cambiado. Actualiza tu plantilla antes de continuar.');
  const balance = numeric(context.teamMoney ?? context.money ?? context.balance ?? context.availableMoney);
  if (balance === null) throw fail(502, 'No se ha podido comprobar el saldo de tu equipo.');
  if (amount > balance) throw fail(409, 'Tu saldo actual no cubre el aumento de cláusula.');
  if (!Number.isSafeInteger(currentClause + amount * 2)) throw fail(400, 'El importe es demasiado alto.');
  return {
    path: leaguePath + '/buyout/player',
    method: 'PUT',
    body: {playerId: slotId, factor: 2, valueToIncrease: amount * 2},
  };
}

async function submitLeagueAction(input, session, fetcher) {
  const {action, leagueId, playerId, amount} = input ?? {};
  const reward = action === 'reward';
  const manage = ['unlist-player', 'accept-offer', 'reject-offer', 'cancel-offer', 'cancel-bid', 'direct-offer'].includes(action);
  if (!['bid', 'offer', 'clause', 'reward', 'list-player', 'raise-clause', 'shield',
        'unlist-player', 'accept-offer', 'reject-offer', 'cancel-offer', 'cancel-bid', 'direct-offer'].includes(action) || !validId(leagueId) ||
      (!reward && !manage && action !== 'shield' && (!validId(playerId) || !positiveAmount(amount))) ||
      (action === 'shield' && !validId(playerId)) ||
      (action === 'accept-offer' && !positiveAmount(amount)) ||
      (manage && playerId !== undefined && !validId(playerId))) {
    throw fail(400, 'Operación, jugador o importe no válido.');
  }
  const member = await leagueMember(leagueId, session, fetcher);
  const lock = leagueId + '/' + member.teamId;
  if (leagueActionsInFlight.has(lock)) throw fail(409, 'Ya hay una operación en curso en esta liga.');
  leagueActionsInFlight.add(lock);
  try {
    if (reward) {
      return claimDailyReward(member, session, fetcher);
    }
    let operation;
    if (action === 'clause') operation = await clauseAction(input, member, session, fetcher);
    else if (action === 'direct-offer') operation = await directOfferAction(input, member, session, fetcher);
    else if (action === 'list-player' || action === 'raise-clause' || action === 'shield') operation = await ownPlayerAction(input, member, session, fetcher);
    else if (manage) operation = await marketManageAction(input, member, session, fetcher);
    else operation = await marketAction(input, member, session, fetcher);
    const {path, method, body} = operation;
    const response = await official(path, session, fetcher, {method, body})
      .catch(() => { throw fail(502, 'No se pudo confirmar la operación. Actualiza tu liga para comprobar el resultado.'); });
    if (response.status === 401) throw fail(401, 'Tu acceso ha caducado. Conecta de nuevo tu cuenta.');
    if (response.status >= 500) throw fail(502, 'LALIGA no confirmó la operación. Actualiza tu liga para comprobar el resultado.');
    if (!response.ok) {
      const error = await upstreamJson(response);
      throw fail(409, writeErrors[String(error?.errorCode)] ||
        'LALIGA rechazó la operación. Revisa el saldo, el estado del jugador y las reglas de la liga.');
    }
  } finally {
    leagueActionsInFlight.delete(lock);
  }
}

async function leagueEndpoint(request, url, session, fetcher, headers) {
  if (request.method === 'GET') {
    const leagueId = url.searchParams.get('id');
    if (!validId(leagueId)) throw fail(400, 'Selecciona una liga válida.');
    const member = await leagueMember(leagueId, session, fetcher);
    return new Response(JSON.stringify({teamId: member.teamId, reward: await leagueReward(member, session, fetcher)}), {headers});
  }

  let body;
  try {
    body = await request.json();
  } catch {
    throw fail(400, 'Envía una operación en formato JSON.');
  }
  const result = await submitLeagueAction(body, session, fetcher);
  return new Response(JSON.stringify({ok: true, ...(result || {})}), {headers});
}

export async function handleApi(request,env,fetcher=fetch){const url=new URL(request.url);const headers=new Headers({'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff'});try{
 const origin=request.headers.get('origin');const assistantRoute=url.pathname.startsWith('/api/assistant/')&&url.pathname!=='/api/assistant/pair'&&url.pathname!=='/api/assistant/relay';if(!['GET','HEAD'].includes(request.method)&&!assistantRoute&&origin!==url.origin)return json({error:'La solicitud debe proceder de esta página.'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204});
 if(url.pathname==='/api/health')return json({ok:true,version:'2.0.0',authConfigured:!!env.SESSION_SECRET});
 if(url.pathname==='/api/auth/start'){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);
  const state=random(24),verifier=random(48);const challenge=b64(await crypto.subtle.digest('SHA-256',encoder.encode(verifier)));const pending={state,verifier,until:Date.now()+900000,remember:url.searchParams.get('remember')==='1',owner:request.headers.get('oai-authenticated-user-id')||''};
  const sealedState=await seal(pending,env);headers.append('set-cookie',cookie('__Secure-lg_p',sealedState,900));const params=new URLSearchParams({p:POLICY,client_id:CLIENT,response_type:'code',redirect_uri:REDIRECT,scope:'openid offline_access',code_challenge:challenge,code_challenge_method:'S256',state:sealedState,nonce:state});headers.set('location',IDP+'authorize?'+params);return new Response(null,{status:302,headers});
 }
 if(url.pathname==='/api/auth'&&request.method==='POST'){
  if(Number(request.headers.get('content-length'))>20000)return json({error:'La URL de autorización es demasiado larga.'},413);
  const body=await request.json();
  let redirect;try{redirect=new URL(String(body.redirect||'').trim())}catch{return json({error:'Pega la URL authredirect completa, con code y state.'},400)}
  if(redirect.protocol!=='authredirect:'||redirect.hostname!=='com.lfp.laligafantasy'||!redirect.searchParams.get('code')||!redirect.searchParams.get('state'))return json({error:'La URL no corresponde a este acceso. Comprueba code y state o inicia de nuevo.'},400);
  // El estado sellado permite completar el acceso en otro navegador: lleva el
  // verificador PKCE cifrado con SESSION_SECRET y caduca a los 15 minutos.
  // La cookie sigue valiendo para accesos iniciados antes de este cambio.
  let pending=await unseal(redirect.searchParams.get('state'),env);
  if(!pending){pending=await unseal(cookies(request)['__Secure-lg_p'],env);if(pending&&redirect.searchParams.get('state')!==pending.state)pending=null}
  if(!pending||!pending.verifier||!pending.state)return json({error:'El acceso ha caducado. Vuelve a abrir el login oficial.'},400);
  const completingOwner=request.headers.get('oai-authenticated-user-id')||'';
  if(pending.owner&&completingOwner&&pending.owner!==completingOwner)return json({error:'El acceso pertenece a otra sesión.'},403);
  const raw=await tokenRequest({grant_type:'authorization_code',code:redirect.searchParams.get('code'),redirect_uri:REDIRECT,code_verifier:pending.verifier},fetcher);const user=identity(raw);const nonce=claims(raw.id_token||'').nonce;if(nonce&&nonce!==pending.state)return json({error:'No se pudo verificar la autorización. Inicia de nuevo.'},401);
  const s={access:raw.access_token||raw.id_token,refresh:raw.refresh_token||null,expires:expiry(raw),until:Date.now()+(pending.remember?604800000:86400000),owner:completingOwner||pending.owner,managerName:user.name||'Mánager',userId:user.userId,remember:pending.remember};
  const verify=await official('/v1/competition/1/leagues',s,fetcher);if(!verify.ok)return json({error:'La cuenta se ha autorizado, pero LALIGA Fantasy no reconoce la sesión. Vuelve a conectar.'},401);
  await setSession(headers,s,env);return new Response(JSON.stringify(sessionInfo(s)),{headers});
 }
 if(url.pathname==='/api/auth'&&request.method==='DELETE'){clearSession(headers);return new Response(JSON.stringify({authenticated:false}),{headers})}
 if(url.pathname==='/api/auth'&&request.method==='GET'){const s=await sessionFrom(request,env,fetcher,headers);return new Response(JSON.stringify(sessionInfo(s)),{headers})}
 if(url.pathname==='/api/assistant/pair'){
  if(request.method!=='POST')return json({error:'Método no admitido.'},405);
  const session=await sessionFrom(request,env,fetcher,headers);
  if(!session)return json({error:'Conecta tu cuenta para vincular el asistente.'},401);
  const code=await seal({kind:'assistant-pair',session,until:Math.min(session.until,Date.now()+300000)},env);
  return json({code,expiresInSeconds:300,sessionExpiresAt:new Date(session.until).toISOString()},200,headers);
 }
 if(url.pathname==='/api/assistant/relay'&&request.method==='GET'){
  const topic=String(url.searchParams.get('topic')||'');
  if(!/^laguia-[A-Za-z0-9_-]{16,64}$/.test(topic))return json({error:'Solicitud de vinculación no válida.'},400);
  const since=String(url.searchParams.get('since')||'10m');
  const res=await fetcher('https://ntfy.sh/'+topic+'/json?poll=1&since='+encodeURIComponent(since));
  const text=res.ok?await res.text():'';
  const messages=text.split('\n').filter(Boolean).map(line=>{try{const event=JSON.parse(line);return event.event==='message'?event.message:null}catch{return null}}).filter(Boolean);
  return json({messages},200,headers);
 }
 if(url.pathname==='/api/assistant/relay'){
  if(request.method!=='POST')return json({error:'Método no admitido.'},405);
  const session=await sessionFrom(request,env,fetcher,headers);
  if(!session)return json({error:'Conecta tu cuenta para vincular el asistente.'},401);
  const body=await request.json().catch(()=>null);
  const topic=String(body?.topic||'');const payload=String(body?.payload||'');
  if(!/^laguia-[A-Za-z0-9_-]{16,64}$/.test(topic)||!payload||payload.length>12000)return json({error:'Solicitud de vinculación no válida.'},400);
  const sent=await fetcher('https://ntfy.sh/'+topic,{method:'POST',headers:{'content-type':'text/plain'},body:payload});
  if(!sent.ok)return json({error:'No se pudo entregar la vinculación. Inténtalo de nuevo.'},502);
  return json({ok:true},200,headers);
 }
 if(url.pathname==='/api/assistant/exchange'){
  if(request.method!=='POST')return json({error:'Método no admitido.'},405);
  const body=await request.json().catch(()=>null);
  const payload=await unseal(String(body?.code||''),env);
  if(!payload||payload.kind!=='assistant-pair'||!payload.session)return json({error:'El código de vinculación no es válido o ha caducado. Genera otro desde Ajustes.'},401);
  const token=await seal({kind:'assistant',session:payload.session,until:payload.session.until},env);
  return json({token,expiresAt:new Date(payload.session.until).toISOString()},200,headers);
 }
 if(url.pathname==='/api/assistant/session'){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);
  const session=await assistantSession(request,env,fetcher,headers);
  if(!session)return json({error:'El token de asistente no es válido o ha caducado. Vincula de nuevo tu cuenta.'},401);
  return new Response(JSON.stringify(sessionInfo(session)),{headers});
 }
 if(url.pathname==='/api/assistant/league'){
  if(!['GET','POST'].includes(request.method))return json({error:'Método no admitido.'},405);
  const session=await assistantSession(request,env,fetcher,headers);
  if(!session)return json({error:'El token de asistente no es válido o ha caducado. Vincula de nuevo tu cuenta.'},401);
  try{return await leagueEndpoint(request,url,session,fetcher,headers)}
  catch(error){throw error}
 }
 if(url.pathname==='/api/league'){
  if(!['GET','POST'].includes(request.method))return json({error:'Método no admitido.'},405);
  const session=await sessionFrom(request,env,fetcher,headers);
  if(!session)return new Response(JSON.stringify({error:'Conecta tu cuenta para gestionar tu liga.'}),{status:401,headers});
  try{return await leagueEndpoint(request,url,session,fetcher,headers)}
  catch(error){if(error.status===401)clearSession(headers);throw error}
 }
 if(url.pathname==='/api/daily-changes'){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);
  const ids=[...new Set(String(url.searchParams.get('ids')||'').split(',').map(id=>id.trim()).filter(id=>validId(id)))].slice(0,40);
  if(!ids.length)return json({error:'Jugadores no válidos.'},400);
  const changes={};
  // Tope de tiempo: se devuelve lo consultado y el resto queda como null.
  const deadline=Date.now()+8000;
  for(let start=0;start<ids.length&&Date.now()<deadline;start+=10){
   await Promise.all(ids.slice(start,start+10).map(async id=>{
    changes[id]=await playerDailyChange(id,fetcher).catch(()=>null);
   }));
  }
  for(const id of ids)changes[id]??=null;
  return json({changes},200,{'cache-control':'public, max-age=300, stale-while-revalidate=300'});
 }
 if(url.pathname==='/api/ff'&&url.searchParams.has('player')){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);
  const slug=url.searchParams.get('player');
  if(!/^[a-z0-9-]{1,100}$/.test(slug))return json({error:'Jugador no válido.'},400);
  const profile=await footballFantasyPlayer(slug,fetcher);
  return json(profile,200,{'cache-control':'public, max-age=300, stale-while-revalidate=300'});
 }
 if(url.pathname==='/api/ff'&&url.searchParams.has('team')){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);
  const slug=url.searchParams.get('team');
  if(!/^[a-z0-9-]{1,70}$/.test(slug))return json({error:'Equipo no válido.'},400);
  const stats=await footballFantasyTeam(slug,fetcher);
  if(!stats)return json({error:'FútbolFantasy no publica datos de ese equipo para la jornada.'},404);
  return json(stats,200,{'cache-control':'public, max-age=300, stale-while-revalidate=300'});
 }
 if(url.pathname==='/api/ff'){
  if(request.method!=='GET')return json({error:'Método no admitido.'},405);const r=await fetcher('https://laguia-fantasy.vercel.app/api/titularidad',{headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});if(!r.ok)return json({error:'FútbolFantasy no está disponible. Se conservan los últimos datos con su fecha.'},502);headers.set('cache-control','public, max-age=300');return new Response(r.body,{headers});
 }
 if(url.pathname!=='/api/data'&&url.pathname!=='/api/assistant/data')return json({error:'Ruta no encontrada.'},404);
 const path=url.searchParams.get('path')||'';const publicPath=/^\/v1\/competition\/1\/(players|player\/[\w-]+(?:\/market-value)?|week\/current|calendar)$/.test(path)||path==='/v3/teams-master';
 const privateRead=path==='/v4/user/me'||/^\/v1\/competition\/1\/(leagues|leagues\/[\w-]+\/(standing(?:\/\d{1,2})?|teams(?:\/[\w-]+)?|activity\/\d{1,3})|league\/[\w-]+\/(market(?:\/history)?|playerTeam\/[\w-]+\/offer|player-team\/[\w-]+\/check-shield)|player\/[\w-]+\/league\/[\w-]+|teams\/[\w-]+\/(money|lineup(?:\/week\/\d{1,2})?))$/.test(path);
 const lineup=path.match(/^\/v1\/competition\/1\/teams\/([\w-]+)\/lineup$/);
 if(!publicPath&&!privateRead)return json({error:'Consulta no admitida.'},400);
 const assistantData=url.pathname==='/api/assistant/data';const s=assistantData?await assistantSession(request,env,fetcher,headers):publicPath?null:await sessionFrom(request,env,fetcher,headers);if((assistantData||!publicPath)&&!s)return new Response(JSON.stringify({error:assistantData?'El token de asistente no es válido o ha caducado. Vincula de nuevo tu cuenta.':'Tu acceso ha caducado. Vuelve a conectar tu cuenta.',authenticated:false}),{status:401,headers});
 let options={};
 if(request.method==='PUT'&&lineup){
  const selectedLeague=url.searchParams.get('leagueId');
  if(selectedLeague!==null&&!validId(selectedLeague))return json({error:'Liga no válida.'},400);
  const member=selectedLeague?await leagueMember(selectedLeague,s,fetcher):null;
  if(member&&member.teamId!==lineup[1])return json({error:'Selecciona tu equipo de esta liga.'},403);
  const own=member?.league??await verifyOwnTeam(lineup[1],s,fetcher);const body=await request.json();const formation=body.tactical_formation;const permitted=['3-4-3','3-5-2','4-3-3','4-4-2','4-5-1','5-3-2','5-4-1'];if(!Array.isArray(formation)||!permitted.includes(formation.join('-')))return json({error:'Formación no válida.'},400);
  const groups=[['goalkeeper',1],['defender',formation[0]],['midfield',formation[1]],['striker',formation[2]]];const ids=[];for(const [g,count]of groups){const selected=g==='goalkeeper'?[body[g]]:body[g];if(!Array.isArray(selected)||selected.length!==count||selected.some(id=>!safeId(id)))return json({error:'Selecciona once jugadores en sus posiciones.'},400);ids.push(...selected.map(String))}if(new Set(ids).size!==11)return json({error:'Los once jugadores deben ser distintos.'},400);
  const leagueId=selectedLeague??String(own.leagueId??own.id);const rosterResponse=await official('/v1/competition/1/leagues/'+leagueId+'/teams/'+lineup[1],s,fetcher);if(!rosterResponse.ok)return json({error:'No se pudo verificar tu plantilla actual.'},502);const roster=list(await rosterResponse.json());const rosterById=new Map(roster.map(p=>[String(p.playerTeamId??p.id),p]));if(ids.some(id=>!rosterById.has(id)))return json({error:'Alguno de los jugadores ya no está en tu plantilla. Actualiza antes de guardar.'},409);
  for(let pos=0;pos<groups.length;pos++){const group=groups[pos][0];const chosen=group==='goalkeeper'?[body[group]]:body[group];for(const id of chosen){const row=rosterById.get(String(id));const master=row.playerMaster||row.player?.playerMaster||row.player||row;if(Number(master.positionId)!==pos+1)return json({error:'La posición de algún jugador no coincide con el puesto seleccionado.'},400)}}
  options={method:'PUT',body:Object.fromEntries(['goalkeeper','defender','midfield','striker','tactical_formation'].map(k=>[k,body[k]]))};
 }else if(request.method!=='GET')return json({error:'Método no admitido.'},405);
 const week=url.searchParams.get('weekNumber');const route=path+(week&&/^\d{1,2}$/.test(week)?'?weekNumber='+week:'');const response=await official(route,s,fetcher,options);if(!response.ok){if(response.status===401&&s){clearSession(headers);return new Response(JSON.stringify({error:'LALIGA ha revocado la sesión. Conecta de nuevo tu cuenta.'}),{status:401,headers})}return new Response(JSON.stringify({error:response.status>=500?'LALIGA no está disponible temporalmente.':'LALIGA no ha aceptado la consulta ('+response.status+').'}),{status:response.status,headers})}
 if(publicPath&&!assistantData)headers.set('cache-control','public, max-age=180');return new Response(response.body,{status:response.status,headers});
 }catch(error){return new Response(JSON.stringify({error:error.status?error.message:'No se pudo conectar con el servicio. Vuelve a intentarlo.'}),{status:error.status||502,headers})}}
