import test from 'node:test';
import assert from 'node:assert/strict';
import {handleApi} from '../server/api.js';

const env = {SESSION_SECRET: 'test-secret-with-at-least-32-bytes!!'};
const b64 = bytes => Buffer.from(bytes).toString('base64url');

async function startLogin() {
  const response = await handleApi(
    new Request('https://laguia.example/api/auth/start?remember=1'),
    env,
    async () => { throw new Error('no debe llamar a la red'); },
  );
  assert.equal(response.status, 302);
  const location = new URL(response.headers.get('location'));
  return {
    state: location.searchParams.get('state'),
    challenge: location.searchParams.get('code_challenge'),
    cookie: response.headers.get('set-cookie'),
  };
}

test('el acceso puede completarse en otro navegador con el estado sellado', async () => {
  const {state, challenge} = await startLogin();
  assert.ok(state.length > 100, 'el estado lleva el verificador sellado');

  let verifier;
  const fetcher = async (url, options = {}) => {
    if (String(url).includes('/token')) {
      verifier = new URLSearchParams(options.body).get('code_verifier');
      const header = b64(JSON.stringify({alg: 'none'}));
      const payload = b64(JSON.stringify({name: 'Alejandro', sub: 'user-1'}));
      return Response.json({access_token: `${header}.${payload}.`, refresh_token: 'refresh', expires_in: 3600});
    }
    return Response.json({leagues: []});
  };

  // Sin la cookie del navegador que inició el acceso: otro navegador.
  const response = await handleApi(
    new Request('https://laguia.example/api/auth', {
      method: 'POST',
      headers: {origin: 'https://laguia.example', 'content-type': 'application/json'},
      body: JSON.stringify({redirect: `authredirect://com.lfp.laligafantasy?code=abc&state=${encodeURIComponent(state)}`}),
    }),
    env,
    fetcher,
  );

  assert.equal(response.status, 200);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  assert.equal(b64(new Uint8Array(digest)), challenge);
  const body = await response.json();
  assert.equal(body.authenticated, true);
  assert.equal(body.remember, true);
});

test('un estado manipulado no completa el acceso', async () => {
  const {state} = await startLogin();
  const tampered = state.slice(0, -2) + (state.endsWith('AA') ? 'BB' : 'AA');
  const response = await handleApi(
    new Request('https://laguia.example/api/auth', {
      method: 'POST',
      headers: {origin: 'https://laguia.example', 'content-type': 'application/json'},
      body: JSON.stringify({redirect: `authredirect://com.lfp.laligafantasy?code=abc&state=${encodeURIComponent(tampered)}`}),
    }),
    env,
    async () => { throw new Error('no debe canjear el código'); },
  );
  assert.equal(response.status, 400);
});
