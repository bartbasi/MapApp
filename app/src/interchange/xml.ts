// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A small XML reader and writer, enough for GPX files. Written here so the
// same code runs in the app and in the tests, and so a file from anywhere is
// read safely: a document type declaration is skipped and no entity it
// defines is ever expanded, depth is limited, and nothing is fetched.
//
// The reader gives a tree of elements. Each has its local name, the
// namespace its prefix stands for, its attributes, its child elements and
// its own text (the text directly inside it, joined). Comments and
// processing instructions are dropped.

export interface XmlElement {
  /** The name without its prefix. */
  name: string;
  /** The namespace the element is in; "" when none is declared. */
  ns: string;
  /** Attributes by name as written, prefix included; namespace declarations are left out. */
  attrs: Map<string, string>;
  children: XmlElement[];
  /** The text directly inside the element, entities decoded. */
  text: string;
}

export type XmlParse = { ok: true; root: XmlElement } | { ok: false; error: string };

const MAX_DEPTH = 64;

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

/** True for a code point XML 1.0 allows in a document. */
function xmlChar(c: number): boolean {
  return c === 0x9 || c === 0xa || c === 0xd || (c >= 0x20 && c <= 0xd7ff) || (c >= 0xe000 && c <= 0xfffd) || (c >= 0x10000 && c <= 0x10ffff);
}

/** Decodes the five named entities and numeric references. Anything else that starts with "&" stays as written. */
function decode(s: string): string {
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z]{2,4});/g, (whole, body: string) => {
    if (body[0] === '#') {
      const c = body[1] === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return xmlChar(c) ? String.fromCodePoint(c) : '�';
    }
    return NAMED[body] ?? whole;
  });
}

const isSpace = (ch: string) => ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r';

/** Reads a document. */
export function parseXml(input: string): XmlParse {
  const s = (input.charCodeAt(0) === 0xfeff ? input.slice(1) : input).replace(/\r\n?/g, '\n');
  const n = s.length;
  let i = 0;
  let root: XmlElement | null = null;
  /** The open elements, innermost last, each with its raw name and the prefixes in force inside it. */
  const open: Array<{ el: XmlElement; raw: string; scope: Map<string, string> }> = [];
  const fail = (why: string): XmlParse => ({ ok: false, error: `${why} (at character ${i})` });

  while (i < n) {
    const lt = s.indexOf('<', i);
    const textEnd = lt < 0 ? n : lt;
    if (textEnd > i) {
      const text = s.slice(i, textEnd);
      const top = open[open.length - 1];
      if (top) top.el.text += decode(text);
      else if (text.trim() !== '') return fail('text outside the document element');
      i = textEnd;
    }
    if (lt < 0) break;

    if (s.startsWith('<!--', i)) {
      const end = s.indexOf('-->', i + 4);
      if (end < 0) return fail('a comment is not closed');
      i = end + 3;
      continue;
    }
    if (s.startsWith('<![CDATA[', i)) {
      const end = s.indexOf(']]>', i + 9);
      if (end < 0) return fail('a CDATA section is not closed');
      const top = open[open.length - 1];
      if (!top) return fail('text outside the document element');
      top.el.text += s.slice(i + 9, end);
      i = end + 3;
      continue;
    }
    if (s.startsWith('<?', i)) {
      const end = s.indexOf('?>', i + 2);
      if (end < 0) return fail('a processing instruction is not closed');
      i = end + 2;
      continue;
    }
    if (s.startsWith('<!', i)) {
      // A document type declaration: skipped whole, with any internal subset in square brackets.
      let depth = 0;
      let j = i + 2;
      for (; j < n; j++) {
        const ch = s[j];
        if (ch === '[') depth++;
        else if (ch === ']') depth--;
        else if (ch === '>' && depth <= 0) break;
      }
      if (j >= n) return fail('a declaration is not closed');
      i = j + 1;
      continue;
    }
    if (s[i + 1] === '/') {
      const end = s.indexOf('>', i + 2);
      if (end < 0) return fail('an end tag is not closed');
      const raw = s.slice(i + 2, end).trim();
      const top = open.pop();
      if (!top) return fail(`an end tag </${raw}> with nothing open`);
      if (top.raw !== raw) return fail(`</${raw}> closes <${top.raw}>`);
      i = end + 1;
      continue;
    }

    // A start tag.
    let j = i + 1;
    while (j < n && !isSpace(s[j] as string) && s[j] !== '>' && s[j] !== '/') j++;
    const raw = s.slice(i + 1, j);
    if (!/^[A-Za-z_][\w.\-]*(:[A-Za-z_][\w.\-]*)?$/.test(raw)) return fail(`not an element name: ${JSON.stringify(raw.slice(0, 40))}`);
    const written = new Map<string, string>();
    let selfClosing = false;
    for (;;) {
      while (j < n && isSpace(s[j] as string)) j++;
      if (j >= n) return fail(`the tag <${raw}> is not closed`);
      if (s[j] === '>') {
        j++;
        break;
      }
      if (s[j] === '/' && s[j + 1] === '>') {
        selfClosing = true;
        j += 2;
        break;
      }
      let k = j;
      while (k < n && !isSpace(s[k] as string) && s[k] !== '=' && s[k] !== '>' && s[k] !== '/') k++;
      const attr = s.slice(j, k);
      while (k < n && isSpace(s[k] as string)) k++;
      if (attr === '' || s[k] !== '=') return fail(`an attribute of <${raw}> has no value`);
      k++;
      while (k < n && isSpace(s[k] as string)) k++;
      const quote = s[k];
      if (quote !== '"' && quote !== "'") return fail(`the value of ${attr} in <${raw}> is not in quotes`);
      const close = s.indexOf(quote, k + 1);
      if (close < 0) return fail(`the value of ${attr} in <${raw}> is not closed`);
      if (written.has(attr)) return fail(`<${raw}> has ${attr} twice`);
      // In an attribute a line break or a tab counts as a space.
      written.set(attr, decode(s.slice(k + 1, close).replace(/[\n\t]/g, ' ')));
      j = close + 1;
    }

    const parent = open[open.length - 1];
    // The prefixes in force: the parent's, copied only when this element declares one.
    let scope = parent?.scope ?? new Map<string, string>();
    let own = false;
    const attrs = new Map<string, string>();
    for (const [name, value] of written) {
      if (name === 'xmlns' || name.startsWith('xmlns:')) {
        if (!own) {
          scope = new Map(scope);
          own = true;
        }
        scope.set(name === 'xmlns' ? '' : name.slice(6), value);
      } else attrs.set(name, value);
    }
    const colon = raw.indexOf(':');
    const prefix = colon < 0 ? '' : raw.slice(0, colon);
    const el: XmlElement = { name: colon < 0 ? raw : raw.slice(colon + 1), ns: scope.get(prefix) ?? '', attrs, children: [], text: '' };
    if (parent) parent.el.children.push(el);
    else if (root) return fail('more than one document element');
    else root = el;
    if (!selfClosing) {
      if (open.length >= MAX_DEPTH) return fail('elements are nested too deeply');
      open.push({ el, raw, scope });
    }
    i = j;
  }

  if (open.length > 0) return fail(`<${(open[open.length - 1] as { raw: string }).raw}> is not closed`);
  if (!root) return fail('no document element');
  return { ok: true, root };
}

/** The first child element with a local name, whatever its namespace. */
export function child(el: XmlElement, name: string): XmlElement | undefined {
  return el.children.find((c) => c.name === name);
}

/** Every child element with a local name, whatever its namespace. */
export function childrenNamed(el: XmlElement, name: string): XmlElement[] {
  return el.children.filter((c) => c.name === name);
}

/** Text for an element's content or an attribute's value: the markup characters escaped, and any character XML cannot hold replaced. */
export function escapeXml(text: string, attribute = false): string {
  let out = '';
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    if (ch === '&') out += '&amp;';
    else if (ch === '<') out += '&lt;';
    else if (ch === '>') out += '&gt;';
    else if (attribute && ch === '"') out += '&quot;';
    else if (attribute && (c === 0xa || c === 0x9)) out += `&#${c};`;
    else if (c === 0xd) out += '&#13;';
    else out += xmlChar(c) ? ch : '�';
  }
  return out;
}
