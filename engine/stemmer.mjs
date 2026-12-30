// The Porter stemmer (M. F. Porter, 1980): "mountains" and "mountain" are one word to the index.
const V = '(?:[aeiou]|(?<![aeiou]|^)y)', C = '(?:[^aeiouy]|(?<=[aeiou]|^)y)', m0 = new RegExp(`^${C}*${V}+${C}+`), m1 = new RegExp(`^${C}*(?:${V}+${C}+)$`.replace('$', `${V}*$`)), m2 = new RegExp(`^${C}*(?:${V}+${C}+){2,}`), vowel = new RegExp(V), cvc = new RegExp(`${C}${V}[^aeiouwxy]$`), twice = /([^aeiouylsz])\1$/;
const TWO = { ational: 'ate', tional: 'tion', enci: 'ence', anci: 'ance', izer: 'ize', bli: 'ble', alli: 'al', entli: 'ent', eli: 'e', ousli: 'ous', ization: 'ize', ation: 'ate', ator: 'ate', alism: 'al', iveness: 'ive', fulness: 'ful', ousness: 'ous', aliti: 'al', iviti: 'ive', biliti: 'ble', logi: 'log' };
const THREE = { icate: 'ic', ative: '', alize: 'al', iciti: 'ic', ical: 'ic', ful: '', ness: '' };
const two = new RegExp(`^(.+?)(${Object.keys(TWO).sort((a, b) => b.length - a.length).join('|')})$`), three = new RegExp(`^(.+?)(${Object.keys(THREE).join('|')})$`), four = /^(.+?)(ement|ance|ence|able|ible|ment|ant|ent|ism|ate|iti|ous|ive|ize|al|er|ic|ou)$/;
const seen = new Map();
export function porter(word) {
  if (word.length < 3 || !/^[a-z]+$/.test(word)) return word;
  const had = seen.get(word); if (had) return had;
  let w = word, x;
  if (/(?:ss|i)es$/.test(w)) w = w.slice(0, -2); else if (/[^s]s$/.test(w)) w = w.slice(0, -1);
  if (w.endsWith('eed')) { if (m0.test(w.slice(0, -3))) w = w.slice(0, -1); }
  else if ((x = /^(.*)(?:ed|ing)$/.exec(w)) && vowel.test(x[1])) { w = x[1]; if (/(?:at|bl|iz)$/.test(w)) w += 'e'; else if (twice.test(w)) w = w.slice(0, -1); else if (m1.test(w) && cvc.test(w)) w += 'e'; }
  if (w.endsWith('y') && vowel.test(w.slice(0, -1))) w = `${w.slice(0, -1)}i`;
  if ((x = two.exec(w)) && m0.test(x[1])) w = x[1] + TWO[x[2]];
  if ((x = three.exec(w)) && m0.test(x[1])) w = x[1] + THREE[x[2]];
  if (x = four.exec(w)) { if (m2.test(x[1])) w = x[1]; } else if ((x = /^(.*[st])ion$/.exec(w)) && m2.test(x[1])) w = x[1];
  if (w.endsWith('e')) { const s = w.slice(0, -1); if (m2.test(s) || m1.test(s) && !cvc.test(s)) w = s; }
  if (/ll$/.test(w) && m2.test(w)) w = w.slice(0, -1);
  if (seen.size > 60000) seen.clear(); seen.set(word, w); return w;
}
