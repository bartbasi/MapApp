// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the page can tell about the phone's on-screen keyboard. A web page is
// not told when the keyboard opens. It sees one of two things: the page
// itself gets shorter (the web view is resized), or the page keeps its size
// and only the visible part of it gets shorter (the keyboard is drawn over
// it). Both are read here. In a desktop browser, making the window shorter
// stands in for the first.

/** How much of the bottom of the page the keyboard covers when it is drawn over the page, in CSS pixels. */
export function keyboardOverlap(pageHeight: number, visibleHeight: number, visibleTop: number): number {
  return Math.max(0, Math.round(pageHeight - visibleHeight - visibleTop));
}

/** A keyboard takes at least this share of the screen's height (most take about half). */
export const KEYBOARD_SHARE = 0.2;

export interface KeyboardFacts {
  /** The search box has the focus. */
  focused: boolean;
  /** The page's height now. */
  height: number;
  /** The tallest the page has been at this width (a fold or unfold changes the width and starts again). */
  tallest: number;
  /** keyboardOverlap() now. */
  overlap: number;
}

/** Whether the keyboard is likely up over the search box. */
export function keyboardLikelyUp(f: KeyboardFacts): boolean {
  if (!f.focused) return false;
  const full = Math.max(f.tallest, f.height);
  if (full <= 0) return false;
  return f.overlap >= KEYBOARD_SHARE * full || f.height <= (1 - KEYBOARD_SHARE) * full;
}

/** Remembers the tallest page height seen at each width. */
export class PageHeights {
  private width = -1;
  private tallestHere = 0;

  /** Takes the page's size now and gives the tallest height seen at this width. */
  see(width: number, height: number): number {
    if (Math.round(width) !== this.width) {
      this.width = Math.round(width);
      this.tallestHere = 0;
    }
    this.tallestHere = Math.max(this.tallestHere, height);
    return this.tallestHere;
  }
}
