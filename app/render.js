// Markdown to safe HTML, plus the code window with live preview.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** Copy text. Phones reach Tide over plain http, where the clipboard API is missing, so fall back to a selection. */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here */ }
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(box);
  box.select();
  box.setSelectionRange(0, text.length);
  const done = document.execCommand('copy');
  box.remove();
  return done;
}

function inline(raw) {
  const held = [];
  const hold = (html) => `\u0001${held.push(html) - 1}\u0002`;
  let s = raw.replace(/[\u0001\u0002]/g, '')
    .replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => hold(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`));
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => held[i]);
}

/** Split an answer into text blocks and code blocks. `open` marks a fence still being written. */
export function parse(markdown) {
  const blocks = [];
  let text = [], code = null;
  for (const line of markdown.split('\n')) {
    const fence = /^\s*```\s*([\w+#.-]*)\s*(.*)$/.exec(line);
    if (code) {
      if (/^\s*```\s*$/.test(line)) { code.open = false; code = null; } else code.lines.push(line);
    } else if (fence) {
      if (text.length) blocks.push({ type: 'text', text: text.join('\n') });
      text = [];
      code = { type: 'code', lang: (fence[1] || 'text').toLowerCase(), title: /title="([^"]+)"/.exec(fence[2])?.[1], lines: [], open: true };
      blocks.push(code);
    } else text.push(line);
  }
  if (text.length) blocks.push({ type: 'text', text: text.join('\n') });
  return blocks;
}

export function markdown(text) {
  const out = [], lines = text.split('\n');
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) { const n = Math.min(m[1].length, 3); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`); continue;
    }
    if (line.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] ?? '')) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
      const head = cells(line), rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|')) rows.push(cells(lines[i++]));
      out.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if ((m = /^\s*([-*+]|\d+[.)])\s+/.exec(line))) {
      const ordered = /\d/.test(m[1]), items = [];
      while (i < lines.length) {
        const item = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (item && /\d/.test(item[1]) === ordered) items.push(item[2]);
        else if (items.length && /^\s{2,}\S/.test(lines[i])) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
        i++;
      }
      const start = ordered ? ` start="${parseInt(m[1], 10)}"` : '';
      out.push(`<${ordered ? 'ol' + start : 'ul'}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*([-*+]|\d+[.)])\s)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) para.push(lines[i++]);
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('');
}

const KEYWORDS = new Set(`as async await break case catch class const continue def default del delete do elif else except export extends
false False finally for from function global if import in instanceof is lambda let new None nonlocal not null of or and pass raise return
static super switch this self throw true True try typeof undefined var void while with yield`.split(/\s+/));

export function highlight(code, lang) {
  if (code.length > 60000) return esc(code);
  const hash = ['python', 'py', 'bash', 'sh', 'shell', 'yaml', 'ruby'].includes(lang);
  const comment = hash ? '#[^\\n]*' : '\\/\\*[\\s\\S]*?(?:\\*\\/|$)|(?<!:)\\/\\/[^\\n]*|<!--[\\s\\S]*?(?:-->|$)';
  const re = new RegExp(`(${comment})|("""[\\s\\S]*?(?:"""|$)|"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(<\\/?[a-zA-Z][\\w-]*|\\/?>)|(\\b\\d+(?:\\.\\d+)?\\w*\\b)|([A-Za-z_$][\\w$]*)`, 'g');
  let out = '', last = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 't' : m[4] ? 'n' : KEYWORDS.has(m[5]) ? 'k' : '';
    out += cls ? `<span class="${cls}">${esc(m[0])}</span>` : esc(m[0]);
    last = m.index + m[0].length;
  }
  return out + esc(code.slice(last));
}

const NAMES = { html: 'Web page', css: 'Stylesheet', javascript: 'JavaScript', js: 'JavaScript', python: 'Python', py: 'Python', svg: 'Drawing', text: 'Text' };
const EXT = { javascript: 'js', python: 'py', text: 'txt' };

// Runs inside the preview. Reports in-page links and errors so the window's own bar can work.
// The sealed frame has no storage, and touching it is an error, so pages get a small one that this window keeps for them.
const BRIDGE = `<style>html{scrollbar-width:none}</style><script>(()=>{const tell=(m)=>parent.postMessage({tide:1,...m},'*');
let has=false;try{has=!!window.localStorage;}catch{}
if(!has){const make=(start,keep)=>{const all=new Map(Object.entries(start)),told=()=>{if(keep)tell({save:Object.fromEntries(all)});};
const api={getItem:(k)=>all.has(String(k))?all.get(String(k)):null,setItem:(k,v)=>{all.set(String(k),String(v));told();},removeItem:(k)=>{all.delete(String(k));told();},clear:()=>{all.clear();told();},key:(i)=>[...all.keys()][i]??null};
return new Proxy(api,{get:(t,k)=>k==='length'?all.size:k in t?t[k]:all.has(k)?all.get(k):undefined,set:(t,k,v)=>{t.setItem(k,v);return true;},deleteProperty:(t,k)=>{t.removeItem(k);return true;},has:(t,k)=>k in t||all.has(k),ownKeys:()=>[...all.keys()],getOwnPropertyDescriptor:(t,k)=>all.has(k)?{value:all.get(k),enumerable:true,configurable:true,writable:true}:undefined});};
const saved=/*saved*/{};for(const [n,start,keep] of [['localStorage',saved,true],['sessionStorage',{},false]])Object.defineProperty(window,n,{configurable:true,value:make(start,keep)});}
const to=(h,how)=>{const y=scrollY,t=h.length>1&&document.getElementById(h.slice(1));location.replace('about:srcdoc'+(h||'#'));scrollTo(0,y);scrollTo({top:t?t.getBoundingClientRect().top+y:0,behavior:how});};
addEventListener('click',(e)=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href');
if(h.startsWith('#')){e.preventDefault();to(h,'smooth');tell({go:h});}
else if(!h.startsWith('javascript:')){e.preventDefault();tell({blocked:h});}});
addEventListener('message',(e)=>{if(e.source!==parent||!e.data||e.data.tideGo===undefined)return;to(e.data.tideGo,'auto');});
addEventListener('error',(e)=>tell({error:e.message}));})()<\/script>`;

// What each made page has saved, kept under the page's own mark so one page never sees another's. The oldest go first when it fills up.
const KEPT = 'tide.pages', kept = () => { try { return JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { return {}; } };
const markOf = (html) => /<meta name="look" content="(\d+)"/.exec(html)?.[1] ?? (/<title>([^<]{1,80})/i.exec(html)?.[1] ?? 'page').trim();
function keepFor(html, data) {
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 200000) return;
  const all = kept(); all[markOf(html)] = { at: Date.now(), data }; let list = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 40);
  while (list.length) { try { localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(list))); return; } catch { list = list.slice(0, Math.floor(list.length / 2)); } }
}
const withSaved = (html) => { const text = JSON.stringify(kept()[markOf(html)]?.data ?? {}).replace(/</g, '\\u003c'); return html.replace('/*saved*/{}', () => text); };

/** Build one runnable page from an HTML block, or from separate HTML, CSS and JS blocks. */
export function page(block, all) {
  const src = (langs) => all.filter((b) => b.type === 'code' && b !== block && langs.includes(b.lang)).map((b) => b.lines.join('\n')).join('\n');
  const code = block.lines.join('\n');
  let html = null;
  if (['html', 'svg', 'xml'].includes(block.lang) && /<\w+[\s\S]*>/.test(code)) {
    html = code;
    if (!/<style/i.test(code)) html += `<style>${src(['css'])}</style>`;
    if (!/<script/i.test(code)) html += `<script>${src(['js', 'javascript']).replace(/<\/script/gi, '<\\/script')}<\/script>`;
  }
  if (html === null) return null;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + BRIDGE)
    : /^\s*<!doctype|<html/i.test(html) ? html.replace(/(<html[^>]*>|<!doctype[^>]*>)/i, (h) => h + BRIDGE)
      : `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">${BRIDGE}<body>${html}`;
}

export class CodeWindow {
  constructor() {
    this.el = document.createElement('section');
    this.el.className = 'window glass';
    this.el.innerHTML = `
      <div class="win-top"><span class="win-title"></span>
        <div class="tabs" role="tablist"><button role="tab" data-tab="preview">Preview</button><button role="tab" data-tab="code">Code</button></div>
        <button class="copy">${icon('copy')}<span>Copy code</span></button></div>
      <div class="win-nav"><button class="round" data-nav="back" aria-label="Back">${icon('back')}</button>
        <button class="round" data-nav="forward" aria-label="Forward">${icon('forward')}</button>
        <button class="round" data-nav="reload" aria-label="Reload">${icon('reload')}</button>
        <span class="address"></span>
        <button class="round" data-nav="full" aria-label="Full screen">${icon('expand')}</button></div>
      <div class="view"></div>`;
    this.view = this.el.querySelector('.view');
    this.view.style.display = 'contents';
    this.stack = ['']; this.at = 0; this.tab = null; this.shown = '';
    this.el.addEventListener('click', (e) => this.click(e));
    addEventListener('message', (e) => this.message(e));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.el.classList.remove('full'); });
  }

  update(block, all) {
    this.block = block;
    this.code = block.lines.join('\n');
    const html = block.open ? null : page(block, all);
    const title = block.title ?? /<title>([^<]+)<\/title>/i.exec(this.code)?.[1]?.trim() ?? NAMES[block.lang] ?? block.lang;
    this.el.querySelector('.win-title').textContent = title;
    this.file = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'code'}.${EXT[block.lang] ?? block.lang}`;
    const changed = html !== this.html;
    this.html = html;
    this.el.querySelector('[data-tab="preview"]').disabled = !html;
    this.el.querySelector('.tabs').hidden = !html && !block.open;
    if (html && !this.chosen) this.tab = 'preview';
    if (!html) this.tab = 'code';
    this.draw(changed);
  }

  draw(force) {
    for (const b of this.el.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === this.tab));
    const key = this.tab === 'code' ? this.code : 'preview';
    if (force || key !== this.shown) {
      this.shown = key;
      if (this.tab === 'preview') {
        this.stack = ['']; this.at = 0;
        this.frame = document.createElement('iframe');
        this.frame.title = 'Preview';
        this.frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-pointer-lock');
        this.frame.srcdoc = withSaved(this.html);
        this.view.replaceChildren(this.frame);
      } else {
        const old = this.view.querySelector('pre');
        const stick = old && old.scrollTop + old.clientHeight > old.scrollHeight - 30, top = old?.scrollTop ?? 0;
        const pre = document.createElement('pre');
        pre.tabIndex = 0;
        pre.innerHTML = `<code>${highlight(this.code, this.block.lang)}</code>`;
        this.view.replaceChildren(pre);
        pre.scrollTop = stick && this.block.open ? pre.scrollHeight : top;
      }
    }
    this.nav();
  }

  nav(note) {
    const live = this.tab === 'preview';
    this.el.querySelector('[data-nav="back"]').disabled = !live || this.at === 0;
    this.el.querySelector('[data-nav="forward"]').disabled = !live || this.at >= this.stack.length - 1;
    this.el.querySelector('[data-nav="reload"]').disabled = !live;
    this.el.querySelector('.address').textContent = note ?? (live ? `preview / ${this.file}${this.stack[this.at]}` : this.file);
  }

  message(e) {
    if (!this.frame || e.source !== this.frame.contentWindow || !e.data?.tide) return;
    if (typeof e.data.go === 'string') { this.stack = [...this.stack.slice(0, this.at + 1), e.data.go]; this.at++; this.nav(); }
    if (e.data.blocked) this.nav(`This link leaves the preview: ${e.data.blocked}`);
    if (e.data.save) keepFor(this.html, e.data.save);
    if (e.data.error) this.nav(`Error in this code: ${e.data.error}`);
  }

  async click(e) {
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.tab) { this.tab = button.dataset.tab; this.chosen = true; this.draw(); }
    if (button.classList.contains('copy')) {
      const label = button.querySelector('span');
      label.textContent = await copyText(this.code) ? 'Copied' : 'Copy failed';
      setTimeout(() => { label.textContent = 'Copy code'; }, 1600);
    }
    const go = button.dataset.nav;
    if (go === 'reload') this.draw(true);
    if (go === 'full') this.el.classList.toggle('full');
    if (go === 'back' || go === 'forward') {
      this.at += go === 'back' ? -1 : 1;
      this.frame.contentWindow.postMessage({ tideGo: this.stack[this.at] }, '*');
      this.nav();
    }
  }
}
