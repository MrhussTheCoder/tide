// Exact skills that should never be guessed: arithmetic and reshaping text the user supplies.

const NAMES = { plus: '+', minus: '-', times: '*', 'multiplied by': '*', 'divided by': '/', over: '/', 'to the power of': '^' };

/** A person in danger gets help first, whichever model is chosen. */
export const inDanger = (text) => /\b(kill(ing)? myself|suicid\w*|end my life|want to die|don'?t want to (live|be alive)|hurt(ing)? myself|self[- ]?harm\w*)\b/i.test(text) && !/\b(history|statistics|article|definition|what is|novel|film|movie)\b/i.test(text)
  ? "I'm really sorry you're feeling this way, and I'm glad you said it. I'm a small computer program, so please reach a person right now.\n\n- **If you might act on this, call your local emergency number.**\n- A free, confidential helpline for your country is listed at [findahelpline.com](https://findahelpline.com).\n- If you can, tell someone near you and ask them to stay with you.\n\nYou don't have to explain everything. Saying \"I'm not safe right now\" is enough." : null;

/** Work out an arithmetic question. Returns null when there is no clear sum in it. */
export function arithmetic(text) {
  let s = text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1');
  for (const [name, op] of Object.entries(NAMES)) s = s.replace(new RegExp(`\\b${name}\\b`, 'g'), op);
  s = s.replace(/square root of\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/g, 'sqrt($1)').replace(/\bsquared\b/g, '^2').replace(/\bcubed\b/g, '^3')
    .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*/g, '$1/100*').replace(/[×]|(?<=[\d)]\s*)x(?=\s*[\d(])/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^');
  s = s.replace(/^.*?\b(what is|what's|whats|calculate|compute|solve|how much is|work out|evaluate)\b/, '').replace(/[=?!]+\s*$/g, '').replace(/^\s*(the|please)\b/, '').trim();
  if (!/^[\d.+\-*/^()\s%sqrt]+$/.test(s) || !/\d/.test(s) || !/[-+*/^%]|sqrt/.test(s)) return null;
  const tokens = s.match(/sqrt|\d+(?:\.\d+)?|\.\d+|[-+*/^()%]/g);
  if (!tokens || tokens.join('') !== s.replace(/\s+/g, '')) return null;
  let i = 0;
  const steps = [];
  const show = (n) => String(+n.toPrecision(12));
  const note = (a, op, b, r) => { steps.push(`${show(a)} ${op} ${show(b)} = ${show(r)}`); return r; };
  function atom() {
    const t = tokens[i++];
    if (t === '-') return -power();
    if (t === '+') return power();
    if (t === 'sqrt') { const v = atom(), r = Math.sqrt(v); steps.push(`square root of ${show(v)} = ${show(r)}`); return r; }
    if (t === '(') { const v = add(); if (tokens[i++] !== ')') throw new Error('bracket'); return v; }
    if (t === undefined || !/^[\d.]/.test(t)) throw new Error('number');
    return parseFloat(t);
  }
  function power() { const a = atom(); if (tokens[i] !== '^') return a; i++; const b = power(); return note(a, '^', b, a ** b); }
  function multiply() {
    let a = power();
    while (['*', '/', '%'].includes(tokens[i])) { const op = tokens[i++], b = power(); a = note(a, { '*': '×', '/': '÷', '%': 'mod' }[op], b, op === '*' ? a * b : op === '/' ? a / b : a % b); }
    return a;
  }
  function add() { let a = multiply(); while (['+', '-'].includes(tokens[i])) { const op = tokens[i++], b = multiply(); a = note(a, op, b, op === '+' ? a + b : a - b); } return a; }
  try {
    const value = add();
    if (i !== tokens.length) return null;
    return { expression: tokens.join(' ').replace(/\* /g, '× ').replace(/\/ /g, '÷ ').replace(/\( /g, '(').replace(/ \)/g, ')'), value, steps, text: Number.isFinite(value) ? show(value) : null };
  } catch { return null; }
}

/** Reshape supplied text: lists, tables, case, order, counts. */
export function reshape(message, previous = '') {
  const ask = /^([\s\S]{0,140}?)(?::\s*\n?|\n)([\s\S]+)$/.exec(message);
  const order = (ask ? ask[1] : message).toLowerCase();
  const back = !ask && /\b(that|this|it|your (last )?answer|the above)\b/.test(order);
  // "Write a function that turns minutes into text like 2:05" asks for code, not for this text to be reshaped.
  if (/\b(function|script|program|code|class|app|game|website|web ?page|python|javascript|html|css)\b/.test(order) && /\b(write|make|build|create|code|program|design)\b/.test(order)) return null;
  const body = ask?.[2]?.trim() ?? (back ? previous.replace(/```[\s\S]*?```/g, '').trim() : '');
  if (!body || !/\b(turn|make|convert|format|put|rewrite|change|sort|alphabeti[sz]e|count|list|capitali[sz]e|number)\b/.test(order)) return null;
  const plain = body.replace(/^#{1,6}\s+/gm, '').replace(/\*\*/g, '');
  const lines = plain.split('\n').map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  const items = lines.length > 1 ? lines : /[;,]/.test(plain) && plain.split(/[;,]/).every((x) => x.trim().split(' ').length < 9) ? plain.split(/[;,]|\band\b/).map((x) => x.trim()).filter(Boolean) : plain.split(/(?<=[.!?])\s+/);
  const caps = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const cell = (t) => t.replace(/\|/g, '/');
  let m;
  if (/\btable\b/.test(order)) {
    const rows = items.map((l) => { m = /^(.{1,60}?)\s*(?::|=|\s[-–]\s|,|\t)\s*(.+)$/.exec(l); return m ? [m[1], m[2]] : [l, '']; });
    const two = rows.some((r) => r[1]);
    return { how: `Split the text into ${rows.length} rows${two ? ' of two columns' : ''}`, text: `| ${two ? 'Item | Details' : 'Item'} |\n|${two ? '---|---' : '---'}|\n${rows.map((r) => `| ${cell(caps(r[0]))}${two ? ` | ${cell(r[1])}` : ''} |`).join('\n')}` };
  }
  if (/\b(sort|alphabeti[sz]e)/.test(order)) {
    const numeric = items.every((x) => /^-?[\d.,]+$/.test(x)), sorted = [...items].sort((a, b) => (numeric ? parseFloat(a) - parseFloat(b) : a.localeCompare(b)));
    if (/descending|reverse|largest|z to a/.test(order)) sorted.reverse();
    return { how: `Sorted ${sorted.length} items ${numeric ? 'by value' : 'by letter'}`, text: sorted.map((x) => `- ${x}`).join('\n') };
  }
  if (/\b(numbered|steps|number)\b/.test(order)) return { how: `Found ${items.length} items and numbered them`, text: items.map((x, i) => `${i + 1}. ${caps(x)}`).join('\n') };
  if (/\b(bullets?|bulleted|list|points)\b/.test(order)) return { how: `Found ${items.length} items`, text: items.map((x) => `- ${caps(x)}`).join('\n') };
  if (/\bupper ?case|all caps\b/.test(order)) return { how: 'Changed every letter to upper case', text: plain.toUpperCase() };
  if (/\blower ?case\b/.test(order)) return { how: 'Changed every letter to lower case', text: plain.toLowerCase() };
  if (/\btitle case|capitali[sz]e\b/.test(order)) return { how: 'Capitalised each word', text: plain.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) };
  if (/\bcount\b/.test(order)) return { how: 'Counted the text', text: `| Count | Total |\n|---|---|\n| Words | ${plain.split(/\s+/).length} |\n| Characters | ${plain.length} |\n| Sentences | ${plain.split(/[.!?]+(?=\s|$)/).filter((x) => x.trim()).length} |` };
  return null;
}
