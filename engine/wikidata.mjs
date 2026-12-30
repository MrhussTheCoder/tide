// Facts kept as data, not as sentences: who holds an office now, how tall, when founded. Wikidata has thousands of
// properties, so the words of the question are looked up there instead of in a list kept here.
import { getJson } from './web.mjs';

const VERBS = { wrote: 'author', written: 'author', directed: 'director', founded: 'founded by', started: 'founded by', invented: 'discoverer or inventor', discovered: 'discoverer or inventor', painted: 'creator', composed: 'composer', designed: 'architect', developed: 'developer', owns: 'owned by', runs: 'chief executive officer', leads: 'head of government', coaches: 'head coach', manages: 'head coach', married: 'spouse', sings: 'performer', sang: 'performer', produced: 'producer' };
const SINCE = { born: 'date of birth', die: 'date of death', died: 'date of death', founded: 'inception', established: 'inception', created: 'inception', started: 'inception', built: 'inception', formed: 'inception', opened: 'date of official opening', released: 'publication date', published: 'publication date', 'come out': 'publication date' };
const SIZE = { tall: 'height', high: 'elevation above sea level', deep: 'vertical depth', long: 'length', wide: 'width', heavy: 'mass', big: 'area', large: 'area' };
const ALSO = { currency: 'currency', money: 'currency', language: 'official language', languages: 'official language', ceo: 'chief executive officer', boss: 'chief executive officer', coach: 'head coach', manager: 'head coach', people: 'population', 'prime minister': 'head of government', president: 'head of state', king: 'head of state', queen: 'head of state', mayor: 'head of government', leader: 'head of government', capital: 'capital', wife: 'spouse', husband: 'spouse', kids: 'child', children: 'child', parents: 'parent' };

/** "How tall is X" and "who wrote X" as the property and the thing it belongs to. Null when the question is not of that sort. */
export function relation(question) {
  const q = question.replace(/[’]/g, "'").replace(/[?!."“”]+/g, ' ').replace(/\s+/g, ' ').trim(); let m;
  const make = (rel, of) => { of = of?.replace(/^(?:the|a|an) /i, '').replace(/ (?:right now|now|today|currently|at the moment|these days|in the world|founded|made)$/i, '').trim(); rel = rel?.toLowerCase().replace(/^(?:the|current|present|new|official|name of the|actual) /g, '').trim(); rel = ALSO[rel] ?? rel; return !of || !rel || of.split(' ').length > 6 || rel.split(' ').length > 4 || /^(?:it|this|that|they|you|me|them|him|her|he|she|us)$/i.test(of) || /\b(?:and|or|vs)\b/i.test(of) ? null : { rel, of }; };
  if (m = /^how many people (?:live|are|are there) in (.+)$/i.exec(q) ?? /^(?:what is |what's )?(?:the )?population of (.+)$/i.exec(q)) return make('population', m[1]);
  if (m = /^how (tall|high|deep|long|wide|heavy|big|large) (?:is|are|was) (.+)$/i.exec(q)) return make(SIZE[m[1].toLowerCase()], m[2]);
  if (m = /^(?:when|(?:in )?(?:what|which) year) (?:was|did|were) (.+?) (born|die|died|founded|established|created|started|built|formed|opened|released|published|come out)$/i.exec(q)) return make(SINCE[m[2].toLowerCase()], m[1]);
  if (m = /^where (?:was|were) (.+?) born$/i.exec(q)) return make('place of birth', m[1]);
  if (m = /^(?:what|which)(?:'s| is)? (?:the )?(?:tallest|highest) (?:mountain|peak|point) (?:in|of|on) (?:the )?(.+)$/i.exec(q)) return make('highest point', m[1]);
  // "Who won the world cup in 2022" asks for the winner of "2022 world cup".
  if (m = /^(?:who|which \w+) (?:won|wins|was the winner of) (?:the )?(.+)$/i.exec(q)) { const y = /\b(?:19|20)\d{2}\b/.exec(m[1])?.[0]; return y ? make('winner', `${y} ${m[1].replace(y, '').replace(/ (?:in|of)\s*$/i, '').replace(/\s+/g, ' ').trim()}`) : null; }
  if (m = /^who (\w+) (.+)$/i.exec(q) ) if (VERBS[m[1].toLowerCase()]) return make(VERBS[m[1].toLowerCase()], m[2]);
  if (m = /^what (currency|money|language|languages) (?:do|does|is|are) (?:they |people )?(?:speak |spoken |use |used )?(?:in )?(.+?)(?: use| speak| have)?$/i.exec(q)) return make(m[1], m[2]);
  if (m = /^(?:who|what|which)(?:'s| is| are| was) (.+?)'s? (.+)$/i.exec(q)) if (m[1].split(' ').length < 5) return make(m[2], m[1]);
  if (m = /^(?:who|what|which)(?:'s| is| are| was| were)? (?:the )?(.+?) (?:of|for|in) (?:the )?(.+)$/i.exec(q)) return make(m[1], m[2]);
  return null;
}

const flat = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^the /, '').trim(), quote = (s) => JSON.stringify(s.replace(/[\\"\n]/g, ' '));
const NAMED = /\b(?:family name|given name|disambiguation|scientific article|Wikimedia|painting by|episode of)\b/i, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (iso, precision = 11) => { const [, y, m, d] = /^(-?\d+)-(\d\d)-(\d\d)/.exec(iso) ?? []; return !y ? '' : +precision >= 11 ? `${+d} ${MONTHS[m - 1]} ${+y}` : +precision === 10 ? `${MONTHS[m - 1]} ${+y}` : `${Math.abs(+y)}${+y < 0 ? ' BC' : ''}`; };
const amount = (n) => { const v = Number(n); return Number.isInteger(v) && Math.abs(v) >= 10000 ? v.toLocaleString('en-US') : String(+v.toFixed(2)); };

/** Look the fact up. Gives a sentence that says it, with its page, or null. */
export async function lookupFact(question, signal) {
  const ask = relation(question); if (!ask) return null;
  // One request finds the thing, the property and its value together.
  const sparql = `SELECT ?item ?itemLabel ?itemDescription ?alt ?n ?links ?p ?pLabel ?v ?vLabel ?rank ?start ?end ?at ?amount ?unitLabel ?prec WHERE {
  SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "www.wikidata.org"; wikibase:api "EntitySearch"; mwapi:search ${quote(ask.of)}; mwapi:language "en"; mwapi:limit "7". ?item wikibase:apiOutputItem mwapi:item. ?n wikibase:apiOrdinal true. }
  ?p a wikibase:Property; (rdfs:label|skos:altLabel) ${quote(ask.rel)}@en; wikibase:claim ?c; wikibase:statementProperty ?ps; wikibase:statementValue ?psv.
  ?item wikibase:sitelinks ?links; ?c ?st. ?st ?ps ?v; wikibase:rank ?rank.
  OPTIONAL { ?item skos:altLabel ?alt FILTER(LANG(?alt) = "en" && LCASE(STR(?alt)) = ${quote(ask.of.toLowerCase())}) }
  OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end } OPTIONAL { ?st pq:P585 ?at }
  OPTIONAL { ?st ?psv ?node. OPTIONAL { ?node wikibase:quantityAmount ?amount; wikibase:quantityUnit ?unit } OPTIONAL { ?node wikibase:timePrecision ?prec } }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } } LIMIT 400`;
  const data = await getJson(`https://query.wikidata.org/sparql?${new URLSearchParams({ format: 'json', query: sparql })}`, signal);
  let rows = (data.results?.bindings ?? []).map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value]))).filter((r) => !/Deprecated/.test(r.rank) && !NAMED.test(r.itemDescription ?? '') && (r.alt || flat(r.itemLabel) === flat(ask.of)));
  if (!rows.length) return null;
  // Two properties can share a name. The one whose own label it is comes first.
  const own = rows.filter((r) => flat(r.pLabel) === flat(ask.rel)), which = (own[0] ?? rows[0]).p; rows = rows.filter((r) => r.p === which);
  // Of several things with this name, the best known one is meant.
  const item = rows.reduce((a, b) => (+b.links > +a.links ? b : a)).item, id = item.split('/').at(-1), past = /\b(?:was|were|first|former)\b/i.test(question);
  let mine = rows.filter((r) => r.item === item); const best = mine.filter((r) => /Preferred/.test(r.rank)); if (best.length) mine = best;
  const thing = { label: mine[0].itemLabel, description: mine[0].itemDescription }, prop = { label: mine[0].pLabel };
  const now = mine.filter((r) => !r.end); if (now.length && !past) mine = now;
  const when = (r) => r.at ?? r.start ?? ''; mine.sort((a, b) => when(b).localeCompare(when(a)));
  // The same person entered twice has held the post since the earlier date.
  if (mine[0].start) mine[0].start = mine.filter((r) => r.v === mine[0].v && r.start).map((r) => r.start).sort()[0];
  if (mine[0].amount !== undefined || mine[0].start && /head of|coach|chief executive|position/i.test(prop.label)) mine = mine.slice(0, 1);
  const PLURAL = /^(?:metre|kilometre|foot|kilogram|tonne|year|inch|centimetre|gram|mile)$/;
  const shown = [...new Set(mine.map((r) => (r.amount !== undefined ? `${amount(r.amount)}${/^(?:1|Q\d+)?$/.test(r.unitLabel ?? '') ? '' : ` ${r.unitLabel}${PLURAL.test(r.unitLabel) ? 's' : ''}`}`.replace(/ degree Celsius/, ' °C').replace(/ degree Fahrenheit/, ' °F').replace('foots', 'feet').replace('inchs', 'inches') : /^-?\d{4,}-\d\d-\d\dT/.test(r.v) ? day(r.v, r.prec) : r.vLabel)))].filter((x) => x && !/^Q\d+$/.test(x)).slice(0, 5);
  // A race has a winner for every jersey. Which one was meant is not in the data.
  if (!shown.length || prop.label === 'winner' && shown.length > 1) return null;
  const r = mine[0], said = shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0], label = prop.label, name = thing.label.replace(/^(?=(?:19|20)\d{2} )/, 'the ');
  const text = label === 'date of birth' ? `${name} was born on ${said}.`.replace(/on (\d{4}\.)/, 'in $1') : label === 'date of death' ? `${name} died on ${said}.` : label === 'place of birth' ? `${name} was born in ${said}.` : label === 'inception' ? `${name} was founded or created ${/^\d{1,2} /.test(said) ? 'on' : 'in'} ${said}.` : label === 'publication date' ? `${name} was released on ${said}.`.replace(/on (\d{4}\.)/, 'in $1') : label === 'founded by' ? `${name} was founded by ${said}.` : label === 'population' ? `${name} has a population of ${said} people${r.at ? ` (${r.at.slice(0, 4)})` : ''}.` : / by$/.test(label) ? `${name} is ${label} ${said}${r.at ?? r.start ? ` (since ${(r.at ?? r.start).slice(0, 4)})` : ''}.` : `The ${label} of ${name} is ${said}${r.start && shown.length === 1 && !past ? ` (since ${r.start.slice(0, 4)})` : r.at ? ` (${r.at.slice(0, 4)})` : ''}.`;
  return { text, shown, rel: label, title: name, about: thing.description ?? '', url: `https://www.wikidata.org/wiki/${id}`, from: 'Wikidata', links: +r.links };
}
