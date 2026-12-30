import { CodeWindow, copyText, esc, markdown, parse } from './render.js';
import { askTide, bringNetwork, keepApp, onTide, openTide } from './local/local.js';

/** Tide runs in this browser, on every device. Only over plain http, where browsers switch off what that needs, does the computer it came from do the work. */
const HERE = window.isSecureContext;

const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const WAVES = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#1f6fe5"/></linearGradient></defs>
<rect width="32" height="32" fill="#123a78"/><g class="sea"><path class="w1" fill="url(#tg)" opacity=".55" d="M-2 14c4-4 8-4 12 0s8 4 12 0 8-4 12 0 8 4 12 0 8-4 12 0v28H-2z"/>
<path class="w2" fill="url(#tg)" d="M-26 19c4 4 8 4 12 0s8-4 12 0 8 4 12 0 8-4 12 0 8 4 12 0 8-4 12 0v24H-26z"/></g></svg>`;

const MODELS = [
  { id: 'tide', name: 'Tide', note: 'Quick. Finds facts, and writes code without planning' },
  { id: 'tide-pro', name: 'Tide Pro', note: 'Thinks first, writes every answer, tests its code more' },
];
const DEPTHS = [
  { id: 'auto', name: 'Auto', note: 'Picks the depth for each question, and goes deeper if needed' },
  { id: 'minimum', name: 'Minimum', note: 'Encyclopedia only, one search' },
  { id: 'medium', name: 'Medium', note: 'Encyclopedia first, then the web if that is not enough' },
  { id: 'high', name: 'High', note: 'Always checks other websites too' },
  { id: 'extra', name: 'Extra', note: 'Follows up on what it finds online' },
  { id: 'max', name: 'Max', note: 'Most sources, compared with each other' },
];
const IDEAS = ['Make a snake game', 'Build a landing page for a coffee shop', 'Why is the sky blue?', 'Write a Python function to find primes'];

const store = {
  get: (key, fallback) => { try { return JSON.parse(localStorage.getItem(`tide.${key}`)) ?? fallback; } catch { return fallback; } },
  set: (key, value) => { try { localStorage.setItem(`tide.${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ } },
};
let chats = store.get('chats', []);
let current = null, running = null, ready = {};
let model = store.get('model', 'tide'), depth = store.get('depth', 'auto');

for (const el of document.querySelectorAll('[data-tide]')) el.innerHTML = WAVES;

/* Menus */
function menu(button, panel, items, get, set) {
  const draw = () => {
    panel.innerHTML = items.map((it, i) => {
      const off = ready[it.id] === false;
      const bars = items === DEPTHS ? `<div class="level ${i ? '' : 'auto'}">${items.slice(1).map((_, j) => `<i class="${j < i ? 'on' : ''}" style="height:${4 + j * 3}px"></i>`).join('')}</div>` : '';
      return `<button class="option" role="menuitemradio" aria-checked="${it.id === get()}" data-id="${it.id}" ${off ? 'disabled' : ''}>${bars}<span>${it.name}<small>${off ? (HERE ? 'Needs the neural network, about 250 MB' : 'Not installed yet') : it.note}</small></span>${icon('check')}</button>`;
    }).join('');
  };
  // The menu may not be taller than the space it opens into.
  const upward = panel.classList.contains('up');
  const fit = () => { const b = button.getBoundingClientRect(), above = b.top - 56, below = innerHeight - b.bottom - 20, up = upward && above >= Math.min(below, panel.scrollHeight); panel.classList.toggle('up', up); panel.style.maxHeight = `${Math.max(150, up ? above : below)}px`; };
  const toggle = (open) => { if (open) draw(); panel.hidden = !open; if (open) fit(); button.setAttribute('aria-expanded', String(open)); if (open) panel.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); };
  button.addEventListener('click', () => toggle(panel.hidden));
  panel.addEventListener('click', (e) => { const b = e.target.closest('.option'); if (b) { set(b.dataset.id); toggle(false); button.focus(); } });
  panel.addEventListener('keydown', (e) => {
    const list = [...panel.querySelectorAll('.option:not(:disabled)')], i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { list[(i + 1) % list.length].focus(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { list[(i - 1 + list.length) % list.length].focus(); e.preventDefault(); }
    if (e.key === 'Escape') { toggle(false); button.focus(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) toggle(false); });
}
function showChoices() {
  $('model-name').textContent = MODELS.find((m) => m.id === model).name;
  $('depth-name').textContent = (DEPTHS.find((d) => d.id === depth) ?? DEPTHS[0]).name;
  $('prompt').placeholder = `Message ${MODELS.find((m) => m.id === model).name}`;
}
menu($('model-button'), $('model-menu'), MODELS, () => model, (id) => { model = id; store.set('model', id); showChoices(); });
menu($('depth-button'), $('depth-menu'), DEPTHS, () => depth, (id) => { depth = id; store.set('depth', id); showChoices(); });

/* Sidebar */
function drawChats() {
  const filter = $('filter').value.trim().toLowerCase();
  const list = chats.filter((c) => !filter || c.title.toLowerCase().includes(filter));
  const day = (t) => Math.floor((new Date().setHours(24, 0, 0, 0) - t) / 864e5);
  let group = '';
  $('chats').innerHTML = list.map((c) => {
    const d = day(c.time), name = d < 1 ? 'Today' : d < 2 ? 'Yesterday' : d < 8 ? 'Previous 7 days' : 'Older';
    const head = name === group ? '' : `<h2>${name}</h2>`;
    group = name;
    return `${head}<div class="chat ${c === current ? 'on' : ''}"><button data-open="${c.id}">${esc(c.title)}</button><button class="del" data-del="${c.id}" aria-label="Delete ${esc(c.title)}">${icon('trash')}</button></div>`;
  }).join('') || (filter ? '<h2>No matching chats</h2>' : '');
}
const save = () => { chats.sort((a, b) => b.time - a.time); store.set('chats', chats.slice(0, 200)); drawChats(); };
const narrow = matchMedia('(max-width: 800px)');
const side = (open) => document.body.classList.toggle('no-side', !open);
side(!narrow.matches);
$('hide-side').onclick = () => side(false);
$('show-side').onclick = () => side(true);
$('scrim').onclick = () => side(false);
$('filter').oninput = drawChats;
$('chats').onclick = (e) => {
  const open = e.target.closest('[data-open]'), del = e.target.closest('[data-del]');
  if (open) show(chats.find((c) => c.id === open.dataset.open));
  if (del) {
    const gone = chats.find((c) => c.id === del.dataset.del);
    if (!confirm(`Delete "${gone.title}"? This can't be undone.`)) return;
    chats = chats.filter((c) => c !== gone);
    if (gone === current) show(null);
    save();
  }
};
$('new-chat').onclick = $('new-chat-top').onclick = () => { show(null); $('prompt').focus(); };

function show(chat) {
  running?.abort();
  current = chat;
  document.body.classList.toggle('empty', !chat);
  $('thread').replaceChildren(...(chat?.messages ?? []).map((m) => (m.role === 'user' ? userTurn(m) : new Reply(m).el)));
  drawChats();
  if (narrow.matches) side(false);
  $('thread').scrollTop = $('thread').scrollHeight;
}

/* Turns */
function userTurn(m) {
  const el = document.createElement('div');
  el.className = 'turn user';
  el.innerHTML = '<div class="bubble"></div>';
  el.firstChild.textContent = m.content;
  return el;
}

class Reply {
  constructor(message) {
    this.m = message;
    this.windows = [];
    this.el = document.createElement('div');
    this.el.className = 'turn reply';
    this.el.innerHTML = `<div class="think-row"><span class="tide-icon">${WAVES}</span><button class="think-button" aria-expanded="false"><span></span>${icon('chevron')}</button></div>
      <div class="steps" hidden></div><div class="answer"></div><div class="sources"></div>
      <div class="tools" hidden><button class="round" data-do="copy" aria-label="Copy answer">${icon('copy')}</button><button class="round" data-do="retry" aria-label="Try again">${icon('retry')}</button><span></span></div>`;
    this.q = (s) => this.el.querySelector(s);
    this.q('.think-button').onclick = () => {
      const open = this.q('.steps').hidden;
      this.q('.steps').hidden = !open;
      this.q('.think-button').setAttribute('aria-expanded', String(open));
    };
    this.q('[data-do="copy"]').onclick = async (e) => {
      const b = e.currentTarget;
      if (!await copyText(this.m.content)) return;
      b.innerHTML = icon('check');
      setTimeout(() => { b.innerHTML = icon('copy'); }, 1400);
    };
    this.q('[data-do="retry"]').onclick = () => retry(this.m);
    this.draw();
  }

  draw() {
    const { m } = this, busy = Boolean(m.busy), last = m.steps.at(-1);
    this.el.classList.toggle('working', busy && !m.content);
    this.q('.think-button span').textContent = busy && !m.content ? (last?.title ?? 'Thinking') : `Thought for ${m.ms < 950 ? 'less than a second' : `${Math.round(m.ms / 1000)} s`}`;
    this.q('.think-row').hidden = !busy && !m.steps.length;
    this.q('.steps').innerHTML = m.steps.map((s) => `<div class="step"><b>${esc(s.title)}</b>${s.detail ? `<p>${esc(s.detail)}</p>` : ''}</div>`).join('');
    this.answer();
    this.q('.sources').innerHTML = (m.sources ?? []).filter((s) => /^https?:\/\//.test(s.url)).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.title)}">${esc(s.title)}</a>`).join('');
    this.q('.tools').hidden = busy;
    this.q('.tools span').textContent = MODELS.find((x) => x.id === m.model)?.name ?? '';
  }

  // Keep finished code windows in place so previews are not restarted while text streams in.
  answer() {
    const host = this.q('.answer'), blocks = parse(this.m.content), nodes = [];
    let w = 0;
    for (const block of blocks) {
      if (block.type === 'code') {
        const win = this.windows[w] ??= new CodeWindow();
        w++;
        win.update(block, blocks);
        nodes.push(win.el);
      } else {
        const box = document.createElement('div');
        box.innerHTML = markdown(block.text);
        nodes.push(...box.childNodes);
      }
    }
    if (this.m.error) { const p = document.createElement('p'); p.className = 'error'; p.textContent = this.m.error; nodes.push(p); }
    const keep = new Set(nodes);
    for (const old of [...host.childNodes]) if (!keep.has(old)) old.remove();
    nodes.forEach((n, i) => { if (host.childNodes[i] !== n) host.insertBefore(n, host.childNodes[i] ?? null); });
  }
}

/* Sending */
function busyState(on) {
  $('send').innerHTML = icon(on ? 'stop' : 'send');
  $('send').setAttribute('aria-label', on ? 'Stop' : 'Send');
  $('send').disabled = !on && !$('prompt').value.trim();
}

async function answer(chat) {
  const message = { role: 'assistant', content: '', steps: [], sources: [], model, busy: true, ms: 0 };
  const history = chat.messages.map(({ role, content }) => ({ role, content }));
  chat.messages.push(message);
  const reply = new Reply(message), thread = $('thread'), control = new AbortController(), started = performance.now();
  thread.append(reply.el);
  thread.scrollTop = thread.scrollHeight;
  running = control;
  busyState(true);
  let queued = false;
  const redraw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const stick = thread.scrollTop + thread.clientHeight > thread.scrollHeight - 90;
      reply.draw();
      if (stick) thread.scrollTop = thread.scrollHeight;
    });
  };
  const handle = (ev) => {
    if (ev.type === 'step') message.steps.push({ title: ev.title, detail: ev.detail ?? '' });
    if (ev.type === 'reason') { const s = message.steps.at(-1); if (s) s.detail += ev.delta; }
    if (ev.type === 'text') { message.ms ||= performance.now() - started; message.content += ev.delta; }
    if (ev.type === 'reset') { message.content = ''; message.ms = 0; }
    if (ev.type === 'sources') message.sources = ev.items;
    if (ev.type === 'error') message.error = ev.message;
    redraw();
  };
  try {
    if (HERE) { await askTide({ messages: history, depth, model }, handle, control.signal); if (control.signal.aborted) throw new DOMException('', 'AbortError'); }
    else {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, depth, messages: history }), signal: control.signal });
    if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? `Tide's server answered with ${res.status}.`);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let tail = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (tail + value).split('\n');
      tail = lines.pop();
      for (const line of lines) if (line.startsWith('data: ')) handle(JSON.parse(line.slice(6)));
    }
    }
  } catch (err) {
    if (err.name !== 'AbortError') message.error = err instanceof TypeError ? "Can't reach Tide. Check that its window is still running, then try again." : err.message;
    else if (!message.content) message.error = 'Stopped.';
  }
  message.ms ||= performance.now() - started;
  delete message.busy;
  if (running === control) { running = null; busyState(false); }
  chat.time = Date.now();
  redraw();
  save();
}

function send(text) {
  if (running || !text.trim()) return;
  if (!current) {
    current = { id: crypto.randomUUID?.() ?? String(Date.now()), title: text.trim().replace(/\s+/g, ' ').slice(0, 60), time: Date.now(), messages: [] };
    chats.unshift(current);
    document.body.classList.remove('empty');
  }
  const message = { role: 'user', content: text.trim() };
  current.messages.push(message);
  $('thread').append(userTurn(message));
  $('prompt').value = '';
  size();
  save();
  answer(current);
}
function retry(message) {
  if (running) return;
  const i = current.messages.indexOf(message);
  current.messages.splice(i);
  show(current);
  answer(current);
}

const size = () => { const p = $('prompt'); p.style.height = 'auto'; p.style.height = `${Math.min(p.scrollHeight, 210)}px`; if (!running) $('send').disabled = !p.value.trim(); };
$('prompt').oninput = size;
$('prompt').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !narrow.matches) { e.preventDefault(); send($('prompt').value); } };
$('composer').onsubmit = (e) => { e.preventDefault(); if (running) running.abort(); else send($('prompt').value); };
$('ideas').innerHTML = IDEAS.map((t) => `<button type="button">${t}</button>`).join('');
$('ideas').onclick = (e) => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); };

/* Loading screen */
const mb = (bytes) => Math.round(bytes / 1e6);
function loading(part, text) {
  const pc = Math.round(100 * Math.min(1, part)); $('loading-bar').style.width = `${pc}%`; $('loading-bar').parentElement.setAttribute('aria-valuenow', pc);
  if ($('loading-text').textContent !== text) $('loading-text').textContent = text;
}
function loaded() {
  loading(1, ''); const cover = $('loading'); cover.classList.add('done'); setTimeout(() => cover.remove(), 450);
  if (!narrow.matches) $('prompt').focus({ preventScroll: true });
}

/* Tide in this browser */
const HOME = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname); // the files are already on this computer
let where = {};
function showWhere() {
  const w = where, add = $('add-net'), note = $('add-note'), part = w.bringing;
  $('status').textContent = w.articles ? `Runs in this browser. ${Number(w.articles).toLocaleString()} articles${w.kept ? ', kept on this device' : ''}.` : 'Starting…';
  add.hidden = note.hidden = !w.articles || !w.canKeep || Boolean(w.net); add.disabled = Boolean(part);
  add.textContent = part ? `Adding the neural network, ${mb(part.got)} of ${mb(part.all)} MB` : w.nonet ? 'Try again' : 'Add the neural network, about 250 MB';
  note.textContent = w.nonet ? w.nonet : 'For Tide Pro, conversation and writing code. Once per device, best on Wi-Fi.';
  ready = { tide: true, 'tide-pro': Boolean(w.net) }; if (!ready[model]) model = 'tide'; showChoices();
}
function openHere() {
  const add = () => { where = { ...where, nonet: null, bringing: { got: 0, all: 246e6 } }; showWhere(); bringNetwork(); };
  onTide((m) => {
    if (m.type === 'opening') return loading(m.got / m.all * 0.97, `Getting Tide ready, ${mb(m.got)} of ${mb(m.all)} MB. First time only.`);
    if (m.type === 'broken') { $('loading-text').textContent = m.message; $('loading-again').hidden = false; return; }
    if (m.type === 'ready') { where = { articles: m.articles, kept: m.kept, canKeep: m.canKeep, net: m.net }; if (m.net) model = store.get('model', 'tide'); loaded(); if (m.kept) keepApp(); if (HOME && m.canKeep && !m.net) return add(); }
    if (m.type === 'bringing') where = { ...where, bringing: { got: m.got, all: m.all } }; if (m.type === 'net') where = { ...where, bringing: null, net: true }; if (m.type === 'nonet') where = { ...where, bringing: null, nonet: m.message };
    showWhere();
  });
  $('loading-again').onclick = () => { $('loading-again').hidden = true; loading(0, 'Trying again…'); openTide(); }; $('add-net').onclick = add;
  loading(0.02, ''); showWhere(); openTide();
}

async function status() {
  try {
    const s = await (await fetch('/api/status')).json();
    ready = s.models;
    if (ready[model] === false) model = 'tide';
    $('status').textContent = `Runs on the computer at this address. ${Number(s.articles).toLocaleString()} articles.`;
  } catch { $('status').textContent = 'Tide is not running.'; }
  showChoices(); loaded();
}
showChoices();
show(null);
if (HERE) openHere(); else status();
