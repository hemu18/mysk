{
const TESTSET = /*TESTSET*/;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const use = n => (window.claude && window.claude.use) ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const S = { sample: null, db: null, user: null, downloads: null, perms: null, uid: null, owner: false, store: null, paths: null, limits: null, webSearch: false, profile: {}, resume: '', usage: null, latest: {}, saved: [], lastJobs: [], ready: false, lastExport: null, expired: 0 };

// ---------- icons (inline SVG, no external files) ----------
const P = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const hydrate = (root = document) => root.querySelectorAll('i[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
const warn = t => `<div class="warn">${icon('alert')}<span>${esc(t)}</span></div>`;
const okMsg = t => `<div class="warn ok">${icon('check')}<span>${esc(t)}</span></div>`;
const empty = (ic, t) => `<div class="empty"><div class="ic">${icon(ic)}</div><p>${esc(t)}</p></div>`;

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
    purge: async c => { const l = get(c) || [], keep = l.filter(x => !SF.isExpired(x.at)); if (keep.length !== l.length) set(c, keep); return l.length - keep.length; },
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
    purge: async c => { const q = await db.collection(c).where('at', '<', SF.cutoffIso()).get(); for (const d of q.docs) await db.collection(c).doc(d.id).delete(); return q.docs.length; },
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

// ---------- chip inputs ----------
const chips = {};
function chipInput(id) {
  const box = $('#' + id);
  box.innerHTML = `<input type="text" id="${id}-in" autocomplete="off">`;
  const inp = box.querySelector('input'); let vals = [];
  const draw = () => {
    box.querySelectorAll('.tag').forEach(t => t.remove());
    vals.forEach((v, i) => {
      const t = document.createElement('span'); t.className = 'tag'; t.append(document.createTextNode(v));
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Remove ' + v); b.innerHTML = icon('x');
      b.onclick = () => { vals.splice(i, 1); draw(); inp.focus(); };
      t.append(b); box.insertBefore(t, inp);
    });
  };
  const add = () => { list(inp.value).forEach(v => { if (vals.length < 40 && !vals.some(x => x.toLowerCase() === v.toLowerCase())) vals.push(v.slice(0, 100)); }); inp.value = ''; draw(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } else if (e.key === 'Backspace' && !inp.value && vals.length) { vals.pop(); draw(); } });
  inp.addEventListener('blur', add);
  box.addEventListener('click', e => { if (e.target === box) inp.focus(); });
  chips[id] = { set: a => { vals = [...(a || [])]; draw(); }, get: () => { if (inp.value.trim()) add(); return [...vals]; } };
}

// ---------- status and journey ----------
function setStatus() {
  $('#st-claude').textContent = !S.ready ? 'connecting…' : S.sample ? 'connected' : 'not available here';
  const cap = SF.checkCap(S.usage, SF.todayLocal());
  $('#st-runs').textContent = `${cap.remaining} of ${cap.limit}`;
  $('#st-store').textContent = !S.store ? '–' : S.store.kind === 'account' ? 'to your account' : 'in this browser';
  document.querySelectorAll('button.ai').forEach(b => { b.disabled = !S.ready || !S.sample; });
  updateJourney(); renderAccount();
}
function updateJourney() {
  const p = S.profile || {};
  const done = { profile: !!(p.currentRole || (p.skills || []).length), skills: !!S.latest.skills, ats: !!S.latest.ats, jobs: S.saved.length > 0 || S.lastJobs.length > 0 };
  let nextSet = false;
  ['profile', 'skills', 'ats', 'jobs'].forEach(k => {
    const el = $('#js-' + k);
    if (done[k]) el.textContent = 'Done';
    else if (!nextSet) { el.textContent = k === 'profile' ? 'Start here' : 'Up next'; nextSet = true; }
    else el.textContent = 'To do';
  });
}

// ---------- level pickers (G1, G14) ----------
const LV_ICON = { auto: 'sparkles', quick: 'bolt', detailed: 'layers', expert: 'crown' };
function levelPicker(task) {
  const el = $('#lv-' + task); if (!el) return;
  const opts = Object.entries(SF.LEVELS).map(([id, l]) => `<label class="lvl l-${id}" for="lv-${task}-${id}"><input type="radio" name="lv-${task}" id="lv-${task}-${id}" value="${id}"${id === 'auto' ? ' checked' : ''}><span class="ic">${icon(LV_ICON[id])}</span><b>${esc(l.label)}</b><small>${esc(l.gives)}</small><small>${esc(l.usage)}</small>${l.caveat ? `<small>${esc(l.caveat)}</small>` : ''}</label>`).join('');
  const later = SF.COMING_LATER.map(c => `<span class="soon" aria-disabled="true">${esc(c.label)}</span>`).join('');
  el.innerHTML = `<fieldset class="levels"><legend>How deep should Claude go?</legend>${opts}</fieldset><div class="later">${icon('lock')}<span>Other models, coming later:</span>${later}</div>`;
}
const levelOf = task => { const r = document.querySelector(`input[name="lv-${task}"]:checked`); return r ? r.value : 'auto'; };

// G9: the line under every result.
function metaLine(m) {
  if (!m) return '';
  const when = new Date(m.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const bits = [m.levelLabel, m.modelName, when];
  if (m.downgraded) bits.push('Your plan served a lighter model than asked');
  if (m.retried) bits.push('Retried once on a stronger model');
  return `<div class="meta">${bits.map(b => `<span>${esc(b)}</span>`).join('')}</div>`;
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
function aiButton(btnSel, outSel, fn) {
  const btn = $(btnSel), stop = btn.parentElement.querySelector('.stop'), out = $(outSel);
  btn.addEventListener('click', async () => {
    const ctl = new AbortController();
    btn.disabled = true; if (stop) { stop.hidden = false; stop.onclick = () => ctl.abort(); }
    out.innerHTML = `<div class="empty"><div class="ic">${icon('sparkles')}</div><p>Thinking… The first time, Claude asks you to allow SkillForge.</p></div>`;
    try { await fn(out, ctl.signal); } catch (e) {
      const msg = errText(e);
      out.innerHTML = msg ? warn(msg) : '';
      if (e && e.code === 'not_granted') { S.sample = null; setStatus(); }
    } finally { btn.disabled = !S.sample; if (stop) stop.hidden = true; updateJourney(); }
  });
}
const offTopicNote = warn('SkillForge only helps with careers: skills, resumes, job search and professional growth. Please change the request and try again.');

// ---------- profile ----------
function readProfile() {
  return {
    name: $('#p-name').value.trim(), currentRole: $('#p-role').value.trim(),
    years: $('#p-years').value === '' ? '' : Number($('#p-years').value),
    skills: chips['p-skills'].get(), targetRoles: chips['p-targets'].get(),
    targetCompanies: list($('#p-companies').value), locations: list($('#p-locations').value),
    goals: SF.clip($('#p-goals').value, SF.LIMITS.freeText).text,
  };
}
function fillProfile() {
  const p = S.profile || {};
  $('#p-name').value = p.name || ''; $('#p-role').value = p.currentRole || ''; $('#p-years').value = p.years ?? '';
  chips['p-skills'].set(p.skills); chips['p-targets'].set(p.targetRoles);
  $('#p-companies').value = (p.targetCompanies || []).join(', '); $('#p-locations').value = (p.locations || []).join(', ');
  $('#p-goals').value = p.goals || ''; $('#p-resume').value = S.resume || '';
  syncJobFields(true);
}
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
  $('#save-msg').textContent = `Saved ${S.store.kind === 'account' ? 'to your account' : 'in this browser'}.${r.clipped ? ' Your resume was cut to 20,000 characters.' : ''} Next: Skills.`;
  updateJourney();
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
  const bad = SF.ungroundedNumbers(r.bio, SF.profileText(S.profile)); // G5
  return `<div class="card" style="background:var(--purpleT);border-color:transparent"><h3>${icon('user')}Your bio</h3><p>${esc(r.bio)}</p>${(r.goals || []).length ? `<h3 style="margin-top:14px">${icon('target')}Goals</h3><ul class="list">${r.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}${bad.length ? warn(`Check these numbers before using the bio: ${bad.join(', ')}. They aren't in your profile.`) : ''}${metaLine(r.meta)}</div>`;
}
const PRI_W = { high: 100, medium: 66, low: 33 }, PRI_C = { high: 'var(--red)', medium: 'var(--amber)', low: 'var(--blue)' };
function renderSkills(r) {
  if (!r) return empty('chart', 'Run your first analysis to see strengths, gaps and a learning path.');
  const dropped = r.droppedStrengths || 0;
  return `<div class="cards">
    <div class="card"><h3 style="color:var(--green)">${icon('check')}Strengths</h3>${(r.strengths || []).length ? `<div class="chips">${r.strengths.map(s => `<span class="chip">${icon('check')}${esc(s.skill)}</span>`).join('')}</div><ul class="list" style="margin-top:10px">${r.strengths.filter(s => s.evidence).map(s => `<li><b>${esc(s.skill)}:</b> <span class="muted">${esc(s.evidence)}</span></li>`).join('')}</ul>` : '<p class="muted">None found in your profile or resume yet.</p>'}</div>
    <div class="card"><h3 style="color:var(--orange)">${icon('target')}Gaps</h3>${(r.gaps || []).map(g => `<div class="gap"><div class="top2"><b>${esc(g.skill)}</b><span class="pri ${esc(g.priority)}">${esc(g.priority)} priority</span></div><div class="meter"><i style="width:${PRI_W[g.priority] || 50}%;background:${PRI_C[g.priority] || 'var(--amber)'}"></i></div><p class="note" style="margin:6px 0 0">${esc(g.why)}</p></div>`).join('') || '<p class="muted">No gaps listed.</p>'}</div>
  </div>
  ${(r.learning || []).length ? `<div class="card" style="margin-top:16px"><h3 style="color:var(--green)">${icon('layers')}Your learning path</h3><ol class="path">${r.learning.map(l => `<li><b>${esc(l.skill)}</b><br><span class="muted">${esc(l.suggestion)}</span></li>`).join('')}</ol></div>` : ''}
  ${(r.marketNotes || []).length ? `<div class="card" style="margin-top:16px"><h3>${icon('chart')}Market notes</h3><ul class="list">${r.marketNotes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
  ${dropped ? warn(`${dropped} suggested strength${dropped > 1 ? 's were' : ' was'} left out because ${dropped > 1 ? "they don't" : "it doesn't"} appear in your profile or resume.`) : ''}${metaLine(r.meta)}`;
}
function scoreBand(n) { return n >= 70 ? ['Strong match', 'var(--green)'] : n >= 40 ? ['Partial match', 'var(--amber)'] : ['Low match', 'var(--red)']; }
function renderAts(r) {
  if (!r) return empty('file', 'Paste a job description above to see your estimated match, missing keywords and rewrites.');
  const n = Math.max(0, Math.min(100, Number(r.score) || 0)), [lbl, col] = scoreBand(n);
  return `<div class="readout"><div class="score"><div class="ring" style="--v:${n};--rc:${col}"><div><b>${esc(r.score)}</b><small>out of 100</small></div></div><span class="band-lbl" style="color:${col}">${lbl}</span><p class="note">Estimate only. Not a real applicant tracking system's score.</p></div>
  <div class="card"><h3>${icon('sparkles')}Summary</h3><p>${esc(r.summary)}</p>${(r.matchedKeywords || []).length ? `<h3 style="margin-top:14px">You have</h3><div class="chips">${r.matchedKeywords.map(k => `<span class="chip">${icon('check')}${esc(k)}</span>`).join('')}</div>` : ''}${(r.missingKeywords || []).length ? `<h3 style="margin-top:14px">Missing</h3><div class="chips">${r.missingKeywords.map(k => `<span class="chip miss">${icon('x')}${esc(k)}</span>`).join('')}</div>` : ''}</div></div>
  ${(r.sections || []).length ? `<div class="card" style="margin-top:16px"><h3>${icon('layers')}Section by section</h3><ul class="list">${r.sections.map(s => `<li><b>${esc(s.name)}:</b> ${esc(s.feedback)}</li>`).join('')}</ul></div>` : ''}
  ${(r.rewrites || []).length ? `<div class="card" style="margin-top:16px"><h3>${icon('sparkles')}Suggested rewrites</h3>${r.rewrites.map(w => `<div class="rw"><s>${esc(w.original)}</s><br><b>${esc(w.suggested)}</b></div>`).join('')}</div>` : ''}${metaLine(r.meta)}`;
}
const AV = ['#6a26d9', '#c22fd0', '#e0643c', '#0f9d75', '#2563eb', '#c27a00'];
const avColor = s => AV[[...String(s || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
function jobCard(j, act) {
  return `<div class="job"><span class="av" style="background:${avColor(j.company)}">${esc((j.company || '?').trim().charAt(0).toUpperCase())}</span><b>${esc(j.title)}</b><span>${esc(j.company)}</span><span class="loc">${j.location ? icon('pin') + esc(j.location) : ''}${j.note ? ' · ' + esc(j.note) : ''}</span><div class="acts"><a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">${icon('external')}Open listing</a>${act}</div></div>`;
}
function renderJobs(r) {
  const kept = r.kept || [];
  return `${kept.length ? `<div class="jobs">${kept.map((j, i) => jobCard(j, `<button class="btn" type="button" data-save-job="${i}">${icon('star')}Save</button>`)).join('')}</div>` : empty('search', 'No openings with verifiable links were found. Try broader roles or locations.')}
  ${r.dropped ? warn(`${r.dropped} result${r.dropped > 1 ? 's were' : ' was'} left out because ${r.dropped > 1 ? "their links weren't" : "its link wasn't"} from a site the web search returned.`) : ''}${metaLine(r.meta)}`;
}
function renderSaved() {
  $('#o-saved').innerHTML = S.saved.length ? `<div class="jobs">${S.saved.map(j => jobCard(j, `<button class="btn" type="button" data-unsave="${esc(j.id)}">${icon('trash')}Remove</button>`)).join('')}</div>` : empty('star', 'Jobs you save appear here. Saved jobs are removed after 90 days.');
}

// ---------- account panel (G10) ----------
async function renderAccount() {
  const el = $('#acct'); if (!el) return;
  let consent;
  if (S.perms) { try { const st = await S.perms.state('sample'); consent = { granted: 'Allowed', prompt: "You'll be asked the first time you run an AI step", denied: 'Declined for this visit', unavailable: 'Not available here' }[st] || st; $('#b-allow').hidden = st !== 'prompt'; } catch (e) { consent = 'Unknown'; } }
  else consent = S.sample ? "You'll be asked the first time you run an AI step" : 'Not available here';
  const tiers = S.limits && S.limits.modelTiers ? S.limits.modelTiers.filter(t => SF.TIER_NAMES[t]).map(t => SF.TIER_NAMES[t]).join('; ') : 'All three Claude tiers, as your plan allows';
  const cap = SF.checkCap(S.usage, SF.todayLocal());
  const rows = [
    ['Linked account', S.ready ? (S.uid ? 'Your Claude account (signed in)' : S.sample ? 'Your Claude account' : 'Not signed in to Claude') : 'Connecting…'],
    ['Claude access', consent],
    ['Models available', tiers],
    ['Live job search', S.webSearch ? 'Available' : 'Not available in this view'],
    ['Where your data is saved', !S.store ? '–' : S.store.kind === 'account' ? 'Privately under your Claude account. Nobody else can read it, including the app owner.' : 'In this browser only. Your access on this link does not allow saving to an account.'],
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

// ---------- data: export, import, delete (G7, G18) ----------
async function allLists(n = SF.IMPORT_MAX_PER_COLLECTION) {
  const out = {};
  for (const c of SF.USER_COLLECTIONS) out[c] = await S.store.list(coll(c), n);
  return out;
}
async function exportData() {
  const o = $('#o-account');
  if (!SF.canExport(S.lastExport)) { o.innerHTML = warn('Please wait a minute between exports.'); return; }
  if (!S.downloads) { o.innerHTML = warn("Export isn't available here."); return; }
  S.lastExport = Date.now();
  const bundle = SF.exportBundle({ profile: S.profile, resume: S.resume, ...(await allLists()) });
  try { await S.downloads.save({ filename: `skillforge-data-${SF.todayLocal()}.json`, data: JSON.stringify(bundle, null, 2) }); o.innerHTML = okMsg('Your data was exported. Keep the file private: it holds your resume text.'); }
  catch (e) { o.innerHTML = e && e.code === 'declined' ? '' : warn("The export couldn't be saved."); }
}
async function importData(file) {
  const o = $('#o-account');
  if (file.size > SF.IMPORT_MAX_BYTES) { o.innerHTML = warn('That file is too large to be a SkillForge export.'); return; }
  let obj; try { obj = JSON.parse(await file.text()); } catch (e) { o.innerHTML = warn("That file isn't a valid SkillForge export."); return; }
  const r = SF.validateImport(obj);
  if (!r.ok) { o.innerHTML = warn(r.errors[0]); return; }
  const have = new Set(S.saved.map(j => j.url)); // don't duplicate jobs already saved
  r.value.results.savedJobs = r.value.results.savedJobs.filter(j => !have.has(j.url));
  const n = Object.values(r.value.results).reduce((a, l) => a + l.length, 0);
  const sk = r.skipped ? ` ${r.skipped} item${r.skipped === 1 ? ' was' : 's were'} skipped: older than 90 days or didn't pass SkillForge's checks.` : '';
  o.innerHTML = `<div class="confirm"><p><b>Import this file?</b> It replaces your profile and resume, and adds ${n} saved result${n === 1 ? '' : 's'}.${esc(sk)}</p><div class="row"><button class="btn go" id="b-imp-yes" type="button">Import</button><button class="btn" id="b-imp-no" type="button">Cancel</button></div></div>`;
  $('#b-imp-no').onclick = () => { o.innerHTML = ''; };
  $('#b-imp-yes').onclick = async () => {
    $('#b-imp-yes').disabled = true;
    try {
      await save(st => st.setDoc(S.paths.profile, { profile: r.value.profile, resume: r.value.resume, at: new Date().toISOString() }));
      for (const [c, items] of Object.entries(r.value.results)) for (const it of items) await save(st => st.add(coll(c), it));
      await loadAll(); setStatus();
      o.innerHTML = okMsg(`Imported your profile and ${n} result${n === 1 ? '' : 's'}.`);
    } catch (e) { o.innerHTML = warn("The import didn't finish. Please try again."); }
  };
}
function askDelete() {
  const o = $('#o-account');
  o.innerHTML = `<div class="confirm"><p><b>Delete all your SkillForge data?</b> This removes your profile, resume text, every saved result, saved jobs and today's run count. It can't be undone.</p><div class="row"><button class="btn danger" id="b-del-yes" type="button">${icon('trash')}Yes, delete everything</button><button class="btn" id="b-del-no" type="button">Cancel</button></div></div>`;
  $('#b-del-no').onclick = () => { o.innerHTML = ''; };
  $('#b-del-yes').onclick = async () => {
    $('#b-del-yes').disabled = true;
    try {
      for (const c of S.paths.collections) await save(st => st.clear(c));
      await save(st => st.delDoc(S.paths.profile)); await save(st => st.delDoc(S.paths.usage));
      S.profile = {}; S.resume = ''; S.latest = {}; S.saved = []; S.lastJobs = []; S.usage = null;
      fillProfile(); renderAllResults(); $('#o-jobs').innerHTML = ''; setStatus();
      o.innerHTML = okMsg('All your SkillForge data was deleted.');
    } catch (e) { o.innerHTML = warn("Some data couldn't be deleted. Please try again."); }
  };
}

// ---------- wiring ----------
function showTab(name) {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('main section').forEach(s => { s.hidden = s.id !== 'sec-' + name; });
  try { localStorage.setItem('sf:tab', name); } catch (e) { /* ignore */ }
}
function bind() {
  hydrate();
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  chipInput('p-skills'); chipInput('p-targets');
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
    if (!S.profile.currentRole && !S.profile.skills.length) { out.innerHTML = warn('Add at least your current role or skills first.'); return; }
    const r = await runTask('bio', levelOf('bio'), () => SF.buildBioPrompt(S.profile), { signal });
    if (r.offTopic) { out.innerHTML = offTopicNote + metaLine(r.meta); return; }
    const rec = { ...r.value, meta: r.meta, at: r.meta.at };
    S.latest.bio = rec; out.innerHTML = renderBio(rec);
    save(st => st.add(coll('bios'), rec)).catch(() => {});
  });
  aiButton('#b-skills', '#o-skills', async (out, signal) => {
    S.profile = readProfile(); const resume = $('#p-resume').value;
    if (!S.profile.skills.length && !resume.trim()) { out.innerHTML = warn('Add your skills or resume in step 1 first.'); return; }
    const r = await runTask('skills', levelOf('skills'), d => SF.buildSkillsPrompt(S.profile, resume, d), { signal });
    if (r.offTopic) { out.innerHTML = offTopicNote + metaLine(r.meta); return; }
    const g = SF.groundStrengths(r.value.strengths, SF.profileText(S.profile) + '\n' + resume); // G5
    const rec = { ...r.value, strengths: g.kept, droppedStrengths: g.dropped.length, meta: r.meta, at: r.meta.at };
    S.latest.skills = rec; out.innerHTML = renderSkills(rec);
    save(st => st.add(coll('analyses'), rec)).catch(() => {});
  });
  aiButton('#b-ats', '#o-ats', async (out, signal) => {
    const resume = $('#p-resume').value, jd = $('#a-jd').value;
    if (!resume.trim()) { out.innerHTML = warn('Add your resume in step 1 first.'); return; }
    if (!jd.trim()) { out.innerHTML = warn('Paste a job description first.'); return; }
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
    if (!search.roles.length) { out.innerHTML = warn('Add at least one role.'); return; }
    const r = await runTask('jobs', 'auto', () => SF.buildJobsPrompt(search), { signal, webSearch: true }); // G3
    const f = SF.filterJobsBySources(r.value.jobs, r.sources); // G4
    S.lastJobs = f.kept;
    out.innerHTML = renderJobs({ kept: f.kept, dropped: f.dropped.length, meta: r.meta });
  });
  $('#o-jobs').addEventListener('click', async e => {
    const b = e.target.closest('[data-save-job]'); if (!b) return;
    const j = S.lastJobs[Number(b.dataset.saveJob)]; if (!j) return;
    b.disabled = true;
    try { const rec = { ...j, at: new Date().toISOString() }; const id = await save(st => st.add(coll('savedJobs'), rec)); S.saved.unshift({ id, ...rec }); renderSaved(); b.innerHTML = icon('check') + 'Saved'; updateJourney(); } catch (err) { b.disabled = false; }
  });
  $('#o-saved').addEventListener('click', async e => {
    const b = e.target.closest('[data-unsave]'); if (!b) return;
    try { await save(st => st.remove(coll('savedJobs'), b.dataset.unsave)); S.saved = S.saved.filter(j => j.id !== b.dataset.unsave); renderSaved(); updateJourney(); } catch (err) { /* keep it listed */ }
  });

  $('#b-allow').addEventListener('click', async () => { try { await S.perms.request(['sample']); } catch (e) { /* ignore */ } renderAccount(); });
  $('#b-report').addEventListener('click', async () => {
    const md = SF.reportMarkdown({ profile: S.profile, bio: S.latest.bio, skills: S.latest.skills, ats: S.latest.ats, jobs: S.saved });
    const o = $('#o-account');
    if (!S.downloads) { o.innerHTML = `<p class="note">Downloads aren't available here. Your report:</p><pre style="white-space:pre-wrap">${esc(md)}</pre>`; return; }
    try { await S.downloads.save({ filename: 'skillforge-report.md', data: md }); o.innerHTML = ''; } catch (e) { o.innerHTML = e && e.code === 'declined' ? '' : warn("The report couldn't be saved."); }
  });
  $('#b-export').addEventListener('click', exportData);
  $('#i-import').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) importData(f); });
  $('#b-delete').addEventListener('click', askDelete);
  $('#b-evals').addEventListener('click', runEvals);
  let tab = 'profile'; try { tab = localStorage.getItem('sf:tab') || 'profile'; } catch (e) { /* ignore */ }
  showTab(tab === 'evals' ? 'profile' : tab);
  renderAllResults();
}
function renderAllResults() {
  $('#o-bio').innerHTML = renderBio(S.latest.bio);
  $('#o-skills').innerHTML = renderSkills(S.latest.skills);
  $('#o-ats').innerHTML = renderAts(S.latest.ats);
  renderSaved();
}

async function loadAll() {
  try {
    // G19: remove results older than 90 days before showing anything.
    let expired = 0;
    for (const c of SF.USER_COLLECTIONS) { try { expired += await S.store.purge(coll(c)); } catch (e) { /* try again next visit */ } }
    S.expired = expired;
    const p = await S.store.getDoc(S.paths.profile);
    if (p) { S.profile = p.profile || {}; S.resume = p.resume || ''; }
    S.usage = await S.store.getDoc(S.paths.usage);
    const [bio, skills, ats, saved] = await Promise.all(['bios', 'analyses', 'atsChecks', 'savedJobs'].map((c, i) => S.store.list(coll(c), i === 3 ? 30 : 1)));
    S.latest = { bio: bio[0], skills: skills[0], ats: ats[0] }; S.saved = saved;
  } catch (e) { /* start empty */ }
  fillProfile(); renderAllResults();
  if (S.expired) $('#save-msg').textContent = `${S.expired} saved result${S.expired === 1 ? ' was' : 's were'} older than 90 days and removed, since skills and job requirements change.`;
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
