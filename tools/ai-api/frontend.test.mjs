import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const begin = html.indexOf('const AIP={');
const end = html.indexOf('const str=', begin);
assert.ok(begin >= 0 && end > begin, 'the real AI implementation must be present');
const aiSource = html.slice(begin, end);
const weekBegin = html.indexOf('async function aiWeek(){');
const weekEnd = html.indexOf('\nfunction ccWeek(', weekBegin);
assert.ok(weekBegin >= 0 && weekEnd > weekBegin, 'the weekly analysis entry point must be present');
const weekSource = html.slice(weekBegin, weekEnd);
const reviewSource = html.slice(html.indexOf('const REVIEW_AREAS='), html.indexOf('\n// 「分数怎么算的」'));
const skinBegin = html.indexOf('const skinCheckErrors=new Map();');
const skinEnd = html.indexOf('\nfunction ccSkin(', skinBegin);
assert.ok(skinBegin >= 0 && skinEnd > skinBegin, 'the photo analysis entry point must be present');
const skinSource = html.slice(skinBegin, skinEnd);
const shotSource = html.slice(html.indexOf('const ANG='), html.indexOf('const SPOTS='));
const skinReviewSource = html.slice(html.indexOf('function skinGroupKey('), html.indexOf('/* ---------- 护肤：'));

const key = '0'.repeat(32);
const defaultConfig = () => ({
  p: 'cloudflare', keys: { cloudflare: key }, models: {},
  endpoints: { cloudflare: 'https://ai.example.invalid' },
});
const plain = value => JSON.parse(JSON.stringify(value));
const response = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...headers },
});
const job = (id = 'qabcdefgh1', st = 'sent', bk = 'week') => ({
  id, st, bk, kind: 'week', title: 'Weekly review', at: 100, img: ['photo-kept'],
});

function harness(options = {}) {
  const storage = new Map();
  const calls = [];
  const toasts = [];
  const applied = [];
  const timers = new Map();
  let timerId = 0;
  let failWrites = false;
  let renderCount = 0;
  let syncCount = 0;
  const set = (name, value) => storage.set('kyrj:' + name, JSON.stringify(value));
  set('ai', options.config ?? defaultConfig());
  set('ccq', options.queue ?? []);
  const handlers = {};
  for (const kind of ['Week', 'Meal', 'Skin', 'Care', 'Sup', 'Chk', 'Train']) {
    handlers['cc' + kind] = (answer, j, by) => { applied.push({ answer, job: j, by }); return true; };
  }
  const context = vm.createContext({
    URL, AbortController, console,
    ART: false,
    AISIG: '',
    TODAY: '2026-12-09',
    BRIEF: '',
    S: { busy: {}, aiE: null, days: { kept: { text: 'existing log' } } },
    GH: {},
    LS: {
      get(name) { const raw = storage.get('kyrj:' + name); return raw ? JSON.parse(raw) : null; },
      set(name, value) { if (failWrites) return false; set(name, value); return true; },
    },
    localStorage: { getItem(name) { return storage.get(name) ?? null; } },
    ghCfg: () => ({ repo: 'private/sync' }),
    ghSoon: () => { syncCount++; },
    toast: text => toasts.push(text),
    render: () => { renderCount++; },
    toDataURL: async image => image.dataURL,
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    md: value => value,
    reviewSnapshot: () => ({
      w: { e: '2026-12-09' }, context: { first: '2026-10-01', last: '2026-12-09' },
      all: { logDays: 5 }, sig: 'unchanged-input',
    }),
    reviewLiterature: async day => ({ day, areas: { training: null, skincare: [], food: [] } }),
    weekPrompt: () => 'Summarise the recorded week using the provided evidence.',
    ...(options.context || {}),
    ...handlers,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return options.fetch ? options.fetch(url, init, context) : response({ answer: { summary: 'A useful review' } });
    },
  });
  vm.runInContext(aiSource + '\n' + weekSource + '\n' + shotSource + '\n' + skinSource + '\n' + skinReviewSource + `
    globalThis.api = { AIP, aiCfg, aiWorkerURL, keyBad, aiNow, aiJSON, aiWorkerJSON,
      aiFail, aiBusy, aiBusyT, CCQ, ccWait, ccRetire, ccSave, ccApply, aiWeek, aiSkin, scheduleSkinReview, skinCheckErrors };
  `, context, { filename: 'index-ai-functions.js' });
  return {
    api: context.api, context, storage, calls, toasts, applied, timers, set,
    failWrites(value = true) { failWrites = value; },
    get renders() { return renderCount; },
    get syncs() { return syncCount; },
  };
}

test('one request reviews each photo group, and a timeout releases the next review', async () => {
  const k = '2026-12-08';
  const prev = '2026-12-04';
  const base = '2026-12-01';
  const days = {
    [k]: { skin: { ph: { left: 'latest-left', right: 'latest-right', front: 'evening' }, pm:{front:{d:'pm'}}, ai: { left: { summary: 'Previous result' } } } },
    [prev]: { skin: { ph: { left: 'previous-left', right: 'other-lighting' }, pm:{right:{d:'am'}} } },
    [base]: { skin: { ph: { left: 'oldest-left' } } },
  };
  const resized = [];
  let releaseLeft;
  const leftResponse = new Promise(resolve => { releaseLeft = resolve; });
  const h = harness({
    context: {
      S: { busy: {}, aiE: null, days, tab: 'skin' }, peek: date => days[date],
      sTab: () => 'photo',
      PH: { blob: async id => ({ id }) },
      shrink: async (photo, side, quality) => {
        resized.push({ id: photo.id, side, quality });
        return { dataURL: 'copy-of-' + photo.id };
      },
    },
    fetch: async (_url, init) => JSON.parse(init.body).prompt.startsWith('left')
      ? leftResponse
      : response({ answer: { summary: 'Right photo reviewed' } }),
  });
  vm.runInContext(`
    skinPairImage = async (before, current) => ({dataURL: before.id + '|' + current.id});
    skinPrompt = (_, pairs) => pairs.map(p => p.angle).join('+');
  `, h.context);
  h.api.scheduleSkinReview(k, 'any-any');
  h.api.scheduleSkinReview(k, 'any-any');
  assert.equal(h.timers.size, 1);
  const left = h.api.aiSkin(k, 'any-any');
  const right = h.api.aiSkin(k, 'pm-any');
  await new Promise(resolve => setImmediate(resolve));
  assert.match(h.api.aiBusyT(h.api.aiNow(), 'skin:' + k + ':pm-any'), /other photo/);
  assert.deepEqual(h.calls.map(call => JSON.parse(call.init.body)), [
    { prompt: 'left+right', images: ['previous-left|latest-left', 'copy-of-latest-right'] },
  ]);
  releaseLeft(response({ error: { code: 'timeout' } }, 504));
  await Promise.all([left, right]);
  assert.deepEqual(JSON.parse(h.calls[1].init.body), { prompt: 'front', images: ['copy-of-evening'] });
  assert.deepEqual(resized, ['latest-right', 'evening'].map(id => ({ id, side: 960, quality: .8 })));
  assert.equal(days[k].skin.ai.left.summary, 'Previous result');
  assert.match(h.api.skinCheckErrors.get('skin:' + k + ':any-any'), /took too long/);
  assert.equal(h.api.aiBusy('skin:' + k + ':any-any'), false);
  assert.equal(h.api.aiBusy('skin:' + k + ':pm-any'), false);
  assert.deepEqual(h.applied.map(x => x.job.group), ['pm-any']);
});

test('skin feedback only reports a supported comparison and shows one sourced action per area', () => {
  const day = {skin:{ph:{left:'current'},ai:{}}},saved = [];
  const context = vm.createContext({
    S:{copen:new Set()}, peek:()=>day, save:key=>saved.push(key),
    DATE_RE:/^\d{4}-\d{2}-\d{2}$/, md:String, esc:String, byN:String,
    R:refs=>`<button>${refs.join(',')}</button>`, refIds:refs=>Array.isArray(refs)?refs:[], skv:String,
  });
  const ui = html.slice(html.indexOf('const SKIN_PLAN='),html.indexOf('/* ---------- 文字补充'));
  const util = html.slice(html.indexOf('const str='),html.indexOf('async function aiMeal('));
  const store = html.slice(html.indexOf('function skinAdvice('),html.indexOf('// 提问正文：'));
  vm.runInContext(ui+util+store,context);
  const job = {k:'2026-12-10',ang:'left',pid:'current',cmp:['2026-12-08'],compare:'review',compareLabel:'Morning'};
  const response = {summary:'A few red spots are visible.',comparison_ok:true,vs:'The cluster near the chin looks smaller.',doctor:true,
    advice:[{area:'skincare',do:'Leave the spots alone.',why:'You mentioned picking yesterday.',refs:['aadskin','sportfuel']},
      {area:'food',do:'Add beans to the rice bowl.',refs:['ausfood']},
      {area:'skincare',do:'Duplicate',refs:['nice']}, {area:'training',do:'Unsupported',refs:['nice']}]};
  assert.equal(context.ccSkin(response,job,'AI'),true);
  const markup = context.aiSkinHTML(day.skin.ai.left,'new');
  assert.match(markup,/Overall[\s\S]*red spots[\s\S]*Compare with before[\s\S]*cluster near the chin[\s\S]*2026-12-08 · Morning[\s\S]*Next steps/);
  assert.match(markup,/skin-feedback-risk.*dermatologist/);
  assert.match(markup,/Leave the spots alone.*aadskin/);
  assert.match(markup,/Add beans to the rice bowl.*ausfood/);
  assert.doesNotMatch(markup,/Duplicate|Unsupported|sportfuel|IGA/);
  assert.equal(context.ccSkin({...response,comparison_ok:false,photo_quality:'Different lighting.'},job,'AI'),true);
  assert.doesNotMatch(context.aiSkinHTML(day.skin.ai.left,'new2'),/cluster near the chin|Compared with 2026/);
  assert.equal(context.ccSkin(response,{...job,compare:'conditions',cmp:[]},'AI'),true);
  assert.match(context.aiSkinHTML(day.skin.ai.left,'new3'),/Earlier shots were taken differently/);
  assert.equal(context.ccSkin(response,{...job,pid:'replaced'},'AI'),false);
  assert.equal(saved.length,3);
});

test('one skin prompt pairs each angle with its own earlier photo and carries recent logs', () => {
  const record = (id, d, meals=[]) => ({skin:{ph:{left:id},pm:{left:{d}}},meals,care:[],cardio:0});
  const days={
    '2026-12-01':record('old','am',[{text:'Older meal'}]),
    '2026-12-08':record('match','am',[{text:'Salmon and rice'}]),
    '2026-12-09':record('different','pm'),
    '2026-12-10':record('current','am'),
  };
  const today=days['2026-12-10'].skin;
  Object.assign(today.ph,{right:'new-right','left.2':'retake'});
  Object.assign(today.pm,{right:{d:'am'},'left.2':{d:'am',t:'10:00'}});
  const refs=['aadskin','nice','ausfood','sportfuel','medrnd','aadwork'];
  const context=vm.createContext({
    S:{days}, peek:k=>days[k],
    add:()=> '2026-12-04', allSets:()=>0, planOf:()=> 'A', workoutTitle:()=> 'Strength A',
    SRC:Object.fromEntries(refs.map(id=>[id,[id,'','','evidence note']])),
  });
  const ui=html.slice(html.indexOf('const SKIN_PLAN='),html.indexOf('/* ---------- 文字补充'));
  const util=html.slice(html.indexOf('const str='),html.indexOf('async function aiMeal('));
  vm.runInContext(ui+util+shotSource+skinReviewSource,context);
  const group=context.skinGroups('2026-12-10',today).get('am-any');
  const pairs=context.skinReviewPairs('2026-12-10',group);
  assert.equal(pairs[0].before.k,'2026-12-08');
  assert.equal(pairs[0].current.pid,'retake');
  assert.equal(pairs[1].before,null);
  const request=context.skinPrompt('2026-12-10',pairs,true,true);
  assert.match(request,/left view: image 1 has the 2026-12-08 photo in the left panel[\s\S]*right view: image 2 is current. No comparable earlier shot/);
  assert.match(request,/Salmon and rice[\s\S]*"comparison"/);
  assert.doesNotMatch(request,/Older meal|IGA|Fitzpatrick/);
  assert.match(context.skinPrompt('2026-12-10',pairs,false),/Photo 1 \(2026-12-08\) earlier, Photo 2 \(2026-12-10\) current[\s\S]*Photo 3[\s\S]*Overall, Compare with before, and Next steps/);
});

test('a grouped skin result renders one set of headings and rejects unsupported angles and stale photos', () => {
  const k='2026-12-10',earlier='2026-12-08';
  const days={
    [k]:{skin:{ph:{left:'today-left',right:'today-right'},ai:{left:{summary:'Old per-photo reply'}}}},
    [earlier]:{skin:{ph:{left:'previous-left'}}},
  };
  const context=vm.createContext({
    S:{days,copen:new Set(),busy:{}}, peek:date=>days[date], save:()=>{},
    DATE_RE:/^\d{4}-\d{2}-\d{2}$/, md:String, esc:String, byN:String, phImg:()=>'<img>',
    skinCheckErrors:new Map(), aiBusy:()=>false, aiNow:()=>({img:true}), skv:String,
    R:refs=>`<button>${refs.join(',')}</button>`, refIds:refs=>Array.isArray(refs)?refs:[],
  });
  const ui=html.slice(html.indexOf('const SKIN_PLAN='),html.indexOf('/* ---------- 文字补充'));
  const util=html.slice(html.indexOf('const str='),html.indexOf('async function aiMeal('));
  const store=html.slice(html.indexOf('function skinAdvice('),html.indexOf('// 提问正文：'));
  const render=html.slice(html.indexOf('function skinEntry('),html.indexOf('function logHTML('));
  vm.runInContext(ui+util+store+shotSource+skinReviewSource+render,context);
  const s=days[k].skin,g=context.skinGroups(k,s).get('any-any');
  const j={k,group:g.key,stamp:g.stamp,pairs:context.skinReviewPairs(k,g)};
  const answer={summary:'Red spots stand out near the jaw.',comparison:{angles:['left'],text:'The left jaw looks less red than before.'},
    advice:[{area:'skincare',do:'Leave the spots alone.',why:'Picking came up in your notes.',refs:['aadskin']}]};
  assert.equal(context.ccSkin(answer,j,'AI'),true);
  const markup=context.skinEntry(k),visible=markup.split('<summary>Earlier photo feedback</summary>')[0];
  assert.equal((visible.match(/<h3>Overall<\/h3>/g)||[]).length,1);
  assert.match(visible,/Red spots[\s\S]*left jaw looks less red[\s\S]*Leave the spots alone/);
  assert.match(markup,/Earlier photo feedback<\/summary>[\s\S]*Old per-photo reply/);
  assert.equal(context.ccSkin({...answer,comparison:{angles:['left','right'],text:'Both cheeks are better.'}},j,'AI'),true);
  assert.doesNotMatch(context.aiSkinHTML(s.reviews[g.key],'j'),/Both cheeks/);
  assert.equal(context.ccSkin({...answer,summary:'Review of left side skin photos.'},j,'AI'),false);
  s.ph.right='new-right';
  assert.equal(context.ccSkin(answer,j,'AI'),false);
});

test('every executable inline script parses as JavaScript', () => {
  let count = 0;
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const [, attrs, script] = match;
    if (/\bsrc\s*=/.test(attrs) || /type\s*=\s*["'](?:application\/ld\+json|application\/json)["']/.test(attrs)) continue;
    new vm.Script(script, { filename: `index-inline-${++count}.js` });
  }
  assert.ok(count > 0);
});

test('Worker URL accepts HTTPS origins and local development, with one fixed analysis path', () => {
  const h = harness();
  const accepted = new Map([
    ['https://ai.example.invalid/', 'https://ai.example.invalid'],
    [' https://ai.example.invalid/analyze/ ', 'https://ai.example.invalid'],
    ['http://localhost:8787/analyze', 'http://localhost:8787'],
    ['http://127.0.0.1:8787/', 'http://127.0.0.1:8787'],
    ['http://[::1]:8787/', 'http://[::1]:8787'],
  ]);
  for (const [url, expected] of accepted) assert.equal(h.api.aiWorkerURL(url), expected, url);
  for (const url of ['', 'not a URL', 'http://remote.example/', 'javascript:alert(1)',
    'https://user@ai.example.invalid/', 'https://ai.example.invalid/?debug=1',
    'https://ai.example.invalid/#fragment', 'https://ai.example.invalid/other', 'https://ai.example.invalid/analyze/other']) {
    assert.equal(h.api.aiWorkerURL(url), '', url);
  }
});

test('an invalid configured Worker origin disables analysis before any network request', async () => {
  const config = defaultConfig();
  config.endpoints.cloudflare = 'http://untrusted.example/';
  const h = harness({ config });
  assert.equal(h.api.aiNow(), null);
  await assert.rejects(h.api.aiJSON('Review this', [], job()), error => error.code === 'no_ai');
  assert.equal(h.calls.length, 0);
  assert.match(h.api.keyBad('cloudflare', 'short'), /32/);
});

test('text analysis sends the personal key to POST /analyze and returns the answer directly', async () => {
  const h = harness();
  h.context.S.aiE = { p: 'cloudflare', t: 'previous failure' };
  const answer = await h.api.aiJSON('Review this week', null, job());
  assert.deepEqual(plain(answer), { summary: 'A useful review' });
  assert.equal(h.calls.length, 1);
  const { url, init } = h.calls[0];
  assert.equal(url, 'https://ai.example.invalid/analyze');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.authorization, 'Bearer ' + key);
  assert.equal(init.credentials, 'omit');
  assert.equal(init.cache, 'no-store');
  assert.deepEqual(JSON.parse(init.body), { prompt: 'Review this week', images: [] });
  assert.deepEqual(plain(h.api.CCQ()), []);
  assert.equal(h.syncs, 0, 'direct inference does not require GitHub sync');
  assert.equal(h.context.S.aiE, null);
  assert.equal(h.timers.size, 0);
});

test('photo analysis passes private image data inline, without public image hosting', async () => {
  const h = harness();
  const images = ['data:image/jpeg;base64,AA==', 'data:image/png;base64,AQ=='];
  await h.api.aiJSON('Describe the visible changes', images.map(dataURL => ({ dataURL })), job());
  assert.deepEqual(JSON.parse(h.calls[0].init.body), { prompt: 'Describe the visible changes', images });
  assert.equal(h.calls.length, 1);
  assert.deepEqual(plain(h.api.CCQ()), []);
});

for (const item of [
  { status: 401, code: 'unauthorized', message: 'Invalid key', expected: /Worker access key/ },
  { status: 429, code: 'rate_limited', message: 'Rate limit', retry: 37, expected: /37 seconds/ },
  { status: 429, code: 'quota_exhausted', message: 'The free daily AI allowance is used up.', retry: 3600, expected: /00:00 UTC/ },
  { status: 413, code: 'request_too_large', message: 'Too large', expected: /fewer or smaller photos/ },
  { status: 503, code: 'not_configured', message: 'Configure binding', expected: /AI binding and access key/ },
  { status: 504, code: 'timeout', message: 'Upstream timed out', expected: /took too long.*retry/i },
]) {
  test(`Worker ${item.code} is visible, actionable, and never suggests payment`, async () => {
    const h = harness({ fetch: () => response({ error: { code: item.code, message: item.message, retry_after: item.retry } }, item.status) });
    let failure;
    await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.provider === 'cloudflare' && error.status === item.status; });
    h.api.aiFail(failure);
    assert.match(h.toasts.at(-1), item.expected);
    assert.doesNotMatch(h.toasts.at(-1), /top up|recharge|balance is too low/i);
    assert.equal(h.context.S.aiE.p, 'cloudflare');
    assert.equal(h.timers.size, 0);
    assert.equal(h.calls.length, 1, 'errors must not trigger an unbounded retry');
  });
}

test('a Retry-After response header is used when the error body has no retry delay', async () => {
  const h = harness({ fetch: () => response({ error: { code: 'rate_limited' } }, 429, { 'retry-after': '12' }) });
  let failure;
  await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.retryAfter === 12; });
  h.api.aiFail(failure);
  assert.match(h.toasts.at(-1), /12 seconds/);
});

for (const bad of [null, { answer: [] }, { answer: 'not an object' }, { summary: 'missing answer envelope' }]) {
  test(`an invalid successful answer envelope is rejected (${JSON.stringify(bad)})`, async () => {
    const h = harness({ fetch: () => response(bad) });
    let failure;
    await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.code === 'bad_output' && error.provider === 'cloudflare'; });
    h.api.aiFail(failure);
    assert.match(h.toasts.at(-1), /wrong format/);
    assert.equal(h.timers.size, 0);
  });
}

test('malformed JSON from the endpoint produces a format error, not a saved result', async () => {
  const h = harness({ fetch: () => new Response('<html>unexpected proxy response</html>', { status: 200 }) });
  let failure;
  await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.code === 'bad_output'; });
  h.api.aiFail(failure);
  assert.match(h.toasts.at(-1), /wrong format/);
  assert.equal(h.applied.length, 0);
});

test('browser timeout aborts the request, clears its timer and permits retry', async () => {
  const h = harness({ fetch: (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
  }) });
  const pending = h.api.aiJSON('Review', [], job());
  assert.equal(h.calls.length, 1);
  assert.equal([...h.timers.values()][0].ms, 65000);
  [...h.timers.values()][0].fn();
  let failure;
  await assert.rejects(pending, error => { failure = error; return error.code === 'timeout' && error.provider === 'cloudflare'; });
  assert.equal(h.calls[0].init.signal.aborted, true);
  assert.equal(h.timers.size, 0);
  h.api.aiFail(failure);
  assert.match(h.toasts.at(-1), /tap the analysis button to retry/i);
  assert.equal(h.api.aiBusy('week'), false);
});

test('network failure is attached to the provider that started the request', async () => {
  const h = harness({ fetch: (_url, _init, context) => {
    context.LS.set('ai', { p: 'openai', keys: { openai: 'sk-other-provider-key' }, models: {} });
    throw new TypeError('network disconnected');
  } });
  let failure;
  await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.code === 'network' && error.provider === 'cloudflare'; });
  assert.equal(h.api.aiNow().p, 'openai');
  h.api.aiFail(failure);
  assert.equal(h.context.S.aiE.p, 'cloudflare');
  assert.match(h.toasts.at(-1), /Cloudflare AI/);
  assert.doesNotMatch(h.toasts.at(-1), /GPT/);
});

test('queued work is busy only while Claude Code is the active provider', () => {
  const h = harness({ queue: [job()] });
  assert.equal(h.api.aiBusy('week'), false);
  assert.equal(h.api.aiBusyT(h.api.aiNow(), 'week'), 'Cloudflare AI is checking…');
  h.set('ai', { p: 'cc', keys: {}, models: {} });
  assert.equal(h.api.aiBusy('week'), true);
  assert.match(h.api.aiBusyT(h.api.aiNow(), 'week'), /Waiting for your computer/);
  assert.equal(h.api.aiBusy('train:2026-12-09'), false);
  h.context.S.busy['train:2026-12-09'] = 1;
  assert.equal(h.api.aiBusy('train:2026-12-09'), true, 'in-flight direct work remains protected');
});

test('direct retry retires the same queued question and preserves other tasks and logged data', async () => {
  const h = harness({ queue: [job('qabcdefgh1', 'new'), job('qabcdefgh2', 'sent'), job('qabcdefgh3', 'sent', 'train:2026-12-09')] });
  const before = plain(h.context.S.days);
  await h.api.aiJSON('Review', [], job());
  const remaining = plain(h.api.CCQ());
  assert.equal(remaining.some(j => j.id === 'qabcdefgh1'), false);
  assert.equal(remaining.find(j => j.id === 'qabcdefgh2').st, 'cancel');
  assert.equal(remaining.find(j => j.id === 'qabcdefgh3').st, 'sent');
  assert.deepEqual(remaining.find(j => j.id === 'qabcdefgh2').img, ['photo-kept']);
  assert.deepEqual(plain(h.context.S.days), before);
  assert.equal(h.syncs, 1);
  assert.equal(h.calls.length, 1);
});

test('failure to persist queue retirement prevents the new inference request', async () => {
  const h = harness({ queue: [job()] });
  h.failWrites();
  let failure;
  await assert.rejects(h.api.aiJSON('Review', [], job()), error => { failure = error; return error.code === 'queue_update'; });
  h.api.aiFail(failure);
  assert.equal(h.calls.length, 0);
  assert.equal(h.api.CCQ()[0].st, 'sent');
  assert.match(h.toasts.at(-1), /old queued task/);
});

test('a late Claude result cannot overwrite a cancelled or replaced analysis', () => {
  const stale = job();
  const h = harness({ queue: [{ ...stale, st: 'cancel' }] });
  const result = h.api.ccApply([[stale, { status: 'done', answer: { summary: 'late old answer' } }]]);
  assert.equal(result.n, 0);
  assert.equal(h.applied.length, 0);
  h.set('ccq', []);
  h.api.ccApply([[stale, { status: 'done', answer: { summary: 'deleted task' } }]]);
  assert.equal(h.applied.length, 0);
});

test('a still-pending Claude result continues to use the existing result handler', () => {
  const pending = job();
  const h = harness({ queue: [pending] });
  const result = h.api.ccApply([[pending, { status: 'done', answer: { summary: 'valid queued answer' } }]]);
  assert.equal(result.n, 1);
  assert.equal(h.applied.length, 1);
  assert.equal(h.applied[0].by, 'Claude Code');
});

test('local cancellation wins a sync race but a later successful cleanup can remove it', () => {
  const pending = job();
  const h = harness({ queue: [{ ...pending, st: 'cancel' }] });
  h.api.ccSave([{ ...pending, st: 'done' }], new Set());
  assert.equal(h.api.CCQ()[0].st, 'cancel', 'a pre-cancel sync snapshot cannot revive a finished job');
  h.api.ccSave([pending], new Set([pending.id]));
  assert.equal(h.api.CCQ()[0].st, 'cancel', 'a pre-cancel cleanup cannot erase the cancellation prematurely');
  h.api.ccSave([{ ...pending, st: 'cancel' }], new Set([pending.id]));
  assert.deepEqual(plain(h.api.CCQ()), [], 'a sync that actually observed cancellation completes its cleanup');
});

test('weekly analysis releases its busy state after failure and can be retried successfully', async () => {
  let fail = true;
  const h = harness({ fetch: () => fail
    ? response({ error: { code: 'rate_limited', retry_after: 3 } }, 429)
    : response({ answer: { summary: 'Review recovered' } }) });
  await h.api.aiWeek();
  assert.equal(h.context.S.busy.week, undefined);
  assert.equal(h.api.aiBusy('week'), false);
  assert.equal(h.applied.length, 0);
  assert.match(h.toasts.at(-1), /3 seconds/);
  fail = false;
  await h.api.aiWeek();
  assert.equal(h.context.S.busy.week, undefined);
  assert.equal(h.applied.length, 1);
  assert.equal(h.applied[0].answer.summary, 'Review recovered');
  assert.equal(h.applied[0].by, 'Cloudflare AI');
  assert.equal(h.calls.length, 2);
  assert.ok(h.renders >= 4, 'both attempts render the start and final state');
});

test('review includes older logs, counts real zero spots, and invalidates on changed notes', () => {
  const day = (meals, spots, opts = {}) => ({
    meals: Array.from({ length: meals }, () => ({ text: 'Rice and greens' })),
    f: { n: meals, main: meals, veg: meals, pro: 0, sug: 0, fish: 0, fry: 0 },
    craw: 0, sets: 0, care: 0, cdone: 0, spf: 0, sp: spots,
    sl: null, st: null, skin: spots != null, ph: 0, irr: false, ...opts,
  });
  const days = { '2024-08-05': day(2, 2), '2026-11-29': day(1, null), '2026-12-05': day(3, 0, { craw: 25 }), '2026-12-10': day(9, 4) };
  let notes = 'Morning training fits my schedule.';
  const ctx = vm.createContext({
    S: { days }, TODAY: '2026-12-09', aggMemo: () => k => ({ k, ...days[k] }),
    weekly: e => ({ s: e === '2026-12-09' ? '2026-12-03' : '2026-11-26', e, parts: [['Sleep', null]] }),
    add: () => '2026-12-02', hasData: Boolean, recentNotes: () => notes, liftLines: () => '',
  });
  vm.runInContext(reviewSource, ctx);
  const s = ctx.reviewSnapshot();
  assert.deepEqual([s.all.logDays, s.all.meals, s.context.older.meals, s.previous.meals, s.recent.cardio], [3, 6, 2, 1, 25]);
  assert.deepEqual([s.recent.spots, s.recent.spotDays, s.previous.spotDays], [0, 1, 0]);
  assert.equal(s.context.first, '2024-08-05');
  notes = 'Evening training fits my schedule.';
  assert.notEqual(ctx.reviewSnapshot().sig, s.sig);
});

test('literature misses fall back per topic, and a review saves only applicable source IDs', async () => {
  const calls = [], saves = [];
  const ctx = vm.createContext({
    URL, AbortController, setTimeout, clearTimeout, S: { set: {} }, save: value => saves.push(value),
    arr: value => value || [], SRC: {},
    fetch: async endpoint => {
      const query = endpoint.searchParams.get('query');
      calls.push(query);
      if (query.includes('TITLE:acne')) throw new Error('unavailable');
      if (!query.includes('resistance training')) return response({ resultList: { result: [] } });
      return response({ resultList: { result: [
        { source: 'MED', pmid: '12345678', title: 'Training review', abstractText: '<b>Summary</b> of trial evidence.', pubYear: '2026' },
        { source: 'PPR', id: '123', title: 'Preprint', abstractText: 'Incomplete paper', pubYear: '2026' },
      ] } });
    },
  });
  vm.runInContext(reviewSource, ctx);
  const literature = await ctx.reviewLiterature('2026-12-09');
  assert.equal(calls.length, 3);
  assert.equal(literature.areas.skincare, null);
  assert.deepEqual(plain(literature.areas.food), []);
  assert.equal(literature.areas.training[0].abstract, 'Summary of trial evidence.');
  assert.equal(await ctx.reviewLiterature('2026-12-09').then(() => calls.length), 4);
  const j = { e: '2026-12-09', version: 2, literature };
  const action = (area, refs) => ({ area, do: 'A small step', track: 'Check the logs next week', why: 'Two entries this week', refs });
  const answer = {
    summary: 'Two habits are regularly logged.', skin: 'More checks would help.', limits: 'One count this week.',
    actions: [action('training', ['pm12345678', 'pm999', 'aad24']), action('skincare', ['pm12345678','nice']), action('food', ['cn'])],
  };
  assert.equal(ctx.ccWeek({ ...answer, actions: answer.actions.slice(1) }, j, 'AI'), null);
  assert.equal(ctx.ccWeek(answer, j, 'AI'), true);
  assert.deepEqual(plain(ctx.S.set.wrev.actions.map(a => a.refs)), [['pm12345678'], ['nice'], ['cn']]);
  assert.equal(ctx.S.set.wrev.concern, null);
  assert.deepEqual(saves, ['settings']);
  const concern = { level: 'risk', area: 'skincare', title: 'Recurring irritation', fact: 'You logged irritation on three days.', refs: ['pm12345678'] };
  assert.equal(ctx.ccWeek({ ...answer, concern }, j, 'AI'), true);
  assert.equal(ctx.S.set.wrev.concern.level, 'watch', 'a paper from another area cannot support the red risk label');
  assert.equal(ctx.ccWeek({ ...answer, concern: { ...concern, refs: ['nice'] } }, j, 'AI'), true);
  assert.equal(ctx.S.set.wrev.concern.level, 'risk');
});

test('the weekly skin chart distinguishes zero new spots from a missing count', () => {
  const start = html.indexOf('const insightDate=');
  const end = html.indexOf('function insightData(', start);
  const days = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'];
  const ctx = vm.createContext({
    WD: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    dow: k => (new Date(k).getUTCDay() + 6) % 7, md: v => v, esc: v => v, plu: n => n + ' checks',
    peek: k => k === days[0] ? { skin: { spots: '0' } } : undefined,
  });
  vm.runInContext(html.slice(start, end), ctx);
  const w = { s: days[0], e: days[6], days, logged: 1, ok: false, total: null, parts: [['Food', null]] };
  const markup = ctx.insightOverview({ w, p: { ok: false }, recent: { spotDays: 1, spots: 0 }, previous: { spotDays: 0 } },
    k => ({ sp: k === days[0] ? 0 : null }));
  assert.match(markup, /2026-12-03 · 0 new spots/);
  assert.match(markup, /class="missing" aria-label="2026-12-04 · no count logged"/);
  assert.equal(markup.match(/class="missing"/g).length, 6);
});

test('the Insights chart preserves zeroes and gaps at both date ranges', () => {
 const source = html.slice(html.indexOf('const INS_SERIES='), html.indexOf('function reviewRefPapers('));
 const TODAY = '2026-12-11';
 const S = { tdom:'spots', trange:7 };
 const ctx = vm.createContext({
  TODAY,S,md:String,
  add:(k,n)=>new Date(Date.parse(k)+n*86400000).toISOString().slice(0,10),
 });
 vm.runInContext(source,ctx);
 const G = k=>({sp:k===TODAY?0:k==='2026-12-03'?3:null});
 let markup = ctx.insightTrend(G,{});
 assert.match(markup,/ins-column zero[^>]*aria-label="2026-12-11, 0 spots"/);
 assert.equal(markup.match(/ins-column missing/g).length,6);
 assert.doesNotMatch(markup,/2026-12-03, 3 spots/);
 S.trange=28;
 markup = ctx.insightTrend(G,{});
 assert.match(markup,/aria-label="2026-12-03, 3 spots"/);
 assert.equal(markup.match(/ins-column missing/g).length,26);
 assert.doesNotMatch(markup,/No entries in this period/);
});

test('renaming a custom exercise keeps its history, draft and running rest timer', () => {
  const k='x:dumbell prea', other='x:lat raise';
  const sets=[{w:25,r:7,wu:1,ra:183,rs:90,t:1780000000},{w:30,r:14,ra:180,rs:90,t:1780000210}];
  const state={set:{w:{[k]:30}},days:{today:{sets:{[k]:sets}},yesterday:{sets:{[other]:[{}]}}},pend:{[k]:{w:'32.5',r:'12'}},xtra:{}};
  const fields={
    '#exercise-name':{value:'  Dumbbell   press  '}, '#exercise-name-error':{hidden:true},
    '#tml':{textContent:'Dumbell prea set 1'}, '#rename-exercise':{focus(){}},
  };
  const saved=[], rendered=[];
  const context=vm.createContext({
    EX:{bp:{n:'Bench press'}}, SUPK:{}, DATE_RE:/^\d{4}-\d{2}-\d{2}$/,
    S:state, LOGK:k, TM:{exercise:k,detail:' set 1',end:1780000300000,sec:90,iv:7},
    normNight:()=>({}), save:id=>saved.push(id), $:selector=>fields[selector], toast:()=>{},
    render:()=>rendered.push('page'), paintLog:scroll=>rendered.push(scroll),
  });
  const slice=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
  vm.runInContext([
    slice('const XKEY=', 'function normSets('),
    slice('function normSet(', 'function normNight('),
    slice('const XN=', 'const isT='),
    slice('const LAT=', '\n'),
    slice('const wrx=', '\n'),
    slice('const NLW=', 'function nlParse('),
    slice('function submitExerciseRename(', '// 换课面板'),
    slice('function timerLabel(', 'function startTimer('),
  ].join('\n'),context);
  const timer=context.TM;
  context.submitExerciseRename();
  assert.deepEqual(saved,['settings']);
  assert.deepEqual(rendered,['page',false]);
  assert.equal(vm.runInContext(`exName('${k}')`,context),'Dumbbell press');
  assert.deepEqual(plain(vm.runInContext('nlNames(nlNorm("DUMBBELL  PRESS"))',context)),[k]);
  assert.deepEqual(plain(vm.runInContext('normSet(S.set).exNames',context)),{[k]:'Dumbbell press'});
  assert.equal(state.days.today.sets[k],sets);
  assert.deepEqual(state.pend[k],{w:'32.5',r:'12'});
  assert.equal(state.set.w[k],30);
  assert.equal(context.TM,timer);
  assert.equal(timer.end,1780000300000);
  assert.equal(fields['#tml'].textContent,'Dumbbell press set 1');
  assert.match(context.setExerciseName(k,' Bench Press '),/already in use/);
  assert.match(context.setExerciseName(k,'Lat raise'),/already in use/);
  assert.match(context.setExerciseName('bp','New press'),/custom exercises/);
  assert.equal(saved.length,1);
});

test('removing a planned exercise updates this workout and allows restoring it without losing sets', () => {
  const k='2026-12-10',previous='2026-12-08',future='2026-12-11';
  const rows=[{w:30,r:10,rs:90,t:1780000000},{w:30,r:10,ra:115,t:1780000130}];
  const d={sets:{sq:[{},{},{}],row:rows,'x:lunge':[{},{}]},removedExercises:{},notes:{}};
  const days={[k]:d,[previous]:{sets:{row:[{w:25,r:10}]},removedExercises:{}}};
  const exercises=Object.fromEntries([['sq','Squat',3],['bp','Bench press',3],['row','Barbell row',3],['rdl','Romanian deadlift',2],['plank','Plank',2]].map(([id,n,sets])=>[id,{n,sets,reps:'6–10 reps'}]));
  const saves=[];
  const context=vm.createContext({
    TODAY:k,DATE_RE:/^\d{4}-\d{2}-\d{2}$/, EX:exercises, SES:{A:{n:'Strength A',ex:Object.keys(exercises)}},
    S:{xtra:{},workEdit:k,copen:new Set(),set:{sh:{[k]:1}}}, planOf:()=> 'A', peek:date=>days[date], day:date=>days[date], save:date=>saves.push(date),
    nSets:(date,id)=>date?.sets?.[id]?.length||0, workSets:(_,a)=>a, exEval:()=>null, lastSess:()=>null, allSets:()=>5, tDur:()=>0, tReady:()=>({hold:false}),
    exName:id=>exercises[id]?.n||'Lunge', esc:String, tRange:e=>e.reps, setsShort:()=> '25 × 10', setsShortW:()=>'', md:String, dow:()=>0, WD:['Thu'],
    plu:(n,word)=>n+' '+word+(n===1?'':'s'), trvHTML:()=>'', ART:false,
  });
  const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  vm.runInContext([
    slice('const XKEY=', 'const XNAME_MAX='),
    slice('const isWorkoutMinutes=', 'function normWorkoutPlan('),
    slice('function workoutPlan(', '// 计划外动作存的是原话'),
    slice('const PAIR=', '// 有氧分钟'),
    slice('function tDur(', 'const TINFO='),
  ].join('\n'),context);
  assert.match(context.tDayHTML(k),/Remove Barbell row from this workout/);
  assert.deepEqual(plain(context.setsDone(d,'A')),{done:7,total:13});
  assert.equal(context.pairOf('bp',k),'row');
  assert.equal(context.setWorkoutExerciseRemoved(future,'row',true),false);
  assert.equal(context.setWorkoutExerciseRemoved(k,'row',true),true);
  assert.equal(context.setWorkoutExerciseRemoved(k,'row',true),false);
  assert.deepEqual(plain(context.setsDone(d,'A')),{done:5,total:10});
  assert.deepEqual(plain(context.setsDone(days[previous],'A')),{done:1,total:13});
  assert.equal(context.pairOf('bp',k),null);
  assert.equal(d.sets.row,rows);
  const hidden=context.tDayHTML(k);
  assert.match(hidden,/5 of 10 sets done[\s\S]*Removed from this workout \(1\)[\s\S]*Restore Barbell row/);
  assert.doesNotMatch(hidden,/<div class="n">Barbell row<|in turns[^<]+Barbell row/i);
  assert.equal(context.setWorkoutExerciseRemoved(k,'row',false),true);
  assert.equal(context.pairOf('bp',k),'row');
  assert.deepEqual(plain(context.setsDone(d,'A')),{done:7,total:13});
  assert.equal(d.sets.row,rows);
  assert.deepEqual(saves,[k,k]);
});

test('workout shortcuts can log a selected day and only preview future sessions', () => {
  const start = html.indexOf('function workoutQuick(');
  const end = html.indexOf('const tRange=', start);
  const ctx = vm.createContext({
    TODAY: '2026-12-09', SES: { C: { n: 'Cardio' }, A: { n: 'Strength A', ex: ['sq'] } },
    peek: () => ({ cardio: 20 }), allSets: () => 1, setsDone: () => ({ done: 1, total: 3 }),
    md: k => k, WD: ['Wed'], dow: () => 0, esc: String, plu: (n, s) => n + ' ' + s,
    planOf: k => k === '2026-12-09' ? 'C' : 'A',
  });
  vm.runInContext(html.slice(html.indexOf('function workoutPlan('),html.indexOf('function setsDone('))+html.slice(start, end), ctx);
  const today = ctx.workoutQuick('2026-12-09');
  assert.match(today, /data-act="tcar"[^>]*aria-label="Cardio. 20 min logged. Edit"/);
  assert.match(today, /data-act="tstrength"/);
  const future = ctx.workoutQuick('2026-12-10');
  assert.match(future, /data-act="fjump"[^>]*aria-label="Strength A. 1 exercise planned. View"/);
  assert.doesNotMatch(future, /data-act="(?:tcar|tstrength|tnl|tchg)"/);
});

test('choosing and editing a workout uses its own targets and keeps all recorded sets', () => {
  const today = '2026-12-10', past = '2026-12-09', future = '2026-12-11';
  const press = 'x:dumbbell press', logged = [{w:25,r:10},{w:25,r:12}];
  const days = {
    [today]: {sets: {[press]: logged, 'x:curl': [{r:10}]}, removedExercises: {sq:1,bp:1,row:1,rdl:1,plank:1}},
    [past]: {sets: {[press]: logged}, removedExercises: {}}
  };
  const saves = [];
  const ctx = vm.createContext({
    TODAY:today, EX:Object.fromEntries([['sq',3],['bp',3],['row',3],['rdl',2],['plank',2]]
      .map(([k,sets])=>[k,{sets,reps:'6–10 reps',rest:120}])),
    S:{set:{ov:{[today]:'A'}},days}, DATE_RE:/^\d{4}-\d{2}-\d{2}$/,
    peek:k=>days[k], day:k=>days[k]??={sets:{},removedExercises:{}}, save:k=>saves.push(k),
    planBase:()=> 'A', nSets:(d,k)=>d?.sets[k]?.length||0, workSets:(_,a)=>a||[],
    restBase:()=>90, isT:()=>false, isShort:()=>false,
    allSets:d=>Object.values(d?.sets||{}).reduce((n,sets)=>n+sets.length,0),
    WDL:['Thu'], WD:['Thu'], dow:()=>0, md:String, esc:String, exName:String,
  });
  const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  vm.runInContext([
    slice('const SES=', 'const ROT='),
    slice('const repRange=', '// 下次加多少'),
    slice('const XKEY=', 'const setNum='),
    slice('function planOf(', '// 热身组'),
    slice('function workoutPlan(', '// 计划外动作存的是原话'),
    slice('function workoutQuick(', 'const tRange='),
    slice('function workoutPlanDraft(', 'function workoutTargetRow('),
    slice('function setWorkoutPlan(', 'function submitWorkoutPlan('),
    slice('function trvPlanSig(', 'async function aiTrain(')
  ].join('\n'),ctx);

  assert.equal(ctx.planOf(today),'U');
  assert.match(ctx.workoutQuick(today),/Suggested workout[\s\S]*Build from my log/);
  delete days[today].removedExercises.row;
  assert.equal(ctx.planOf(today),'A');
  days[today].removedExercises.row=1;
  assert.equal(ctx.planOf(past),'A');
  assert.deepEqual(plain(ctx.setsDone(days[today],'U')),{done:0,total:0});
  assert.equal(ctx.trvPlanChanged(today,{summary:'Old workout advice'}),true);
  const draft=plain(ctx.workoutPlanDraft(today));
  assert.deepEqual(draft.exercises[0],{k:press,sets:2,lo:10,hi:12});
  assert.equal(ctx.setWorkoutPlan(today,{type:'X',name:' Chest & shoulders ',exercises:[draft.exercises[0]]}),true);
  assert.equal(ctx.workoutTitle(ctx.planOf(today),days[today]),'Chest & shoulders');
  assert.deepEqual(plain(ctx.setsDone(days[today],'X')),{done:2,total:2});
  assert.equal(ctx.workoutTarget(days[today],press).reps,'10–12 reps');
  const firstPlan=ctx.trvPlanSig(today);
  draft.exercises[0].sets=3;
  assert.equal(ctx.setWorkoutPlan(today,{type:'X',exercises:[draft.exercises[0]]}),true);
  assert.deepEqual(plain(ctx.setsDone(days[today],'X')),{done:2,total:3});
  assert.equal(ctx.trvPlanChanged(today,{planSig:firstPlan}),true);
  assert.strictEqual(days[today].sets[press],logged);
  assert.equal(days[today].sets['x:curl'].length,1);
  assert.equal(ctx.setWorkoutPlan(future,{type:'C'}),true);
  assert.equal(ctx.planOf(future),'C');
  assert.equal(ctx.setWorkoutPlan(today,{type:'A'}),true);
  assert.ok(ctx.workoutPlan('A',days[today]).includes('sq'));
  assert.deepEqual(plain(ctx.setsDone(days[today],'A')),{done:0,total:13});
  assert.strictEqual(days[today].sets[press],logged);
  assert.deepEqual(saves,[today,today,future,today]);
});

test('workout time keeps the historic estimate and prefers saved minutes without changing cardio', () => {
  const date='2026-12-10',older='2026-12-08',future='2026-12-11';
  const records={
    [date]:{sets:{sq:[{t:1796896800},{t:1796900640}]},cardio:20},
    [older]:{sets:{},cardio:35}
  };
  const saves=[];
  const ctx=vm.createContext({
    TODAY:date,DATE_RE:/^\d{4}-\d{2}-\d{2}$/,
    peek:dt=>records[dt],day:dt=>records[dt]??={sets:{}},save:dt=>saves.push(dt)
  });
  const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  vm.runInContext(slice('const isWorkoutMinutes=', 'function normWorkoutPlan(')
    +slice('function tDur(', 'const trow='),ctx);
  const estimate={minutes:65,source:'sets'};
  assert.deepEqual(plain(ctx.workoutDuration(records[date])),estimate);
  assert.deepEqual(plain(ctx.workoutDuration(records[older])),{minutes:35,source:'cardio'});
  assert.equal(ctx.saveWorkoutMinutes(date,70),true);
  assert.deepEqual(plain(ctx.workoutDuration(plain(records[date]))),{minutes:70,source:'saved'});
  assert.match(ctx.workoutDurationHTML({minutes:70,source:'saved'}),/work-time-value">70 <span>min/);
  assert.equal(records[date].cardio,20);
  assert.equal(ctx.saveWorkoutMinutes(date,null),true);
  assert.deepEqual(plain(ctx.workoutDuration(records[date])),estimate);
  assert.equal(ctx.saveWorkoutMinutes(date,0),false);
  assert.equal(ctx.saveWorkoutMinutes(date,1.5),false);
  assert.equal(ctx.saveWorkoutMinutes(future,65),false);
  assert.deepEqual(saves,[date,date]);
});

test('daily review uses the night ending today and scores only areas with usable logs', () => {
  const today='2026-12-11',yesterday='2026-12-10',days={[yesterday]:{sleep:10,am:{spf:true}}};
  const agg={f:{n:2,sum:130,main:2,veg:1},pt:0,sets:0,craw:0,cdue:4,cdone:4};
  const ctx=vm.createContext({
    TODAY:today,HR:1,peek:dt=>days[dt],add:()=>yesterday,dayAgg:()=>agg,
    planOf:()=> 'U',plu:(n,label)=>n+' '+label+(n===1?'':'s'),
    durS:n=>n+' h',avgOf:a=>a.reduce((sum,n)=>sum+n,0)/a.length,LE8S:h=>h===8?100:40,
    S:{set:{}}
  });
  vm.runInContext(html.slice(html.indexOf('function yesterdayReview('),html.indexOf('function renderYesterday(')),ctx);
  assert.equal(ctx.yesterdayReview(),null);
  days[today]={sleep:8};
  const result=ctx.yesterdayReview();
  assert.equal(result.k,yesterday);
  assert.equal(result.score,88);
  assert.equal(result.coverage,3);
  assert.equal(result.parts.find(x=>x.name==='Exercise').score,null);
  assert.equal(result.focus.action,'Add a veg side to your next main meal.');
  delete days[yesterday];agg.f={n:0,sum:0,main:0,veg:0};
  assert.equal(ctx.yesterdayReview().score,null);
  assert.equal(ctx.yesterdayReview().coverage,1);
});

test('local meal calories require grams and an exact reference for every listed food', () => {
  const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const ctx=vm.createContext({SRC:{}});
  vm.runInContext([
    slice('const AFCD_MEAL=', 'const FOOD_RULE='),
    slice('function foodProfile(', 'function foodBalance('),
    slice('const foodNumber=', 'function phoFromAI('),
    slice('function measuredFoods(', 'function phoPrompt(')
  ].join('\n'),ctx);
  const estimate=ctx.portionEstimate('100 grams cooked white rice, 100 g hard-boiled egg');
  assert.deepEqual(plain(ctx.foodEnergy(estimate)),[290,300]);
  assert.equal(estimate.source,'text');
  assert.equal(estimate.items[0].ref,'F007661');
  assert.equal(ctx.portionEstimate('100 g cooked white rice + sauce'),null);
  assert.equal(ctx.portionEstimate('cooked white rice + hard-boiled egg'),null);
  assert.equal(ctx.portionEstimate('100 g rice with sauce'),null);
});

test('sync treats a rejected update as concurrent only when the remote head moved', async () => {
  const rejection={gh:'http',st:422};
  let head='old',error=rejection;
  const paths=[];
  const ctx=vm.createContext({
    ghApi:async(path,method)=>{
      paths.push(path);
      if(method==='PATCH'&&error)throw error;
      return {object:{sha:head}};
    }
  });
  vm.runInContext(html.slice(html.indexOf('async function ghUpdateHead('),html.indexOf('// 一轮同步。')),ctx);
  await assert.rejects(ctx.ghUpdateHead('/repos/test/logs','main','old','new'),e=>e===rejection);
  head='other';
  assert.equal(await ctx.ghUpdateHead('/repos/test/logs','main','old','new'),false);
  error=null;
  assert.equal(await ctx.ghUpdateHead('/repos/test/logs','main','old','new'),true);
  assert.equal(paths.length,5);
});

test('backup status shows the current sync error and clears it after retry', () => {
  const fields=Object.fromEntries(['#ghst','#backup-sync-detail','#backup-sync-error','#backup-sync-badge'].map(id=>[id,{}]));
  const GH={run:null,show:false,err:'The token is wrong or has expired.'};
  const status=[];
  const ctx=vm.createContext({
    GH,ART:false,S:{mode:'idb'},$:id=>fields[id],ghCfg:()=>({}),ghDirty:()=>false,
    ghStatus:()=>GH.err||'Last synced today.',setSync:x=>status.push(x)
  });
  vm.runInContext(html.slice(html.indexOf('function ghShow('),html.indexOf("let GHSIG=")),ctx);
  ctx.ghShow();
  assert.equal(fields['#backup-sync-detail'].hidden,false);
  assert.equal(fields['#backup-sync-error'].textContent,GH.err);
  assert.equal(fields['#backup-sync-badge'].hidden,false);
  GH.err='';
  ctx.ghShow();
  assert.equal(fields['#backup-sync-detail'].hidden,true);
  assert.equal(fields['#backup-sync-badge'].hidden,true);
  assert.deepEqual(status,["Didn't sync",'Synced']);
});

const foodSource = html.slice(html.indexOf('const AFCD_MEAL='), html.indexOf('let FTAB=null;'));
function foodHarness(globals = {}) {
  const context = vm.createContext({ SRC: {}, METHODS: [], methN: x => x, LS: new Map(), ...globals });
  vm.runInContext(readFileSync(new URL('../../day-guide.js',import.meta.url),'utf8'),context);
  vm.runInContext(foodSource, context);
  return context;
}

test('meal energy uses verified per-100-g values, portion ranges, and no misleading partial total', () => {
  const f = foodHarness();
  const item = { name: 'Plain cooked white rice', afcd: 'F007661', gramsLo: 100, gramsHi: 150, kcal100Lo: 1, kcal100Hi: 2 };
  const estimate = f.phoFromAI({ items: [item], incomplete: false }, 'AI', 'photo');
  assert.equal(estimate.items[0].ref, 'F007661');
  assert.deepEqual(plain(f.foodEnergy(estimate)), [150, 240]);
  estimate.items[0].grams = [200,200];
  assert.deepEqual(plain(f.foodEnergy(estimate)), [310, 320]);
  assert.equal(f.foodEnergy(f.phoFromAI({ items: [item], incomplete: true }, 'AI', 'photo')), null);
  assert.equal(f.foodEnergy(f.phoFromAI({ items: [item, { name: 'Unknown sauce' }], incomplete: false }, 'AI', 'photo')), null);
  const fried = f.phoFromAI({ items:[{ ...item, name:'Fried rice' }], incomplete:false },'AI','photo');
  assert.equal(fried.items[0].ref, null);
});

test('Meal sends measured text and photos to AI and keeps exact AFCD portions for measured text', async () => {
  const fields = {'#meal':{value:'200 g cooked white rice'}};
  const S = {busy:{},ms:[],pho:null};
  const requests=[];
  const f=foodHarness({
    S,$:id=>fields[id],aiNow:()=>({n:'AI',img:true}),
    aiJSON:async(prompt,images)=>{
      requests.push({prompt,images});
      return {desc:'Plain cooked white rice',incomplete:false,assessment:'Rice provides carbohydrates.',
        profile:{kind:'side',plant:false,protein:false,fibre:false,discretionary:false,carb:true},
        items:[{name:'Plain cooked white rice',afcd:'F007661',gramsLo:75,gramsHi:150}]};
    },
    shrink:async file=>({file}),rMealPho:()=>{},render:()=>{},
  });
  // The real render helper exits early without visible fields.
  await f.estimateMeal();
  assert.match(requests[0].prompt,/200 g cooked white rice/);
  assert.deepEqual(plain(S.pho.items[0].grams),[200,200]);
  assert.equal(S.pho.assessment,'Rice provides carbohydrates.');
  fields['#meal'].value='';
  await f.estimateMeal(['meal-photo']);
  assert.deepEqual(plain(requests[1].images),[{file:'meal-photo'}]);
  assert.match(requests[1].prompt,/different views of ONE meal/);
  assert.deepEqual(plain(S.pho.items[0].grams),[75,150]);
  assert.equal(S.pho.source,'photo');
  assert.equal(S.pho.profile.carb,true);
});

test('meal balance separates unknown components and snacks from complete main meals', () => {
  const f = foodHarness();
  const main = f.foodProfile({kind:'main',plant:true,protein:true,fibre:false,discretionary:null});
  assert.deepEqual([f.foodBalance(main).min,f.foodBalance(main).max], [6,8]);
  assert.equal(f.foodBalance(f.foodProfile({kind:'main',plant:true})), null);
  const apple = f.foodProfile({kind:'side',plant:true,protein:false,fibre:true,discretionary:false});
  assert.deepEqual([f.foodBalance(apple).min,f.foodBalance(apple).max], [10,10]);
});

test('menu translation preserves source readings and ranking factors in training fuel', () => {
  const f = foodHarness();
  const p = {kind:'main',plant:true,protein:true,fibre:true,discretionary:false,carb:false,fish:true};
  const menu = f.normMenu({items:[
    {original:'Garden salmon', zh:'三文鱼配蔬菜', price:'$25', profile:p},
    {original:'Chicken rice', zh:'鸡肉饭', price:'$21', profile:{...p,carb:true,fish:false}},
    {original:'Invented dish', zh:'虚构', price:'$29', profile:p},
  ]}, 'GARDEN SALMON $25\nChicken rice $21');
  assert.deepEqual(plain(menu.items.map(x=>[x.original,x.price])), [['Garden salmon','$25'],['Chicken rice','$21']]);
  assert.equal(menu.partial,true);
  assert.equal(f.menuPicks(menu.items,f.menuContext('auto','R',false,false))[0].item.original,'Garden salmon');
  assert.equal(f.menuPicks(menu.items,f.menuContext('auto','B',false,true))[0].item.original,'Chicken rice');
});

test('café drinks and vague dessert names cannot earn a meal score', () => {
  const f = foodHarness();
  const overstated = {kind:'main',plant:true,protein:true,fibre:true,discretionary:false,carb:true};
  const menu = f.normMenu({items:[
    {original:'Choconanas', zh:'巧克力香蕉', section:'Smoothies', category:'main', profile:overstated},
    {original:'Blueberry bliss', zh:'蓝莓特饮', category:'main', profile:overstated},
    {original:'Long black', zh:'黑咖啡', price:'5', category:'main', profile:overstated},
  ]});
  assert.deepEqual(plain(menu.items.map(x=>x.profile)), [null,null,null]);
  const picks = f.menuPicks(menu.items,f.menuContext('auto','B',false,true));
  assert.equal(picks.length,1);
  assert.equal(picks[0].item.original,'Long black');
  assert.equal(picks[0].z,null);
  assert.deepEqual(plain(f.menuPicks(menu.items.slice(0,2),f.menuContext('auto','R',false,false))),[]);
});

test('Watson’s mains can be picked from printed ingredients even without AI score fields', () => {
  const f = foodHarness();
  const menu = f.normMenu({partial:true,items:[
    {original:'Chicken wings',section:'Snacks & Shares',category:'main',description:'carrots, celery, ranch'},
    {original:'Baked eggplant',section:'Mains',category:'unknown',price:'27',description:'white bean puree, pistachio, pomegranate, kipflers'},
    {original:'Crispy skin salmon',section:'Mains',price:'38',description:'lentils, dill yoghurt, baby spinach, crispy kipflers'},
    {original:'Grilled chicken skewers',section:'Mains',price:'30',description:'flat bread, tzatziki, sumac onions, house salad'},
    {original:'Battered barramundi & chips',section:'Mains',price:'38',description:'mushy peas, tartare, lemon'},
    {original:'Battered barramundi & chips',section:'Kids',price:'16',description:'ketchup'},
  ]});
  const context = f.menuContext('auto','R',false,false);
  const picks = f.menuPicks(menu.items,context);
  assert.deepEqual(plain(picks.map(x=>x.item.original)),['Crispy skin salmon','Baked eggplant']);
  assert.deepEqual([picks[0].z.min,picks[0].z.max],[8,10]);
  assert.equal(menu.items[0].profile,null);
  assert.equal(menu.items[4].profile.discretionary,true);
  assert.equal(menu.items[5].profile,null);

  const namesOnly = f.normMenu({items:[{original:'Crispy skin salmon',section:'Mains'}]});
  const limited = f.menuPicks(namesOnly.items,context);
  assert.equal(limited.length,1);
  assert.equal(limited[0].z,null);
  assert.match(limited[0].why,/Fish listed/);
});

test('a long screenshot keeps its readable parts and rechecks mains once when needed', async () => {
  const controls = {}, results = {}, submit = {};
  const requests = [], crops = [];
  const main = {original:'Crispy skin salmon',zh:'脆皮三文鱼',price:'38',section:'Mains',description:'lentils, baby spinach, crispy kipflers'};
  const first = {partial:true,items:[{original:'Guacamole & Salsa',zh:'牛油果酱配莎莎酱',price:'15',section:'Snacks & Shares'}]};
  const f = foodHarness({
    aiNow:()=>({img:true}),
    readPhoto:(file,read)=>read({naturalWidth:1280,naturalHeight:2781}),
    photoJPEG:async(img,side,quality,region)=>{crops.push(region);return region},
    aiJSON:async(prompt,images)=>{
      requests.push({prompt,images});
      if(requests.length===1)return first;
      assert.match(controls.innerHTML,/Looking more closely/);
      return {items:[main]};
    },
    $:id=>({'#menu-controls':controls,'#menu-results':results,'#menutextgo':submit})[id],
    TODAY:'2026-12-09', peek:()=>({}), planOf:()=>'R', isShort:()=>false, allSets:()=>0,
    esc:String, R:()=>'',
  });
  await f.menuRead([{}]);
  assert.deepEqual(plain(crops),[[0,0,1280,1669],[0,1112,1280,1669]]);
  assert.equal(requests.length,2);
  assert.match(requests[0].prompt,/read mains first/i);
  assert.match(requests[1].prompt,/up to 8 readable meal-sized mains/i);
  assert.match(results.innerHTML,/Top picks[\s\S]*Crispy skin salmon[\s\S]*Estimated meal balance [\s\S]*?4–5\/5/);
  assert.doesNotMatch(results.innerHTML,/脆皮三文鱼/);
  vm.runInContext('menuDraft.showTranslation=true;rMenu()',f);
  assert.match(results.innerHTML,/Chinese translation[\s\S]*牛油果酱配莎莎酱[\s\S]*脆皮三文鱼/);
});

test('scan shows English picks first and reveals Chinese only on request', async () => {
  const controls = {}, results = {}, submit = {};
  let calls = 0;
  const aiResult = {items:[
    {original:'Chicken rice', zh:'鸡肉饭', detail:'配西兰花', price:'$21', category:'main',
      profile:{kind:'main',plant:true,protein:true,fibre:false,discretionary:null,carb:true}},
    {original:'番茄炖扁豆', en:'Tomato and lentil stew', zh:'番茄炖扁豆', category:'main',
      profile:{kind:'main',plant:true,protein:true,fibre:true,discretionary:null,carb:true}},
  ]};
  const f = foodHarness({
    aiNow:()=>({img:true}), aiJSON:async()=>{calls++;return aiResult},
    $:id=>({'#menu-controls':controls,'#menu-results':results,'#menutextgo':submit})[id],
    TODAY:'2026-12-09', peek:()=>({}), planOf:()=>'B', isShort:()=>false, allSets:()=>1,
    esc:String, R:refs=>`<button aria-label="Evidence: ${refs.join(',')}">!</button>`,
  });
  const menuText = 'Chicken rice $21\n番茄炖扁豆';
  await f.menuRead([],menuText);
  assert.match(controls.innerHTML,/Take or choose a menu photo/);
  assert.match(results.innerHTML,/Top picks[\s\S]*Tomato and lentil stew[\s\S]*Chicken rice[\s\S]*\$21/);
  assert.match(results.innerHTML,/aria-expanded="false"[^>]*>Show Chinese translation/);
  assert.match(results.innerHTML,/id="menu-translation"[^>]* hidden/);
  assert.doesNotMatch(results.innerHTML,/\p{Script=Han}/u);

  vm.runInContext('menuDraft.showTranslation=true;rMenu()',f);
  const [picks,translation] = results.innerHTML.split('id="menu-translation"');
  assert.doesNotMatch(picks,/\p{Script=Han}/u);
  assert.match(translation,/Chinese translation[\s\S]*lang="zh-CN">鸡肉饭[\s\S]*Chicken rice · \$21[\s\S]*配西兰花/);
  assert.equal(calls,1);
  await f.menuRead([],menuText);
  assert.match(results.innerHTML,/aria-expanded="false"[^>]*>Show Chinese translation/);
});

test('recipes rank by usable ingredients and training fit and filter Indian or incomplete recipes', () => {
  const f=foodHarness({S:{copen:new Set()},esc:String,plu:(n,w)=>`${n} ${w}${n===1?'':'s'}`,R:ids=>`<button>${ids.join(',')}</button>`});
  const stock=(i,amount)=>({stock:i,amount});
  const dish={title:'Ginger chicken and brown rice',cuisine:'Chinese',minutes:25,servings:2,
    ingredients:[stock(0,'300 g'),stock(1,'150 g'),stock(2,'100 g'),{name:'olive oil',amount:'1 tsp'}],
    steps:['Cook the rice.','Cook the chicken through and wilt the spinach.']};
  const alternate={...dish,title:'Chicken and broccoli skillet',cuisine:'Italian',ingredients:[stock(0,'300 g'),{stock:3,name:'broccoli',amount:'200 g'}]};
  const result=f.normCook({inventory:[
    {name:'chicken breast',source:'鸡胸肉'},{name:'brown rice',source:'糙米'},{name:'spinach',source:'菠菜'},{name:'broccoli',source:'西兰花'},
  ],recipes:[alternate,{...dish,title:'Tandoori chicken',cuisine:'Indian-inspired'},{...dish,ingredients:[stock(0,'')]},dish]},'鸡胸肉 300g，糙米，菠菜',false);
  const picks=f.rankCook(result.recipes,{mode:'after',focus:'strength'});
  assert.deepEqual(plain(picks.map(p=>p.title)),['Ginger chicken and brown rice','Chicken and broccoli skillet']);
  assert.equal(picks[0].used,3);
  assert.equal(picks[0].buy.length,0);
  assert.deepEqual(plain(picks[1].buy.map(i=>i.name)),['broccoli']);
  assert.match(f.cookDishHTML(picks[0],0),/Best fit[\s\S]*25 min · 2 serves[\s\S]*Uses 3 ingredients[\s\S]*Check your pantry[\s\S]*1 tsp[\s\S]*How to make it[\s\S]*75°C[\s\S]*sportfuel/);
});

test('Cook only credits selected ingredients and carries the AI pick and cut into the 3D scene', () => {
  const f=foodHarness();
  const basket=['Barramundi','Baby potatoes','Green beans'];
  const result=f.normCook({
    inventory:[...basket.map(name=>({name,source:name})),{name:'Bell peppers',source:'peppers'}],recommended:0,
    reason:'Fits the basket and includes fish and greens.',
    recipes:[{title:'Roast barramundi and potatoes',cuisine:'Australian',minutes:35,servings:2,
      ingredients:[{stock:0,amount:'300 g'},{stock:1,amount:'350 g'},{stock:2,amount:'180 g'},{stock:3,name:'Bell peppers',amount:'100 g'}],
      steps:['Halve and roast the potatoes.','Roast the fish with the vegetables.'],
      plating:{style:'plate',method:'roasted',parts:[{index:1,cut:'halved'},{index:9,cut:'whole'}]}}]
  },basket.join(', '),false,basket);
  const dish=result.recipes[0];
  assert.equal(dish.used,3);
  assert.equal(dish.ingredients[3].state,'buy');
  assert.match(dish.aiReason,/fits the basket/i);
  assert.deepEqual(plain(dish.plating.parts),[{index:1,cut:'halved'}]);
  const ctx=vm.createContext({});
  for(const file of ['cook-visuals.js','cook-plate-3d.js']){
    vm.runInContext(readFileSync(new URL('../../'+file,import.meta.url),'utf8'),ctx);
  }
  const scene=ctx.CookPlate3D.recipeScene(dish);
  assert.equal(scene.method,'roasted');
  assert.deepEqual(plain(scene.parts.map(p=>[p.shape,p.cut])),[['fillet',''],['potato','halved'],['pod',''],['pepper','']]);
  const worker=readFileSync(new URL('../../sw.js',import.meta.url),'utf8');
  assert.match(worker,/const CORE = .*'cook-plate-3d\.js'/);
});

test('photo recipes propose dishes in one request and keep typed amounts editable', async () => {
  const fields={'#cook-ingredients':{value:'300 g chicken'},'#cook-controls':{},'#cook-results':{}};
  const calls=[];
  const f=foodHarness({
    SRC:Object.fromEntries(['ausfood','sportfuel','medrnd','fsanzcook'].map(k=>[k,[k,'','','source note']])),
    aiNow:()=>({img:true}), $:id=>fields[id], S:{copen:new Set()}, esc:String, R:()=>'',plu:(n,w)=>n+' '+w,
    TODAY:'2026-12-10',peek:()=>({cardio:25}),planOf:()=> 'C',isShort:()=>true,allSets:()=>0,
    shrink:async(file,size)=>({file,size}),
    aiJSON:async(prompt,images)=>{
      calls.push({prompt,images});
      assert.match(fields['#cook-results'].innerHTML,/Finding dishes/);
      return {inventory:[{name:'chicken',source:'chicken'},{name:'carrot',origin:'photo'}],recipes:[{
        title:'Roasted chicken with carrot',minutes:25,servings:2,
        ingredients:[{stock:0,amount:'300 g'},{stock:1,amount:'1 large'}],steps:['Cut the carrot.','Roast both until cooked through.'],
      }]};
    },
  });
  await f.findCook('photo');
  assert.equal(calls.length,1);
  assert.deepEqual(plain(calls[0].images),[{file:'photo',size:1400}]);
  assert.match(calls[0].prompt,/"focus":"hard-cardio"[\s\S]*"cardioMinutes":25/);
  assert.equal(fields['#cook-ingredients'].value,'300 g chicken, carrot');
  assert.match(fields['#cook-results'].innerHTML,/Check the ingredients[\s\S]*Best fit[\s\S]*Roasted chicken with carrot/);
});

test('the supermarket catalogue pages by aisle and finds Australian and Chinese ingredient names', () => {
  const picker={};
  const f=foodHarness({$:id=>id==='#basket-picker'?picker:null,esc:String,plu:(n,w,p)=>n+' '+(n===1?w:p||w+'s')});
  const total=vm.runInContext('COOK_INGREDIENTS.length',f);
  assert.ok(total>=700);
  assert.equal(vm.runInContext('COOK_INGREDIENT_BY_NAME.size',f),total);
  assert.equal(vm.runInContext('Object.keys(COOK_AISLES).length',f),8);
  const find=(query)=>f.basketMatches('Protein',query)[0]?.name;
  assert.equal(find('bell pepper'),'Capsicum');
  assert.equal(find('甜椒'),'Capsicum');
  assert.equal(find('金针菇'),'Enoki mushrooms');
  assert.equal(find('Greek yogurt'),'Greek yoghurt');
  assert.equal(find('fresh papaya'),undefined);
  assert.equal(find('congee leaf'),undefined);
  assert.equal(f.customBasketName('  Snow chrysanthemum  ',[],new Set()),'Snow chrysanthemum');
  assert.equal(f.customBasketName('snow chrysanthemum',[],new Set(['Snow chrysanthemum'])),'');
  assert.equal(f.customBasketName('bell pepper',f.basketMatches('Protein','bell pepper'),new Set()),'');
  f.rBasketPicker();
  assert.equal((picker.innerHTML.match(/data-act="basketpick"/g)||[]).length,12);
  assert.match(picker.innerHTML,/Show 12 more/);
  vm.runInContext('cookDraft.visible+=BASKET_PAGE;rBasketPicker()',f);
  assert.equal((picker.innerHTML.match(/data-act="basketpick"/g)||[]).length,24);
  vm.runInContext("cookDraft.query='金针菇';rBasketPicker()",f);
  assert.match(picker.innerHTML,/Search results[\s\S]*Enoki mushrooms/);
  assert.doesNotMatch(picker.innerHTML,/Chicken breast|data-act="basketcustom"/);
  vm.runInContext("cookDraft.query='snow chrysanthemum';rBasketPicker()",f);
  assert.match(picker.innerHTML,/data-act="basketcustom">Add “snow chrysanthemum”/);
});

test('Cook uses distinct pictures for similar foods and skips misleading art for the rest', () => {
  const f=foodHarness();
  for(const pair of [
    ['Pumpkin','Cucumber'],['Tomato paste','Canned tomatoes'],['Chicken stock','Coconut milk'],
    ['Almonds','Peanut butter'],['Chickpeas','Black beans'],['Beef mince','Lean beef mince'],
    ['Chicken drumsticks','Chicken wings'],['Baby spinach','English spinach'],['Kale','Watercress']
  ]){
    const [first,second]=pair.map(f.cookFoodArt);
    assert.match(first,/painted/);
    assert.match(second,/painted/);
    assert.notEqual(first,second);
  }
  assert.equal(f.cookFoodArt('Frozen cauliflower rice'),'');
  assert.equal(f.cookFoodArt('Fresh papaya'),'');
});

test('Cook uses a different supplemental atlas tile for each new ingredient', () => {
  const f=foodHarness();
  const names = vm.runInContext('COOK_PAINTED_MORE',f);
  assert.equal(names.length,48);
  const pictures=names.map(name=>f.cookFoodArt(name));
  assert.ok(pictures.every(picture=>picture.includes('painted more')));
  assert.equal(new Set(pictures).size,48);
  for(const name of ['Rump steak','Romanesco','Lamb backstrap','Choy sum']) assert.match(f.cookFoodArt(name),/painted more/);
  const worker=readFileSync(new URL('../../sw.js',import.meta.url),'utf8');
  assert.match(worker,/const CORE = .*'assets\/cook-food-more\.webp'.*'cook-visuals\.js'/);
});

test('the ingredient basket offers several ranked dishes without a provider', () => {
  const fields={'#basket-picker':{},'#cook-controls':{},'#cook-results':{}};
  const f=foodHarness({
    aiNow:()=>null,$:id=>fields[id],S:{copen:new Set()},esc:String,R:()=>'',plu:(n,w)=>n+' '+w,
    TODAY:'2026-12-10',peek:()=>null,planOf:()=> 'R',isShort:()=>false,allSets:()=>0,
  });
  vm.runInContext("for (const item of ['Salmon','Chicken breast','Brown rice','Broccoli','Lemon']) cookDraft.basket.add(item);showBasketDishes()",f);
  assert.match(fields['#basket-picker'].innerHTML,/Ingredient categories[\s\S]*aria-label="Salmon" aria-pressed="true"/);
  const result=fields['#cook-results'].innerHTML;
  assert.match(result,/Cook from your basket[\s\S]*Best fit[\s\S]*Lemon salmon, greens and rice[\s\S]*Soy chicken and spinach rice bowls/);
  assert.match(result,/In your basket[\s\S]*How to make it[\s\S]*class="cook-step-icon" aria-hidden="true">🍲/);
  assert.doesNotMatch(result,/You have|Finding dishes/);
  assert.match(result,/No extras · [1-9][\s\S]*Need Baby spinach/);
  vm.runInContext("cookDraft.filter='ready';rCook()",f);
  assert.match(fields['#cook-results'].innerHTML,/Lemon salmon, greens and rice/);
  assert.doesNotMatch(fields['#cook-results'].innerHTML,/Soy chicken and spinach rice bowls|class="cook-need"/);
  const shelf=vm.runInContext('BASKET_DISHES.flatMap(d=>d.ingredients).filter(([name])=>!COOK_INGREDIENT_BY_NAME.has(compactMenu(name)))',f);
  assert.deepEqual(plain(shelf),[]);
  const extra=plain(f.basketDishes(new Set(['Shiitake mushrooms','Soba noodles','Frozen edamame'])));
  assert.ok(extra.some(d=>d.title==='Shiitake and edamame soba'&&d.used===3));
  assert.deepEqual(plain(f.basketDishes(new Set(['Olive oil']))),[]);
});

test('More ideas preserves existing dishes and adds distinct results', async () => {
  const fields={'#cook-ingredients':{value:'salmon and spinach'},'#cook-controls':{},'#cook-results':{}};
  const calls=[];
  const dish=title=>({title,cuisine:'Mediterranean',minutes:20,servings:2,
    ingredients:[{stock:0,amount:'300 g'},{stock:1,amount:'100 g'}],steps:['Roast the salmon.','Wilt the spinach.']});
  const variants=['Lemon salmon','Salmon rice bowls','Salmon tray bake','Salmon wraps','Salmon toast'];
  const f=foodHarness({
    SRC:Object.fromEntries(['ausfood','sportfuel','medrnd','fsanzcook'].map(k=>[k,[k,'','','source note']])),
    aiNow:()=>({img:true}),$:id=>fields[id],S:{copen:new Set()},esc:String,R:()=>'',plu:(n,w)=>n+' '+w,
    TODAY:'2026-12-10',peek:()=>null,planOf:()=> 'R',isShort:()=>false,allSets:()=>0,
    aiJSON:async prompt=>{
      calls.push(prompt);
      if(calls.length>1)assert.match(fields['#cook-results'].innerHTML,/Lemon salmon[\s\S]*Looking for more ideas/);
      const titles=calls.length===1?variants:['lemon salmon','Salmon and spinach frittata'];
      return {inventory:[{name:'salmon'},{name:'spinach'}],recipes:titles.map(dish)};
    },
  });
  await f.findCook();
  assert.equal((fields['#cook-results'].innerHTML.match(/class="cook-dish/g)||[]).length,5);
  await f.findCook(null,{more:true});
  assert.match(calls[1],/Already suggested titles.*Salmon toast/);
  const result=fields['#cook-results'].innerHTML;
  assert.equal((result.match(/class="cook-dish/g)||[]).length,6);
  assert.match(result,/Salmon and spinach frittata/);
  assert.equal((result.match(/<strong>Lemon salmon<\/strong>/gi)||[]).length,1);
});

test('Cook has a dedicated Food tab, with its own render path and saved selection', () => {
  const keys=['meals','cook','menu','sup'];
  const panels=Object.fromEntries(keys.map(k=>[k,{}]));
  const tabs=Object.fromEntries(keys.map(k=>[k,{setAttribute(name,value){this[name]=value}}]));
  const prefs=new Map([['ftab','cook']]);
  let renders=0;
  const context=vm.createContext({LS:prefs,rCook:()=>{renders++},$:(id)=>(id.startsWith('#fp-')?panels:tabs)[id.slice(4)]});
  const state=html.slice(html.indexOf('let FTAB=null;'),html.indexOf('let STAB=null;'));
  const food=html.slice(html.indexOf('function rFood(){'),html.indexOf('/* ---------- 训练页'));
  vm.runInContext(state+food+'\nrFood();',context);
  assert.deepEqual(keys.map(k=>[panels[k].hidden,tabs[k]['aria-selected']]),[[true,false],[false,true],[true,false],[true,false]]);
  assert.equal(renders,1);
  assert.match(html,/<button[^>]+id="ft-cook"[^>]+aria-controls="fp-cook"/);
  assert.match(html,/<div id="fp-cook"[^>]+>[\s\S]*?id="cook-ingredients"/);
  assert.doesNotMatch(html.slice(html.indexOf('<div id="fp-meals"'),html.indexOf('<div id="fp-cook"')),/cook-ingredients/);
});

test('meal rhythm learns later lunches and keeps breakfast reminders optional', () => {
  const f=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../../meal-rhythm.js',import.meta.url),'utf8'),f);
  const days=Object.fromEntries(['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map((d,i)=>
    [d,{meals:[{slot:'午餐',t:['15:33','15:41','15:52','15:45'][i]},{slot:'晚餐',t:'20:10'}]}]));
  const rhythm=f.MealRhythm.profile(days,'2026-12-11','auto');
  const morning=new Date(2026,11,11,8,30);
  assert.equal(f.MealRhythm.check(rhythm,[],{},morning),null);
  assert.equal(f.MealRhythm.profile(days,'2026-12-11','on').windows[0].remind,true);
  const lunch=new Date(2026,11,11,15,44);
  assert.equal(f.MealRhythm.assign(rhythm,[],15*60+44).slot,'午餐');
  assert.equal(f.MealRhythm.check(rhythm,[],{},lunch).time,15*60+45);
  assert.equal(f.MealRhythm.check(rhythm,[{slot:'午餐',t:'15:37'}],{},lunch),null);
  assert.equal(f.MealRhythm.check(rhythm,[],{'午餐':{skip:true}},lunch),null);
  const waiting=f.MealRhythm.check(rhythm,[],{'午餐':{waiting:true,until:lunch.getTime()+1000}},lunch);
  assert.equal(waiting.waiting,true);
  assert.equal(waiting.longer,false);
  assert.match(html,/<button[^>]+id="meal-check"[^>]*>Analyze with AI/);
  assert.match(html,/<details class="meal-context"><summary>Meal time and reminders/);
});

test('3D uses different dishes and food placement for stir-fries and rice bowls', () => {
  const ctx=vm.createContext({});
  for(const file of ['cook-visuals.js','cook-plate-3d.js']){
    const source=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
    vm.runInContext(source.replace('globalThis.CookPlate3D={','globalThis.CookPlate3D={makeMesh,'),ctx);
  }
  const ingredients=[{name:'Chicken breast',amount:'280 g'},{name:'Baby spinach',amount:'100 g'},{name:'Jasmine rice',amount:'150 g'},{name:'Soy sauce',amount:'1 tsp'}];
  const make=title=>ctx.CookPlate3D.recipeScene({title,ingredients,steps:['Stir-fry the chicken and spinach.']});
  const fried=make('Chicken and spinach stir-fry'),bowl=make('Soy chicken and spinach rice bowls');
  assert.equal(fried.layout,'mixed');
  assert.equal(fried.glaze,true);
  assert.equal(bowl.layout,'layered');
  assert.equal(fried.parts[0].shape,'chicken');
  assert.equal(fried.parts[0].placement,'mixed');
  assert.equal(bowl.parts[2].placement,'base');
  assert.equal(bowl.parts[0].placement,'topping');
  assert.ok(bowl.parts.every(x=>x.name!=='Soy sauce'));
  const pasta=ctx.CookPlate3D.recipeScene({title:'Penne with mushrooms and carrots',
    ingredients:['Penne','Mushrooms','Carrots'].map(name=>({name,amount:'150 g'})),steps:['Toss the pasta.']});
  assert.equal(pasta.mode,'pasta');
  assert.deepEqual(plain(pasta.parts.map(p=>[p.shape,p.placement])),[['pasta','mixed'],['mushroom','mixed'],['carrot','mixed']]);
  for(const scene of [fried,bowl,pasta]){
    const {vertices}=ctx.CookPlate3D.makeMesh(scene);
    assert.ok(vertices.length>0&&vertices.every(Number.isFinite));
  }
});

test('one evidence button opens the group of valid source identifiers', () => {
  const start=html.indexOf('const evidenceButton='),end=html.indexOf('const DIET=',start);
  const context=vm.createContext({SRC:{ausfood:{},sportfuel:{}},esc:v=>v});
  vm.runInContext(html.slice(start,end)+'\nglobalThis.testRefs=R;',context);
  const markup=context.testRefs(['ausfood','sportfuel','ausfood','unknown','constructor']);
  assert.equal((markup.match(/<button/g)||[]).length,1);
  assert.match(markup,/data-v="ausfood,sportfuel"/);
  assert.equal(context.testRefs(['unknown']),'');
});
