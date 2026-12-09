import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { createHandler, DEFAULT_MODEL, DEFAULT_ORIGIN, LIMITS } from './worker.mjs';

const KEY = 'local-test-only-access-key-0123456789abcdef';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfZkAAAAASUVORK5CYII=';

function request(body = { prompt: 'Review these supplied evidence points.' }, options = {}) {
  const headers = new Headers({
    'content-type': 'application/json',
    authorization: 'Bearer ' + KEY,
    origin: DEFAULT_ORIGIN,
    ...options.headers,
  });
  for (const key of options.omit || []) headers.delete(key);
  return new Request(options.url || 'https://xiyan-ai.example.workers.dev/analyze', {
    method: options.method || 'POST', headers,
    body: options.method === 'OPTIONS' || options.method === 'GET' ? undefined
      : options.raw !== undefined ? options.raw : JSON.stringify(body),
  });
}

function fixture(run = async () => ({ choices: [{ message: { content: '{"summary":"Evidence is insufficient to infer causation."}' } }] })) {
  const calls = [];
  return {
    calls,
    env: {
      XIYAN_ACCESS_KEY: KEY,
      AI: { run: async (...args) => { calls.push(structuredClone(args)); return run(...args); } },
    },
  };
}

test('text analysis uses the server model, private binding and object answer', async () => {
  const { env, calls } = fixture();
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: { summary: 'Evidence is insufficient to infer causation.' }, model: DEFAULT_MODEL });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('access-control-allow-origin'), DEFAULT_ORIGIN);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], DEFAULT_MODEL);
  assert.equal(calls[0][1].store, false);
  assert.equal(calls[0][1].stream, false);
  assert.deepEqual(calls[0][1].response_format, { type: 'json_object' });
  assert.deepEqual(calls[0][1].chat_template_kwargs, { enable_thinking: false });
  assert.deepEqual(calls[0][2], { rejectIfBusy: true });
  assert.equal(JSON.stringify(calls).includes(KEY), false);
});

test('photos retain their order and model can only be configured on the Worker', async () => {
  const { env, calls } = fixture();
  env.AI_MODEL = '@cf/example/replacement-model';
  const response = await worker.fetch(request({ prompt: 'Photo 1 is the baseline; Photo 2 is today.', images: [PNG, PNG] }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).model, env.AI_MODEL);
  assert.deepEqual(calls[0][1].messages[1].content.slice(1), [
    { type: 'image_url', image_url: { url: PNG } },
    { type: 'image_url', image_url: { url: PNG } },
  ]);
  assert.equal((await worker.fetch(request({ prompt: 'Review', model: '@cf/other/model' }), env)).status, 400);
  assert.equal(calls.length, 1);
});

test('the App connection test reaches the model without asking for lifestyle records', async () => {
  const { env, calls } = fixture(async (_model, input) => {
    const content = input.messages[0].content.startsWith('This is a connection test.')
      ? '{"ok":true}'
      : '{"error":"insufficient_evidence"}';
    return { choices: [{ message: { content } }] };
  });
  const response = await worker.fetch(request({ prompt: 'Output JSON only, nothing else: {"ok":true}' }), env);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).answer, { ok: true });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][1].chat_template_kwargs, { enable_thinking: false });
});

test('photo checks use Gemma direct generation without changing other configured models', async () => {
  const { env, calls } = fixture();
  const images = [PNG];
  assert.equal((await worker.fetch(request({ prompt: 'Review the sample photo', images }), env)).status, 200);
  assert.deepEqual(calls[0][1].chat_template_kwargs, { enable_thinking: false });
  env.AI_MODEL = '@cf/example/replacement-model';
  assert.equal((await worker.fetch(request({ prompt: 'Review the sample photo', images }), env)).status, 200);
  assert.equal(calls[1][1].chat_template_kwargs, undefined);
});

test('unapproved browser origins fail before authentication or inference', async () => {
  const { env, calls } = fixture();
  for (const origin of ['https://shixuanzhang01.github.io.evil.test', 'null', 'http://localhost:8080']) {
    const response = await worker.fetch(request(undefined, { headers: { origin } }), env);
    assert.equal(response.status, 403);
    assert.equal(response.headers.has('access-control-allow-origin'), false);
    assert.equal((await response.json()).error.code, 'origin_not_allowed');
  }
  assert.equal(calls.length, 0);
});

test('only explicitly configured localhost origins are added; wildcards are ignored', async () => {
  const { env } = fixture();
  env.ALLOWED_ORIGINS = 'http://localhost:8080, https://preview.example.test\n* https://bad.example.test/path';
  assert.equal((await worker.fetch(request(undefined, { headers: { origin: 'http://localhost:8080' } }), env)).status, 200);
  assert.equal((await worker.fetch(request(undefined, { headers: { origin: 'http://localhost:8081' } }), env)).status, 403);
  assert.equal((await worker.fetch(request(undefined, { headers: { origin: 'https://bad.example.test' } }), env)).status, 403);
  assert.equal((await worker.fetch(request(undefined, { omit: ['origin'] }), env)).status, 200);
});

test('preflight allows the exact method and headers, without requiring the key', async () => {
  const { env, calls } = fixture();
  const response = await worker.fetch(request(undefined, {
    method: 'OPTIONS', omit: ['authorization'],
    headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'Content-Type, Authorization' },
  }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-methods'), 'POST');
  assert.equal(response.headers.get('access-control-allow-origin'), DEFAULT_ORIGIN);
  const forbidden = await worker.fetch(request(undefined, { method: 'OPTIONS', headers: { 'access-control-request-method': 'DELETE' } }), env);
  assert.equal(forbidden.status, 403);
  assert.equal(calls.length, 0);
});

test('requires a configured strong access key and rejects incorrect credentials', async () => {
  const { env, calls } = fixture();
  for (const secret of [undefined, 'short', ' '.repeat(40)]) {
    assert.equal((await worker.fetch(request(), { ...env, XIYAN_ACCESS_KEY: secret })).status, 503);
  }
  for (const authorization of ['', 'Bearer wrong', 'Basic ' + KEY]) {
    const response = await worker.fetch(request(undefined, { headers: { authorization } }), env);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, 'unauthorized');
  }
  assert.equal(calls.length, 0);
});

test('validates JSON, prompt length, image count, MIME and image data before inference', async () => {
  const { env, calls } = fixture();
  for (const body of [null, [], {}, { prompt: ' ' }, { prompt: 'x'.repeat(LIMITS.promptChars + 1) },
    { prompt: 'Review', images: [PNG, PNG, PNG, PNG] },
    { prompt: 'Review', images: ['https://private.example.test/photo'] },
    { prompt: 'Review', images: [PNG.replace('image/png', 'image/jpeg')] },
    { prompt: 'Review', images: ['data:image/png;base64,not base64'] },
    { prompt: 'Review', images: null }]) {
    assert.equal((await worker.fetch(request(body), env)).status, 400);
  }
  assert.equal((await worker.fetch(request(undefined, { raw: '{not JSON' }), env)).status, 400);
  assert.equal((await worker.fetch(request(undefined, { headers: { 'content-type': 'text/plain' } }), env)).status, 415);
  assert.equal(calls.length, 0);
});

test('rejects oversized declared, actual and decoded-image bodies without calling the model', async () => {
  const { env, calls } = fixture();
  assert.equal((await worker.fetch(request(undefined, { headers: { 'content-length': String(LIMITS.bodyBytes + 1) } }), env)).status, 413);
  assert.equal((await worker.fetch(request(undefined, { raw: ' '.repeat(LIMITS.bodyBytes + 1) }), env)).status, 413);
  const data = Buffer.alloc(LIMITS.imageBytes + 1);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(data);
  const response = await worker.fetch(request({ prompt: 'Review', images: ['data:image/png;base64,' + data.toString('base64')] }), env);
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error.code, 'images_too_large');
  assert.equal(calls.length, 0);
});

test('an unsupported JSON format falls back to plain structured instructions', async () => {
  const { env, calls } = fixture(async (_model, input) => {
    if (input.response_format) throw Object.assign(new Error('response_format json_object is not supported'), { status: 400 });
    return { response: '```json\n{"ok":true}\n```' };
  });
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).answer, { ok: true });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0][1].response_format, { type: 'json_object' });
  assert.equal('response_format' in calls[1][1], false);
});

test('a malformed model reply gets one bounded retry without dropping the original input', async () => {
  const { env, calls } = fixture(async (_model, input) => input.response_format
    ? { choices: [{ message: { content: '' }, finish_reason: 'length' }] }
    : { choices: [{ message: { content: '<think>Internal draft</think>\nAnswer:\n```json\n{"summary":"Review completed."}\n```' } }] });
  const response = await worker.fetch(request({ prompt: 'Review the sample photo', images: [PNG] }), env);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).answer, { summary: 'Review completed.' });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0][1].messages[1], calls[1][1].messages[1]);
  assert.equal('response_format' in calls[1][1], false);
});

test('generic errors are not retried, repeated format failures surface safely', async () => {
  for (const [run, attempts] of [
    [async () => { throw Object.assign(new Error('invalid input: private-photo-name'), { status: 400 }); }, 1],
    [async () => ({ response: 'Not valid JSON. private-health-note' }), 2],
    [async () => ({ response: [] }), 2],
  ]) {
    const { env, calls } = fixture(run);
    const response = await worker.fetch(request(), env);
    assert.ok(response.status >= 500);
    assert.equal(calls.length, attempts);
    assert.equal((await response.text()).includes('private-'), false);
  }
  const { env, calls } = fixture(async () => { throw Object.assign(new Error('response_format is unsupported'), { status: 400 }); });
  assert.equal((await worker.fetch(request(), env)).status, 503);
  assert.equal(calls.length, 2);
});

test('quota exhaustion, capacity and rate limits produce actionable safe errors', async () => {
  for (const [error, status, code] of [
    [new Error('3036: private quota detail'), 429, 'quota_exhausted'],
    [new Error('3040: private busy detail'), 503, 'ai_busy'],
    [Object.assign(new Error('private rate detail'), { status: 429 }), 429, 'rate_limited'],
    [new Error('5035: private model detail'), 503, 'model_unavailable'],
  ]) {
    const { env, calls } = fixture(async () => { throw error; });
    const response = await worker.fetch(request(), env);
    assert.equal(response.status, status);
    const body = await response.json();
    assert.equal(body.error.code, code);
    assert.equal(JSON.stringify(body).includes('private'), false);
    if (code !== 'model_unavailable') {
      assert.ok(body.error.retry_after > 0);
      assert.equal(response.headers.get('retry-after'), String(body.error.retry_after));
    }
    assert.equal(calls.length, 1);
  }
});

test('binding exceptions never leak prompts, secrets or upstream request details', async () => {
  const { env } = fixture(async () => { throw new Error('secret=' + KEY + ' prompt=private-health-note'); });
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 503);
  const body = await response.text();
  assert.equal(body.includes(KEY), false);
  assert.equal(body.includes('private-health-note'), false);
});

test('a stalled inference returns timeout and never automatically retries', async () => {
  const { env, calls } = fixture(() => new Promise(() => {}));
  const response = await createHandler({ timeoutMs: 15 })(request(), env);
  assert.equal(response.status, 504);
  assert.equal((await response.json()).error.code, 'timeout');
  assert.equal(calls.length, 1);
});

test('unknown paths and methods do not call the AI', async () => {
  const { env, calls } = fixture();
  assert.equal((await worker.fetch(request(undefined, { url: 'https://xiyan-ai.example.workers.dev/other' }), env)).status, 404);
  const response = await worker.fetch(request(undefined, { method: 'GET' }), env);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST, OPTIONS');
  assert.equal(calls.length, 0);
});
