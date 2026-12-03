// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every sentence the screens will show about a sketch, in the app’s voice:
// plain words, full sentences, one idea to a sentence.
//
// In Illinois, determining where a boundary is belongs to licensed land
// surveyors. Nothing here says the app finds, locates or shows a property
// line: it draws a description, a shape or a share of a section, and says
// how far off that drawing may be.

import { arcFt, chordFt, quadrantText, type Call, type CallNote } from './calls';
import type { MarkRole, PlaceProblem } from './place-sketch';
import type { AliquotParse, AliquotResult, AliquotStep } from './aliquot';
import type { FaultReport, Suspect, ClosureVerdict } from './closure';
import type { CallEntry, CallProblem, ParsedDescription } from './parse-description';
import type { TwoPointFit } from './place';
import type { PlacementAfterEdit } from './placement-after-edit';
import type { BearingBasis, CornerRef, GroundPoint, SavedSketch, SketchSource } from './saved-sketch';
import type { Closure } from './traverse';
import { ONE_ANCHOR_TURN_DEG, oneDegreeFt, type Uncertainty } from './uncertainty';
import { formatArea, formatDistance } from '../ui/format';

/** Keeps a number on the same line as its unit, as in ui/format.ts. */
const NBSP = ' ';
const FT_PER_M = 1 / 0.3048;
const SQ_M_PER_ACRE = 4046.8564224;

/** Feet with decimals by size: 0.04 ft, 3.25 ft, 152.4 ft, 1,320 ft. */
export function feetText(ft: number): string {
  const a = Math.abs(ft);
  const digits = a < 10 ? 2 : a < 1000 ? 1 : 0;
  return `${a.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${NBSP}ft`;
}

/** A closure ratio as "1 in 25,000", to two figures. */
export function ratioText(ratio: number): string {
  if (ratio >= 100_000) return `better than 1 in 100,000`;
  const digits = Math.floor(Math.log10(ratio));
  const step = 10 ** Math.max(0, digits - 1);
  return `1 in ${(Math.round(ratio / step) * step).toLocaleString('en-US')}`;
}

/** What the figure is, for the top of the sketch’s card. */
export function sketchWhatText(kind: SketchSource['kind']): string {
  switch (kind) {
    case 'description':
      return 'Drawn from the description you typed, starting at the spot you marked. It is a sketch, not a survey.';
    case 'rectangle':
    case 'four-sided':
      return 'Drawn from the sizes you typed, starting at the spot you marked. It is a sketch, not a survey.';
    case 'aliquot':
      return 'Drawn by dividing the section evenly between the four corners you gave. It is a sketch, not a survey.';
  }
}

/** Said with every sketch. */
export const SURVEYOR_TEXT = 'In Illinois, only a licensed land surveyor can determine where a property line is.';

/** The label drawn on the map with the figure. */
export function sketchMapLabel(name: string): string {
  const n = name.trim();
  return n ? `Sketch: ${n}` : 'Sketch';
}

/** How well the description closes. */
export function closureText(closure: Closure, verdict: ClosureVerdict): string {
  if (verdict === 'too-few-calls') return 'A description needs at least two lines before it can close.';
  if (closure.gapFt === 0 || closure.ratio === null) return 'The description closes exactly: its last line ends where its first began.';
  const gap = feetText(closure.gapFt);
  const ratio = ratioText(closure.ratio);
  switch (verdict) {
    case 'closes-well':
      return `The description closes well. Its last line ends ${gap} from where its first began, ${ratio} of the distance round.`;
    case 'closes-loosely':
      return `The description closes loosely. Its last line ends ${gap} from where its first began, ${ratio} of the distance round. Older descriptions often close no better.`;
    case 'does-not-close':
      return `The description does not close. Its last line ends ${gap} from where its first began. A number was probably typed wrong, or a line left out.`;
  }
}

/** A stated area within this share of the drawn one is said to agree: descriptions round their areas. */
export const AREA_AGREES_SHARE = 0.02;

/** The area inside the lines drawn, beside the area the description states, if it states one. */
export function areaText(areaSqFt: number, statedSqFt: number | null): string[] {
  const sqm = (sqft: number) => sqft * 0.09290304;
  const out = [`The lines drawn enclose ${formatArea(sqm(areaSqFt)).text}.`];
  if (statedSqFt !== null && statedSqFt > 0) {
    const stated = formatArea(sqm(statedSqFt)).text;
    const share = Math.abs(areaSqFt - statedSqFt) / statedSqFt;
    if (share <= AREA_AGREES_SHARE) out.push(`The description states ${stated}, which agrees.`);
    else out.push(`The description states ${stated}. The two differ by ${Math.round(share * 100)} percent: check the description for a number typed wrong.`);
  }
  return out;
}

/** Said when the figure drawn is the adjusted one. */
export function adjustedText(gapFt: number): string {
  return `This is the adjusted figure. The ${feetText(gapFt)} gap is shared out over all the lines in proportion to their length, so the figure closes. The description as written is unchanged.`;
}

function quadrantLetters(az: number): { ns: string; ew: string } {
  return { ns: az > 90 && az < 270 ? 'S' : 'N', ew: az > 0 && az < 180 ? 'E' : 'W' };
}

function suspectChange(s: Suspect, original: Call): string {
  const bearingOf = (c: Call) => (c.kind === 'line' ? c.bearing : c.chord);
  const az = bearingOf(original).azimuthDeg;
  const { ns, ew } = quadrantLetters(az);
  switch (s.kind) {
    case 'north-south-swapped':
      return `with ${ns === 'N' ? 'S' : 'N'} in place of ${ns}`;
    case 'east-west-swapped':
      return `with ${ew === 'E' ? 'W' : 'E'} in place of ${ew}`;
    case 'reversed':
      return 'running the opposite way';
    case 'length':
      return `with a length of ${feetText(s.fixed.kind === 'line' ? s.fixed.distanceFt : 0)} in place of ${feetText(original.kind === 'line' ? original.distanceFt : 0)}`;
    case 'bearing':
      return `with the bearing ${quadrantText(bearingOf(s.fixed).azimuthDeg)} in place of ${bearingOf(original).text}`;
  }
}

/**
 * The likely mistake in a description that does not close. callNumbers
 * gives each boundary call’s number as the user sees it (when tie calls or
 * unread calls come first); by default call i is line i + 1.
 */
export function faultText(report: FaultReport, calls: readonly Call[], callNumbers?: readonly number[]): string[] {
  const num = (i: number) => callNumbers?.[i] ?? i + 1;
  const out: string[] = [];
  if (report.mostLikely) {
    const s = report.mostLikely;
    out.push(`Line ${num(s.index)} is the most likely mistake. ${capital(suspectChange(s, calls[s.index]!))}, the description would close.`);
  } else if (report.suspects.length > 0) {
    const seen = new Set<string>();
    const each = report.suspects
      .map((s) => `line ${num(s.index)} ${suspectChange(s, calls[s.index]!)}`)
      .filter((t) => (seen.has(t) ? false : (seen.add(t), true)));
    out.push(`Any one of these changes would make the description close: ${each.join('; ')}.`);
  }
  if (report.closingDistanceFt > 0) {
    out.push(`If a line was left out, it would run ${quadrantText(report.closingAzimuthDeg)} for ${feetText(report.closingDistanceFt)} back to the start.`);
  }
  return out;
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function problemReason(p: CallProblem): string {
  switch (p.kind) {
    case 'no-bearing':
      return 'It has no bearing.';
    case 'no-distance':
      return 'It has no distance.';
    case 'no-bearing-or-distance':
      return 'It has no bearing and no distance.';
    case 'vague-direction':
      return `“${p.word}” is a general direction, not a bearing. Type the bearing, such as N 0°15' W.`;
    case 'several-numbers':
      return `It has several numbers with no unit (${p.texts.join(', ')}), and it is not clear which is the distance. Add the unit, such as ft.`;
    case 'several-distances':
      return `It gives more than one distance (${p.texts.join(', ')}), and the app cannot tell which is the length of this line. Check the paper, then delete the others or write “a distance of” before the right one.`;
    case 'distance-is-reference':
      return `Its only distance, “${p.text}”, seems to say where the line lies, not how long it is. Check the paper. If it is the length, delete the words after it.`;
    case 'garbled-number':
      return `“${p.text}” has letters mixed into a number. On a scanned page an O can stand for a 0, and an l for a 1. Type the number as it is on the paper.`;
    case 'unknown-unit':
      return `The app does not know the unit “${p.word}” in “${p.text}”. Type the distance in feet, or in chains, rods or links.`;
    case 'bearing-garbled':
      return p.odd
        ? `“${p.text}” could not be read as a bearing: ${/^[a-z]+$/i.test(p.odd) ? (/^o$/i.test(p.odd) ? `the letter “${p.odd}” could be a zero or a degree sign` : `the letter “${p.odd}” does not belong in it`) : `the mark “${p.odd}” is not a degree, minute or second sign`}. Type the bearing as it is on the paper, such as N 89°15'17" E.`
        : `“${p.text}” could not be read as a bearing. Type it as it is on the paper, such as N 89°15'17" E.`;
    case 'no-north-south':
      return `“${p.text}” has no N or S at its start, so it is not a bearing the app can read. On a scanned page an S can look like a 5.`;
    case 'zero-distance':
      return 'Its distance is zero.';
    case 'angle-over-90':
      return `In “${p.text}”, the angle of a bearing between N or S and E or W must be 90 degrees or less.`;
    case 'angle-over-360':
      return `In “${p.text}”, a direction in degrees from north must be less than 360.`;
    case 'bad-minutes':
      return `In “${p.text}”, the minutes must be a whole number under 60.`;
    case 'bad-seconds':
      return `In “${p.text}”, the seconds must be under 60.`;
    case 'bearing-incomplete':
      return `“${p.text}” has no E or W at its end.`;
    case 'turned-angle':
      return `It turns by an angle (${p.text}) from the line before. Type the bearing of the line instead.`;
    case 'curve-missing': {
      const words = p.missing.map((m) =>
        m === 'radius' ? 'its radius' : m === 'size' ? 'its arc length, central angle or chord' : m === 'turn' ? 'which way it turns (left or right)' : 'the bearing of its chord',
      );
      return `The curve does not give ${joinOr(words)}.`;
    }
    case 'curve-impossible':
      return 'Its chord is longer than its circle is wide.';
    case 'tangent-unknown':
      return 'The curve gives no chord bearing, and the direction of the line before it is not known.';
  }
}

function joinOr(words: string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

/** Why a call could not be read, and where it is in the text (characters counted from 1). */
export function unreadableText(entry: CallEntry): string {
  const where = `characters ${entry.span.start + 1} to ${entry.span.end}`;
  return `Line ${entry.number} could not be read (${where}: “${entry.text}”). ${problemReason(entry.problem!)}`;
}

/** Said about a call that was read with something to note. */
export function callNoteText(note: CallNote): string {
  switch (note.kind) {
    case 'assumed-feet':
      return 'No unit was given, so the distance was read as feet.';
    case 'more-or-less':
      return 'The description gives this distance as more or less.';
    case 'other-distance':
      return `This line also mentions ${note.text}. The first distance was used.`;
    case 'left-out':
      return `Not used for this line: “${note.text}”. Check that it does not change the line.`;
    case 'read-as-degree':
      return `In “${note.bearing}”, the “${note.mark}” was read as a degree sign.`;
    case 'curve-chord-only':
      return 'The curve is drawn as a straight line along its chord, because the description does not give enough to draw the curve. The area leaves out the bulge of the curve.';
    case 'curve-figures-differ':
      return `The ${note.what} length given, ${feetText(note.givenFt)}, differs from the curve drawn from its radius and angle, ${feetText(note.drawnFt)}.`;
    case 'curve-minor-arc':
      return 'The curve is drawn as the shorter of the two arcs on its chord.';
    case 'curve-tangent':
      return 'The curve gives no chord bearing, so it is drawn continuing in the direction of the line before it.';
  }
}

/**
 * About the description’s north, with what one degree does at the farthest
 * corner. allowanceDeg is the turn the estimate of how far off the lines
 * may be allows for it (the sketch's turnAllowanceDeg).
 */
export function bearingBasisText(basis: BearingBasis, farthestFt: number, hasSecondPoint: boolean, allowanceDeg = ONE_ANCHOR_TURN_DEG): string {
  const oneDeg = formatDistance(oneDegreeFt(farthestFt) / FT_PER_M, { rounding: 'about' }).imperial;
  const far = formatDistance(farthestFt / FT_PER_M, { milesFrom: 5280 }).imperial;
  const effect = `At the farthest corner, ${far} from the corner you marked, a turn of 1 degree moves the line about ${oneDeg}.`;
  if (hasSecondPoint) return 'The figure is turned to line up with the second corner you marked, so it does not depend on which north the description uses.';
  const fix = 'Marking a second corner fixes this.';
  switch (basis) {
    case 'true':
      return `You said the description uses true north, so the bearings are drawn to true north, allowing half a degree for the survey. ${effect}`;
    case 'magnetic':
      return `The description gives magnetic bearings. Magnetic north has moved by several degrees over the last two centuries, so the figure may be turned by that much. ${effect} ${fix}`;
    case 'grid':
      return `The description gives grid bearings, from a state plane zone. Grid north differs from true north by an amount that depends on the place, usually under a degree here. ${effect} ${fix}`;
    case 'assumed':
      return `The description’s north is one its surveyor assumed, which can be far from true north. ${effect} ${fix}`;
    case 'not-stated':
      return `The bearings are drawn as if they point to true north. A description may use magnetic north of the year it was written, grid north, or a north its surveyor chose, which can turn the whole figure by a degree or several. How far off the lines may be is worked out allowing only ${degreesText(allowanceDeg)} for this. At the farthest corner, ${far} from the corner you marked, each degree more moves the line about ${oneDeg}. ${fix}`;
  }
}

/**
 * What the second point did. With reportTurn false (a lot whose direction
 * was set on the ground, not typed) the turn is not given. expectedFt is how far apart the two points
 * may be from GPS error alone (the two accuracies combined); a larger
 * mismatch is called out. `from` says whether the figure came from a
 * description or from sizes the user entered for a rectangle or a
 * four-sided lot.
 */
export function twoPointText(fit: TwoPointFit, scaled: boolean, expectedFt: number, reportTurn = true, from: 'description' | 'sizes' = 'description'): string[] {
  const out: string[] = [];
  const deed = feetText(fit.deedDistanceFt);
  const ground = feetText(fit.groundDistanceFt);
  const diff = Math.abs(fit.mismatchFt);
  const puts = from === 'sizes' ? 'The sizes you entered put' : 'The description puts';
  if (diff < 0.05) out.push(`${puts} these two corners ${deed} apart, and your two points are the same distance apart.`);
  else {
    const way = fit.mismatchFt < 0 ? 'closer together' : 'farther apart';
    out.push(`${puts} these two corners ${deed} apart. Your two points are ${ground} apart, ${feetText(diff)} ${way}.`);
  }
  const turn = Math.abs(fit.rotationDeg);
  // A lot whose direction was never typed has no direction of its own to be turned from.
  if (!reportTurn) out.push('Its direction comes from your two points.');
  else if (turn < 0.05) out.push('The figure did not need turning to line up with your second point.');
  else out.push(`The figure was turned ${turn.toFixed(1)} degrees ${fit.rotationDeg > 0 ? 'clockwise' : 'counterclockwise'} to line up with your second point.`);
  if (scaled) {
    const pct = (fit.scaleToFit - 1) * 100;
    out.push(`It was ${pct >= 0 ? 'stretched' : 'shrunk'} by ${Math.abs(pct).toFixed(1)} percent so the second corner lands on your point.`);
  } else out.push('It was not stretched or shrunk.');
  if (diff > 2 * expectedFt) out.push('That difference is more than the GPS error explains. Check that you marked the right corners.');
  return out;
}

/**
 * How far off the lines may be. With aimed set, the second point was a spot
 * pointed at, not a corner. With noTypedDirection set (a lot whose direction
 * was set on the ground), the two points are the only source of direction,
 * so they are not compared with a typed bearing.
 */
export function uncertaintyText(u: Uncertainty, hasSecondPoint: boolean, aimed = false, noTypedDirection = false): string[] {
  const ft = (x: number) => formatDistance(x / FT_PER_M, { rounding: 'about' }).imperial;
  // The figure is a typical one, of the same kind as the phone's accuracy (uncertainty.ts): right about two times in three.
  const out = [`At the farthest corner, the lines drawn are usually within about ${ft(u.largestFt)} of where the description puts them, but not always: about one time in three they are farther off.`];
  const parts = [`the GPS accuracy at the corner you marked (${ft(u.parts.positionFt)})`];
  if (u.parts.turnFt >= 0.5) {
    parts.push(
      hasSecondPoint
        ? `how well your two points fix the figure’s direction (${ft(u.parts.turnFt)} there)`
        : `not knowing the description’s north to better than ${degreesText(u.turnDeg)} (${ft(u.parts.turnFt)} there)`,
    );
  }
  if (u.parts.scaleFt >= 0.5) parts.push(`the stretch to your second point (${ft(u.parts.scaleFt)} there)`);
  if (u.parts.closureFt >= 0.5) parts.push(`the description’s own gap (${ft(u.parts.closureFt)})`);
  out.push(`That allows for ${joinAnd(parts)}.`);
  if (hasSecondPoint && !aimed) out.push('It cannot know whether the corners you marked are the right ones.');
  else if (aimed || noTypedDirection) out.push('It cannot know whether the corner you marked is the right one.');
  else {
    out.push('It cannot know two things: whether the corner you marked is the right one, and which north the bearings use.');
    // The distance of the farthest corner, from the turn part: turnFt = r × sin(turn).
    const r = u.turnDeg > 0 ? u.parts.turnFt / Math.sin((u.turnDeg * Math.PI) / 180) : 0;
    if (r > 0) out.push(`If that north is off by more than ${degreesText(u.turnDeg)}, each degree more moves the farthest corner about another ${ft(oneDegreeFt(r))}.`);
  }
  if (u.secondPointHelps === false && !noTypedDirection) {
    out.push(
      aimed
        ? 'The spot you pointed at is too close to the corner to fix the direction well. A spot farther along the line does better.'
        : 'Your two points are too close together to fix the direction well. Corners farther apart do better.',
    );
  }
  return out;
}

/** An angle in words: "half a degree", "1 degree", "2.5 degrees". */
export function degreesText(deg: number): string {
  if (Math.abs(deg - 0.5) < 1e-9) return 'half a degree';
  const n = Number.isInteger(deg) ? deg.toFixed(0) : deg.toFixed(1);
  return `${n} degree${n === '1' ? '' : 's'}`;
}

function joinAnd(words: string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** Said with every aliquot part. */
export const ALIQUOT_TEXT =
  'Real sections are not perfect squares, and their quarter corners were set by the original surveyors, not by measuring evenly. These lines are only as good as the four corners you gave. Along the north and west edges of a township, parts of a section are lots of their own and cannot be drawn this way.';

/** The size of an aliquot part beside what a regular section would give, and the section’s own sides when irregular. */
export function aliquotSizeText(part: AliquotResult): string[] {
  const acres = (a: number) => formatArea(a * SQ_M_PER_ACRE).acres;
  const out = [
    part.nominalAcres === null
      ? `The part drawn is ${acres(part.areaAcres)}.`
      : `The part drawn is ${acres(part.areaAcres)}. In a regular section it would be ${acres(part.nominalAcres)}.`,
  ];
  if (part.irregular && part.nominalSideFt) {
    const s = part.sidesFt;
    const lo = Math.min(s.north, s.south, s.east, s.west);
    const hi = Math.max(s.north, s.south, s.east, s.west);
    out.push(`The corners you gave make sides from ${feetText(lo)} to ${feetText(hi)}, which is far from a regular figure. Check the corners.`);
  }
  return out;
}

/** Why an aliquot description could not be read. */
export function aliquotParseText(p: AliquotParse & { ok: false }): string {
  switch (p.problem) {
    case 'empty':
      return 'Type a part of a section, such as NW 1/4 of the SE 1/4.';
    case 'unreadable':
      return `“${p.text}” (character ${p.at + 1}) could not be read. Write a part as NE 1/4, N 1/2 or East 330 feet.`;
    case 'several-parts':
      return `Only one part can be drawn at a time. Draw each part of an “and” or “except” on its own.`;
  }
}

// ---------------------------------------------------------------- the screens

/**
 * The notice, shown in full the first time the tool is opened (the user must
 * say they have read it), in short where a sketch is made, and in full in
 * every sketch's panel.
 */
export const NOTICE_TITLE = 'A sketch is not a survey';
export const NOTICE_TEXT: readonly string[] = [
  'A sketch draws the deed or plat as you typed it, placed from the spot where you stood or tapped.',
  'It gives a rough idea of where the lines of that description fall. It does not show where the property lines are.',
  SURVEYOR_TEXT,
];
/** The short form, where a sketch is made. */
export const NOTICE_SHORT = 'A sketch from what you typed, placed from where you stood. Not a survey.';
/** The button that says the user has read the notice. */
export const NOTICE_AGREE = 'I understand';

/** Said in the list and before saving when the phone has no place to keep sketches. */
export const NOT_KEPT_TEXT = 'Sketches are not kept on this phone yet. You can make and use them now, but they are gone when the app closes.';

/** A corner as the user sees it: numbered from 1 round the figure, or where the description commences. */
export function cornerName(ref: CornerRef): string {
  return ref === 'commencement' ? 'the starting point it commences from' : `corner ${ref + 1}`;
}

/** A corner of a rectangle or four-sided lot by its place, with its number. */
export function shapeCornerName(ref: number, start: 'front-left' | 'front-right'): string {
  // The calls start at the start corner and go round: front left, front right, back right, back left.
  const order = ['front left', 'front right', 'back right', 'back left'];
  const first = start === 'front-left' ? 0 : 1;
  return `corner ${ref + 1} (${order[(first + ref) % 4]})`;
}

/** How the screens name a corner of this source: by place for a shape, by number otherwise. */
export function cornerNamer(src: SketchSource): (ref: CornerRef) => string {
  return (ref) =>
    typeof ref === 'number' && (src.kind === 'rectangle' || src.kind === 'four-sided') ? shapeCornerName(ref, src.kind === 'rectangle' ? src.rectangle.start : src.fourSided.start) : cornerName(ref);
}

const KIND_NAMES: Record<SavedSketch['source']['kind'], string> = {
  description: 'From a deed or plat',
  rectangle: 'Rectangle',
  'four-sided': 'Four-sided lot',
  aliquot: 'Part of a section',
};

/** One line for the list of saved sketches: what kind, and its size. */
export function sketchKindText(s: SavedSketch): string {
  const src = s.source;
  switch (src.kind) {
    case 'description': {
      const n = src.calls.length;
      return `${KIND_NAMES.description}, ${n} line${n === 1 ? '' : 's'}`;
    }
    case 'rectangle':
      return `${KIND_NAMES.rectangle}, ${trimFeet(src.rectangle.frontageFt)} by ${trimFeet(src.rectangle.depthFt)}${NBSP}ft`;
    case 'four-sided':
      return `${KIND_NAMES['four-sided']}, ${trimFeet(src.fourSided.frontFt)} ft front`;
    case 'aliquot':
      return `${KIND_NAMES.aliquot}: ${src.text}`;
  }
}

/**
 * The list row's line about saving: the day it was saved, and whether it is
 * placed; or, when its last save failed, that it is not saved.
 */
export function savedRowText(s: SavedSketch, notSaved: boolean): string {
  if (notSaved) return 'Not saved on this phone. It is kept until the app is closed.';
  const placed = s.placement !== null || s.source.kind === 'aliquot';
  return placed ? `Saved ${dayText(s.updatedAt)}` : `Saved ${dayText(s.updatedAt)}, not placed yet`;
}

/** The button on a row whose save failed. */
export const RETRY_SAVE_TEXT = 'Try saving again';

/** A typed size without needless decimals: 66, 66.5, 132.25. */
function trimFeet(ft: number): string {
  return ft.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** The day a sketch was saved, as "December 3, 2026". */
export function dayText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function timeText(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

/** How a point was marked, for the panel. */
export function pointHowText(p: GroundPoint): string {
  if (p.source === 'tap') return 'tapped on the map';
  const acc = p.accuracyM !== null && p.accuracyM > 0 ? `, GPS accuracy about ${formatDistance(p.accuracyM, { rounding: 'about' }).imperial}` : '';
  return `from the phone's position${acc}`;
}

/** When and how a sketch was put on the ground, one sentence per point. */
export function placedHowText(s: SavedSketch, name: (ref: CornerRef) => string = cornerName): string[] {
  const out: string[] = [];
  if (s.source.kind === 'aliquot') {
    const c = s.source.corners;
    const when = timeText(c.ne.time ?? c.nw.time ?? c.sw.time ?? c.se.time);
    out.push(when ? `The four corners were given on ${when}.` : 'The four corners were given by you.');
    const how = [c.ne, c.nw, c.sw, c.se].map((p) => p.source);
    const taps = how.filter((h) => h === 'tap').length;
    out.push(taps === 4 ? 'All four were tapped on the map.' : taps === 0 ? "All four were taken from the phone's position." : `${4 - taps} were taken from the phone's position and ${taps} tapped on the map.`);
    return out;
  }
  const pl = s.placement;
  if (!pl) return ['It has not been placed on the map yet.'];
  const when = timeText(pl.anchor.at.time);
  out.push(`Placed${when ? ` on ${when}` : ''}, starting at ${name(pl.anchor.corner)}, ${pointHowText(pl.anchor.at)}.`);
  if (pl.second) out.push(`Turned to fit ${name(pl.second.corner)}, ${pointHowText(pl.second.at)}.`);
  else if (pl.aim) out.push(`Turned so the line toward ${name(pl.aim.toward)} runs toward a spot ${pointHowText(pl.aim.at)}.`);
  return out;
}

/**
 * After a placed sketch's text is changed and saved: what became of its
 * placement. `name` names a corner as the screens do.
 */
export function placementEditText(r: PlacementAfterEdit, name: (ref: CornerRef) => string = cornerName): string {
  switch (r.kind) {
    case 'none':
    case 'same':
      return 'Saved.';
    case 'kept': {
      const stays = `${name(r.placement.anchor.corner)} stays on the spot you marked`;
      const second = r.placement.second ? `, and the figure is still turned to fit ${name(r.placement.second.corner)}` : '';
      const moved = Number.isFinite(r.movedFt) ? ` The changes moved the other corners by up to ${feetText(r.movedFt)}.` : ' The changes moved the other corners.';
      return `Saved. ${stays.charAt(0).toUpperCase()}${stays.slice(1)}${second}.${moved}`;
    }
    case 'cleared':
      switch (r.why) {
        case 'corners-renumbered':
          return 'Saved. Lines were added, taken out or put in another order, so the corners are numbered differently now. Place the sketch again.';
        case 'start-changed':
          return 'Saved. The lot now starts from the other front corner, so the corners are numbered differently now. Place the sketch again.';
        case 'kind-changed':
          return 'Saved. The sketch is now a different kind, so its corners are not the ones you marked. Place the sketch again.';
        case 'cannot-place':
          return 'Saved. The changes mean the corners you marked no longer place it. Place the sketch again.';
      }
  }
}

/** While standing on a point: what the average of the good fixes gives (fix-average.ts). */
export function averageText(count: number, spanS: number, accuracy: string): string {
  const secs = Math.round(spanS);
  return `Averaging the last ${count} good fixes, over ${secs} second${secs === 1 ? '' : 's'}: accurate to about ${accuracy}. Fixes a second apart share most of their error, so the average is better mainly when you wait longer.`;
}

/** Said until there are enough fixes to average. */
export const AVERAGE_WAIT_TEXT = 'Hold still: after a few good fixes the app averages them.';

/** Said when the average started again. */
export const MOVED_TEXT = 'The phone moved, so the average started again from here.';

/** What pointing did, in place of twoPointText when there is no second corner. */
export function aimText(fit: TwoPointFit, towardName: string): string[] {
  return [
    `The figure was turned so the line from the corner you marked toward ${towardName} runs toward the spot you pointed at, ${feetText(fit.groundDistanceFt)} away.`,
    'Pointing sets the direction only. The sizes are as you typed them.',
  ];
}

/** The direction of a rectangle or four-sided lot, when it was typed and not set on the ground. */
export function shapeDirectionText(frontBearingDeg: number, farthestFt: number): string {
  const oneDeg = formatDistance(oneDegreeFt(farthestFt) / FT_PER_M, { rounding: 'about' }).imperial;
  return `The front line is drawn on the bearing you typed, ${quadrantText(frontBearingDeg)}, from true north. A turn of 1 degree moves the farthest corner about ${oneDeg}. Pointing along the front line or marking a second corner fixes the direction on the ground.`;
}

/** Why a sketch could not be drawn. */
export function placeProblemText(p: PlaceProblem): string {
  switch (p) {
    case 'not-placed':
      return 'It has not been placed on the map yet.';
    case 'shape-cannot-be-drawn':
      return 'These sizes do not make a lot that can be drawn. Check the sides and the angle.';
    case 'corner-not-in-figure':
      return 'The corner it was placed from is not in the figure any more. Place it again.';
    case 'second-point-on-anchor':
      return 'The second point is on the first one. Mark the second corner again.';
    case 'direction-not-set':
      return 'It needs a direction: point along a line, or mark a second corner.';
    case 'aim-on-anchor':
      return 'The spot you pointed at is on the corner itself. Point at a spot farther along the line.';
    case 'aliquot-corners-out-of-order':
      return 'The four corners are not north-east, north-west, south-west and south-east of each other. Check which corner is which.';
    case 'aliquot-strip-too-large':
      return 'A strip is wider than the part it is cut from.';
    case 'aliquot-steps-mismatch':
      return 'The corners you gave do not belong to this part.';
  }
}

/** A mark on the map, for the panel's key. */
export const MARK_ROLE_TEXT: Record<MarkRole, string> = {
  anchor: 'The corner you marked',
  second: 'The second corner you marked',
  aim: 'The spot you pointed at',
  'section-corner': 'A section corner you gave',
};

const QUARTER_TEXT = { ne: 'NE 1/4', nw: 'NW 1/4', sw: 'SW 1/4', se: 'SE 1/4' } as const;
const HALF_TEXT = { n: 'N 1/2', s: 'S 1/2', e: 'E 1/2', w: 'W 1/2' } as const;

/** A part of a section in the usual short form, smallest first: "NW 1/4 of the SE 1/4". Steps run from the section down. */
export function partText(steps: readonly AliquotStep[]): string {
  if (steps.length === 0) return 'The whole section';
  const one = (st: AliquotStep) =>
    st.kind === 'quarter' ? QUARTER_TEXT[st.which] : st.kind === 'half' ? HALF_TEXT[st.which] : 'feet' in st ? `${st.side.toUpperCase()} ${st.feet} ft` : `${st.side.toUpperCase()} ${st.acres} acres`;
  return [...steps].reverse().map(one).join(' of the ');
}

/** The corner of a section or part the user marks next, in words. */
export function sectionCornerText(which: 'ne' | 'nw' | 'sw' | 'se', of: readonly AliquotStep[]): string {
  const name = { ne: 'north-east', nw: 'north-west', sw: 'south-west', se: 'south-east' }[which];
  return `The ${name} corner of ${of.length === 0 ? 'the section' : `the ${partText(of)}`}`;
}

/** A call read back in plain form, to check against the paper: its direction and its distance. */
export function callPlainText(c: Call): { direction: string; distance: string } {
  // As a deed writes it, to the hundredth of a foot, so it can be checked figure by figure against the paper.
  const deedFeet = (ft: number) => `${ft.toLocaleString('en-US', { maximumFractionDigits: 2 })}${NBSP}ft`;
  if (c.kind === 'line') return { direction: quadrantText(c.bearing.azimuthDeg), distance: deedFeet(c.distanceFt) };
  return {
    direction: `Curve to the ${c.turn}, radius ${deedFeet(c.radiusFt)}, chord ${quadrantText(c.chord.azimuthDeg)} ${deedFeet(chordFt(c))}`,
    distance: `${deedFeet(arcFt(c))} along the curve`,
  };
}

/** The read-back's first line: how many lines were read, and how many were not. */
export function readSummaryText(p: ParsedDescription): string {
  const read = p.entries.length - p.unreadable.length;
  const ties = p.entries.filter((e) => e.role === 'tie').length;
  if (p.entries.length === 0) return 'No lines were found. Each line needs a bearing and a distance, such as N 89°30\' E 660 feet.';
  const lines = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
  let out = p.unreadable.length === 0 ? `All ${lines(p.entries.length)} were read.` : `${lines(read)} read, ${p.unreadable.length} could not be read.`;
  if (ties > 0) out += ` The first ${ties === 1 ? 'line leads' : `${ties} lines lead`} to the point of beginning and ${ties === 1 ? 'is' : 'are'} not ${ties === 1 ? 'a side' : 'sides'} of the lot.`;
  return out;
}

/** Said when the description commences somewhere but never names its point of beginning. */
export const COMMENCES_TEXT = 'The description commences somewhere but never names the point of beginning, so every line is drawn as a side of the lot. Check that none of them only leads to it.';

/** Said once at the top of the read-back: the reader can be wrong, so every line is checked against the paper. */
export const CHECK_PAPER_TEXT = 'The app can misread a deed. Check every line below against the paper before you place the sketch.';

/** Said under the read-back when a line could not be read. */
export const FIX_FIRST_TEXT = 'Fix each line that could not be read before the sketch is saved or placed. The app does not guess at a line it cannot read.';
