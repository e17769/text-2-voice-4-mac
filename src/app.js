'use strict';
const $ = s => document.querySelector(s);
const synth = window.speechSynthesis;
const DEFAULTS = { voiceURI: '', rate: 1, pitch: 1, volume: 1, theme: 'system' };
const KEY = 'tts-prefs';
const SAMPLE = 'Hello! This is a sample of how I sound.';
const PRESETS = [0.75, 1, 1.25, 1.5, 2];

let prefs = { ...DEFAULTS };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} };

const editor = $('#editor'), reader = $('#reader');
let voices = [];
let sentences = [];      // {start,end,text}
let idx = 0, token = 0;
let state = 'idle';      // idle | playing | paused
let curWord = null;      // {start,end} absolute

/* ---------- text stats ---------- */
function updateStats() {
  const t = editor.value;
  const words = (t.match(/\S+/g) || []).length;
  const secs = Math.round(words / (180 * prefs.rate) * 60);
  $('#stats').textContent = `${t.length.toLocaleString()} characters · ${words.toLocaleString()} words`;
  $('#eta').textContent = '~' + (secs >= 60 ? `${Math.round(secs / 6) / 10} min` : `${secs} sec`);
}

/* ---------- sentences ---------- */
function split(text) {
  const out = [];
  const re = /[^.!?。！？\n]+(?:[.!?。！？]+["'”’)\]]*|\n|$)\s*/g;
  let m;
  while ((m = re.exec(text))) {
    const raw = m[0], lead = raw.length - raw.trimStart().length, t = raw.trim();
    if (t) out.push({ start: m.index + lead, end: m.index + lead + t.length, text: t });
  }
  return out;
}
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function buildReader() {
  const t = editor.value;
  let html = '', prev = 0;
  sentences.forEach((s, i) => {
    html += esc(t.slice(prev, s.start)) + `<span class="s" data-i="${i}">${esc(s.text)}</span>`;
    prev = s.end;
  });
  reader.innerHTML = html + esc(t.slice(prev));
}
function paintSentence() {
  reader.querySelectorAll('.s.cur').forEach(e => { e.classList.remove('cur'); e.textContent = sentences[+e.dataset.i].text; });
  const el = reader.querySelector(`.s[data-i="${idx}"]`);
  if (!el) return;
  el.classList.add('cur');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function paintWord(w) {
  const s = sentences[idx], el = reader.querySelector(`.s[data-i="${idx}"]`);
  if (!s || !el) return;
  const a = w.start - s.start, b = w.end - s.start;
  el.innerHTML = esc(s.text.slice(0, a)) + '<mark>' + esc(s.text.slice(a, b)) + '</mark>' + esc(s.text.slice(b));
}

/* ---------- playback ---------- */
function setUI() {
  const active = state !== 'idle';
  $('#play').textContent = state === 'playing' ? '⏸' : '▶';
  $('#play').setAttribute('aria-label', state === 'playing' ? 'Pause' : 'Play');
  $('#progress').disabled = !active;
  reader.hidden = !active;
  editor.hidden = active;
  if (!active) { $('#progress').value = 0; $('#progress').style.setProperty('--pct', '0%'); $('#pos').textContent = ''; }
}
function setProgress(charPos) {
  const total = editor.value.length || 1;
  const v = Math.min(1000, Math.round(charPos / total * 1000));
  const p = $('#progress'); p.value = v; p.style.setProperty('--pct', v / 10 + '%');
  $('#pos').textContent = `${Math.min(idx + 1, sentences.length)} / ${sentences.length}`;
}
function voiceFor() {
  return voices.find(v => v.voiceURI === prefs.voiceURI) || null;
}
function makeUtterance(text) {
  const u = new SpeechSynthesisUtterance(text);
  const v = voiceFor();
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = prefs.rate; u.pitch = prefs.pitch; u.volume = prefs.volume;
  return u;
}
function speakCurrent() {
  if (idx >= sentences.length) return stop();
  const s = sentences[idx], tok = token;
  const u = makeUtterance(s.text);
  u.onstart = () => { if (tok === token) { paintSentence(); setProgress(s.start); } };
  u.onboundary = e => {
    if (tok !== token || e.name !== 'word') return;
    let len = e.charLength;
    if (!len) { const m = /^\S+/.exec(s.text.slice(e.charIndex)); len = m ? m[0].length : 1; }
    paintWord({ start: s.start + e.charIndex, end: s.start + e.charIndex + len });
    setProgress(s.start + e.charIndex);
  };
  u.onend = () => { if (tok === token) { idx++; speakCurrent(); } };
  u.onerror = e => { if (tok === token && e.error !== 'canceled' && e.error !== 'interrupted') stop(); };
  synth.speak(u);
}
function jump(i) {
  token++; synth.cancel();
  idx = Math.max(0, Math.min(i, sentences.length - 1));
  state = 'playing'; setUI(); paintSentence(); setProgress(sentences[idx].start);
  speakCurrent();
}
function start() {
  sentences = split(editor.value);
  if (!sentences.length) return;
  buildReader();
  jump(0);
}
function toggle() {
  if (state === 'idle') return start();
  if (state === 'playing') { synth.pause(); state = 'paused'; }
  else { synth.resume(); state = 'playing'; }
  setUI();
}
function stop() {
  token++; synth.cancel();
  state = 'idle'; setUI();
}
function restartCurrent() { if (state !== 'idle') jump(idx); }

/* ---------- voices ---------- */
function loadVoices() {
  voices = synth.getVoices().slice().sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  if (!voices.length) return;
  if (!voiceFor()) {
    const lang = navigator.language || 'en-US';
    const v = voices.find(v => v.default) || voices.find(v => v.lang === lang) || voices[0];
    prefs.voiceURI = v.voiceURI;
  }
  buildLangSelect();
  renderVoices();
}
function langName(code) {
  try { return `${new Intl.DisplayNames([navigator.language], { type: 'language' }).of(code.replace('_', '-'))} (${code})`; }
  catch { return code; }
}
function buildLangSelect() {
  const sel = $('#lang'), cur = sel.value;
  const langs = [...new Set(voices.map(v => v.lang.replace('_', '-')))];
  sel.innerHTML = '<option value="">All languages</option>' + langs.map(l => `<option value="${l}">${esc(langName(l))}</option>`).join('');
  sel.value = langs.includes(cur) ? cur : '';
}
function renderVoices() {
  const q = $('#search').value.trim().toLowerCase(), lang = $('#lang').value, local = $('#localOnly').checked;
  const list = voices.filter(v =>
    (!lang || v.lang.replace('_', '-') === lang) && (!local || v.localService) &&
    (!q || (v.name + ' ' + v.lang).toLowerCase().includes(q)));
  let html = '', last = '';
  for (const v of list) {
    const l = v.lang.replace('_', '-');
    if (l !== last) { html += `<div class="lang-h">${esc(langName(l))}</div>`; last = l; }
    html += `<div class="v${v.voiceURI === prefs.voiceURI ? ' sel' : ''}" data-uri="${esc(v.voiceURI)}">
      <span class="n">${esc(v.name)}</span><span class="badge">${v.localService ? 'Local' : 'Network'}</span>
      <button type="button" data-test>Test</button></div>`;
  }
  $('#voiceList').innerHTML = html || '<div class="empty">No voices match.</div>';
}
function testVoice(uri) {
  const v = voices.find(v => v.voiceURI === uri) || voiceFor();
  token++; synth.cancel();
  if (state !== 'idle') { state = 'idle'; setUI(); }
  const u = makeUtterance(SAMPLE);
  if (v) { u.voice = v; u.lang = v.lang; }
  synth.speak(u);
}

/* ---------- settings ---------- */
function syncSettings() {
  const set = (id, v, out) => { const e = $('#' + id); e.value = v; e.style.setProperty('--pct', (v - e.min) / (e.max - e.min) * 100 + '%'); $('#' + id + 'Out').textContent = out; };
  set('rate', prefs.rate, prefs.rate.toFixed(2).replace(/0$/, '') + '×');
  set('pitch', prefs.pitch, prefs.pitch.toFixed(2).replace(/0$/, ''));
  set('volume', Math.round(prefs.volume * 100), Math.round(prefs.volume * 100) + '%');
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('on', +p.dataset.v === prefs.rate));
  document.querySelectorAll('#theme button').forEach(b => b.classList.toggle('on', b.dataset.v === prefs.theme));
  document.documentElement.dataset.theme = prefs.theme;
  updateStats();
}
function change() { save(); syncSettings(); }

$('#presets').innerHTML = PRESETS.map(p => `<button type="button" class="pill" data-v="${p}">${p.toFixed(p % 1 ? 2 : 1).replace(/(\.\d)0$/, '$1')}×</button>`).join('');
$('#presets').onclick = e => { const b = e.target.closest('.pill'); if (b) { prefs.rate = +b.dataset.v; change(); restartCurrent(); } };
$('#rate').oninput = e => { prefs.rate = +e.target.value; change(); };
$('#pitch').oninput = e => { prefs.pitch = +e.target.value; change(); };
$('#volume').oninput = e => { prefs.volume = e.target.value / 100; change(); };
['#rate', '#pitch', '#volume'].forEach(s => $(s).addEventListener('change', restartCurrent));
$('#theme').onclick = e => { const b = e.target.closest('button'); if (b) { prefs.theme = b.dataset.v; change(); } };
$('#search').oninput = $('#lang').onchange = $('#localOnly').onchange = renderVoices;
$('#voiceList').onclick = e => {
  const row = e.target.closest('.v'); if (!row) return;
  const uri = row.dataset.uri;
  if (e.target.closest('[data-test]')) return testVoice(uri);
  prefs.voiceURI = uri; save(); renderVoices(); restartCurrent();
};
$('#testTop').onclick = () => testVoice(prefs.voiceURI);
$('#reset').onclick = () => {
  prefs = { ...DEFAULTS };
  const d = voices.find(v => v.default) || voices.find(v => v.lang === navigator.language) || voices[0];
  if (d) prefs.voiceURI = d.voiceURI;
  change(); renderVoices(); restartCurrent();
};
const dlg = $('#settings');
const openSettings = () => { if (!dlg.open) { syncSettings(); renderVoices(); dlg.showModal(); } };
$('#openSettings').onclick = openSettings;
dlg.addEventListener('close', () => { if (state === 'idle') synth.cancel(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* ---------- main UI ---------- */
$('#play').onclick = toggle;
$('#stop').onclick = stop;
$('#back').onclick = () => { if (state === 'idle') return; jump(idx - 1); };
$('#fwd').onclick = () => { if (state === 'idle') return; idx + 1 >= sentences.length ? stop() : jump(idx + 1); };
$('#progress').onchange = e => {
  if (state === 'idle') return;
  const pos = e.target.value / 1000 * editor.value.length;
  let i = sentences.findIndex(s => s.end >= pos); if (i < 0) i = sentences.length - 1;
  jump(i);
};
reader.onclick = e => { const s = e.target.closest('.s'); if (s) jump(+s.dataset.i); };
$('#clear').onclick = () => { stop(); editor.value = ''; updateStats(); editor.focus(); };
$('#paste').onclick = async () => {
  try { const t = await navigator.clipboard.readText(); stop(); editor.value = t; updateStats(); }
  catch { editor.focus(); }
};
editor.addEventListener('input', updateStats);

document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); toggle(); }
  else if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); openSettings(); }
  else if (e.key === 'Escape' && !dlg.open) { stop(); }
});
window.addEventListener('beforeunload', () => synth.cancel());

/* ---------- init ---------- */
syncSettings(); setUI();
synth.onvoiceschanged = loadVoices;
loadVoices();
// Some browsers populate voices lazily without firing the event.
let tries = 0;
const poll = setInterval(() => { if (voices.length || ++tries > 20) return clearInterval(poll); loadVoices(); }, 250);
