// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the screens say about an address search, in plain words (D39: the
// app says "about here" and never marks a lot as the address). The search
// fills each result's line and note from here, so the screens show them as
// they are. No word here names how the data is stored or worked out.

/** How a result's spot was found. */
export type Placement = 'block' | 'street';

/** The sentence every house number result carries. */
export const EVEN_SPACING_NOTE =
  'This spot is placed by spacing the house numbers evenly along the block, so it can be off by a house or several. ' +
  'It is on the street, not on a building, and the app does not mark which lot has this address.';

/** The one-line name of a result: "About 102 N 1st St, 61820", or "N 1st St, 61820" for a street. */
export function resultLine(placement: Placement, houseText: string, streetName: string, zip: string): string {
  return placement === 'block' && houseText ? `About ${houseText} ${streetName}, ${zip}` : `${streetName}, ${zip}`;
}

/** "Numbers listed for this street run from 100 to 1999.", or empty when the span is not known. */
export function numberSpanText(lo: number | undefined, hi: number | undefined): string {
  if (lo === undefined || hi === undefined) return '';
  if (lo === hi) return `The only number listed for this street is ${lo}.`;
  return `Numbers listed for this street run from ${lo} to ${hi}.`;
}

export interface NoteFacts {
  placement: Placement;
  /** The house number as typed, or empty when none was typed. */
  houseText: string;
  /** The typed ZIP code when the street is not in it, else null. */
  notInZip: string | null;
  /** The ZIP code of this result. */
  zip: string;
  /** For a street: its lowest and highest listed numbers, when known. */
  lo?: number;
  hi?: number;
}

/** Why a result is approximate, in plain sentences. */
export function resultNote(f: NoteFacts): string {
  const parts: string[] = [];
  if (f.notInZip) parts.push(`This street is not in ZIP code ${f.notInZip}. This is a street with the same name in ZIP code ${f.zip}.`);
  if (f.placement === 'block') {
    parts.push(EVEN_SPACING_NOTE);
  } else if (f.houseText) {
    parts.push(`Number ${f.houseText} is not among the numbers listed for this street, so this shows the middle of the street, not the house.`);
    const span = numberSpanText(f.lo, f.hi);
    if (span) parts.push(span);
  } else {
    parts.push('This shows the middle of the street. Add a house number to go to a spot along it.');
  }
  return parts.join(' ');
}

/** The search's overall result, for the line above the list. */
export type SearchOutcome = 'no-data' | 'no-street' | 'found' | 'found-in-several-zips' | 'street-only' | 'number-not-listed';

export interface HeadlineFacts {
  outcome: SearchOutcome;
  notInZip: string | null;
  /** How many results there are in all, before the list was shortened. */
  total: number;
  /** How many the list shows. */
  shown: number;
  /** Typed words left out to find the street (a town name typed without a comma). */
  ignoredWords: readonly string[];
  /** How many different streets the results are on (East Main St and West Main St are two). */
  streets: number;
  /** A ZIP code was typed. */
  zipTyped: boolean;
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
/** A typed word as a name: "TOLONO" as Tolono, a state's two letters as IL. */
const titleCase = (w: string): string => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

/**
 * Typed words left out to find the street, usually a town's name, with what
 * the search goes by and what to do: "“Tolono” was not used. The search goes
 * by street and ZIP code, not by town. Add the ZIP code to look only there."
 */
export function notUsedText(words: readonly string[], zipTyped = false): string {
  if (words.length === 0) return '';
  const said = `“${words.map(titleCase).join(' ')}” was not used. The search goes by street and ZIP code, not by town.`;
  return zipTyped ? said : `${said} Add the ZIP code to look only there.`;
}

/** The line above the results. */
export function searchHeadline(f: HeadlineFacts): string {
  const parts: string[] = [];
  switch (f.outcome) {
    case 'no-data':
      return 'No address search data is on this phone yet. It comes with a county’s maps when that county’s download includes it.';
    case 'no-street':
      return 'No street by that name was found. Check the spelling, or type only the number and street.';
    case 'found':
      // "102 Main St" in one ZIP code can be on East Main and West Main: say so and ask, never "About here".
      if (f.notInZip) parts.push(`Not found in ZIP code ${f.notInZip}. Found elsewhere:`);
      else parts.push(f.streets > 1 ? `${f.streets} streets match this address. Which one do you mean?` : 'About here:');
      break;
    case 'found-in-several-zips':
      parts.push(
        f.notInZip
          ? `Not found in ZIP code ${f.notInZip}. Found in ${f.total} other places:`
          : `This address is in ${f.total} places. Pick one, or add the ZIP code:`,
      );
      break;
    case 'street-only':
      parts.push(f.notInZip ? `This street is not in ZIP code ${f.notInZip}. Found elsewhere:` : plural(f.total, 'Street found:', 'Streets found:'));
      break;
    case 'number-not-listed':
      parts.push(
        f.total === 0
          ? 'The street was found, but not this number, and the street cannot be shown here.'
          : f.streets > 1
            ? `That number is not listed for these ${f.streets} streets. Showing the streets instead. Which one do you mean?`
            : 'That number is not listed for this street. Showing the street instead:',
      );
      break;
  }
  if (f.ignoredWords.length > 0) parts.push(notUsedText(f.ignoredWords, f.zipTyped));
  if (f.shown < f.total) parts.push(`Showing the ${f.shown} nearest of ${f.total}.`);
  return parts.join(' ');
}

/** Progress while the address data is made ready, for the search box. */
export function preparingText(done: number, total: number): string {
  if (total <= 0) return 'Getting addresses ready...';
  return `Getting addresses ready: ${Math.min(100, Math.floor((100 * done) / total))}%`;
}

// The search screen's own words (ui/search/).

/** The screen's title, and the name of the button that opens it. */
export const SEARCH_TITLE = 'Go to an address';

/** Under the empty search box. */
export const SEARCH_HINT = 'Type a house number and a street. Add the ZIP code to look only there.';

/** When the address data could not be read. */
export const SEARCH_FAILED = 'The addresses on this phone could not be read. Try again.';

/** Under a result, when property lines are shown: the user picks the lot, the app does not. */
export const TAP_A_LOT_NOTE = 'Tap the lot you mean to see whose it is.';

/** The short name beside the mark on the map: "About 102 N 1st St", or "N 1st St, whole street". */
export function markLabel(placement: Placement, houseText: string, streetName: string): string {
  return placement === 'block' && houseText ? `About ${houseText} ${streetName}` : `${streetName}, whole street`;
}

/** The legend under a result: what each part of the mark on the map means. */
export const MARK_LEGEND = {
  block: 'The block this number is on',
  spot: 'About where the number falls',
  street: 'The area the street runs through',
  streetLine: 'Where the street runs',
  middle: 'The middle of the street',
} as const;

/** Over a list of results, which come nearest first. */
export const NEAREST_FIRST = 'Nearest to the middle of the map first.';

/** Beside each result in a list: "4.1 mi away" (from the middle of the map, as the list says). */
export function awayText(distance: string): string {
  return `${distance} away`;
}

/** "4.1 mi from the middle of the map". */
export function fromMiddleText(distance: string): string {
  return `${distance} from the middle of the map`;
}

/** Which counties' addresses the phone holds: "Addresses on this phone: Champaign County and Macon County." */
export function addressPlacesText(counties: readonly string[]): string {
  if (counties.length === 0) return '';
  const list = counties.length === 1 ? counties[0]! : `${counties.slice(0, -1).join(', ')} and ${counties[counties.length - 1]}`;
  return `Addresses on this phone: ${list}.`;
}

/** Remembered searches. */
export const RECENT_TITLE = 'Recent searches';
export const RECENT_CLEAR = 'Forget recent searches';
/** Where they are kept: on the phone, or for this session only when the phone's storage refused them. */
export function recentKeptText(kept: boolean): string {
  return kept ? 'Kept on this phone only.' : 'Kept until the app is closed.';
}
