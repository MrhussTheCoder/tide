// Questions whose answer changes by the hour or lives in a dictionary: time, weather, exchange rates, headlines, word meanings.
// Each comes from a public service that needs no key. Only the place, word or currency is sent.
import { getJson } from './web.mjs';

const step = (title, detail = '') => ({ title, detail });
const clean = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const tidy = (s) => s.replace(/[?!.,]+$/g, '').replace(/\b(?:right now|now|today|tonight|tomorrow|currently|at the moment|this (?:week|weekend|morning|afternoon|evening)|please|like|going to be|be)\b/gi, ' ').replace(/^\s*the\s+/i, '').replace(/\s+/g, ' ').trim();
const OFF_EARTH = /^(?:mars|venus|mercury|jupiter|saturn|uranus|neptune|pluto|(?:the )?(?:moon|sun|space|universe|world|earth|past|future|ice age|desert|desserts?|summer|winter|spring|autumn|fall|general|january|february|march|april|may|june|july|august|september|october|november|december)|titan|europa)$/i;

const SKY = { 0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'light showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'heavy snow showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail' };
const MONEY = { usd: /^(?:us |american |u\.s\. )?dollars?$|^usd$|^bucks?$|^\$$/i, eur: /^euros?$|^eur$|^€$/i, gbp: /^(?:british )?pounds?(?: sterling)?$|^gbp$|^£$|^quid$/i, jpy: /^(?:japanese )?yen$|^jpy$|^¥$/i, inr: /^(?:indian )?rupees?$|^inr$|^₹$/i, cad: /^canadian dollars?$|^cad$/i, aud: /^australian dollars?$|^aud$/i, chf: /^swiss francs?$|^chf$/i, cny: /^(?:chinese )?yuan$|^cny$|^rmb$/i, mxn: /^mexican pesos?$|^mxn$/i, brl: /^(?:brazilian )?rea(?:l|is)$|^brl$/i, krw: /^(?:south korean |korean )?won$|^krw$/i, sek: /^swedish kronor?$|^sek$/i, nok: /^norwegian kron(?:e|er)$|^nok$/i, dkk: /^danish kron(?:e|er)$|^dkk$/i, pln: /^(?:polish )?z[lł]oty$|^pln$/i, try: /^turkish liras?$|^try$/i, nzd: /^new zealand dollars?$|^nzd$/i, sgd: /^singapore dollars?$|^sgd$/i, hkd: /^hong kong dollars?$|^hkd$/i, zar: /^(?:south african )?rands?$|^zar$/i, thb: /^(?:thai )?baht$|^thb$/i, php: /^philippine pesos?$|^php$/i, idr: /^(?:indonesian )?rupiahs?$|^idr$/i, czk: /^czech koruna$|^czk$/i, huf: /^(?:hungarian )?forints?$|^huf$/i, ils: /^(?:israeli )?shekels?$|^ils$/i };
const moneyOf = (s) => Object.keys(MONEY).find((k) => MONEY[k].test(s.trim())) ?? null;

/** What kind of live question is this, if any? */
export function liveKind(message, lastAnswer = '') {
  const q = message.trim().replace(/[’]/g, "'").replace(/^(?:(?:hey|hi|hello|ok|okay|so|please|tide|um)[, ]+)+/i, '').replace(/^(?:(?:can|could|would) you )?(?:please )?(?:tell me|check|do you know|show me|give me)\s+(?!about)/i, ''), low = q.toLowerCase(), few = q.split(/\s+/).length;
  if (few > 16 || /```/.test(q)) return null;
  if (/^Which (?:city|town)/.test(lastAnswer) && few <= 5) return { kind: 'weather', place: tidy(q.replace(/^(?:in|for|i(?:'m| am| live) in|it's)\s+/i, '')) };
  let m;
  // The clock and the calendar
  if (/^what(?:'s| is)? (?:the )?(?:current |local )?time(?: is it)?(?: right now| now)?\W*$|^(?:the )?(?:current )?time(?: now)?\W*$/i.test(q)) return { kind: 'time', place: null };
  if (/^(?:what(?:'s| is) (?:the |today's )?(?:date|day)(?: today| is it)?|what (?:day|date|year|month) is (?:it|today)(?: today| now)?|what(?:'s| is) today(?:'s date)?|today's date)\W*$/i.test(q)) return { kind: 'date' };
  if ((m = /\btime\b(?: is it)?(?: right now| now)? (?:in|at) (.+)$/i.exec(q)) && /^(?:what|the |current|local|time)/i.test(q) && !/\b(?:first|last|long|space|zone|did|was|were|does|difference|best|good)\b/i.test(low)) { const place = tidy(m[1]); if (place && !OFF_EARTH.test(place)) return { kind: 'time', place }; }
  // Weather now and in the next days, never climate or how weather works
  if (!/^(?:why|how do(?:es)?|who|when|explain|define|what (?:causes?|are|is) (?:a|an|the (?:difference|meaning|hottest|coldest|highest|lowest|average|record))?\b(?! ?(?:the )?(?:current |local )?(?:weather|temperature|forecast)))/i.test(q) && !/\b(?:average|record|usually|climate|normally|hottest|coldest|ever|history|was|were|did|boil\w*|melt\w*|freez\w*|body|oven|app|page|widget|website|code|function|game|story|poem|song)\b/i.test(low)
    && (/\b(?:weather|forecast)\b/i.test(low) || /\b(?:will it|is it (?:going to )?|gonna) ?(?:be )?(?:rain|snow|storm|sunny|cloudy|windy|cold|hot|warm|raining|snowing)\w*\b/i.test(low) || /\bhow (?:hot|cold|warm|windy) is it\b/i.test(low) || /^(?:what(?:'s| is) the )?(?:current )?temperature (?:in|outside|today)\b/i.test(low) || /\bdo i need (?:an? )?(?:umbrella|coat|jacket)\b/i.test(low))) {
    if (/^what(?:'s| is) weather\W*$/i.test(low)) return null;
    m = /\b(?:in|at|on|for|around|near) (?!the (?:next|coming)|today|tomorrow|this|a |an )(.+)$/i.exec(q.replace(/[?!.]+$/, '')) ?? /^([\p{L} .'-]+?) (?:weather|forecast)\b/iu.exec(q);
    const place = m ? tidy(m[1]).replace(/\s+(?:for|on|in)$/i, '') : '', day = /\btomorrow\b/i.test(low) ? 1 : /\b(?:week|weekend|next (?:few )?days|forecast)\b/i.test(low) ? 'days' : 0;
    if (OFF_EARTH.test(place)) return null;
    return { kind: 'weather', place: /^(?:what(?:'s| is)?|how(?:'s| is)?|the|is|my|local|current)*$/i.test(place.replace(/\s/g, '')) ? null : place.replace(/^(?:what(?:'s| is)|how(?:'s| is))\s+(?:the\s+)?/i, ''), day };
  }
  // Exchange rates: both sides have to be money, so "pounds to kilos" is left alone
  if ((m = /(?:^|\b)([\d.,]+)?\s*([$€£¥₹]|[a-z.]+(?: [a-z]+)?)\s*([\d.,]+)?\s+(?:in|to|into|is(?: that)? in|worth in)\s+([$€£¥₹]|[a-z]+(?: [a-z]+)?)\W*$/i.exec(low.replace(/^(?:how (?:much|many) (?:is|are)|convert|what(?:'s| is)|exchange rate (?:of|for|from)?|exchange)\s+/, '').replace(/^(?:the )?(?:exchange rate|value) (?:of|for|from)\s+/, '').replace(/^an? /, '1 ')))) { const a = moneyOf(m[2]), b = moneyOf(m[4]); if (a && b && a !== b) return { kind: 'money', amount: Number((m[1] ?? m[3] ?? '1').replace(/,/g, '')) || 1, from: a.toUpperCase(), to: b.toUpperCase() }; }
  // Headlines, when no subject is named
  if (/^(?:(?:what(?:'s| is| are| happened| was)?(?: (?:happening|going on|new))?(?: in)?|any|read|today's|latest|top|current|recent|breaking|world)\s+)*(?:the |me )?(?:latest |top |today's |current |recent |breaking |big |world |biggest )*(?:news|headlines|news stories|current events)(?: (?:today|now|right now|this (?:morning|week)|around the world|in the world|of the day|stories))*\W*$|^what(?:'s| is| has been) (?:happening|going on) (?:in|around) the world(?: today| right now| now)?\W*$|^what happened (?:in the world )?today\W*$/i.test(q)) return { kind: 'news' };
  // Word meanings
  if ((m = /^what(?:'s| does| do| is)? (?:the )?(?:word |term |phrase |meaning of (?:the word |the term )?|definition of (?:the word )?)?["“']?([\p{L}' -]+?)["”']? (?:mean|means|meaning)\W*$/iu.exec(q) ?? /^what(?:'s| is) the (?:meaning|definition) of (?:the (?:word|term|phrase) )?["“']?([\p{L}' -]+?)["”']?\W*$/iu.exec(q) ?? /^(?:define|definition of|meaning of|definition for)\s+(?:the (?:word|term) )?["“']?([\p{L}' -]+?)["”']?\W*$/iu.exec(q)) && m[1].split(/\s+/).length <= 3 && !/^(?:life|this|that|it|you|he|she|they|we|(?:did|do) (?:you|he|she|they|we|that|it)|love|my .+|the .+|your .+|christmas)$/i.test(m[1])) return { kind: 'word', word: m[1].trim() };
  return null;
}

async function find(place, signal) {
  // "Paris, Texas" and "Springfield Illinois": the last part narrows it
  const [name, ...rest] = place.split(/\s*,\s*/), want = rest.join(' ').toLowerCase(), ask = async (n) => (await getJson(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: n, count: '10', language: 'en', format: 'json' })}`, signal)).results ?? [];
  let list = await ask(name), hint = want;
  if (!list.length && /\s/.test(name)) { const parts = name.split(' '); hint = parts.pop().toLowerCase(); list = await ask(parts.join(' ')); }
  const near = (r) => (hint && [r.country, r.admin1, r.country_code].some((x) => x?.toLowerCase() === hint || x?.toLowerCase().startsWith(hint)) ? 1 : 0);
  const best = list.sort((a, b) => near(b) - near(a) || (b.population ?? 0) - (a.population ?? 0))[0];
  return best ? { ...best, label: [best.name, best.admin1 !== best.name && ['United States', 'Canada', 'Australia'].includes(best.country) ? best.admin1 : null, best.country !== best.name ? best.country : null].filter(Boolean).join(', ') } : null;
}

const JOB = {
  async* time({ place }, { signal }) {
    if (!place) return { text: `It is **${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}** on this device's clock, ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.` };
    const at = await find(place, signal);
    if (!at) return null;
    yield step(`Found ${at.label}`, `Time zone: ${at.timezone}`);
    const now = new Date(), say = (o) => now.toLocaleString('en-US', { timeZone: at.timezone, ...o });
    return { text: `It is **${say({ hour: 'numeric', minute: '2-digit' })}** in ${at.label}, on ${say({ weekday: 'long', month: 'long', day: 'numeric' })}.`, sources: [{ title: 'Place and time zone · Open-Meteo', url: 'https://open-meteo.com/en/docs/geocoding-api' }] };
  },
  async* date() { const d = new Date(); return { text: `Today is **${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}**.` }; },
  async* weather({ place, day = 0 }, { signal }) {
    if (!place) return { text: 'Which city or town should I check?' };
    const at = await find(place, signal);
    if (!at) return { text: `I couldn't find a place called **${place}**. Try the nearest larger town.` };
    yield step(`Found ${at.label}`, `Latitude ${at.latitude.toFixed(2)}, longitude ${at.longitude.toFixed(2)}`);
    const w = await getJson(`https://api.open-meteo.com/v1/forecast?${new URLSearchParams({ latitude: at.latitude.toFixed(2), longitude: at.longitude.toFixed(2), current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'auto', forecast_days: '5' })}`, signal);
    yield step('Reading the forecast', `Measured at ${w.current.time.replace('T', ' ')} local time`);
    const c = (v) => `${Math.round(v)}°C (${Math.round(v * 9 / 5 + 32)}°F)`, sky = (n) => SKY[n] ?? 'mixed conditions', d = w.daily, line = (i, name) => `${name}: ${sky(d.weather_code[i])}, ${c(d.temperature_2m_min[i])} to ${c(d.temperature_2m_max[i])}, ${d.precipitation_probability_max[i] ?? 0}% chance of rain or snow`;
    const names = d.time.map((t, i) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(`${t}T12:00`).toLocaleDateString('en-US', { weekday: 'long' })));
    const now = `It is **${c(w.current.temperature_2m)}** with ${sky(w.current.weather_code)} in ${at.label}. It feels like ${c(w.current.apparent_temperature)}, with wind at ${Math.round(w.current.wind_speed_10m)} km/h.`;
    const text = day === 1 ? `Tomorrow in ${at.label}: **${sky(d.weather_code[1])}**, ${c(d.temperature_2m_min[1])} to ${c(d.temperature_2m_max[1])}, with a ${d.precipitation_probability_max[1] ?? 0}% chance of rain or snow.` : `${now}\n\n${names.slice(0, day === 'days' ? 5 : 2).map((n, i) => `- ${line(i, n)}`).join('\n')}`;
    return { text, sources: [{ title: 'Weather · Open-Meteo', url: 'https://open-meteo.com/' }] };
  },
  async* money({ amount, from, to }, { signal }) {
    const r = await getJson(`https://api.frankfurter.dev/v1/latest?${new URLSearchParams({ base: from, symbols: to })}`, signal), rate = r.rates?.[to];
    if (!rate) return null;
    yield step('Checked the exchange rate', `1 ${from} = ${rate} ${to}, ${r.date}`);
    const say = (v, c) => v.toLocaleString('en-US', { style: 'currency', currency: c, currencyDisplay: 'code' }).replace(/ /g, ' ');
    return { text: `**${say(amount, from)} = ${say(amount * rate, to)}**\n\nThat uses the European Central Bank's rate from ${new Date(`${r.date}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}: 1 ${from} is ${rate} ${to}. Banks and cards usually add a fee.`, sources: [{ title: 'Exchange rates · Frankfurter', url: 'https://frankfurter.dev/' }] };
  },
  async* news(_, { signal }) {
    for (const back of [0, 1]) {
      const d = new Date(Date.now() - back * 864e5), feed = await getJson(`https://en.wikipedia.org/api/rest_v1/feed/featured/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`, signal).catch(() => { signal?.throwIfAborted(); return {}; });
      const list = (feed.news ?? []).map((n) => clean(n.story)).filter((s) => s.length > 20);
      if (!list.length) continue;
      yield step(`Read ${list.length} headlines`, 'Chosen by the editors of Wikipedia');
      return { text: `These are the main world stories right now:\n\n${list.map((s) => `- ${s}`).join('\n')}\n\nAsk me about any of them for more.`, sources: [{ title: 'In the news · Wikipedia', url: 'https://en.wikipedia.org/wiki/Portal:Current_events' }] };
    }
    return null;
  },
  async* word({ word }, { signal }) {
    for (const w of [...new Set([word.toLowerCase(), word])]) {
      const d = await getJson(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(w.replace(/ /g, '_'))}`, signal).catch((err) => { signal?.throwIfAborted(); if (!/404/.test(err.message)) throw err; return {}; });
      const parts = (d.en ?? []).map((p) => ({ part: p.partOfSpeech.toLowerCase(), list: p.definitions.map((x) => ({ text: clean(x.definition), example: x.examples?.[0] ? clean(x.examples[0]) : '' })).filter((x) => x.text.length > 3 && !/^\(?(?:obsolete|archaic)\b/i.test(x.text)).slice(0, 3) })).filter((p) => p.list.length).slice(0, 3);
      if (!parts.length) continue;
      yield step(`Read the dictionary entry for "${w}"`, parts.map((p) => `${p.part}: ${p.list.length} meanings`).join('\n'));
      return { text: `**${w}**\n\n${parts.map((p) => `*${p.part}*\n${p.list.map((x, i) => `${i + 1}. ${x.text}${x.example && x.example.length < 160 ? ` For example: "${x.example}"` : ''}`).join('\n')}`).join('\n\n')}`, sources: [{ title: `${w} · Wiktionary`, url: `https://en.wiktionary.org/wiki/${encodeURIComponent(w.replace(/ /g, '_'))}` }] };
    }
    return null;
  },
};
const LABEL = { time: 'Checking the clock', date: 'Checking the calendar', weather: 'Checking the weather', money: 'Checking the exchange rate', news: 'Checking the headlines', word: 'Opening the dictionary' };

/** Answer a live question. Null means it is not one, or the service had nothing, and the normal search should go on. */
export async function* live(message, { lastAnswer = '', depth = 'auto', signal } = {}) {
  const what = liveKind(message, lastAnswer);
  if (!what) return null;
  const local = what.kind === 'date' || what.kind === 'time' && !what.place || what.kind === 'weather' && !what.place;
  if (depth === 'minimum' && !local) return what.kind === 'word' ? null : { text: 'That needs a quick look online, and **Minimum** search depth keeps me offline. Set it to **Auto** or **Medium** and ask again.' };
  yield step(LABEL[what.kind], what.place ?? what.word ?? '');
  try { return yield* JOB[what.kind](what, { signal }); }
  catch (err) {
    signal?.throwIfAborted();
    yield step('That service could not be reached', err.message);
    return what.kind === 'word' ? null : { text: `I couldn't reach the ${{ time: 'time zone', weather: 'weather', money: 'exchange rate', news: 'news' }[what.kind] ?? ''} service just now. Check the internet connection and ask again in a minute.` };
  }
}
