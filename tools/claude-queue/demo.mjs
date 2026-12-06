import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = await mkdtemp(join(tmpdir(), 'xiyan-queue-demo-'));
const jobPath = join(folder, 'original-job.json');
const answerPath = join(folder, 'Claude-answer.json');
const outputPath = join(folder, 'new-job.json');

try {
  const job = {
    app: 'kyrj', v: 1, id: 'qtest1234', kind: 'skin', status: 'waiting',
    prompt: 'Synthetic connectivity test. No real photos.', photos: [], answer: null,
  };
  const answer = { summary: 'Synthetic test completed.' };
  await writeFile(jobPath, JSON.stringify(job));
  await writeFile(answerPath, JSON.stringify(answer));

  const script = fileURLToPath(new URL('./complete.mjs', import.meta.url));
  const run = target => spawnSync(process.execPath, [script, jobPath, answerPath, target], { encoding: 'utf8' });
  const success = run(outputPath);
  assert.equal(success.status, 0, success.stderr);
  const output = await readFile(outputPath, 'utf8');
  const result = JSON.parse(output);
  assert.equal(result.id, job.id);
  assert.equal(result.status, 'done');
  assert.deepEqual(result.answer, answer);
  assert.equal(run(outputPath).status, 1);
  assert.equal(run(jobPath).status, 1);
  assert.equal(await readFile(outputPath, 'utf8'), output);
  assert.deepEqual(JSON.parse(await readFile(jobPath, 'utf8')), job);
  console.log('Synthetic recovery passed: same ID, done status, answer object, and safe output handling.');
} finally {
  for (const path of [jobPath, answerPath, outputPath]) {
    await unlink(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
  await rmdir(folder);
}
