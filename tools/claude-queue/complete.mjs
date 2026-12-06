import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { completeSkinJob } from './queue.mjs';

async function readJson(path, name) {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`${name} is not valid JSON.`);
  }
}

async function main([jobPath, answerPath, outputPath, ...extra]) {
  if (!jobPath || !answerPath || !outputPath || extra.length > 0) {
    throw new Error('Usage: node complete.mjs <original-job.json> <Claude-answer.json> <new-job.json>');
  }
  const output = resolve(outputPath);
  if ([jobPath, answerPath].some(path => resolve(path) === output)) {
    throw new Error('Choose a new output file. The input files are kept intact.');
  }
  const [job, answer] = await Promise.all([
    readJson(jobPath, 'The original job'),
    readJson(answerPath, 'The Claude answer'),
  ]);
  const completed = completeSkinJob(job, answer);
  await writeFile(output, `${JSON.stringify(completed, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  console.log(`Prepared ${completed.id}. The result has not been uploaded.`);
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const message = error.code === 'EEXIST' ? 'The output file already exists. Choose a new name.' : error.message;
  console.error(message);
  process.exitCode = 1;
}
