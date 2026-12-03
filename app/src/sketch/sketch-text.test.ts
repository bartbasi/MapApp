// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { closureVerdict, findFaults } from './closure';
import { parseDescription } from './parse-description';
import {
  adjustedText,
  ALIQUOT_TEXT,
  areaText,
  aliquotParseText,
  aliquotSizeText,
  bearingBasisText,
  callNoteText,
  closureText,
  faultText,
  feetText,
  ratioText,
  sketchMapLabel,
  sketchWhatText,
  SURVEYOR_TEXT,
  twoPointText,
  uncertaintyText,
  unreadableText,
} from './sketch-text';
import { walkCalls } from './traverse';
import { sketchUncertainty } from './uncertainty';

/** The no-break space between a number and its unit, written ~ here for reading. */
const t = (s: string) => s.replace(/~/g, ' ');

const WRONG = "N 83°39'35\" E 181.11 ft; N 12°05'41\" E 143.18 ft; S 59°44'37\" W 138.92 ft; S 45°00'00\" W 155.56 ft; S 9°27'44\" E 121.66 ft";

describe('what the figure is', () => {
  it('says it is a sketch, not a survey, for every kind', () => {
    expect(sketchWhatText('description')).toBe('Drawn from the description you typed, starting at the spot you marked. It is a sketch, not a survey.');
    expect(sketchWhatText('rectangle')).toBe('Drawn from the sizes you typed, starting at the spot you marked. It is a sketch, not a survey.');
    expect(sketchWhatText('aliquot')).toBe('Drawn by dividing the section evenly between the four corners you gave. It is a sketch, not a survey.');
    expect(SURVEYOR_TEXT).toBe('In Illinois, only a licensed land surveyor can determine where a property line is.');
    expect(sketchMapLabel('  Lot 7 ')).toBe('Sketch: Lot 7');
    expect(sketchMapLabel('')).toBe('Sketch');
  });
});

describe('closure and faults', () => {
  it('says a description with a swapped letter does not close, and names the line', () => {
    const p = parseDescription(WRONG);
    const w = walkCalls(p.calls);
    expect(closureText(w.closure, closureVerdict(w))).toBe(
      t('The description does not close. Its last line ends 140.0~ft from where its first began. A number was probably typed wrong, or a line left out.'),
    );
    expect(faultText(findFaults(p.calls), p.calls)).toEqual([
      'Line 3 is the most likely mistake. With N in place of S, the description would close.',
      t(`If a line was left out, it would run N 0°00'14" W for 140.0~ft back to the start.`),
    ]);
  });

  it('numbers lines as the user sees them', () => {
    const p = parseDescription(WRONG);
    expect(faultText(findFaults(p.calls), p.calls, [3, 4, 5, 6, 7])[0]).toBe('Line 5 is the most likely mistake. With N in place of S, the description would close.');
  });

  it('says a good description closes well, with its ratio', () => {
    const w = walkCalls(parseDescription(WRONG.replace('S 59', 'N 59')).calls);
    expect(closureText(w.closure, closureVerdict(w))).toBe(
      t('The description closes well. Its last line ends 0.01~ft from where its first began, 1 in 77,000 of the distance round.'),
    );
  });

  it('says a loose description closes loosely', () => {
    const w = walkCalls(parseDescription('N 0 E 1000 ft; East 1000 ft; South 1000 ft; West 997 ft').calls);
    expect(closureText(w.closure, closureVerdict(w))).toBe(
      t('The description closes loosely. Its last line ends 3.00~ft from where its first began, 1 in 1,300 of the distance round. Older descriptions often close no better.'),
    );
  });

  it('lists every change that would close it when no one line stands out', () => {
    const p = parseDescription('N 0 E 100 ft; East 100 ft; South 90 ft; West 100 ft');
    expect(faultText(findFaults(p.calls), p.calls)).toEqual([
      t('Any one of these changes would make the description close: line 1 with a length of 90.0~ft in place of 100.0~ft; line 3 with a length of 100.0~ft in place of 90.0~ft.'),
      t('If a line was left out, it would run South for 10.00~ft back to the start.'),
    ]);
  });

  it('gives the area drawn beside the area stated', () => {
    expect(areaText(15905.86, 0.37 * 43560)).toEqual([
      t('The lines drawn enclose 0.37~acres (15,900~sq~ft).'),
      t('The description states 0.37~acres (16,100~sq~ft), which agrees.'),
    ]);
    expect(areaText(15905.86, 0.5 * 43560)).toEqual([
      t('The lines drawn enclose 0.37~acres (15,900~sq~ft).'),
      t('The description states 0.50~acres (21,800~sq~ft). The two differ by 27 percent: check the description for a number typed wrong.'),
    ]);
    expect(areaText(8712, null)).toEqual([t('The lines drawn enclose 0.20~acres (8,710~sq~ft).')]);
  });

  it('says what the adjusted figure is', () => {
    expect(adjustedText(0.42)).toBe(
      t('This is the adjusted figure. The 0.42~ft gap is shared out over all the lines in proportion to their length, so the figure closes. The description as written is unchanged.'),
    );
  });

  it('writes ratios to two figures', () => {
    expect(ratioText(76830.05)).toBe('1 in 77,000');
    expect(ratioText(812)).toBe('1 in 810');
    expect(ratioText(250000)).toBe('better than 1 in 100,000');
    expect(feetText(0.0412)).toBe(t('0.04~ft'));
    expect(feetText(1320)).toBe(t('1,320~ft'));
  });
});

describe('unread lines and notes', () => {
  it('says which line could not be read, where, and why', () => {
    const p = parseDescription('N 45 E 100 ft; thence Northerly 100 feet; S 45 E 50 ft');
    expect(unreadableText(p.unreadable[0]!)).toBe(
      "Line 2 could not be read (characters 16 to 40: “thence Northerly 100 feet”). “Northerly” is a general direction, not a bearing. Type the bearing, such as N 0°15' W.",
    );
    const q = parseDescription('thence along a curve to the right with a radius of 100 feet');
    expect(unreadableText(q.unreadable[0]!)).toBe(
      'Line 1 could not be read (characters 1 to 59: “thence along a curve to the right with a radius of 100 feet”). The curve does not give its arc length, central angle or chord.',
    );
  });

  it('explains each note', () => {
    expect(callNoteText({ kind: 'assumed-feet' })).toBe('No unit was given, so the distance was read as feet.');
    expect(callNoteText({ kind: 'curve-figures-differ', what: 'arc', givenFt: 160, drawnFt: 157.08 })).toBe(
      t('The arc length given, 160.0~ft, differs from the curve drawn from its radius and angle, 157.1~ft.'),
    );
    expect(callNoteText({ kind: 'curve-chord-only' })).toBe(
      'The curve is drawn as a straight line along its chord, because the description does not give enough to draw the curve. The area leaves out the bulge of the curve.',
    );
  });
});

describe('north, the second point and how far off', () => {
  it('says what an unknown north does at the farthest corner', () => {
    expect(bearingBasisText('not-stated', 300, false)).toBe(
      t(
        'The bearings are drawn as if they point to true north. A description may use magnetic north of the year it was written, grid north, or a north its surveyor chose, which can turn the whole figure by a degree or several. At the farthest corner, 300~ft from the corner you marked, a turn of 1 degree moves the line about 5~ft. Marking a second corner fixes this.',
      ),
    );
    expect(bearingBasisText('magnetic', 1320, true)).toBe(
      'The figure is turned to line up with the second corner you marked, so it does not depend on which north the description uses.',
    );
  });

  it('reports the turn and the mismatch, and never stretches unasked', () => {
    expect(twoPointText({ rotationDeg: 1.2, deedDistanceFt: 150, groundDistanceFt: 146, mismatchFt: -4, scaleToFit: 146 / 150 }, false, 14)).toEqual([
      t('The description puts these two corners 150.0~ft apart. Your two points are 146.0~ft apart, 4.00~ft closer together.'),
      'The figure was turned 1.2 degrees clockwise to line up with your second point.',
      'It was not stretched or shrunk.',
    ]);
    expect(twoPointText({ rotationDeg: -0.4, deedDistanceFt: 150, groundDistanceFt: 182, mismatchFt: 32, scaleToFit: 182 / 150 }, true, 14)).toEqual([
      t('The description puts these two corners 150.0~ft apart. Your two points are 182.0~ft apart, 32.0~ft farther apart.'),
      'The figure was turned 0.4 degrees counterclockwise to line up with your second point.',
      'It was stretched by 21.3 percent so the second corner lands on your point.',
      'That difference is more than the GPS error explains. Check that you marked the right corners.',
    ]);
  });

  it('says how far off the lines may be, and why', () => {
    const one = sketchUncertainty({ anchorAccuracyM: 3, second: null, scaled: false, misclosureFt: 0.9, distancesFt: [0, 300] });
    expect(uncertaintyText(one, false)).toEqual([
      t('The lines drawn may be about 12~ft off at the farthest corner.'),
      t('That allows for the GPS accuracy at the corner you marked (10~ft), not knowing the description’s north to better than 1 degree (5~ft there) and the description’s own gap (1~ft).'),
    ]);
    const two = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 150 }, scaled: false, misclosureFt: 0, distancesFt: [0, 150] });
    expect(uncertaintyText(two, true)).toEqual([
      t('The lines drawn may be about 17~ft off at the farthest corner.'),
      t('That allows for the GPS accuracy at the corner you marked (10~ft) and how well your two points fix the figure’s direction (14~ft there).'),
      'Your two points are too close together to fix the direction well. Corners farther apart do better.',
    ]);
  });
});

describe('aliquot parts', () => {
  it('says the limits, the size and an unread part', () => {
    expect(ALIQUOT_TEXT).toContain('only as good as the four corners you gave');
    expect(
      aliquotSizeText({
        corners: { ne: [0, 0], nw: [0, 0], sw: [0, 0], se: [0, 0] },
        ring: [],
        areaAcres: 39.84,
        nominalAcres: 40,
        sidesFt: { north: 4000, south: 5280, east: 5280, west: 5280 },
        nominalSideFt: { ns: 5280, ew: 5280 },
        irregular: true,
      }),
    ).toEqual([
      t('The part drawn is 39.8~acres. In a regular section it would be 40.0~acres.'),
      t('The corners you gave make sides from 4,000~ft to 5,280~ft, which is far from a regular figure. Check the corners.'),
    ]);
    expect(aliquotParseText({ ok: false, problem: 'unreadable', at: 0, text: 'Lot' })).toBe('“Lot” (character 1) could not be read. Write a part as NE 1/4, N 1/2 or East 330 feet.');
  });
});

describe('the voice', () => {
  it('uses no em dash and never says the app finds a line', () => {
    const all = [
      sketchWhatText('description'),
      SURVEYOR_TEXT,
      ALIQUOT_TEXT,
      bearingBasisText('grid', 500, false),
      bearingBasisText('assumed', 500, false),
      bearingBasisText('true', 500, false),
      adjustedText(1),
    ].join(' ');
    expect(all).not.toMatch(/—/);
    expect(all).not.toMatch(/\b(?:locates?|finds?|shows?) (?:the|your) (?:property|boundary|lot) line/i);
  });
});
