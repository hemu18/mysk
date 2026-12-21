{
const TESTSET = /*TESTSET*/;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const use = n => (window.claude && window.claude.use) ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const S = { sample: null, db: null, user: null, downloads: null, perms: null, uid: null, owner: false, store: null, paths: null, limits: null, webSearch: false, profile: {}, resume: '', usage: null, latest: {}, saved: [], ready: false };

// G11: plain messages for every failure; nothing retries on its own.
const ERR = {
  cap: `You've used today's ${SF.LIMITS.dailyRuns} AI runs. They reset tomorrow.`,
  no_claude: "Claude isn't available here. Open SkillForge on claude.ai while signed in.",
  not_granted: 'You chose not to let SkillForge use Claude, so AI steps are off for this visit. Reload the page to be asked again.',
  sampling_disabled: "Claude isn't available for this account.",
  rate_limited: "You've reached a Claude usage limit. Try again later.",
  session_expired: 'Please sign in to Claude again.',
  refused: 'Claude declined this request. Try changing what you asked.',
  invalid: "Claude's answer didn't pass SkillForge's checks, even after one retry on a stronger model. Please try again.",
  prompt_too_large: 'That text is too long. Shorten it and try again.',
  empty_completion: 'Claude returned an empty answer. Try again with less text.',
  no_search: "Web search isn't available in this view, so SkillForge can't look up live jobs here.",
  default: 'Something went wrong talking to Claude. Please try again.',
};
const errText = e => (e && ERR[e.code]) || (e && e.code === 'cancelled' ? '' : ERR.default);

// ---------- storage: your Claude account, or this browser only ----------
function localStore(key) {
  const mem = {}, k = p => `sf:${key}:${p}`;
  const get = p => { try { const v = localStorage.getItem(k(p)); return v ? JSON.parse(v) : (mem[p] ?? null); } catch (e) { return mem[p] ?? null; } };
  const set = (p, v) => { mem[p] = v; try { localStorage.setItem(k(p), JSON.stringify(v)); } catch (e) { /* memory only */ } };
  const del = p => { delete mem[p]; try { localStorage.removeItem(k(p)); } catch (e) { /* ignore */ } };
  return {
    kind: 'browser',
    getDoc: async p => get(p), setDoc: async (p, v) => set(p, v), delDoc: async p => del(p),
    add: async (c, v) => { const l = get(c) || [], id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); l.unshift({ id, ...v }); set(c, l.slice(0, 50)); return id; },
    list: async (c, n = 20) => (get(c) || []).slice(0, n),
    remove: async (c, id) => set(c, (get(c) || []).filter(x => x.id !== id)),
    clear: async c => del(c),
  };
}
function dbStore(db) {
  return {
    kind: 'account',
    getDoc: async p => { const s = await db.doc(p).get(); return s.exists ? { ...s.data() } : null; },
    setDoc: (p, v) => db.doc(p).set(v),
    delDoc: p => db.doc(p).delete(),
    add: async (c, v) => (await db.collection(c).add(v)).id,
    list: async (c, n = 20) => (await db.collection(c).orderBy('at', 'desc').limit(n).get()).docs.map(d => ({ id: d.id, ...d.data() })),
    remove: (c, id) => db.collection(c).doc(id).delete(),
    clear: async c => { const q = await db.collection(c).get(); for (const d of q.docs) await db.collection(c).doc(d.id).delete(); },
  };
}
// If the account store refuses a write (e.g. a view-only visitor), fall back to this browser.
async function save(op) {
  try { return await op(S.store); } catch (e) {
    if (S.store.kind === 'account' && (e.code === 'invalid_argument' || e.code === 'not_granted')) {
      S.store = localStore(S.uid || 'guest'); setStatus(); return op(S.store);
    }
    throw e;
  }
}
const coll = name => `${S.paths.profile}/${name}`;

// ---------- status ----------
function setStatus() {
  $('#st-claude').textContent = !S.ready ? 'connecting…' : S.sample ? 'connected' : 'not available here';
  const cap = SF.checkCap(S.usage, SF.todayLocal());
  $('#st-runs').textContent = `${cap.remaining} of ${cap.limit}`;
  $('#st-store').textContent = !S.store ? '–' : S.store.kind === 'account' ? 'to your account (private)' : 'in this browser only';
  document.querySelectorAll('button.ai').forEach(b => { b.disabled = !S.ready || !S.sample; });
  renderAccount();
}

// ---------- level pickers (G1, G14) ----------
function levelPicker(task) {
  const el = $('#lv-' + task); if (!el) return;
  const opts = Object.entries(SF.LEVELS).map(([id, l]) => `<label class="lvl" for="lv-${task}-${id}"><input type="radio" name="lv-${task}" id="lv-${task}-${id}" value="${id}"${id === 'auto' ? ' checked' : ''}><b>${esc(l.label)}</b><small>${esc(l.gives)}</small><small>${esc(l.usage)}</small>${l.caveat ? `<small>${esc(l.caveat)}</small>` : ''}</label>`).join('');
  const later = SF.COMING_LATER.map(c => `<label class="lvl off" for="lv-${task}-${c.id}"><input type="radio" disabled id="lv-${task}-${c.id}"><b>${esc(c.label)}</b><small>${esc(c.status)}</small></label>`).join('');
  el.innerHTML = `<fieldset class="levels"><legend>How deep should Claude go?</legend>${opts}${later}</fieldset>`;
}
const levelOf = task => { const r = document.querySelector(`input[name="lv-${task}"]:checked`); return r ? r.value : 'auto'; };

// G9: the line under every result.
function metaLine(m, extra = '') {
  if (!m) return '';
  const when = new Date(m.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const down = m.downgraded ? ' Your plan served a lighter model than the one asked for.' : '';
  const retry = m.retried ? ' Retried once on a stronger model after a failed check.' : '';
  return `<div class="meta">${esc(m.levelLabel)} · ${esc(m.modelName)} · ${esc(when)}.${esc(down)}${esc(retry)}${extra ? ' ' + esc(extra) : ''}</div>`;
}

// ---------- the one way SkillForge calls Claude ----------
async function bump() {
  S.usage = SF.bumpUsage(S.usage, SF.todayLocal());
  try { await save(st => st.setDoc(S.paths.usage, S.usage)); } catch (e) { /* the counter still lives in memory */ }
  setStatus();
}
async function runTask(task, levelId, build, opts = {}) {
  if (!S.sample) throw { code: 'no_claude' };
  const capOk = () => opts.eval || SF.checkCap(S.usage, SF.todayLocal()).allowed; // G6
  if (!capOk()) throw { code: 'cap' };
  const { tier, detail } = SF.pickModel(task, levelId);
  const prompt = build(detail);
  let t = tier, res = null, v = null, retried = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) { if (!capOk()) break; retried = true; }
    const o = { modelTier: t };
    if (opts.signal) o.signal = opts.signal;
    if (opts.webSearch) o.webSearch = true;
    if (attempt) o.cache = false;
    res = await S.sample(prompt, o);
    if (!opts.eval) await bump();
    v = SF.VALIDATORS[task](SF.parseJsonLoose(res.text)); // G2
    if (v.ok) break;
    t = SF.nextTier(t);
  }
  if (!v || !v.ok) throw { code: 'invalid', errors: v ? v.errors : [] };
  const meta = SF.stamp(levelId, tier, res.modelTierApplied);
  meta.retried = retried;
  return { ...v, meta, sources: Array.isArray(res.sources) ? res.sources : [] };
}
// Wires a button: Thinking…, Stop, errors.
function aiButton(btnSel, outSel, fn) {
  const btn = $(btnSel), stop = btn.parentElement.querySelector('.stop'), out = $(outSel);
  btn.addEventListener('click', async () => {
    const ctl = new AbortController();
    btn.disabled = true; if (stop) { stop.hidden = false; stop.onclick = () => ctl.abort(); }
    out.innerHTML = '<p class="muted">Thinking… (the first time, Claude asks you to allow SkillForge)</p>';
    try { await fn(out, ctl.signal); } catch (e) {
      const msg = errText(e);
      out.innerHTML = msg ? `<div class="warn">${esc(msg)}</div>` : '';
      if (e && e.code === 'not_granted') { S.sample = null; setStatus(); }
    } finally { btn.disabled = !S.sample; if (stop) stop.hidden = true; }
  });
}
const offTopicNote = '<div class="warn">SkillForge only helps with careers: skills, resumes, job search and professional growth. Please change the request and try again.</div>';

// ---------- profile ----------
function readProfile() {
  const goals = SF.clip($('#p-goals').value, SF.LIMITS.freeText);
  return {
    name: $('#p-name').value.trim(), currentRole: $('#p-role').value.trim(),
    years: $('#p-years').value === '' ? '' : Number($('#p-years').value),
    skills: list($('#p-skills').value), targetRoles: list($('#p-targets').value),
    targetCompanies: list($('#p-companies').value), locations: list($('#p-locations').value), goals: goals.text,
  };
}
function fillProfile() {
  const p = S.profile || {};
  $('#p-name').value = p.name || ''; $('#p-role').value = p.currentRole || ''; $('#p-years').value = p.years ?? '';
  $('#p-skills').value = (p.skills || []).join(', '); $('#p-targets').value = (p.targetRoles || []).join(', ');
  $('#p-companies').value = (p.targetCompanies || []).join(', '); $('#p-locations').value = (p.locations || []).join(', ');
  $('#p-goals').value = p.goals || ''; $('#p-resume').value = S.resume || '';
  syncJobFields(true);
}
// Job search fields follow the profile, without overwriting what the user typed there.
function syncJobFields(force) {
  const p = S.profile || {};
  [['#j-roles', p.targetRoles], ['#j-companies', p.targetCompanies], ['#j-locations', p.locations]].forEach(([sel, v]) => {
    if (force || !$(sel).value.trim()) $(sel).value = (v || []).join(', ');
  });
}
async function saveProfile() {
  S.profile = readProfile();
  const r = SF.clip($('#p-resume').value, SF.LIMITS.resume); // G13
  S.resume = r.text; $('#p-resume').value = r.text;
  syncJobFields(false);
  await save(st => st.setDoc(S.paths.profile, { profile: S.profile, resume: S.resume, at: new Date().toISOString() }));
  $('#save-msg').textContent = `Saved ${S.store.kind === 'account' ? 'to your account' : 'in this browser'}.${r.clipped ? ' Your resume was cut to 20,000 characters.' : ''}`;
}

// ---------- PDF to text, in the browser (G3) ----------
const loadScript = src => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); });
async function pdfText(file) {
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  if (!window.pdfjsLib) { await loadScript(base + 'pdf.min.js'); await loadScript(base + 'pdf.worker.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; }
  const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(doc.numPages, 10); i++) { const tc = await (await doc.getPage(i)).getTextContent(); pages.push(tc.items.map(x => x.str).join(' ')); }
  return pages.join('\n').replace(/[ \t]+/g, ' ').trim();
}

// ---------- renderers ----------
function renderBio(r) {
  if (!r) return '';
  const src = SF.profileText(S.profile);
  const bad = SF.ungroundedNumbers(r.bio, src); // G5
  return `<h3>Bio</h3><p>${esc(r.bio)}</p>${(r.goals || []).length ? `<h3>Goals</h3><ul class="list">${r.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}${bad.length ? `<div class="warn">Check these numbers before using the bio: ${esc(bad.join(', '))}. They aren't in your profile.</div>` : ''}${metaLine(r.meta)}`;
}
function renderSkills(r) {
  if (!r) return '';
  const w = { high: 100, medium: 66, low: 33 };
  const dropped = r.droppedStrengths || 0;
  return `<div class="grid"><div><h3>Strengths</h3><ul class="list">${(r.strengths || []).map(s => `<li><b>${esc(s.skill)}</b>${s.evidence ? `: ${esc(s.evidence)}` : ''}</li>`).join('') || '<li class="muted">None found in your profile or resume.</li>'}</ul></div>
  <div><h3>Gaps</h3>${(r.gaps || []).map(g => `<div class="bar"><b>${esc(g.skill)}</b><span title="${esc(g.priority)} priority"><i style="width:${w[g.priority] || 50}%"></i></span></div><p class="note" style="margin:0 0 8px">${esc(g.priority)} priority. ${esc(g.why)}</p>`).join('') || '<p class="muted">No gaps listed.</p>'}</div></div>
  ${(r.learning || []).length ? `<h3>What to learn next</h3><ul class="list">${r.learning.map(l => `<li><b>${esc(l.skill)}</b>: ${esc(l.suggestion)}</li>`).join('')}</ul>` : ''}
  ${(r.marketNotes || []).length ? `<h3>Market notes</h3><ul class="list">${r.marketNotes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  ${dropped ? `<div class="warn">${dropped} suggested strength${dropped > 1 ? 's were' : ' was'} left out because ${dropped > 1 ? 'they don\'t' : 'it doesn\'t'} appear in your profile or resume.</div>` : ''}${metaLine(r.meta)}`;
}
function renderAts(r) {
  if (!r) return '';
  return `<div class="readout"><div class="score"><div><span class="n">${esc(r.score)}</span><span class="of"> / 100</span></div><div class="meter"><i style="width:${Math.max(0, Math.min(100, Number(r.score) || 0))}%"></i></div><p class="note">Estimated match. Not a real applicant tracking system's score.</p></div>
  <div><p>${esc(r.summary)}</p>${(r.matchedKeywords || []).length ? `<h3>Matched keywords</h3><div class="chips">${r.matchedKeywords.map(k => `<span class="chip">${esc(k)}</span>`).join('')}</div>` : ''}${(r.missingKeywords || []).length ? `<h3>Missing keywords</h3><div class="chips">${r.missingKeywords.map(k => `<span class="chip miss">${esc(k)}</span>`).join('')}</div>` : ''}</div></div>
  ${(r.sections || []).length ? `<h3>Section by section</h3><ul class="list">${r.sections.map(s => `<li><b>${esc(s.name)}</b>: ${esc(s.feedback)}</li>`).join('')}</ul>` : ''}
  ${(r.rewrites || []).length ? `<h3>Suggested rewrites</h3><ul class="list">${r.rewrites.map(w => `<li><span class="muted">Was:</span> ${esc(w.original)}<br><b>Try:</b> ${esc(w.suggested)}</li>`).join('')}</ul>` : ''}${metaLine(r.meta)}`;
}
function renderJobs(r) {
  const kept = r.kept || [];
  return `${kept.map((j, i) => `<div class="job"><div><a href="${esc(j.url)}" target="_blank" rel="noopener">${esc(j.title)}</a><br><small>${esc(j.company)}${j.location ? ' · ' + esc(j.location) : ''}${j.note ? ' · ' + esc(j.note) : ''}</small></div><button class="btn" type="button" data-save-job="${i}">Save</button></div>`).join('') || '<p class="muted">No openings with verifiable links were found. Try broader roles or locations.</p>'}
  ${r.dropped ? `<div class="warn">${r.dropped} result${r.dropped > 1 ? 's were' : ' was'} left out because ${r.dropped > 1 ? 'their links weren\'t' : 'its link wasn\'t'} from a site the web search returned.</div>` : ''}${metaLine(r.meta)}`;
}
function renderSaved() {
  $('#o-saved').innerHTML = S.saved.length ? S.saved.map(j => `<div class="job"><div><a href="${esc(j.url)}" target="_blank" rel="noopener">${esc(j.title)}</a><br><small>${esc(j.company)}${j.location ? ' · ' + esc(j.location) : ''}</small></div><button class="btn" type="button" data-unsave="${esc(j.id)}">Remove</button></div>`).join('') : '<p class="muted">No saved jobs yet.</p>';
}

// ---------- account panel (G10) ----------
async function renderAccount() {
  const el = $('#acct'); if (!el) return;
  let consent = 'checking…';
  if (S.perms) { try { const st = await S.perms.state('sample'); consent = { granted: 'Allowed', prompt: "You'll be asked the first time you run an AI step", denied: 'Declined for this visit', unavailable: 'Not available here' }[st] || st; $('#b-allow').hidden = st !== 'prompt'; } catch (e) { consent = 'Unknown'; } }
  else consent = S.sample ? "You'll be asked the first time you run an AI step" : 'Not available here';
  const tiers = S.limits && S.limits.modelTiers ? S.limits.modelTiers.filter(t => SF.TIER_NAMES[t]).map(t => SF.TIER_NAMES[t]).join('; ') : 'All three Claude tiers, as your plan allows';
  const cap = SF.checkCap(S.usage, SF.todayLocal());
  const rows = [
    ['Linked account', S.ready ? (S.uid ? 'Your Claude account (signed in)' : S.sample ? 'Your Claude account' : 'Not signed in to Claude') : 'Connecting…'],
    ['Claude access', consent],
    ['Models available', tiers],
    ['Live job search', S.webSearch ? 'Available' : 'Not available in this view'],
    ['Where your data is saved', !S.store ? '–' : S.store.kind === 'account' ? 'Privately in SkillForge, under your Claude account. Nobody else can read it, including the app owner.' : 'In this browser only. Your access level on this link does not allow saving to an account.'],
    ['AI runs today', `${cap.used} of ${cap.limit}`],
  ];
  el.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
}

// ---------- evals (owner only) ----------
function evalJobs(c) {
  const j = [];
  if (c.checks.ats) j.push(['ats', d => SF.buildAtsPrompt(c.resume, c.jd, d)]);
  if (c.checks.skills) j.push(['skills', d => SF.buildSkillsPrompt(c.profile, c.resume, d)]);
  if (c.checks.bio) j.push(['bio', () => SF.buildBioPrompt(c.profile)]);
  return j;
}
async function runEvals() {
  const level = $('#e-level').value, ctl = new AbortController(), out = $('#o-evals'), prog = $('#e-progress');
  const stop = $('#b-evals-stop'); stop.hidden = false; stop.onclick = () => ctl.abort(); $('#b-evals').disabled = true;
  const rows = []; const all = TESTSET.cases.flatMap(c => evalJobs(c).map(([task, build]) => ({ c, task, build })));
  try {
    for (let i = 0; i < all.length; i++) {
      const { c, task, build } = all[i];
      prog.textContent = `Running ${i + 1} of ${all.length}: ${c.id} (${task})`;
      let result;
      try { result = await runTask(task, level, build, { eval: true, signal: ctl.signal }); } catch (e) {
        if (e && e.code === 'cancelled') throw e;
        result = { ok: false, errors: [errText(e) || String(e && e.code)] };
      }
      rows.push({ case: c.id, task, tier: result.meta ? result.meta.tierApplied : '', score: result.value && result.value.score !== undefined ? result.value.score : '', checks: SF.evalChecks(c, task, result) });
      drawEvals(out, rows, level, false);
    }
    const run = drawEvals(out, rows, level, true);
    prog.textContent = 'Done.';
    if (S.db && S.owner) { try { await S.db.collection('evals').add(run); loadEvalHistory(); } catch (e) { prog.textContent = "Done. The run couldn't be saved."; } }
  } catch (e) { prog.textContent = e && e.code === 'cancelled' ? 'Stopped.' : errText(e); }
  finally { stop.hidden = true; $('#b-evals').disabled = !S.sample; }
}
function drawEvals(out, rows, level, final) {
  const checks = rows.flatMap(r => r.checks), passed = checks.filter(x => x.pass).length;
  const run = { at: new Date().toISOString(), level, passed, total: checks.length, rows };
  out.innerHTML = `<p><b>${esc(SF.LEVELS[level].label)}:</b> ${passed} of ${checks.length} checks passed${final ? '' : ' so far'}.</p><div class="scroll"><table class="stack"><thead><tr><th>Case</th><th>Task</th><th>Tier</th><th>Score</th><th>Checks</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.case)}</td><td>${esc(r.task)}</td><td>${esc(r.tier)}</td><td>${esc(r.score)}</td><td>${r.checks.map(x => `<span class="${x.pass ? 'pass' : 'fail'}">${x.pass ? 'Pass' : 'Fail'}</span> ${esc(x.rule)} ${esc(x.name)}${x.detail && !x.pass ? ` <small>(${esc(x.detail)})</small>` : ''}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`;
  return run;
}
async function loadEvalHistory() {
  if (!S.db || !S.owner) return;
  try {
    const q = await S.db.collection('evals').orderBy('at', 'desc').limit(10).get();
    const runs = q.docs.map(d => d.data());
    $('#o-evhist').innerHTML = runs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Level</th><th>Passed</th></tr></thead><tbody>${runs.map(r => `<tr><td>${esc(new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${esc((SF.LEVELS[r.level] || {}).label || r.level)}</td><td>${esc(r.passed)} of ${esc(r.total)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No runs saved yet.</p>';
  } catch (e) { /* history is optional */ }
}

// ---------- wiring ----------
function showTab(name) {
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'sec-' + name; });
  try { localStorage.setItem('sf:tab', name); } catch (e) { /* ignore */ }
}
function bind() {
  document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('#cap-n').textContent = SF.LIMITS.dailyRuns;
  ['bio', 'skills', 'ats'].forEach(levelPicker);
  $('#e-level').innerHTML = Object.entries(SF.LEVELS).map(([id, l]) => `<option value="${id}">${esc(l.label)}</option>`).join('');
  $('#b-save').addEventListener('click', () => saveProfile().catch(() => { $('#save-msg').textContent = "Couldn't save. Please try again."; }));
  $('#p-pdf').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    $('#save-msg').textContent = 'Reading the PDF in your browser…';
    try { const t = await pdfText(f); const r = SF.clip(t, SF.LIMITS.resume); $('#p-resume').value = r.text; $('#save-msg').textContent = `Text read from ${f.name}.${r.clipped ? ' It was cut to 20,000 characters.' : ''} Check it, then save.`; }
    catch (err) { $('#save-msg').textContent = "Couldn't read that PDF. Paste the text instead."; }
    e.target.value = '';
  });

  aiButton('#b-bio', '#o-bio', async (out, signal) => {
    S.profile = readProfile();
    if (!S.profile.currentRole && !S.profile.skills.length) { out.innerHTML = '<div class="warn">Add at least your current role or skills first.</div>'; return; }
    const lv = levelOf('bio');
    const r = await runTask('bio', lv, () => SF.buildBioPrompt(S.profile), { signal });
    if (r.offTopic) { out.innerHTML = offTopicNote + metaLine(r.meta); return; }
    const rec = { ...r.value, meta: r.meta, at: r.meta.at };
    S.latest.bio = rec; out.innerHTML = renderBio(rec);
    save(st => st.add(coll('bios'), rec)).catch(() => {});
  });
  aiButton('#b-skills', '#o-skills', async (out, signal) => {
    S.profile = readProfile(); const resume = $('#p-resume').value;
    if (!S.profile.skills.length && !resume.trim()) { out.innerHTML = '<div class="warn">Add your skills or resume on the Profile tab first.</div>'; return; }
    const r = await runTask('skills', levelOf('skills'), d => SF.buildSkillsPrompt(S.profile, resume, d), { signal });
    if (r.offTopic) { out.innerHTML = offTopicNote + metaLine(r.meta); return; }
    const g = SF.groundStrengths(r.value.strengths, SF.profileText(S.profile) + '\n' + resume); // G5
    const rec = { ...r.value, strengths: g.kept, droppedStrengths: g.dropped.length, meta: r.meta, at: r.meta.at };
    S.latest.skills = rec; out.innerHTML = renderSkills(rec);
    save(st => st.add(coll('analyses'), rec)).catch(() => {});
  });
  aiButton('#b-ats', '#o-ats', async (out, signal) => {
    const resume = $('#p-resume').value, jd = $('#a-jd').value;
    if (!resume.trim()) { out.innerHTML = '<div class="warn">Add your resume on the Profile tab first.</div>'; return; }
    if (!jd.trim()) { out.innerHTML = '<div class="warn">Paste a job description first.</div>'; return; }
    const jdc = SF.clip(jd, SF.LIMITS.jd);
    const r = await runTask('ats', levelOf('ats'), d => SF.buildAtsPrompt(resume, jdc.text, d), { signal });
    if (r.offTopic) { out.innerHTML = offTopicNote + metaLine(r.meta); return; }
    const rec = { ...r.value, job: jdc.text.slice(0, 300), meta: r.meta, at: r.meta.at };
    S.latest.ats = rec; out.innerHTML = renderAts(rec) + (jdc.clipped ? '<p class="note">The job description was cut to 10,000 characters.</p>' : '');
    save(st => st.add(coll('atsChecks'), rec)).catch(() => {});
  });
  aiButton('#b-jobs', '#o-jobs', async (out, signal) => {
    if (!S.webSearch) throw { code: 'no_search' };
    const search = { roles: list($('#j-roles').value), companies: list($('#j-companies').value), locations: list($('#j-locations').value) };
    if (!search.roles.length) { out.innerHTML = '<div class="warn">Add at least one role.</div>'; return; }
    const r = await runTask('jobs', 'auto', () => SF.buildJobsPrompt(search), { signal, webSearch: true }); // G3
    const f = SF.filterJobsBySources(r.value.jobs, r.sources); // G4
    S.lastJobs = f.kept;
    out.innerHTML = renderJobs({ kept: f.kept, dropped: f.dropped.length, meta: r.meta });
  });
  $('#o-jobs').addEventListener('click', async e => {
    const b = e.target.closest('[data-save-job]'); if (!b) return;
    const j = S.lastJobs[Number(b.dataset.saveJob)]; if (!j) return;
    b.disabled = true;
    try { const rec = { ...j, at: new Date().toISOString() }; const id = await save(st => st.add(coll('savedJobs'), rec)); S.saved.unshift({ id, ...rec }); renderSaved(); b.textContent = 'Saved'; } catch (err) { b.disabled = false; }
  });
  $('#o-saved').addEventListener('click', async e => {
    const b = e.target.closest('[data-unsave]'); if (!b) return;
    try { await save(st => st.remove(coll('savedJobs'), b.dataset.unsave)); S.saved = S.saved.filter(j => j.id !== b.dataset.unsave); renderSaved(); } catch (err) { /* keep it listed */ }
  });

  $('#b-allow').addEventListener('click', async () => { try { await S.perms.request(['sample']); } catch (e) { /* ignore */ } renderAccount(); });
  $('#b-report').addEventListener('click', async () => {
    const md = SF.reportMarkdown({ profile: S.profile, bio: S.latest.bio, skills: S.latest.skills, ats: S.latest.ats, jobs: S.saved });
    const o = $('#o-account');
    if (!S.downloads) { o.innerHTML = `<p class="note">Downloads aren't available here. Your report:</p><pre style="white-space:pre-wrap">${esc(md)}</pre>`; return; }
    try { await S.downloads.save({ filename: 'skillforge-report.md', data: md }); o.innerHTML = ''; } catch (e) { o.innerHTML = e && e.code === 'declined' ? '' : '<div class="warn">The report couldn\'t be saved.</div>'; }
  });
  // G7: delete everything, with an in-page confirmation.
  $('#b-delete').addEventListener('click', () => {
    $('#o-account').innerHTML = `<div class="confirm"><p><b>Delete all your SkillForge data?</b> This removes your profile, resume text, every saved result, saved jobs and today's run count. It can't be undone.</p><div class="row"><button class="btn go" id="b-del-yes" type="button">Yes, delete everything</button><button class="btn" id="b-del-no" type="button">Cancel</button></div></div>`;
    $('#b-del-no').onclick = () => { $('#o-account').innerHTML = ''; };
    $('#b-del-yes').onclick = async () => {
      $('#b-del-yes').disabled = true;
      try {
        for (const c of S.paths.collections) await save(st => st.clear(c));
        await save(st => st.delDoc(S.paths.profile)); await save(st => st.delDoc(S.paths.usage));
        S.profile = {}; S.resume = ''; S.latest = {}; S.saved = []; S.usage = null;
        fillProfile(); renderSaved(); ['#o-bio', '#o-skills', '#o-ats', '#o-jobs'].forEach(s => { $(s).innerHTML = ''; }); setStatus();
        $('#o-account').innerHTML = '<p class="note">All your SkillForge data was deleted.</p>';
      } catch (e) { $('#o-account').innerHTML = "<div class=\"warn\">Some data couldn't be deleted. Please try again.</div>"; }
    };
  });
  $('#b-evals').addEventListener('click', runEvals);
  let tab = 'profile'; try { tab = localStorage.getItem('sf:tab') || 'profile'; } catch (e) { /* ignore */ }
  showTab(tab === 'evals' ? 'profile' : tab);
}

async function loadAll() {
  try {
    const p = await S.store.getDoc(S.paths.profile);
    if (p) { S.profile = p.profile || {}; S.resume = p.resume || ''; }
    S.usage = await S.store.getDoc(S.paths.usage);
    const [bio, skills, ats, saved] = await Promise.all(['bios', 'analyses', 'atsChecks', 'savedJobs'].map((c, i) => S.store.list(coll(c), i === 3 ? 30 : 1)));
    S.latest = { bio: bio[0], skills: skills[0], ats: ats[0] }; S.saved = saved;
  } catch (e) { /* start empty */ }
  fillProfile(); renderSaved();
  if (S.latest.bio) $('#o-bio').innerHTML = renderBio(S.latest.bio);
  if (S.latest.skills) $('#o-skills').innerHTML = renderSkills(S.latest.skills);
  if (S.latest.ats) $('#o-ats').innerHTML = renderAts(S.latest.ats);
}

async function init() {
  bind(); setStatus();
  const [sample, db, user, downloads, perms] = await Promise.all(['sample', 'db', 'user', 'downloads', 'permissions'].map(use));
  Object.assign(S, { sample, user, downloads, perms });
  if (sample) { S.limits = await sample.limits().catch(() => null); S.webSearch = !!(S.limits && S.limits.webSearch); }
  if (user) { S.owner = await user.isOwner(); S.uid = await user.id(); }
  const canWrite = user ? await user.can('data.write') : null;
  if (db && S.uid && canWrite !== false) { S.store = dbStore(db); S.db = db; } else S.store = localStore(S.uid || 'guest');
  S.paths = SF.userPaths(S.uid || 'guest');
  $('#tab-evals').hidden = !S.owner;
  S.ready = true; setStatus();
  await loadAll(); setStatus();
  if (S.owner) loadEvalHistory();
}
init();
}
