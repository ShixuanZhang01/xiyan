import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import test from 'node:test';
import { processQueue } from './worker.mjs';

const pixels = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
const answer = { summary: 'A synthetic test image was processed.' };
const firstId = 'qtest1234';
const secondId = 'qtest5678';

function git(repo, ...args) {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function job(id, asked, photos = ['kyrj/ph/test-image.png']) {
  return { app: 'kyrj', v: 1, id, kind: 'skin', status: 'waiting', prompt: 'Synthetic request.', asked, photos, answer: null };
}

async function fixture(t, firstPhotos) {
  const root = await realpath(tmpdir());
  const folder = await mkdtemp(join(root, 'xiyan-worker-test-'));
  t.after(async () => {
    const target = await realpath(folder);
    const path = relative(root, target);
    if (!isAbsolute(path) && /^xiyan-worker-test-[a-z0-9]+$/i.test(path)) {
      await rm(target, { recursive: true });
    }
  });
  const repo = join(folder, 'seed');
  await mkdir(repo);
  await mkdir(join(repo, 'kyrj/ai'), { recursive: true });
  await mkdir(join(repo, 'kyrj/ph'), { recursive: true });
  await writeFile(join(repo, 'kyrj/ph/test-image.png'), pixels);
  await writeFile(join(repo, 'kyrj/ph/other-image.png'), pixels);
  await writeFile(join(repo, `kyrj/ai/${firstId}.json`), JSON.stringify(job(firstId, '2026-01-01', firstPhotos)));
  await writeFile(join(repo, `kyrj/ai/${secondId}.json`), JSON.stringify(job(secondId, '2026-01-02')));
  git(repo, 'init', '-b', 'main');
  git(repo, 'add', '.');
  git(repo, '-c', 'user.name=Synthetic', '-c', 'user.email=synthetic@example.invalid', 'commit', '-m', 'Synthetic queue');
  return { folder, repo };
}

test('inspection calls no model, then one task is completed and only its photos reach the model', async t => {
  const { repo } = await fixture(t);
  let modelCalls = 0;
  let stagePath;
  const analyze = async ({ stage, photos, prompt }) => {
    modelCalls++;
    stagePath = stage;
    assert.deepEqual(photos, ['photo-1.png']);
    assert.deepEqual(await readdir(stage), photos);
    assert.deepEqual(await readFile(join(stage, photos[0])), pixels);
    assert.equal(prompt, 'Synthetic request.');
    return answer;
  };
  assert.deepEqual(await processQueue({ repo, analyze }), { state: 'waiting', count: 2, next: firstId });
  assert.equal(modelCalls, 0);
  const saved = await processQueue({ repo, mode: 'analyze', analyze });
  assert.deepEqual(saved, { state: 'saved', job: firstId, remaining: 1 });
  assert.equal(modelCalls, 1);
  await assert.rejects(readdir(stagePath), { code: 'ENOENT' });
  const completed = JSON.parse(await readFile(join(repo, `kyrj/ai/${firstId}.json`), 'utf8'));
  assert.equal(completed.id, firstId);
  assert.equal(completed.status, 'done');
  assert.deepEqual(completed.answer, answer);
  assert.equal(JSON.parse(await readFile(join(repo, `kyrj/ai/${secondId}.json`), 'utf8')).status, 'waiting');
  assert.equal(git(repo, 'diff', '--name-only').trim(), `kyrj/ai/${firstId}.json`);
});

test('rejects a traversal reference before calling the model or changing any task file', async t => {
  const { repo } = await fixture(t, ['kyrj/ph/../ai/job.json']);
  await assert.rejects(processQueue({
    repo, mode: 'analyze', analyze: async () => assert.fail('must not call model'),
  }), /invalid Xiyan photo path/);
  assert.equal(git(repo, 'status', '--porcelain'), '');
});

test('publish fast-forwards the local fake remote with just the selected answer', async t => {
  const { repo, folder } = await fixture(t);
  const fakeRemote = join(folder, 'remote.git');
  const worker = join(folder, 'worker');
  git(repo, 'clone', '--bare', repo, fakeRemote);
  git(repo, 'clone', fakeRemote, worker);
  git(worker, 'config', 'user.name', 'Synthetic');
  git(worker, 'config', 'user.email', 'synthetic@example.invalid');
  const saved = await processQueue({ repo: worker, only: secondId, mode: 'publish', analyze: async () => answer });
  assert.equal(saved.state, 'published');
  assert.equal(saved.job, secondId);
  assert.equal(git(fakeRemote, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'main').trim(), `kyrj/ai/${secondId}.json`);
  assert.equal(JSON.parse(git(fakeRemote, 'show', `main:kyrj/ai/${secondId}.json`)).status, 'done');
  assert.equal(JSON.parse(git(fakeRemote, 'show', `main:kyrj/ai/${firstId}.json`)).status, 'waiting');
});
