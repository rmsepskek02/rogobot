// Worker 진입점(라우팅/인증) 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { getKey } from '../src/response.js';

function makeEnv() {
  const store = new Map();
  return {
    BOT_SECRET_NEW: 'test-secret',
    WORKER_BASE: 'https://example.workers.dev',
    KVKV: {
      get: async (k) => store.get(k) ?? null,
      put: async (k, v) => { store.set(k, v); },
    },
    _store: store,
  };
}

function req(path, { method = 'GET', secret, body } = {}) {
  const headers = {};
  if (secret) headers['X-Bot-Secret'] = secret;
  if (body) headers['content-type'] = 'application/json';
  return new Request('https://example.workers.dev' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

test('getKey는 12자리 영숫자를 만든다', () => {
  for (let i = 0; i < 100; i++) assert.match(getKey(), /^[A-Za-z0-9]{12}$/);
});

test('/bot은 시크릿 없으면 401', async () => {
  const res = await worker.fetch(req('/bot', { method: 'POST', body: { room: 'r', msg: '!주사위', sender: 's', isGroupChat: false } }), makeEnv());
  assert.equal(res.status, 401);
});

test('/bot은 올바른 시크릿이면 명령어를 처리한다', async () => {
  const res = await worker.fetch(req('/bot', { method: 'POST', secret: 'test-secret', body: { room: 'r', msg: '!주사위', sender: 's', isGroupChat: false } }), makeEnv());
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.match(data.reply, /^주사위 결과 : [1-6]$/);
});

test('/bot은 일반 대화에 reply null을 반환한다', async () => {
  const res = await worker.fetch(req('/bot', { method: 'POST', secret: 'test-secret', body: { room: 'r', msg: '안녕', sender: 's', isGroupChat: false } }), makeEnv());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).reply, null);
});

test('/s는 시크릿 없으면 401, 있으면 12자리 키를 발급한다', async () => {
  const env = makeEnv();
  const denied = await worker.fetch(req('/s', { method: 'POST', body: { image: 'aGVsbG8=' } }), env);
  assert.equal(denied.status, 401);

  const ok = await worker.fetch(req('/s', { method: 'POST', secret: 'test-secret', body: { image: 'aGVsbG8=' } }), env);
  assert.equal(ok.status, 200);
  assert.match(await ok.text(), /^[A-Za-z0-9]{12}$/);
});

test('/g는 없는 키와 잘못된 키에 404', async () => {
  const env = makeEnv();
  assert.equal((await worker.fetch(req('/g/ABCDEFGHIJKL'), env)).status, 404);
  assert.equal((await worker.fetch(req('/g/ab'), env)).status, 404);
  assert.equal((await worker.fetch(req('/g/bad!key!'), env)).status, 404);
});

test('/e는 OG HTML을 반환하고 잘못된 키는 404', async () => {
  const env = makeEnv();
  const ok = await worker.fetch(req('/e/CLEARGOLD'), env);
  assert.equal(ok.status, 200);
  assert.ok((await ok.text()).includes('og:image'));
  assert.equal((await worker.fetch(req('/e/bad!key!'), env)).status, 404);
});

test('알 수 없는 경로는 404', async () => {
  assert.equal((await worker.fetch(req('/nope'), makeEnv())).status, 404);
});
