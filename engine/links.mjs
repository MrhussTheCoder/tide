// Finds web addresses the way people type them, with or without https://, and leaves file names and ordinary full stops alone.
import { keywords } from './encyclopedia.mjs';

const FILES = new Set('js mjs ts jsx tsx py css html htm json md txt csv xml yml yaml ini log exe zip rar png jpg jpeg gif svg webp mp3 mp4 wav pdf doc docx xls xlsx ppt pptx java cpp cs php rb sh bat sql vue swift kt lua dll iso apk'.split(' '));
const ENDINGS = new Set('com org net edu gov mil int info biz io ai app dev co xyz online site website tech store shop blog cloud me tv fm gg wiki news live world space page link club art games game design agency academy digital media studio pro name mobi museum travel jobs one today zone social software systems tools uk us ca au nz ie de fr es it pt nl be ch at se no dk fi is pl cz sk hu ro bg gr tr ru ua il ae sa eg qa kw jo lb ma ng ke gh za in pk bd lk np cn hk tw jp kr sg my th vn id ph br ar cl mx pe eu asia to ly sh so ac'.split(' '));
// Endings that are also everyday words, as in "I like it.is that ok"
const WORDS = new Set('is it in no at be so to my me us one today live name world space news page link art games game design media pro travel jobs store shop am as an do go he if or we'.split(' '));
const HINT = /\b(open|visit|read|go to|check|look at|look up|summari[sz]e|website|site|link|page|url|domain|web|from|at|on)\b/i;

/** Every address in a message, ready to open. `raw` is what the person typed. */
export function findLinks(message) {
  const found = [];
  for (const m of message.matchAll(/https?:\/\/[^\s<>"')\]]+|(?<![\w@./-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?::\d{2,5})?(?:\/[^\s<>"')\]]*)?/gi)) {
    const raw = m[0].replace(/[.,;:!?]+$/, ''), full = /^https?:/i.test(raw);
    if (!full) {
      if (message[m.index + m[0].length] === '@') continue;
      const host = raw.split(/[/:]/)[0].toLowerCase(), parts = host.split('.'), end = parts.at(-1), path = raw.length > host.length;
      if (!ENDINGS.has(end) || FILES.has(end) && !path || parts.every((p) => p.length === 1) || /^(e\.g|i\.e|a\.m|p\.m)/.test(host)) continue;
      // A capital after the dot is a new sentence with a missing space.
      const second = raw.split('.')[1] ?? '';
      if (/^\p{Lu}\p{Ll}/u.test(second) && !/^\p{Lu}/u.test(raw)) continue;
      const alone = message.trim().replace(/[?!.]+$/, '') === raw;
      if (WORDS.has(end) && !/^www\./.test(host) && !path && !alone && !HINT.test(message.replace(raw, ' '))) continue;
    }
    try { found.push({ raw, url: new URL(full ? raw : `https://${raw}`).href, guessed: !full }); } catch { /* not an address after all */ }
  }
  return found.filter((l, i, a) => a.findIndex((x) => x.url === l.url) === i);
}

const ABOUT = /^(summari[sz]e|summary|open|visit|read|check|look|site|website|page|web|link|url|domain|article|info|information|content|contents|says|say|see|go|find|search|google|internet|online|out|up|here|main|points?|overview|tldr)$/;
/** What is left to ask once the addresses are taken out. Empty when the person only wants the page itself. */
export function withoutLinks(message, links) {
  let rest = message;
  for (const l of links) rest = rest.replace(l.raw, ' ');
  rest = rest.replace(/\s+/g, ' ').trim();
  return keywords(rest).some((k) => !ABOUT.test(k)) ? rest : '';
}
