// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Turns typed description text into tokens (numbers, words, marks), each
// with its place in the original text, so any problem can be shown where
// it is. Before that, phrases that hold numbers or direction letters but
// are not part of a call are blanked out: "Section 12", "Township 19
// North", "Lot 5", "Book 3 page 12", "NE 1/4", a 5/8 inch pin, a road named
// 1500 N. Blanking replaces characters with spaces, so every offset still
// points into the text as typed.

export type Token =
  | { t: 'num'; v: number; s: number; e: number }
  | { t: 'word'; w: string; s: number; e: number }
  | { t: 'sym'; c: string; s: number; e: number };

/**
 * One character as the reader sees it: lower case, and the many forms of
 * degree, minute and second marks made one. A superscript o or zero is a
 * degree sign wherever it is.
 */
function normalizeChar(ch: string): string {
  switch (ch) {
    case '°':
    case 'º':
    case '˚':
    case 'ᵒ':
    case '⁰':
      return '°';
    case '′':
    case '’':
    case '‘':
    case '`':
    case '´':
      return "'";
    case '″':
    case '”':
    case '“':
      return '"';
    case '–':
    case '—':
    case '‐':
    case '−':
      return '-';
    case 'Δ':
    case '∆':
    case 'δ':
      return 'Δ';
  }
  const lower = ch.toLowerCase();
  return lower.length === 1 ? lower : ch;
}

/** The text in lower case with marks made one, the same length as the text. */
export function normalizeText(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) out += normalizeChar(text[i]!);
  return out;
}

const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec';

/** Phrases blanked out before calls are read: they hold numbers or direction letters that are not part of a call. */
const MASKS: RegExp[] = [
  // Township 19 North, T19N, Twp. 19 N.
  /\b(?:township|twp\.?|t\.?)\s*\d+\s*(?:north|south|n|s)\b\.?/g,
  // Range 8 East, R8E, Rge. 8 E.
  /\b(?:range|rge\.?|rng\.?|r\.?)\s*\d+\s*(?:east|west|e|w)\b\.?/g,
  // Section 12, Sec. 12, Lot 5, Block 3, Book 12 page 34, Document 2005R12345.
  /\b(?:section|sections|sec\.|lots?|outlots?|block|blk\.?|units?|tracts?|book|page|pages|pg\.?|document|doc\.?|instrument|inst\.?|no\.|number|parcel|plat|exhibit)\s*#?\s*[a-z]?\d[\w-]*/g,
  // A road with a number: County Road 1500 N, Route 10, US 45, I-74, Highway 47.
  /\b(?:road|street|avenue|route|rte\.?|highway|hwy\.?|interstate|county road|township road|cr|us|il)\s*(?:#|no\.?)?\s*-?\s*\d+\s*(?:[nsew]\b)?/g,
  /\bi-\s*\d+/g,
  // Aliquot parts: NE 1/4, N 1/2, NW/4, SE ¼, North Half, Southeast Quarter.
  /\b(?:northeast|northwest|southeast|southwest|north|south|east|west|ne|nw|se|sw|n|s|e|w)\.?\s*(?:1\/2|1\/4|½|¼|\/2|\/4|half|quarter)(?![a-z0-9])/g,
  // Pins and rods by size: 5/8 inch iron pin, 3/4" pipe, #5 rebar, 1 inch iron rod.
  /\b\d+(?:\s*\/\s*\d+|\.\d+)?\s*(?:"|''|inch|in\.?)\s*(?:diameter\s+|dia\.?\s+|o\.?d\.?\s+)?(?:iron|steel|rebar|pipe|rod|pin|bar|monument)\b/g,
  /(?:#|no\.\s*)\d+\s*(?:rebar|bar|reinforcing)/g,
  // Ordinals: 3rd Principal Meridian, 2nd Street. (A space separates "3 rd", which is rods.)
  /\b\d+(?:st|nd|rd|th)\b/g,
  // Dates: May 5, 1952 and 5/5/1952.
  new RegExp(`\\b(?:${MONTHS})\\.?\\s+\\d{1,2},?\\s+\\d{4}`, 'g'),
  /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,
];

/**
 * After a mask's match: a decimal part or a unit of length means the number
 * is a distance, not a name ("along said lot 150.5 feet"), so it is kept.
 */
const DISTANCE_AFTER = /^(?:\.\d|\s*(?:'|feet\b|foot\b|ft\b|chains?\b|chs?\b|rods?\b|rds?\b|links?\b|lks?\b))/;

/** The normalized text with every mask phrase blanked out. */
export function maskedText(text: string): string {
  // "S.E." and "N. W." are one word, as in "the S.E. corner".
  let out = normalizeText(text).replace(/\b([ns])\.\s?([ew])\.?(?![a-z0-9])/g, (m, a: string, b: string) => a + b + ' '.repeat(m.length - 2));
  for (const re of MASKS) {
    out = out.replace(re, (m: string, ...rest: unknown[]) => {
      // The masks have no capture groups, so the match's offset and the whole text come last.
      const at = rest[rest.length - 2] as number;
      const whole = rest[rest.length - 1] as string;
      return /\d$/.test(m) && DISTANCE_AFTER.test(whole.slice(at + m.length)) ? m : ' '.repeat(m.length);
    });
  }
  return out;
}

const FRACTION_CHARS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };

/**
 * The tokens of masked text between two offsets. A number written with a
 * fraction ("150 1/2", "150½") is one number. Letters and digits written
 * together ("N89E") are split.
 */
export function tokenize(masked: string, from = 0, to = masked.length): Token[] {
  const out: Token[] = [];
  const re = /(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)|([a-z]+)|(\s+)|(.)/gy;
  re.lastIndex = from;
  while (re.lastIndex < to) {
    const at = re.lastIndex;
    const m = re.exec(masked);
    if (!m) break;
    let end = Math.min(at + m[0].length, to);
    if (m[1] !== undefined) {
      let v = Number(m[1].replace(/,/g, ''));
      // A fraction after the number, written "150 1/2" or "150½".
      const frac = /^(?:\s+(\d+)\/(\d+)|([½¼¾⅛⅜⅝⅞]))/.exec(masked.slice(end, to));
      if (frac) {
        const f = frac[3] ? FRACTION_CHARS[frac[3]]! : Number(frac[1]) / Number(frac[2]);
        if (Number.isFinite(f) && f > 0 && f < 1) {
          v += f;
          end += frac[0].length;
          re.lastIndex = end;
        }
      }
      out.push({ t: 'num', v, s: at, e: end });
    } else if (m[2] !== undefined) {
      out.push({ t: 'word', w: m[2], s: at, e: end });
    } else if (m[4] !== undefined) {
      const c = m[4];
      if (FRACTION_CHARS[c] !== undefined) out.push({ t: 'num', v: FRACTION_CHARS[c]!, s: at, e: end });
      else if (c === 'Δ') out.push({ t: 'word', w: 'delta', s: at, e: end });
      else out.push({ t: 'sym', c, s: at, e: end });
    }
  }
  // Two minute marks written together are a second mark.
  const merged: Token[] = [];
  for (const tok of out) {
    const last = merged[merged.length - 1];
    if (tok.t === 'sym' && tok.c === "'" && last?.t === 'sym' && last.c === "'" && last.e === tok.s) {
      merged[merged.length - 1] = { t: 'sym', c: '"', s: last.s, e: tok.e };
    } else merged.push(tok);
  }
  return merged;
}

export function isWord(tok: Token | undefined, ...words: string[]): boolean {
  return tok?.t === 'word' && words.includes(tok.w);
}

export function isSym(tok: Token | undefined, ...chars: string[]): boolean {
  return tok?.t === 'sym' && chars.includes(tok.c);
}
