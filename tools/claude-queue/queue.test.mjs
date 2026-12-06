import assert from 'node:assert/strict';
import test from 'node:test';
import { completeSkinJob, readWaitingJob } from './queue.mjs';

const waiting = {
  app: 'kyrj',
  type: 'question for Claude Code',
  v: 1,
  id: 'qtest1234',
  kind: 'skin',
  status: 'waiting',
  prompt: 'This is a synthetic connectivity test.',
  photos: ['kyrj/ph/test-image.jpg'],
  answer: null,
};

test('writes a response matching the phone protocol without changing the original job', () => {
  const answer = { summary: 'Synthetic connectivity test succeeded.' };
  const before = structuredClone(waiting);
  const finished = completeSkinJob(waiting, answer, new Date('2026-01-01T01:02:03Z'));
  assert.deepEqual(JSON.parse(JSON.stringify(finished)), {
    ...before,
    status: 'done',
    answer,
    by: 'Claude Code',
    answered: '2026-01-01T01:02:03.000Z',
  });
  assert.deepEqual(waiting, before);
});

test('rejects an invalid ID or a job no longer waiting', () => {
  assert.throws(() => readWaitingJob({ ...waiting, id: '../job' }), /job ID/);
  assert.throws(() => readWaitingJob({ ...waiting, status: 'done' }), /waiting skin photo task/);
});

test('rejects a string, array, or empty summary instead of reporting false success', () => {
  for (const answer of ['{"summary":"test"}', [], { summary: '   ' }]) {
    assert.throws(() => completeSkinJob(waiting, answer), /nonempty summary/);
  }
});
