const JOB_ID = /^q[a-z0-9]{8,30}$/;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function readWaitingJob(value) {
  if (!isObject(value) || value.app !== 'kyrj' || value.v !== 1) {
    throw new Error('Expected a version 1 Xiyan queue job.');
  }
  if (typeof value.id !== 'string' || !JOB_ID.test(value.id)) {
    throw new Error('The job ID is missing or invalid.');
  }
  if (value.kind !== 'skin' || value.status !== 'waiting') {
    throw new Error('The job must be a waiting skin photo task.');
  }
  if (!hasText(value.prompt) || !Array.isArray(value.photos) || !value.photos.every(hasText)) {
    throw new Error('The job must have a prompt and a list of photo paths.');
  }
  for (const field of ['title', 'type', 'howto', 'dev']) {
    if (field in value && typeof value[field] !== 'string') {
      throw new Error(`The job field ${field} must be text.`);
    }
  }
  if ('asked' in value && (!hasText(value.asked) || !Number.isFinite(Date.parse(value.asked)))) {
    throw new Error('The job field asked must be a valid timestamp.');
  }
  return value;
}

export function completeSkinJob(job, answer, when = new Date()) {
  const pending = readWaitingJob(job);
  if (!isObject(answer) || !hasText(answer.summary)) {
    throw new Error('The answer must be a JSON object with a nonempty summary.');
  }
  if (!(when instanceof Date) || !Number.isFinite(when.getTime())) {
    throw new Error('The completion time must be a valid date.');
  }
  return {
    ...pending,
    status: 'done',
    answer,
    by: 'Claude Code',
    answered: when.toISOString(),
  };
}
