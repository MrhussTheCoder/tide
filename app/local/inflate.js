// Unpacks "deflate" data (RFC 1951) in one go. Browsers only offer a version that makes the caller wait.
const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LEN_MORE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], FAR_MORE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], TURN = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
/** A table that turns the next bits straight into a symbol: symbol * 16 + how many bits it used. */
function table(lengths) {
  let max = 0; for (const l of lengths) if (l > max) max = l;
  const count = new Uint16Array(17), next = new Uint16Array(17), t = new Uint16Array(1 << max); for (const l of lengths) count[l]++; count[0] = 0;
  for (let l = 1, code = 0; l <= max; l++) { code = (code + count[l - 1]) << 1; next[l] = code; }
  lengths.forEach((l, s) => { if (!l) return; let code = next[l]++, back = 0; for (let i = 0; i < l; i++) { back = back << 1 | code & 1; code >>= 1; } for (let i = back; i < t.length; i += 1 << l) t[i] = s << 4 | l; });
  return { t, mask: (1 << max) - 1 };
}
const fixed = () => [table([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]), table(Array(30).fill(5))];
export function inflateRaw(from) {
  let out = new Uint8Array(from.length * 4), at = 0, p = 0, hold = 0, have = 0, last = false;
  const need = (n) => { while (have < n) { hold |= (from[p++] ?? 0) << have; have += 8; } }, bits = (n) => { if (!n) return 0; need(n); const v = hold & (1 << n) - 1; hold >>>= n; have -= n; return v; };
  const symbol = ({ t, mask }) => { need(15); const e = t[hold & mask], n = e & 15; if (!n) throw new Error('This file is damaged'); hold >>>= n; have -= n; return e >> 4; };
  const room = (n) => { if (at + n <= out.length) return; const more = new Uint8Array(Math.max(out.length * 2, at + n)); more.set(out); out = more; };
  while (!last) {
    last = bits(1) === 1; const kind = bits(2);
    if (kind === 0) { hold = 0; p -= have >> 3; have = 0; const n = from[p] | from[p + 1] << 8; p += 4; room(n); out.set(from.subarray(p, p + n), at); at += n; p += n; continue; }
    let lit, far;
    if (kind === 1) [lit, far] = fixed();
    else {
      const a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4, small = Array(19).fill(0); for (let i = 0; i < c; i++) small[TURN[i]] = bits(3);
      const t = table(small), all = []; while (all.length < a + b) { const s = symbol(t); if (s < 16) all.push(s); else { const v = s === 16 ? all.at(-1) : 0, n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); for (let i = 0; i < n; i++) all.push(v); } }
      lit = table(all.slice(0, a)); far = table(all.slice(a));
    }
    for (;;) {
      const s = symbol(lit); if (s < 256) { if (at === out.length) room(1); out[at++] = s; continue; } if (s === 256) break;
      const n = LEN[s - 257] + bits(LEN_MORE[s - 257]), f = symbol(far), d = FAR[f] + bits(FAR_MORE[f]); room(n); for (let i = 0; i < n; i++, at++) out[at] = out[at - d];
    }
  }
  return out.subarray(0, at);
}
