// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every sentence the screens will show about a sketch, in the app’s voice:
// plain words, full sentences, one idea to a sentence.
//
// In Illinois, determining where a boundary is belongs to licensed land
// surveyors. Nothing here says the app finds, locates or shows a property
// line: it draws a description, a shape or a share of a section, and says
// how far off that drawing may be.

import { quadrantText, type Call, type CallNote } from './calls';
import type { AliquotParse, AliquotResult } from './aliquot';
import type { FaultReport, Suspect, ClosureVerdict } from './closure';
import type { CallEntry, CallProblem } from './parse-description';
import type { TwoPointFit } from './place';
import type { BearingBasis, SketchSource } from './saved-sketch';
import type { Closure } from './traverse';
import { oneDegreeFt, type Uncertainty } from './uncertainty';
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
    case 'zero-distance':
      return 'Its distance is zero.';
    case 'angle-over-90':
      return `In “${p.text}”, the angle of a bearing between N or S and E or W must be 90 degrees or less.`;
    case 'angle-over-360':
      return `In “${p.text}”, an azimuth must be less than 360 degrees.`;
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

/** About the description’s north, with what one degree does at the farthest corner. */
export function bearingBasisText(basis: BearingBasis, farthestFt: number, hasSecondPoint: boolean): string {
  const oneDeg = formatDistance(oneDegreeFt(farthestFt) / FT_PER_M, { rounding: 'about' }).imperial;
  const far = formatDistance(farthestFt / FT_PER_M, { milesFrom: 5280 }).imperial;
  const effect = `At the farthest corner, ${far} from the corner you marked, a turn of 1 degree moves the line about ${oneDeg}.`;
  if (hasSecondPoint) return 'The figure is turned to line up with the second corner you marked, so it does not depend on which north the description uses.';
  const fix = 'Marking a second corner fixes this.';
  switch (basis) {
    case 'true':
      return `The description says its bearings are true bearings, so they are drawn to true north. ${effect}`;
    case 'magnetic':
      return `The description gives magnetic bearings. Magnetic north has moved by several degrees over the last two centuries, so the figure may be turned by that much. ${effect} ${fix}`;
    case 'grid':
      return `The description gives grid bearings, from a state plane zone. Grid north differs from true north by an amount that depends on the place, usually under a degree here. ${effect} ${fix}`;
    case 'assumed':
      return `The description’s north is one its surveyor assumed, which can be far from true north. ${effect} ${fix}`;
    case 'not-stated':
      return `The bearings are drawn as if they point to true north. A description may use magnetic north of the year it was written, grid north, or a north its surveyor chose, which can turn the whole figure by a degree or several. ${effect} ${fix}`;
  }
}

/**
 * What the second point did. expectedFt is how far apart the two points
 * may be from GPS error alone (the two accuracies combined); a larger
 * mismatch is called out.
 */
export function twoPointText(fit: TwoPointFit, scaled: boolean, expectedFt: number): string[] {
  const out: string[] = [];
  const deed = feetText(fit.deedDistanceFt);
  const ground = feetText(fit.groundDistanceFt);
  const diff = Math.abs(fit.mismatchFt);
  if (diff < 0.05) out.push(`The description puts these two corners ${deed} apart, and your two points are the same distance apart.`);
  else {
    const way = fit.mismatchFt < 0 ? 'closer together' : 'farther apart';
    out.push(`The description puts these two corners ${deed} apart. Your two points are ${ground} apart, ${feetText(diff)} ${way}.`);
  }
  const turn = Math.abs(fit.rotationDeg);
  if (turn < 0.05) out.push('The figure did not need turning to line up with your second point.');
  else out.push(`The figure was turned ${turn.toFixed(1)} degrees ${fit.rotationDeg > 0 ? 'clockwise' : 'counterclockwise'} to line up with your second point.`);
  if (scaled) {
    const pct = (fit.scaleToFit - 1) * 100;
    out.push(`It was ${pct >= 0 ? 'stretched' : 'shrunk'} by ${Math.abs(pct).toFixed(1)} percent so the second corner lands on your point.`);
  } else out.push('It was not stretched or shrunk.');
  if (diff > 2 * expectedFt) out.push('That difference is more than the GPS error explains. Check that you marked the right corners.');
  return out;
}

/** How far off the lines may be. */
export function uncertaintyText(u: Uncertainty, hasSecondPoint: boolean): string[] {
  const ft = (x: number) => formatDistance(x / FT_PER_M, { rounding: 'about' }).imperial;
  const out = [`The lines drawn may be about ${ft(u.largestFt)} off at the farthest corner.`];
  const parts = [`the GPS accuracy at the corner you marked (${ft(u.parts.positionFt)})`];
  if (u.parts.turnFt >= 0.5) {
    parts.push(
      hasSecondPoint
        ? `how well your two points fix the figure’s direction (${ft(u.parts.turnFt)} there)`
        : `not knowing the description’s north to better than ${u.turnDeg.toFixed(0)} degree${u.turnDeg.toFixed(0) === '1' ? '' : 's'} (${ft(u.parts.turnFt)} there)`,
    );
  }
  if (u.parts.scaleFt >= 0.5) parts.push(`the stretch to your second point (${ft(u.parts.scaleFt)} there)`);
  if (u.parts.closureFt >= 0.5) parts.push(`the description’s own gap (${ft(u.parts.closureFt)})`);
  out.push(`That allows for ${joinAnd(parts)}.`);
  if (u.secondPointHelps === false) out.push('Your two points are too close together to fix the direction well. Corners farther apart do better.');
  return out;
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
