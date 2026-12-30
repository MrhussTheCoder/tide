// What kind of answer does the person want? Worked out before any searching, and shared by both models.
import { stem, words } from './encyclopedia.mjs';

const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, couple: 2, few: 4, several: 5 };
const N = `(\\d{1,2}|${Object.keys(NUMBER).join('|')})`;

// Superlatives. `label` is the fact box line that settles it; a null label means it is a matter of opinion.
const OPINION = 'best|greatest|goat|finest|coolest|funniest|prettiest|most beautiful|cutest|nicest|worst|scariest|smartest|most talented|most interesting|most exciting|most fun|favou?rite';
// "Highest paid" and "best-selling" are one idea, and they are counted, not judged.
const EARNED = '(?:\\w+est|most)[- ](?:paid|grossing|selling|earning|scoring|rated|ranked|viewed|streamed|visited|spoken|expensive|valuable)';
const FAME = 'most (?:famous|popular|important|influential|successful|well[- ]known|iconic|loved|watched|played|common|notable)|famous|popular|well[- ]known|important|notable|iconic|great|good|nice|top';
const MEASURE = { Height: 'tallest|highest', Length: 'longest', Depth: 'deepest', Population: 'most populous|most populated|most people|biggest population|largest population|highest population', 'Area in square km': 'biggest|largest', '': '\\w{3,}(?:iest|est)|most \\w+|least \\w+' };
const NOT_EST = /^(west|rest|test|nest|guest|quest|request|forest|interest|harvest|honest|contest|protest|chest|invest|suggest|digest|latest|earnest|everest|budapest|conquest|modest|arrest|priest|bucharest|midwest|northwest|southwest|pest|vest|best|zest|crest)$/;

const MAKE = /\b(make|put together|set up|build|create|code|program|design|develop|generate|write|give me|show me|want|need)\b/i;
const MAKE_STRONG = /^\W*(?:(?:hey|hi|ok|okay|so|now|please|can you|could you|would you|will you|i want you to|i need you to|help me|let'?s|tide)[, ]+)*(make|build|create|code|program|design|develop|generate|put together|whip up|set up)\b/i;
export const CODE_SIGN = /\b(apps?|application|games?|web ?sites?|web ?pages?|sites?|landing page|home ?page|code|coding|script|function|program(?!me)|algorithm|html|css|javascript|js|python|typescript|sql|regex|json|api|react|node|dom|canvas|widget|dashboard|calculator|converter|tracker|generator|simulator|clone|button|navbar|nav bar|dropdown|modal|slider|carousel|form|login|sign ?up|animation|array|string|for loop|while loop|loops?|variable|recursion|recursive|class|method|compile|debug|syntax|dictionary comprehension|list comprehension|tool|timer|stopwatch|quiz|ui|component)\b/i;
const FORMS = [['poem', /\b(poem|haiku|sonnet|limerick|verse|rhyme|ode)\b/i], ['song', /\b(song|lyrics|rap)\b/i], ['story', /\b(story|tale|fable|fairy ?tale|scene|dialogue|monologue|plot)\b/i],
  ['email', /\b(e-?mail|letter|message|text|note|invitation|reply|cover letter|complaint|apology)\b/i], ['speech', /\b(speech|toast|essay|paragraph|article|blog post|post|caption|review|bio|biography|slogan|tagline|headline|description|summary|advert|ad|sentences?)\b/i],
  ['names', /\b(names?|nicknames?|usernames?|titles?|ideas?)\b/i], ['plan', /\b(plan|schedule|routine|itinerary|recipe|menu|checklist|agenda|list)\b/i]];
const ROLE = /\b(pretend|act like|act as|role ?play|you are now|talk like|speak like|imagine you)\b/i;

const PLACE = { america: 'american', usa: 'american', 'united states': 'american', us: 'american', uk: 'british', britain: 'british', england: 'english', scotland: 'scottish', wales: 'welsh', ireland: 'irish', france: 'french', germany: 'german', italy: 'italian', spain: 'spanish', portugal: 'portuguese', netherlands: 'dutch', holland: 'dutch', belgium: 'belgian', switzerland: 'swiss', austria: 'austrian', sweden: 'swedish', norway: 'norwegian', denmark: 'danish', finland: 'finnish', iceland: 'icelandic', poland: 'polish', russia: 'russian', ukraine: 'ukrainian', greece: 'greek', turkey: 'turkish', egypt: 'egyptian', morocco: 'moroccan', nigeria: 'nigerian', kenya: 'kenyan', ghana: 'ghanaian', ethiopia: 'ethiopian', 'south africa': 'south african', india: 'indian', pakistan: 'pakistani', bangladesh: 'bangladeshi', 'sri lanka': 'sri lankan', nepal: 'nepali', china: 'chinese', japan: 'japanese', korea: 'korean', 'south korea': 'south korean', thailand: 'thai', vietnam: 'vietnamese', indonesia: 'indonesian', malaysia: 'malaysian', philippines: 'filipino', australia: 'australian', 'new zealand': 'new zealand', canada: 'canadian', mexico: 'mexican', brazil: 'brazilian', argentina: 'argentine', chile: 'chilean', colombia: 'colombian', peru: 'peruvian', cuba: 'cuban', jamaica: 'jamaican', iran: 'iranian', iraq: 'iraqi', israel: 'israeli', lebanon: 'lebanese', syria: 'syrian', jordan: 'jordanian', 'saudi arabia': 'saudi', hungary: 'hungarian', romania: 'romanian', bulgaria: 'bulgarian', serbia: 'serbian', croatia: 'croatian', czechia: 'czech' };
export const placeWord = (place) => PLACE[place.toLowerCase().replace(/^the /, '')] ?? null;

// Other words an article may use for the same kind of thing.
const KINDS = { footballer: ['footballer', 'football player', 'soccer player'], 'football player': ['footballer', 'football player', 'soccer player', 'quarterback'], 'soccer player': ['footballer', 'football player', 'soccer player'], player: ['player', 'footballer', 'cricketer'], movie: ['movie', 'film'], film: ['movie', 'film'], actress: ['actress'], actor: ['actor', 'actress'], singer: ['singer', 'singer-songwriter', 'vocalist'], volcano: ['volcano', 'stratovolcano', 'supervolcano', 'shield volcano'], musician: ['musician', 'singer', 'guitarist', 'composer', 'songwriter'], artist: ['artist', 'painter', 'sculptor'], rapper: ['rapper'], writer: ['writer', 'author', 'novelist', 'poet', 'playwright'], author: ['author', 'writer', 'novelist'], book: ['book', 'novel'], novel: ['novel', 'novella'], show: ['television series', 'tv series', 'sitcom', 'television show', 'tv show', 'television program'], series: ['television series', 'tv series', 'sitcom', 'series'], 'tv show': ['television series', 'tv series', 'sitcom', 'television show', 'tv show', 'television program'], game: ['game', 'video game'], 'video game': ['video game', 'platform game', 'action-adventure game'], band: ['band', 'rock group', 'musical group'], car: ['car', 'automobile', 'supercar', 'sports car'], dog: ['dog', 'dog breed', 'breed of dog'], scientist: ['scientist', 'physicist', 'chemist', 'biologist', 'mathematician', 'astronomer'], comedian: ['comedian', 'comic actor'], president: ['president'], leader: ['president', 'prime minister', 'king', 'queen', 'emperor', 'leader'], company: ['company', 'corporation', 'manufacturer'], brand: ['brand', 'company', 'manufacturer'], phone: ['smartphone', 'mobile phone'], dish: ['dish', 'food', 'soup', 'dessert'], food: ['dish', 'food', 'dessert', 'soup'], sport: ['sport', 'team sport', 'ball game'], university: ['university', 'college'], college: ['college', 'university'], school: ['school', 'college'], athlete: ['athlete', 'sprinter', 'swimmer', 'footballer', 'basketball player', 'tennis player', 'gymnast', 'boxer'], instrument: ['instrument', 'musical instrument'], language: ['language', 'programming language'], philosopher: ['philosopher'], explorer: ['explorer'], youtuber: ['youtuber', 'internet personality'], place: ['city', 'landmark', 'national park', 'tourist attraction'], monument: ['monument', 'landmark'], anime: ['anime', 'manga'], cartoon: ['animated television series', 'cartoon', 'animated series'], man: ['man', 'person', 'human'], woman: ['woman', 'person', 'human'], person: ['person', 'man', 'woman'], people: ['person', 'man', 'woman'] };

const singular = (w) => ({ men: 'man', women: 'woman', people: 'person', children: 'child', movies: 'movie', series: 'series', species: 'species', wolves: 'wolf', leaves: 'leaf', heroes: 'hero', dishes: 'dish', cities: 'city', actresses: 'actress' }[w] ?? (/ies$/.test(w) ? w.replace(/ies$/, 'y') : /(ss|us|is)$/.test(w) ? w : /(ch|sh|x|ss|[^aeiou]o)es$/.test(w) && w !== 'shoes' ? w.slice(0, -2) : w.replace(/s$/, '')));
const FILLER = /\b(in (?:the )?(?:right |correct )?order\b.*|of all[- ]time|of all|all[- ]time|ever(?: (?:been )?(?:made|built|written|sung|\w{2,}(?:ed|en|lt)))?|in the (?:whole |entire )?(?:world|history|universe)|in history|on (?:the )?(?:earth|planet)|right now|today|currently|these days|at the moment|nowadays|please|for me|that (?:i|you|we|people|everyone) (?:should|can|could|must|need|know|would)\b.*|to (?:watch|read|visit|live in|learn|buy|play|eat|listen to|try|see|travel to|know|use|have|get|drive|own|study|cook|make)\b.*?(?= in (?:the )?(?!(?:the|my|your|one|order|an?|general|summer|winter|spring|autumn|fall|\w+(?:ber|uary)|march|april|may|june|july|august)\b)[a-z]+(?: [a-z]+){0,2}$|$)|i (?:should|can|could|must)\b.*|you (?:know|can think of)\b.*|and why|with .*|who (?:are|is|was|were|have|has)\b.*)/gi;

/** "best female Indian actors from the 90s" becomes a head noun, the words that narrow it, and a gender. */
export function group(phrase) {
  let text = phrase.toLowerCase().replace(/^(?:different |main |some )?(?:types|kinds|sorts|examples) of /, '').replace(/\b(?:(?:from|of|in) )?(?:the )?(?:19|20)?\d0s\b/g, ' ').replace(FILLER, ' ').replace(/[^\p{L}\p{N}' -]/gu, ' ').replace(/\s+/g, ' ').trim(), place = null, female = null;
  const sort = /^((?:[\p{L}]+ )*?)(breeds?|species|genres?|styles?) of (?:the )?([\p{L} ]+)$/u.exec(text);
  if (sort) text = `${sort[1]}${sort[3].split(' ').map((w, i, a) => (i === a.length - 1 ? singular(w) : w)).join(' ')} ${sort[2]}`;
  const goal = /^(.+?) for (?:the |a |an |my )?([\p{L} ]+)$/u.exec(text);
  if (goal) text = `${goal[2]} ${goal[1]}`;
  const from = /^(.+?) (?:from|in|of|on) (?:the )?([\p{L} ]+)$/u.exec(text);
  if (from) { text = from[1]; place = from[2].trim(); }
  text = text.replace(/\b(female|women|woman|lady|girl)\b(?= \w)/g, () => { female = true; return ''; }).replace(/\b(male|men|man)\b(?= \w)/g, () => { female = false; return ''; });
  const list = words(text.replace(/-/g, ' ')).filter((w) => !/^(the|a|an|some|any|really|very|other|different|kinds?|types?|sorts?|examples?|names?|of|and|ones?|single|most|top|good|best|famous|popular|great|important|well|known|new|modern|current|real)$/.test(w) && !(w in NUMBER) && !/^\d{1,2}$/.test(w));
  if (!list.length || list.length > 5) return null;
  // "Ingredients of bread" asks about bread. It is not a kind of thing with members.
  if (place && !placeWord(place) && /^(ingredients?|parts?|causes?|effects?|benefits?|symptoms?|uses?|members?|colou?rs?|sides?|names?|capitals?|rules?|types?|stages?|steps?|layers?|states? of matter|advantages|disadvantages|differences?|meaning|properties|features)$/.test(list.at(-1))) return null;
  const two = list.slice(-2).map((w, i, a) => (i === a.length - 1 ? singular(w) : w)).join(' '), pair = list.length > 1 && KINDS[two];
  let head = pair ? two : singular(list.at(-1));
  if (head === 'actress') { head = 'actor'; female = true; }
  const kinds = head === 'actor' && female ? ['actress', 'actor'] : KINDS[head] ?? [head];
  const mods = list.slice(0, pair ? -2 : -1), adjective = place && placeWord(place);
  if (adjective) mods.push(adjective);
  return { head, kinds, mods, era: /\b(?:19|20)?\d0s\b/.exec(phrase)?.[0] ?? null, female, place: adjective ? null : place, adjective: adjective ?? null, land: adjective ? place.replace(/^the /, '') : null };
}

/** Read a request. `act` is code, write or ask; `kind` says what shape an answer should have. */
export function understand(message) {
  const text = message.trim().replace(/\s+/g, ' '), low = text.toLowerCase().replace(/[’]/g, "'").replace(/^((?:\W*(?:hey|hi|ok|so|tide)\W+)*)(what|who|where|how)s\b/, "$1$2's");
  let q = low.replace(/[?!. ]+$/, '').replace(/^(?:(?:hey|hi|hello|ok|okay|so|well|please|tide|um)[, ]+)+/, '').replace(/^(?:can|could|would|will) you (?:please )?(?=(?:tell|name|list|give|show|recommend|suggest|explain|write|make|create|build)\b)/, '').replace(/^(?:i (?:want|would like|'d like) to know|do you know|tell me|i wonder|any idea) (?=who|what|which|when|where|why|how)/, '');
  const turned = q.match(new RegExp(`^(?:which|what|who) (.+?) (?:is|are|was|were) (?:the )?(${OPINION}|${FAME}|\\w{3,}(?:iest|est))$`)); // "which phone is the best"
  if (turned && (turned[2] === 'best' || !NOT_EST.test(turned[2]))) q = `what is the ${turned[2]} ${turned[1]}`;
  q = q.replace(/^(?:make|create|write|build|generate|give) (?:me )?(?:a |the )?(?=(?:top \d+ )?list of\b)/, 'give me a ');
  const asks = /^(who|what|when|where|why|how|which|whose|is|are|was|were|do|does|did|can|could|should|will|would|has|have)\b|\?$/.test(q) || /\?\s*$/.test(low);
  const out = { act: 'ask', kind: 'fact', q, asks, count: null, trait: null, type: null, group: null };

  // Writing, before code: "write a story" is not a program.
  if (ROLE.test(low)) return { ...out, act: 'write', kind: 'role' };
  const verb = /^(?:help me )?(write|compose|draft|make up|come up with|make|create|generate|give me|suggest|think of|invent|plan|i need|i want|need|rewrite|say)\b/.exec(q)?.[1];
  if (verb && !(CODE_SIGN.test(low) && !/^(write|compose|draft)$/.test(verb)) && !/\b(python|javascript|js|html|css|code|function|script|program|app|website|web ?page|game)\b/.test(low.split(/\babout\b/)[0])) {
    const about = q.split(/\b(?:about|for|to|asking|saying|that)\b/)[0], form = FORMS.find(([, re]) => re.test(about))?.[0];
    const listy = /^(give me|suggest|i need|i want)$/.test(verb) && !['names', 'plan'].includes(form);
    if (form && !listy && !(form === 'names' && !/\b(for|ideas?)\b/.test(q)) && !(form === 'plan' && /\blist of\b/.test(q))) return { ...out, act: 'write', kind: form };
  }

  // "Best way to learn guitar" asks how. A way is not a kind of thing to rank.
  if (/^(?:what(?:'s| is| are) )?(?:the |some )?(?:(?:best|good|easiest|quickest|fastest|cheapest|safest|right|proper|healthiest) )+(?:ways?|methods?|approach|technique|time) (?:to|of|for)\b/.test(q)) return { ...out, kind: 'howto' };
  // Lists and rankings
  const superlative = `(?:${EARNED}|${OPINION}|${FAME}|${Object.values(MEASURE).join('|')})`;
  const lead = /^(?:who|what|which)(?:'s|'re| is| are| was| were)? |^(?:list|name|give me|tell me|show me|recommend|suggest|find me|i (?:want|need)|do you know|do you have) (?:me )?/;
  const body = q.replace(lead, '').replace(/^(?:a list of|list of|the names of|your|the|some of the|some|any|me|all(?: of)? the|all)\s+/, '').replace(/^(?:the|some)\s+/, '');
  const starts = new RegExp(`^(?:top |the |best )?(?:${N} )?(?:of the )?(?:the )?(?:(?:${N}|top|very|world's|world’s) )*(?:(${superlative}) )?(?:${N} )?(.+)$`).exec(body);
  const digits = new RegExp(`\\b(?:top|best|first|name|list|give me|some|me|the) ${N}\\b|^${N} `).exec(q) ?? new RegExp(`\\b${N} (?:${superlative}|examples?|kinds?|types?)\\b`).exec(q);
  const count = digits ? NUMBER[digits[1] ?? digits[2]] ?? (parseInt(digits[1] ?? digits[2]) || null) : null;
  let found = new RegExp(`\\b(${EARNED}|${OPINION}|${Object.entries(MEASURE).filter(([k]) => k).map(([, v]) => v).join('|')}|${FAME}|${MEASURE['']})\\b`).exec(body);
  if (found && /^(top|good|great|nice|famous|popular)$/.test(found[1])) { const better = new RegExp(`\\b(${OPINION}|${Object.values(MEASURE).join('|')})\\b`).exec(body.slice(found.index + found[1].length)); if (better && !NOT_EST.test(better[1])) found = better; }
  const trait = found && !NOT_EST.test(found[1]) || /^(best|top)\b/.test(found?.[1] ?? '') ? found[1] : null;
  const type = !trait ? null : new RegExp(`^(?:${OPINION})$`).test(trait) ? 'opinion' : new RegExp(`^(?:${FAME})$`).test(trait) ? 'fame' : 'measure';
  const listVerb = /^(?:different |main |some )?(?:types|kinds|sorts|examples|breeds|styles|genres|species) of\b/.test(q) || /^(list|name|give me|tell me|show me|recommend|suggest|find me|some|any|top|what are|who are|which are|i want|i need)\b/.test(q) || /^(top|best|most|famous|popular|good|greatest)\b/.test(q) || Boolean(count);
  const verbs = /\b(does|do|did|has|have|had|can|won|win|wrote|made|invented|because|when|if|cause[sd]?|happen(?:s|ed)?|work|works|mean|means)\b/;
  const plural = /s$|people|men|women|series|species|fish|sheep/.test(words((starts?.[3 + 1] ?? body).replace(FILLER, ' ').replace(/ (?:from|in|of|on|for|with|by) .*$/, '')).at(-1) ?? '');
  const why = /^(why|how|when|where|is|are|was|were|do|does|did|can|should|will)\b/.test(q);
  if (!why && (type || listVerb && plural)) {
    const rest = trait ? body.slice(body.indexOf(trait) + trait.length).trim() || body.replace(trait, '').trim() : starts?.at(-1) ?? body;
    const before = trait ? body.slice(0, body.indexOf(trait)).replace(new RegExp(`\\b(?:top|the|is|has|are|${N})\\b`, 'g'), ' ').trim() : '';
    const target = type === 'measure' && /people|popul/.test(trait) ? before || rest : `${before && before.split(' ').length < 4 && !/^(who|what|which)\b/.test(before) ? `${before} ` : ''}${rest}`;
    const g = verbs.test(target.replace(FILLER, ' ')) || /^(?:for|of|in|to|at|about|because)\b/.test(target.trim()) || /\b(?:for|of|in|to|at|about|with)$/.test(target.trim()) || !target.trim() ? null : group(target);
    if (g) {
      const label = type === 'measure' && g.mods.every((m) => m === g.adjective) ? Object.entries(MEASURE).find(([k, v]) => k && new RegExp(`^(?:${v})$`).test(trait))?.[0] ?? null : null;
      const size = label === 'Area in square km' && /^(city|town|village|capital|suburb|metropolis)$/.test(g.head) ? 'Population' : label; // a big city is one with many people
      const many = Boolean(count && count > 1 || plural && (listVerb || type !== 'measure'));
      return { ...out, kind: type === 'measure' && !many ? 'record' : trait ? 'rank' : 'list', trait, type, label: size, sorts: /\b(?:types|kinds|sorts) of\b/.test(q), count, many, group: g, order: /\bin order\b/.test(q) };
    }
    if (type) Object.assign(out, { trait, type, kind: 'record' });
  }
  if (/^(how (?:do|can|should|could|would) (?:i|you|we|one)\b|how to\b|(?:any |some )?(?:tips|advice|ideas|suggestions|help)\b|what (?:should|can|could) (?:i|we)\b|should i\b|is it (?:ok|okay|bad|good|safe|worth)|(?:best|good|easiest) way to|what(?:'s| is) (?:the|a) (?:best|good|easiest) (?:way|time|place))/.test(q)) return { ...out, kind: /^how/.test(q) || / way to/.test(q) ? 'howto' : 'advice' };
  if (/^(is|are|was|were|do|does|did|can|could|will|has|have)\b/.test(q)) out.kind = 'yesno';
  else if (/^(what happens|why|how come|what causes?)\b/.test(q)) out.kind = 'cause';
  else if (/^how (do|does|did|is|are|was|were)\b|^what (?:do|does) .+ do$|^what (?:is|are) .+ (?:for|used for)$/.test(q)) out.kind = 'process';
  return out;
}

/** Is this really a request for code? The trained guess needs a sign of code in the words themselves. */
export function asksCode(message, asked, guess, matched) {
  if (asked.act === 'write') return false;
  const low = message.toLowerCase(), question = /^\W*(who|what|when|where|why|which|whose|is|are|was|were|do|does|did|tell me about|explain|describe|history|how (?:does|did|is|are|was|were|many|much|long|old|do (?!i\b|you\b|we\b)))\b/i.test(low), hard = /```|\b(python|javascript|typescript|html|css|sql|regex|code|script|function|algorithm|react|django|flask)\b/i.test(message);
  if (question && !(hard && guess === 'code' && MAKE.test(low))) return hard && guess === 'code' && /```/.test(message);
  // "Write a function that returns the biggest number" is code, not a question about records.
  if (/^\W*(?:(?:please|can you|could you|now|ok|hey|tide)[, ]+)*(?:write|make|create|build|code|generate|implement|give me|show me|i need|i want)\b.{0,60}\b(?:function|script|program|class|regex|sql query|algorithm|snippet|one-liner|python|javascript|typescript|css|html)\b/i.test(low)) return true;
  // "Javascript function that finds the longest word": the language comes first and there is no verb.
  if (!question && /^\W*(?:an? )?(?:python|javascript|js|typescript|html|css|sql|react|bash|node)\s+(?:function|script|program|code|class|query|snippet|page|button|component|animation|loop)\b(?! (?:is|are|was|history|meaning|vs)\b)/.test(low)) return true;
  // Something to make that is used on screen.
  if (/^\W*(?:please |can you |could you )?(?:make|build|create|code|design|give me)\b/.test(low) && /\b(?:in|on|for) (?:the|my|a) (?:browser|screen|phone)\b|\b(?:interactive|playable|clickable|virtual)\b|\b(?:i|we|you|kids?|people|my \w+) can (?:play|use|click|tap|draw|type|drag|edit|press)\b/.test(low)) return true;
  if (asked.kind === 'rank' || asked.kind === 'list' || asked.kind === 'record') return MAKE_STRONG.test(low) && CODE_SIGN.test(low);
  if (matched && MAKE.test(low)) return true;
  if (MAKE_STRONG.test(low)) return CODE_SIGN.test(low) || guess === 'code';
  return CODE_SIGN.test(low) && (guess === 'code' || MAKE.test(low) && /\b(app|game|website|web ?page|page|site|script|program|code)\b/.test(low) && !/\b(play|watch|buy|recommend)\b/.test(low));
}

export { stem };

/** "Why was the wall built and when did it fall" asks two things. Each part gets its own answer, and "it" keeps its meaning. */
export function parts(message) {
  const text = message.trim().replace(/[?.!\s]+$/, ''), m = /^(.{8,}?),? (?:and|also|plus)(?: also)? ((?:who|what|when|where|why|how|which|is|are|was|were|does|do|did|can)\b .{5,})$/i.exec(text);
  if (!m || !/^\W*(?:(?:can you |please )?tell me )?(?:who|what|when|where|why|how|which|is|are|was|were|does|do|did|can)\b/i.test(m[1]) || /\b(?:difference|compare|between)\b/i.test(m[1]) || /\b(?:i|my|you|your|we)\b/i.test(text)) return null;
  // What the first part is about: the words between its opening verb and its last verb.
  const of = /^\W*(?:who|what|when|where|why|how(?: \w+)?|which)?\s*(?:is|are|was|were|does|do|did|can|has|have)?\s*((?:the |an? )?(?:[\p{L}\d'’-]+ ?){1,6})$/iu.exec(m[1])?.[1]?.trim().replace(/\s+(?:built|made|invented|founded|created|born|discovered|located|worth|called|named|start(?:ed)?|happen(?:ed)?|work|die|died|from|for)$/i, '') ?? null, who = of && /^(?:invented|discovered|founded|wrote|made|created|built|directed|painted|won)\s+(.+)$/i.exec(of)?.[1] || of;
  const second = /\b(?:it|they|he|she|them|him|its|their|his|her)\b/i.test(m[2]) ? who && m[2].replace(/\b(?:its|their|his|her)\b/i, `${who}'s`).replace(/\b(?:it|they|he|she|them|him)\b/i, who) : m[2];
  return second ? [m[1], second] : null;
}
