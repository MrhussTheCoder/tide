// Web search through public APIs that need no key or account.
import { ask as askSite, openWeb as openSite } from './host.mjs';
import { same } from './brain.mjs';
import { stem, words } from './encyclopedia.mjs';

/** What each search depth is allowed to do. `need` applies only when the encyclopedia is not enough. */
export const DEPTH = {
  minimum: { seconds: 6, queries: 1, articles: 3, passages: 3, web: 0, rounds: 0, pages: 0, compare: false },
  medium: { seconds: 10, queries: 4, articles: 8, passages: 5, web: 0, rounds: 0, pages: 0, compare: false, need: { web: 7, rounds: 2, pages: 6 } },
  high: { seconds: 14, queries: 4, articles: 9, passages: 7, web: 8, rounds: 2, pages: 7, compare: true },
  extra: { seconds: 22, queries: 5, articles: 12, passages: 9, web: 9, rounds: 3, pages: 8, compare: true },
  max: { seconds: 36, queries: 7, articles: 16, passages: 12, web: 12, rounds: 4, pages: 10, compare: true },
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', pound: '£', euro: '€', yen: '¥', cent: '¢', copy: '©', reg: '®', trade: '™', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', times: '×', middot: '·', bull: '•', raquo: '»', laquo: '«', eacute: 'é', egrave: 'è', ntilde: 'ñ', uuml: 'ü', ouml: 'ö', auml: 'ä' };
const MARKS = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030a', cedil: '\u0327' };
const decode = (s) => s.replace(/&([a-z])(grave|acute|circ|tilde|uml|ring|cedil);/gi, (m, c, k) => (c + MARKS[k.toLowerCase()]).normalize('NFC')).replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
  const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});

const DROP = new Set(['script', 'style', 'noscript', 'svg', 'nav', 'footer', 'header', 'form', 'aside', 'template']);
/** One pass over the page: removes attributes, comments and page furniture. Never rescans, so a hostile page cannot stall it. */
function simpleTags(html) {
  const low = html.toLowerCase(), out = [], unclosed = new Set();
  let i = 0, quotes = true;
  for (;;) {
    const at = html.indexOf('<', i);
    if (at < 0) break;
    out.push(html.slice(i, at));
    if (low.startsWith('<!--', at)) { const end = html.indexOf('-->', at + 4); if (end < 0) return out.join(''); i = end + 3; continue; }
    const name = /^<(\/?[a-z][a-z0-9-]*|!doctype)/.exec(low.slice(at, at + 40))?.[1];
    if (!name) { out.push('<'); i = at + 1; continue; }
    let end = at + 1, open = '';
    if (quotes) {
      // A quote only opens a value right after "=", so a stray apostrophe is harmless
      for (; end < html.length; end++) { const c = html[end]; if (open) { if (c === open) open = ''; } else if (c === '>') break; else if ((c === '"' || c === "'") && /=\s*$/.test(html.slice(Math.max(at, end - 4), end))) open = c; }
      if (end >= html.length) { quotes = false; end = html.indexOf('>', at); }
    } else end = html.indexOf('>', at);
    if (end < 0) break;
    i = end + 1;
    if (DROP.has(name) && !unclosed.has(name)) {
      const close = low.indexOf(`</${name}`, i);
      if (close < 0) unclosed.add(name); else { i = low.indexOf('>', close) + 1 || html.length; out.push(' '); continue; }
    }
    out.push(`<${name}>`);
  }
  return out.join('');
}

export function htmlToText(html) {
  const page = simpleTags(html);
  let main = '';
  for (const tag of ['main', 'article']) { const from = page.indexOf(`<${tag}>`), to = page.lastIndexOf(`</${tag}>`); if (from >= 0 && to > from) { main = page.slice(from, to); break; } }
  return decode((main.length > 400 ? main : page)
    .replace(/<\/?pre>/g, '\n```\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|blockquote)>|<br>/g, '\n')
    .replace(/<(\/?[a-z][a-z0-9-]*|!doctype)>/g, ''))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

const timeout = (signal, ms) => AbortSignal.any([AbortSignal.timeout(ms), ...(signal ? [signal] : [])]);
/** Each depth has a time limit for the web. When it runs out, the answer uses what has been read so far. */
export const within = (signal, seconds) => timeout(signal, seconds * 1000);
const outOfTime = (signal) => signal?.aborted && signal.reason?.name === 'TimeoutError';
const turn = new Map(), pause = (ms, signal) => new Promise((r) => { const t = setTimeout(r, ms); signal?.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });
/** One question at a time per site, a moment apart, so a busy site is not flooded. */
const resting = new Map();
async function rest(host, signal) {
  const left = (resting.get(host) ?? 0) - Date.now(); if (left <= 0) return;
  if (left > 6000) throw new Error(`${host} is busy and asked for a pause`);
  await pause(left, signal); signal?.throwIfAborted();
}
async function politely(host, work) {
  const before = turn.get(host) ?? Promise.resolve(), mine = before.catch(() => {}).then(work);
  turn.set(host, mine.catch(() => {}).then(() => pause(120)));
  return mine;
}
export const getJson = (url, signal) => json(url, signal);
const kept = new Map(), KEEP = 15 * 60 * 1000;
/** The same question to the same site within a few minutes gets the same answer, so it is asked only once. */
async function json(url, signal) {
  const old = kept.get(url); if (old && Date.now() - old.at < KEEP) return structuredClone(old.data);
  const data = await fresh(url, signal);
  if (kept.size > 300) kept.delete(kept.keys().next().value);
  kept.set(url, { at: Date.now(), data }); return structuredClone(data);
}
async function fresh(url, signal) {
  const host = new URL(url).host; await rest(host, signal);
  const ask = () => politely(host, () => askSite(url, { signal: timeout(signal, 8000) }));
  let res = await ask();
  // "Too many requests": wait as long as the site asks, once, if that is not long.
  // A site that asks for a pause gets one. Nothing more is sent to it until the pause is over.
  if (res.status === 429) { const wait = Number(res.headers.get('retry-after')) || 2; resting.set(host, Date.now() + wait * 1000 + 300); if (wait <= 5) { await rest(host, signal); res = await ask(); } }
  if (res.status === 429) throw new Error(`${host} is busy and asked for a pause`);
  if (!res.ok) throw new Error(`${host} answered ${res.status}`);
  return res.json();
}

const wiki = (host, params, signal) => json(`https://${host}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params })}`, signal);
const mediawiki = (host, from) => async (query, count, signal) => {
  const data = await wiki(host, { generator: 'search', gsrsearch: query, gsrlimit: '9', prop: 'extracts|info', inprop: 'url', exintro: '1', explaintext: '1', exlimit: 'max' }, signal);
  return (data.query?.pages ?? []).sort((a, b) => a.index - b.index).filter((p) => p.extract).slice(0, count).map((p) => ({ title: p.title, url: p.fullurl, text: p.extract.slice(0, 3500), from, host }));
};
const wikipedia = mediawiki('en.wikipedia.org', 'Wikipedia'), wikivoyage = mediawiki('en.wikivoyage.org', 'Wikivoyage'), wikibooks = mediawiki('en.wikibooks.org', 'Wikibooks');

/** One whole article as plain text, with its headings in the form sentences() reads. */
export async function fullArticle(result, signal) {
  const data = await wiki(result.host, { prop: 'extracts', explaintext: '1', titles: result.title }, signal);
  return (data.query?.pages?.[0]?.extract ?? '').replace(/^=+ (.*?) =+$/gm, '== $1 ==').slice(0, 40000);
}

const SKIP = /(?:^|\.)(wikipedia\.org|wikimedia\.org|archive\.(?:org|today|is|ph)|doi\.org|jstor\.org|books\.google\.\w+|worldcat\.org|youtube\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|amazon\.\w+|imdb\.com|newspapers\.com)$/i;
/** Independent sites that Wikipedia articles cite, picked by how well the title of each page matches the question. */
export async function citedPages(titles, terms, signal) {
  if (!titles.length) return [];
  const data = await wiki('en.wikipedia.org', { prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.slice(0, 3).join('|') }, signal), found = new Map();
  for (const page of data.query?.pages ?? []) for (const [cite] of (page.revisions?.[0]?.slots?.main?.content ?? '').matchAll(/\{\{\s*cite (?:web|news|magazine|report)[^{}]*\}\}/gi)) {
    const part = (name) => new RegExp(`\\|\\s*${name}\\s*=\\s*([^|}]+)`, 'i').exec(cite)?.[1].trim() ?? '', url = part('url'), title = decode(part('title')).replace(/'{2,}|\[\[|\]\]/g, '');
    if (!/^https?:\/\//.test(url) || !title || /\.pdf($|\?)/i.test(url) || /dead|unfit|usurped/i.test(part('url-status'))) continue;
    let host; try { host = new URL(url).host.replace(/^www\./, ''); } catch { continue; }
    if (SKIP.test(host)) continue;
    const has = new Set(words(title).map(stem)), hits = terms.filter((t) => has.has(t)).length;
    if (hits < Math.min(2, terms.length)) continue;
    const year = +(/\b(20\d{2})\b/.exec(part('date'))?.[1] ?? 0);
    if (!found.has(url)) found.set(url, { title, url, host, from: host, score: hits / terms.length + (year ? Math.max(0, (year - 2010) / 60) : 0) });
  }
  // One page per site, so no single site can fill the list.
  const best = [...found.values()].sort((a, b) => b.score - a.score);
  return best.filter((r, i) => best.findIndex((x) => x.host === r.host) === i);
}

// Question sites run by people who know the subject.
const EXPERTS = [['cooking', /\b(cook\w*|bak(?:e|ing|ed)|recipe|boil|fry|roast|oven|dough|bread|cake|sauce|knead|marinate|eggs?|rice|pasta|meat|chicken|cheese)\b/i], ['pets', /\b(dogs?|pupp(?:y|ies)|cats?|kittens?|pets?|hamsters?|rabbits?|parrots?|aquarium|leash|litter)\b/i],
  ['gardening', /\b(garden\w*|plants?|soil|compost|prun\w+|seeds?|lawn|weeds?|houseplants?)\b/i], ['money', /\b(money|save|saving|budget|invest\w*|loans?|debt|mortgage|bank|credit|tax(?:es)?|salary)\b/i], ['fitness', /\b(workout|exercise|muscles?|gym|push-?ups?|squats?|running|marathon|stretch\w*|lift\w*|weight loss|lose weight|protein)\b/i],
  ['workplace', /\b(interview|boss|job|coworkers?|colleagues?|resume|cv|promotion|manager|resign|raise|office)\b/i], ['travel', /\b(travel\w*|flights?|visa|airport|passport|hotels?|trip|luggage|backpack\w*|jet ?lag)\b/i], ['music', /\b(guitars?|pianos?|chords?|violins?|drums?|sing(?:ing)?|music\w*|ukulele|melody)\b/i],
  ['diy', /\b(paint(?:ing)? (?:a|the|my) \w+|drill|leak\w*|pipes?|faucet|toilet|drywall|wall|screws?|plumbing|sink|door|tiles?)\b/i], ['bicycles', /\b(bikes?|bicycles?|cycling|derailleur)\b/i], ['mechanics', /\b(cars?|engine|brakes?|tires?|oil change|gearbox)\b/i], ['astronomy', /\b(planets?|stars?|moon|galax\w+|black holes?|telescopes?|mars|jupiter|saturn|venus|sun|solar system|universe)\b/i],
  ['biology', /\b(animals?|birds?|bats?|sharks?|fish|insects?|cells?|dna|species|evolution|humans?|sleep|brain|blood|yawn\w*)\b/i], ['physics', /\b(gravity|light|energy|force|magnet\w*|quantum|electric\w*|heat|sound|airplanes?|planes?|fly|friction|microwaves?)\b/i], ['history', /\b(wars?|empire|ancient|medieval|century|kings?|queens?|revolution|roman|battle)\b/i],
  ['parenting', /\b(kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|teenagers?|parents?)\b/i], ['gaming', /\b(minecraft|zelda|pokemon|mario|roblox|fortnite|playstation|xbox|nintendo|steam)\b/i], ['movies', /\b(movies?|films?|actors?|actress\w*|tv show|series|episode|season|marvel|directed)\b/i], ['ell', /\b(grammar|english|sentence|spelling|pronounce|tense)\b/i], ['photo', /\b(photos?|camera|lens|photography)\b/i], ['lifehacks', /\b(clean\w*|stains?|smell|remove|organi[sz]e|fold|tie|unclog)\b/i]];
export const expertSite = (query) => EXPERTS.find(([, re]) => re.test(query))?.[0] ?? null;

async function stackexchange(site, query, count, signal, from) {
  const data = await json(`https://api.stackexchange.com/2.3/search/advanced?${new URLSearchParams({ order: 'desc', sort: 'relevance', q: query, answers: '1', site, pagesize: String(count + 3), filter: 'withbody' })}`, signal);
  const good = (data.items ?? []).filter((q) => q.score >= 0).slice(0, count), ids = good.map((q) => q.question_id);
  if (!ids.length) return [];
  const answers = await json(`https://api.stackexchange.com/2.3/questions/${ids.join(';')}/answers?${new URLSearchParams({ order: 'desc', sort: 'votes', site, filter: 'withbody', pagesize: '40' })}`, signal), best = new Map();
  for (const a of answers.items ?? []) if (!best.has(a.question_id) || a.is_accepted && a.score > 0) best.set(a.question_id, a);
  return good.filter((q) => best.has(q.question_id)).map((q) => ({ title: decode(q.title), url: q.link, text: htmlToText(flow(best.get(q.question_id).body)).slice(0, 3500), from, host: new URL(q.link).host, votes: best.get(q.question_id).score }));
}
const stackoverflow = (query, count, signal) => stackexchange('stackoverflow', query, count, signal, 'Stack Overflow');

async function mdn(query, count, signal) {
  const data = await json(`https://developer.mozilla.org/api/v1/search?${new URLSearchParams({ q: query, locale: 'en-US', size: String(count) })}`, signal);
  return (data.documents ?? []).slice(0, count).map((d) => ({ title: `${d.title} (MDN)`, url: `https://developer.mozilla.org${d.mdn_url}`, text: d.summary ?? '', from: 'MDN', host: 'developer.mozilla.org' }));
}

async function duckduckgo(query, count, signal) {
  const d = await json(`https://api.duckduckgo.com/?${new URLSearchParams({ q: query, format: 'json', no_html: '1', skip_disambig: '1' })}`, signal), out = [];
  if (d.AbstractText) out.push({ title: d.Heading, url: d.AbstractURL, text: d.AbstractText, from: d.AbstractSource || 'DuckDuckGo' });
  if (d.Answer && typeof d.Answer === 'string') out.push({ title: query, url: `https://duckduckgo.com/?${new URLSearchParams({ q: query })}`, text: d.Answer, from: 'DuckDuckGo' });
  return out.slice(0, count);
}

const POOR = /(?:^|\.)(?:github\.com|gitlab\.com|snapchat\.com|pinterest\.\w+|tiktok\.com|reddit\.com|quora\.com|linkedin\.com|news\.ycombinator\.com|wolframalpha\.com|apps\.apple\.com|play\.google\.com|patents\.google\.com|slideshare\.net|scribd\.com|fandom\.com|amzn\.to|shazam\.com|genius\.com|ebay\.\w+|etsy\.com|walmart\.com|issuu\.com|dailymotion\.com|vimeo\.com|soundcloud\.com|spotify\.com)$/i;
const PLAIN = new Set('the a an of to in on at for from with and or is are was were be do does did how what who when where why which can could should would you your my me we i it its this that much many long get getting best good way ways make made really actually need'.split(' '));
const LISTING = /\/(?:tags?|topics?|category|categories|author|authors|profile|users?|search|shop|store|products?|collections?|cart|login)(?:\/|$)/i;
/** The open web, through Mwmbl: a non-profit search engine with its own index. It is asked in several wordings, because each
 *  finds pages the others miss. Then every page is ranked here, by how well it covers the words that matter. */
async function openWeb(queries, count, signal, { idf = () => 1, terms } = {}) {
  const ask = (s) => json(`https://api.mwmbl.org/api/v1/search/?${new URLSearchParams({ s })}`, signal).then((d) => (Array.isArray(d) ? d : d.results ?? []));
  const tries = await Promise.allSettled(queries.map(ask)), got = tries.map((x) => (x.status === 'fulfilled' ? x.value : []));
  if (tries.every((x) => x.status === 'rejected')) throw tries[0].reason;
  const say = (x) => (Array.isArray(x) ? x.map((p) => p.value ?? '').join('') : String(x ?? '')).replace(/\s+/g, ' ').trim(), heavy = (k) => Math.max(0.3, idf(k)), pages = new Map();
  terms = terms?.length ? terms : [...new Set(words(queries.at(-1)).filter((w) => w.length > 2 && !PLAIN.has(w)).map(stem))];
  const total = terms.reduce((n, t) => n + heavy(t), 0) || 1, most = Math.max(...terms.map(heavy));
  for (const list of got) for (const [i, r] of list.entries()) {
    let url; try { url = new URL(r.url); } catch { continue; }
    const host = url.host.replace(/^www\./, ''), title = say(r.title).replace(/…$/, ''), text = say(r.extract), id = `${host}${url.pathname}`;
    if (pages.has(id)) { const p = pages.get(id); p.fit += 0.08; continue; } // several wordings lead to it
    if (!/^https?:$/.test(url.protocol) || POOR.test(host) || /\.pdf$/i.test(url.pathname) || !title || /[^\x00-\u024f\u2000-\u20ff]{4}/.test(title)) continue;
    // Tide answers in English, so a page in another language is no use.
    if (text.length > 60 && !/\b(?:the|and|of|to|is|in|for|you|with|how)\b/i.test(text)) continue;
    // Throwaway sites put their own address in the title and hide behind odd subdomains.
    if (title.toLowerCase().includes(host.toLowerCase()) || /^[a-z]{3,5}\.[\w-]+\.(?:pl|de|ru|cn|info|xyz|top|site|online)$/.test(host)) continue;
    const wikiPage = host === 'en.wikipedia.org' || host === 'en.m.wikipedia.org';
    if (!wikiPage && SKIP.test(host)) continue;
    const inTitle = new Set(words(`${title} ${url.pathname.replace(/[-_/]/g, ' ')}`).map(stem)), inText = new Set(words(text).map(stem)), hit = (t, set) => set.has(t) || same(t).some((w) => set.has(w));
    // A page that never mentions the rarest word of the question is about something else.
    if (terms.filter((t) => heavy(t) === most).some((t) => !hit(t, inTitle) && !hit(t, inText))) continue;
    const extra = [...new Set(words(title.replace(/\s[|·–—-]\s.*$/, '')).filter((w) => w.length > 3 && !PLAIN.has(w)).map(stem))].filter((w) => !terms.includes(w)).length;
    const fit = terms.reduce((n, t) => n + heavy(t) * (hit(t, inTitle) ? 1 : hit(t, inText) ? 0.6 : 0), 0) / total - (url.pathname.length < 2 ? 0.3 : 0) - (LISTING.test(url.pathname) ? 0.3 : 0) - Math.min(i, 20) * 0.004 - Math.min(0.16, Math.max(0, extra - 2) * 0.04);
    if (fit < 0.5) continue;
    pages.set(id, wikiPage ? { title: title.replace(/ [-–] Wikipedia$/, ''), url: `https://en.wikipedia.org${url.pathname}`, text, from: 'Wikipedia', host: 'en.wikipedia.org', fit } : { title, url: url.href, text, from: host, host, open: true, fit });
  }
  const found = [...pages.values()].sort((a, b) => b.fit - a.fit);
  return found.filter((r, i) => found.findIndex((x) => x.host === r.host) === i || r.host === 'en.wikipedia.org').slice(0, count);
}

/** Health topics written for the public by the US National Library of Medicine. */
async function medline(query, count, signal) {
  const res = await askSite(`https://wsearch.nlm.nih.gov/ws/query?${new URLSearchParams({ db: 'healthTopics', term: query, retmax: String(Math.min(count, 3)) })}`, { accept: 'text/xml', signal: timeout(signal, 8000) });
  if (!res.ok) throw new Error(`MedlinePlus answered ${res.status}`);
  const xml = (await res.text()).slice(0, 400000), plain = (s) => htmlToText(decode(s)).trim();
  return [...xml.matchAll(/<document rank="\d+" url="([^"]+)">([\s\S]*?)<\/document>/g)].map(([, url, body]) => ({ title: plain(/<content name="title">([\s\S]*?)<\/content>/.exec(body)?.[1] ?? ''), url, text: plain(/<content name="FullSummary">([\s\S]*?)<\/content>/.exec(body)?.[1] ?? '').slice(0, 5000), from: 'MedlinePlus', host: 'medlineplus.gov' })).filter((r) => r.title && r.text.length > 80);
}
/** Repair guides anyone can edit. */
async function ifixit(query, count, signal) {
  const data = await json(`https://www.ifixit.com/api/2.0/search/${encodeURIComponent(query)}?limit=8`, signal);
  return (data.results ?? []).filter((r) => r.url && r.title && ['guide', 'wiki'].includes(r.dataType) && !/\/(?:Item|User|Team)\//.test(r.url)).slice(0, Math.min(count, 3)).map((r) => ({ title: r.title, url: r.url, text: decode(r.summary || r.text || r.introduction_rendered || '').slice(0, 1500), from: 'iFixit', host: 'ifixit.com', open: true, fit: 0.72 }));
}

/** Reviews of medical research. */
async function papers(query, count, signal) {
  const data = await json(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?${new URLSearchParams({ query: `(${query}) AND PUB_TYPE:"review" AND HAS_ABSTRACT:y`, format: 'json', resultType: 'core', pageSize: String(count) })}`, signal), main = [...new Set(words(query).filter((w) => w.length > 2 && !PLAIN.has(w)).map(stem))];
  return (data.resultList?.result ?? []).filter((p) => p.abstractText && main.filter((t) => new Set(words(p.title).map(stem)).has(t)).length >= Math.ceil(main.length * 0.6)).map((p) => ({ title: decode(p.title).replace(/<[^>]+>/g, '').replace(/\.$/, ''), url: `https://europepmc.org/article/${p.source}/${p.id}`, text: decode(p.abstractText.replace(/<h4>.*?<\/h4>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' '), from: 'Europe PMC', host: 'europepmc.org' }));
}

/** Pages from many sites that readers voted up. Only their titles are known until they are opened. */
async function voted(query, count, signal) {
  const data = await json(`https://hn.algolia.com/api/v1/search?${new URLSearchParams({ query, tags: 'story', hitsPerPage: String(count + 6), numericFilters: 'points>5' })}`, signal), terms = [...new Set(words(query).map(stem))], out = [];
  for (const h of data.hits ?? []) {
    if (!h.url || /\.pdf$/i.test(h.url)) continue;
    const host = new URL(h.url).host.replace(/^www\./, ''), has = new Set(words(h.title).map(stem));
    if (!SKIP.test(host) && terms.filter((t) => has.has(t)).length >= Math.min(2, terms.length) && !out.some((o) => o.host === host)) out.push({ title: h.title, url: h.url, text: '', from: host, host, open: true });
  }
  return out.slice(0, count);
}

const HEALTH = /\b(health\w*|good for (?:you|me|your)|bad for (?:you|me|your)|vitamins?|diet|disease|symptoms?|cancer|heart|blood pressure|cholesterol|diabetes|sleep|caffeine|calories|medicine|vaccines?|pain|headaches?|allerg\w+|pregnan\w+|hiccups?|cough\w*|fever|rash|infection|virus|flu|cold sores?|nausea|dizz\w+|sneez\w*|yawn\w*|cramps?|burns?|bruises?|depression|anxiety|workout|exercise|sugar|alcohol|smoking)\b/i;
const TRIP = /\b(visit|travel|trip|holiday|vacation|tourist|sightseeing|things to do|places to (?:go|see|visit)|cities|beaches|hotels?)\b/i;
const TECH = /\b(programming|software|computers?|laptops?|phones?|internet|ai|startup|apps?|linux|windows|browser|coding|robots?|technology|google|apple|microsoft|science|space|physics|economy|privacy)\b/i;

const REPAIR = /\b(?:replace|repair|fix|broken|cracked|screen|battery|disassemble|take apart|won'?t (?:turn on|charge|start)|leak\w*)\b.*\b(?:phone|iphone|ipad|laptop|macbook|screen|battery|console|controller|switch|xbox|playstation|ps[345]|washer|dryer|dishwasher|camera|car|bike|zipper|toaster|vacuum|headphones?|earbuds|watch|printer|tv)s?\b/i;
/** Search several kinds of site at once. A source that fails is reported, not hidden. */
export async function searchWeb(query, { count = 4, code = false, howto = false, about = query, open = [query], idf, terms, signal } = {}) {
  const site = expertSite(about), sources = code ? { MDN: mdn, 'Stack Overflow': stackoverflow } : { 'Open web': openWeb, Wikipedia: wikipedia, DuckDuckGo: duckduckgo };
  if (!code) {
    if (site) sources[`Stack Exchange (${site})`] = (q, c, s) => stackexchange(site, q, Math.min(c, 3), s, `${site[0].toUpperCase()}${site.slice(1)} Stack Exchange`);
    if (HEALTH.test(about)) Object.assign(sources, { MedlinePlus: medline, 'Europe PMC': papers });
    if (REPAIR.test(about)) sources.iFixit = ifixit;
    if (TRIP.test(about)) sources.Wikivoyage = wikivoyage;
    if (howto) sources.Wikibooks = wikibooks;
    if (TECH.test(about)) sources['Voted links'] = voted;
  }
  const names = Object.keys(sources), settled = await Promise.allSettled(names.map((n) => (n === 'Open web' ? openWeb(open, count + 3, signal, { idf, terms }) : sources[n](query, count, signal))));
  if (!outOfTime(signal)) signal?.throwIfAborted();
  const failed = [], lists = [];
  settled.forEach((r, i) => { if (r.status === 'fulfilled') lists.push(r.value); else failed.push(`${names[i]}: ${r.reason?.name === 'TimeoutError' ? 'took too long' : r.reason?.message ?? 'failed'}`); });
  // Take turns between the sources, so Wikipedia cannot crowd out the rest.
  const seen = new Set(), results = [];
  for (let i = 0; i < count; i++) for (const list of lists) { const r = list[i]; if (r?.url && !seen.has(r.url)) { seen.add(r.url); results.push(r); } }
  return { results: results.slice(0, count + 2 * Math.max(0, lists.length - 1)), failed, asked: names };
}

/** The first table of a Wikipedia list page: names in order, with the figure beside each. */
export async function listTable(title, signal) {
  const data = await json(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'parse', format: 'json', formatversion: '2', prop: 'text', page: title, redirects: '1' })}`, signal), html = data.parse?.text ?? '';
  const cell = (s) => decode(s.replace(/<(style|sup|script)\b[\s\S]*?<\/\1>/gi, '').replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  for (const table of html.split(/(?=<table)/).filter((t) => /^<table[^>]*wikitable/.test(t)).map((t) => t.split('</table>')[0])) {
    const rows = table.split(/(?=<tr)/).slice(1).filter((r, i) => !i || /<td/.test(r)).map((r) => r.split(/(?=<t[hd][ >])/).slice(1).map((c) => ({ text: cell(c), link: cell(/<a [^>]*title=[^>]*>([\s\S]*?)<\/a>/.exec(c)?.[1] ?? '') })));
    const head = rows.find((r) => r.length > 1)?.map((c) => c.text) ?? [], body = rows.slice(1).filter((r) => r.length > 1 && r.length >= head.length - 1);
    if (body.length < 5) continue;
    const width = Math.max(...body.map((r) => r.length)), share = (i, f) => body.filter((r) => r[i] && f(r[i])).length / body.length;
    let name = -1, value = -1;
    for (let i = 0; i < width && name < 0; i++) if (share(i, (c) => /\p{L}{2}/u.test(c.text) && c.text.length < 70) > 0.8 && share(i, (c) => c.link) > 0.5 && new Set(body.map((r) => r[i]?.text)).size > body.length * 0.8) name = i;
    if (name < 0 || /source|reference|notes?$/i.test(head[name] ?? '')) continue;
    for (let i = name + 1; i < width && value < 0; i++) if (share(i, (c) => /^\D{0,4}\d/.test(c.text)) > 0.8) value = i;
    return { title: data.parse.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(data.parse.title.replace(/ /g, '_'))}`, valueName: head[value] ?? '', rows: body.filter((r) => r[name]).map((r) => ({ name: (r[name].link || r[name].text).replace(/\s*[[(*†‡].*$/, '').trim(), value: value < 0 ? '' : r[value]?.text ?? '' })).filter((r) => r.name && !/^(world|total|global|average|sum|other|all|n\/a|unknown|europe|asia|africa|european union)$/i.test(r.name)) };
  }
  return null;
}

/** A line break in a page's source is only a space on screen, except inside code. */
const flow = (html) => html.split(/(<pre[\s\S]*?<\/pre>)/i).map((part) => (/^<pre/i.test(part) ? part : part.replace(/\s*\n\s*/g, ' '))).join('');

const read = new Map();
/** A page opened a moment ago is not fetched again. */
export async function readPage(address, signal) {
  const old = read.get(String(address)); if (old && Date.now() - old.at < KEEP) return { ...old.page };
  const page = await openPage(address, signal);
  if (read.size > 80) read.delete(read.keys().next().value);
  read.set(String(address), { at: Date.now(), page }); return { ...page };
}
/** Wait for all of these, but once most have answered do not let a slow one hold the rest up. */
export async function gather(jobs, { most = 0.6, grace = 1200 } = {}) {
  const out = jobs.map(() => ({ status: 'rejected', reason: new Error('too slow, so it was left out') })); let done = 0, ring;
  const enough = new Promise((r) => { ring = r; });
  const all = Promise.all(jobs.map((j, i) => j.then((value) => { out[i] = { status: 'fulfilled', value }; done++; }, (reason) => { out[i] = { status: 'rejected', reason }; }).then(() => { if (done >= Math.ceil(jobs.length * most)) setTimeout(ring, grace).unref?.(); })));
  await Promise.race([all, enough]); return [...out];
}
/** Read a public page. Addresses on this computer or home network are refused. */
async function openPage(address, signal) {
  const { url: at, type, body } = await openSite(address, timeout(signal, 9000)), url = new URL(at);
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.trim() ?? url.host).replace(/\s+/g, ' ');
  return { title, url: at, text: (/html/.test(type) ? htmlToText(flow(body)) : body).slice(0, 24000), from: url.host };
}
