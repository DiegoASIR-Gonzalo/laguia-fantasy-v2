import test from 'node:test';
import assert from 'node:assert/strict';
import {handleApi} from '../server/api.js';

const env = {SESSION_SECRET: 'secreto-de-pruebas-con-mas-de-32-bytes-para-sellar'};
const b64 = bytes => Buffer.from(bytes).toString('base64url');
const origin = 'https://laguia.example';

async function loginCookie() {
  const start = await handleApi(new Request(origin + '/api/auth/start?remember=1'), env,
    async () => { throw new Error('sin red'); });
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const fetcher = async url => {
    if (String(url).includes('/token')) {
      const header = b64(JSON.stringify({alg: 'none'}));
      const payload = b64(JSON.stringify({name: 'Alejandro', sub: 'user-1'}));
      return Response.json({
        access_token: 'access-1', refresh_token: 'refresh-1',
        id_token: `${header}.${payload}.firma`, expires_in: 3600,
      });
    }
    return Response.json({leagues: [{id: 'liga-1', name: '1 Asir', team: {id: 'equipo-1'}}]});
  };
  const response = await handleApi(new Request(origin + '/api/auth', {
    method: 'POST',
    headers: {origin, 'content-type': 'application/json'},
    body: JSON.stringify({redirect: `authredirect://com.lfp.laligafantasy?code=abc&state=${encodeURIComponent(state)}`}),
  }), env, fetcher);
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  return {cookies, fetcher};
}

test('vincular el asistente: código de 5 minutos, token y lectura con Bearer', async () => {
  const {cookies, fetcher} = await loginCookie();

  const pair = await handleApi(new Request(origin + '/api/assistant/pair', {
    method: 'POST', headers: {origin, cookie: cookies},
  }), env, fetcher);
  assert.equal(pair.status, 200);
  const {code, expiresInSeconds} = await pair.json();
  assert.ok(code.length > 100);
  assert.equal(expiresInSeconds, 300);

  // El canje no usa cookies ni Origin: es para la terminal.
  const exchange = await handleApi(new Request(origin + '/api/assistant/exchange', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({code}),
  }), env, fetcher);
  assert.equal(exchange.status, 200);
  const {token, expiresAt} = await exchange.json();
  assert.ok(token.length > 100);
  assert.ok(Date.parse(expiresAt) > Date.now());

  const session = await handleApi(new Request(origin + '/api/assistant/session', {
    headers: {authorization: 'Bearer ' + token},
  }), env, fetcher);
  assert.equal(session.status, 200);
  assert.equal((await session.json()).authenticated, true);

  const leagues = await handleApi(new Request(
    origin + '/api/assistant/data?path=' + encodeURIComponent('/v1/competition/1/leagues'),
    {headers: {authorization: 'Bearer ' + token}},
  ), env, fetcher);
  assert.equal(leagues.status, 200);
  assert.equal((await leagues.json()).leagues[0].name, '1 Asir');
});

test('sin sesión no hay código y un token manipulado no lee nada', async () => {
  const {fetcher} = await loginCookie();
  const pair = await handleApi(new Request(origin + '/api/assistant/pair', {
    method: 'POST', headers: {origin},
  }), env, fetcher);
  assert.equal(pair.status, 401);

  const exchange = await handleApi(new Request(origin + '/api/assistant/exchange', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({code: 'codigo-inventado'}),
  }), env, fetcher);
  assert.equal(exchange.status, 401);

  const read = await handleApi(new Request(origin + '/api/assistant/session', {
    headers: {authorization: 'Bearer token.manipulado'},
  }), env, fetcher);
  assert.equal(read.status, 401);

  const action = await handleApi(new Request(origin + '/api/assistant/league', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({action: 'reward', leagueId: 'liga-1'}),
  }), env, fetcher);
  assert.equal(action.status, 401);
});

test('relay de vinculación por enlace: exige sesión y reenvía solo a temas válidos', async () => {
  const {cookies} = await loginCookie();
  const sent = [];
  const fetcher = async (url, options) => { sent.push({url: String(url), body: options?.body}); return new Response('ok'); };

  const sinSesion = await handleApi(new Request(origin + '/api/assistant/relay', {
    method: 'POST', headers: {origin, 'content-type': 'application/json'},
    body: JSON.stringify({topic: 'laguia-abcdefghijklmnop', payload: 'cifrado'}),
  }), env, fetcher);
  assert.equal(sinSesion.status, 401);

  const temaMalo = await handleApi(new Request(origin + '/api/assistant/relay', {
    method: 'POST', headers: {origin, cookie: cookies, 'content-type': 'application/json'},
    body: JSON.stringify({topic: 'otro-tema', payload: 'cifrado'}),
  }), env, fetcher);
  assert.equal(temaMalo.status, 400);
  assert.equal(sent.length, 0);

  const ok = await handleApi(new Request(origin + '/api/assistant/relay', {
    method: 'POST', headers: {origin, cookie: cookies, 'content-type': 'application/json'},
    body: JSON.stringify({topic: 'laguia-abcdefghijklmnop', payload: 'cifrado'}),
  }), env, fetcher);
  assert.equal(ok.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://ntfy.sh/laguia-abcdefghijklmnop');
  assert.equal(sent[0].body, 'cifrado');
});
