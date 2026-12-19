import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';

async function mockLaguia(t, onAction) {
  const actions = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/api/assistant/data') {
      res.writeHead(200, {'content-type': 'application/json'});
      res.end(JSON.stringify({leagues: [{id: 'liga-1', name: '1 Asir', team: {id: 'equipo-1'}}]}));
      return;
    }
    if (url.pathname === '/api/assistant/league' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const action = {at: Date.now(), body: JSON.parse(raw)};
      actions.push(action);
      const reply = onAction(action, actions.length);
      res.writeHead(reply.status, {'content-type': 'application/json'});
      res.end(JSON.stringify(reply.body));
      return;
    }
    res.writeHead(404, {'content-type': 'application/json'});
    res.end(JSON.stringify({error: 'ruta no simulada'}));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return {base: `http://127.0.0.1:${server.address().port}`, actions};
}

function runCli(base, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/laguia.mjs', ...args], {
      cwd: new URL('..', import.meta.url),
      env: {...process.env, LAGUIA_URL: base, LAGUIA_TOKEN: 'token-de-pruebas'},
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => resolve({code, stdout, stderr}));
  });
}

const clauseArgs = target => [
  'accion', 'clause',
  '--jugador', '123', '--ficha', '456', '--vendedor', '789',
  '--importe', '20165350', '--a-las', new Date(target).toISOString(), '--confirmar',
];

test('clausulazo programado: espera al segundo exacto y reintenta solo si sigue bloqueada', async t => {
  const {base, actions} = await mockLaguia(t, (_action, attempt) => attempt === 1
    ? {status: 409, body: {error: 'La cláusula todavía está bloqueada.'}}
    : {status: 200, body: {ok: true}});
  const target = Date.now() + 700;

  const result = await runCli(base, clauseArgs(target));

  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stderr, /Esperando al segundo exacto/);
  assert.deepEqual(JSON.parse(result.stdout), {ok: true});
  assert.equal(actions.length, 2);
  assert.ok(actions[0].at >= target - 25, `disparó ${target - actions[0].at} ms antes`);
  assert.ok(actions[1].at > actions[0].at);
  assert.deepEqual(actions[0].body, {
    action: 'clause', leagueId: 'liga-1', playerId: '123', amount: 20165350,
    sellerId: '789', slotId: '456',
  });
});

test('clausulazo programado: no ejecuta una autorización vieja ni un --a-las sin datos completos', async t => {
  const {base, actions} = await mockLaguia(t, () => ({status: 200, body: {ok: true}}));

  const stale = await runCli(base, clauseArgs(Date.now() - 61000));
  assert.equal(stale.code, 1);
  assert.match(stale.stderr, /autorización vieja/);

  const incomplete = await runCli(base, [
    'accion', 'clause', '--jugador', '123', '--importe', '20165350',
    '--a-las', new Date(Date.now() + 1000).toISOString(), '--confirmar',
  ]);
  assert.equal(incomplete.code, 1);
  assert.match(incomplete.stderr, /Faltan flags: --ficha, --vendedor/);

  const wrongAction = await runCli(base, [
    'accion', 'bid', '--jugador', '123', '--importe', '20165350',
    '--a-las', new Date(Date.now() + 1000).toISOString(), '--confirmar',
  ]);
  assert.equal(wrongAction.code, 1);
  assert.match(wrongAction.stderr, /solo sirve para accion clause/);

  assert.equal(actions.length, 0);
});
