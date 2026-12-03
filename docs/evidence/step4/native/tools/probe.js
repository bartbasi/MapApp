// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// An expression for cdp.mjs (docs/evidence/step3/downloader/tools/cdp.mjs):
// the page's size, the visible part, the keyboard and safe area variables, the
// focused element, and where the named controls sit, in CSS pixels.
(() => {
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim() || '-';
  const vv = window.visualViewport;
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
  };
  const a = document.activeElement;
  const q = (s) => box(document.querySelector(s));
  const rows = [...document.querySelectorAll('.search .rows .row')].map(box);
  return {
    inner: [innerWidth, innerHeight],
    visual: vv ? { h: Math.round(vv.height), top: Math.round(vv.offsetTop) } : null,
    keyboard: v('--keyboard'),
    safe: [v('--safe-area-inset-top'), v('--safe-area-inset-right'), v('--safe-area-inset-bottom'), v('--safe-area-inset-left')],
    focused: a ? `${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).split(' ')[0] : ''}` : null,
    focusedBox: box(a && a !== document.body ? a : null),
    panel: q('aside.panel'),
    searchInput: q('.search input'),
    find: q('.search button.go'),
    rowsVisible: rows.filter((r) => r && r.bottom <= innerHeight).length,
    rows: rows.length,
    textarea: q('textarea'),
  };
})()
