// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { closureVerdict, findFaults } from './closure';
import { parseDescription } from './parse-description';
import {
  adjustedText,
  aimText,
  callPlainText,
  CHECK_PAPER_TEXT,
  COMMENCES_TEXT,
  cornerName,
  FIX_FIRST_TEXT,
  readSummaryText,
  NOT_KEPT_TEXT,
  NOTICE_SHORT,
  NOTICE_TEXT,
  NOTICE_TITLE,
  partText,
  placeProblemText,
  sectionCornerText,
  shapeCornerName,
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
  RETRY_SAVE_TEXT,
  savedRowText,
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
    expect(callNoteText({ kind: 'left-out', text: '33 feet east of the west line' })).toBe('Not used for this line: “33 feet east of the west line”. Check that it does not change the line.');
    expect(callNoteText({ kind: 'read-as-degree', mark: '*', bearing: `N89*15'17"E` })).toBe(`In “N89*15'17"E”, the “*” was read as a degree sign.`);
  });

  const reasons: [string, string][] = [
    ['thence N 45 E 100 varas', 'The app does not know the unit “varas” in “100 varas”. Type the distance in feet, or in chains, rods or links.'],
    [`thence S 45°30' E 1OO.OO ft`, '“1OO.OO” has letters mixed into a number. On a scanned page an O can stand for a 0, and an l for a 1. Type the number as it is on the paper.'],
    [`thence N 89#15'17" E 100 ft`, `“N 89#15'17" E” could not be read as a bearing: the mark “#” is not a degree, minute or second sign. Type the bearing as it is on the paper, such as N 89°15'17" E.`],
    [`thence N 89°l5'17" E 100 ft`, `“N 89°l5'17" E” could not be read as a bearing: the letter “l” does not belong in it. Type the bearing as it is on the paper, such as N 89°15'17" E.`],
    ['thence N 4O E 100 ft', `“N 4O E” could not be read as a bearing: the letter “O” could be a zero or a degree sign. Type the bearing as it is on the paper, such as N 89°15'17" E.`],
    [`thence N 89°°15'17" E 100 ft`, `“N 89°°15'17" E” could not be read as a bearing. Type it as it is on the paper, such as N 89°15'17" E.`],
    [`thence 5 45°30' E 100 ft`, `“5 45°30' E” has no N or S at its start, so it is not a bearing the app can read. On a scanned page an S can look like a 5.`],
    [
      `thence N 0°15' W 100.00'(R) 99.85'(M)`,
      `It gives more than one distance (100.00', 99.85'), and the app cannot tell which is the length of this line. Check the paper, then delete the others or write “a distance of” before the right one.`,
    ],
    ['thence East 20 feet from the well', 'Its only distance, “20 feet from the well”, seems to say where the line lies, not how long it is. Check the paper. If it is the length, delete the words after it.'],
  ];
  it.each(reasons)('says why %s could not be read', (text, reason) => {
    const p = parseDescription(text);
    expect(unreadableText(p.unreadable[0]!)).toBe(`Line 1 could not be read (characters 1 to ${text.length}: “${text}”). ${reason}`);
    expect(reason).not.toMatch(/—|\b(?:traverse|misclosure|azimuth|aliquot|geodesic|parse)\b/i);
  });
});

describe('north, the second point and how far off', () => {
  it('says what an unknown north does at the farthest corner', () => {
    // It says the estimate allows only 1 degree, and what each degree more does, so it agrees with "a degree or several".
    expect(bearingBasisText('not-stated', 300, false)).toBe(
      t(
        'The bearings are drawn as if they point to true north. A description may use magnetic north of the year it was written, grid north, or a north its surveyor chose, which can turn the whole figure by a degree or several. How far off the lines may be is worked out allowing only 1 degree for this. At the farthest corner, 300~ft from the corner you marked, each degree more moves the line about 5~ft. Marking a second corner fixes this.',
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

  it('leaves out the turn for a lot whose direction was set on the ground', () => {
    expect(twoPointText({ rotationDeg: 178.7, deedDistanceFt: 112.7, groundDistanceFt: 113, mismatchFt: 0.3, scaleToFit: 113 / 112.7 }, false, 18, false)[1]).toBe('Its direction comes from your two points.');
  });

  it('says how far off the lines may be, and why', () => {
    const one = sketchUncertainty({ anchorAccuracyM: 3, second: null, scaled: false, misclosureFt: 0.9, distancesFt: [0, 300] });
    expect(uncertaintyText(one, false)).toEqual([
      t('At the farthest corner, the lines drawn are usually within about 12~ft of where the description puts them, but not always: about one time in three they are farther off.'),
      t('That allows for the GPS accuracy at the corner you marked (10~ft), not knowing the description’s north to better than 1 degree (5~ft there) and the description’s own gap (1~ft).'),
      'It cannot know two things: whether the corner you marked is the right one, and which north the bearings use.',
      t('If that north is off by more than 1 degree, each degree more moves the farthest corner about another 5~ft.'),
    ]);
    const two = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 150 }, scaled: false, misclosureFt: 0, distancesFt: [0, 150] });
    expect(uncertaintyText(two, true)).toEqual([
      t('At the farthest corner, the lines drawn are usually within about 17~ft of where the description puts them, but not always: about one time in three they are farther off.'),
      t('That allows for the GPS accuracy at the corner you marked (10~ft) and how well your two points fix the figure’s direction (14~ft there).'),
      'It cannot know whether the corners you marked are the right ones.',
      'Your two points are too close together to fix the direction well. Corners farther apart do better.',
    ]);
  });

  it('never words the figure as a limit', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 5, second: null, scaled: false, misclosureFt: 0, distancesFt: [0, 1320], turnAllowanceDeg: 0.5 });
    const all = uncertaintyText(u, false).join(' ');
    expect(all).not.toMatch(/\bmay be about \S+ off\b|\bat most\b|\bno more than\b/);
    expect(all).toContain('one time in three');
    // With true north, the allowance said is half a degree, and each degree more is worked out at the farthest corner.
    expect(all).toContain(t('If that north is off by more than half a degree, each degree more moves the farthest corner about another 23~ft.'));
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

describe('the screens’ words', () => {
  it('says the notice in full and in short, with no word the user is not meant to read', () => {
    const all = [NOTICE_TITLE, ...NOTICE_TEXT, NOTICE_SHORT, NOT_KEPT_TEXT].join(' ');
    expect(all).toContain('not a survey');
    expect(NOTICE_TEXT).toContain(SURVEYOR_TEXT);
    expect(all).not.toMatch(/—|\b(?:traverse|misclosure|azimuth|aliquot|geodesic|parse)\b/i);
  });

  it('never says azimuth to the user', () => {
    const p = parseDescription('thence az 400 100 ft; thence N 10 E 100 ft');
    const bad = p.unreadable[0]!;
    expect(unreadableText(bad)).not.toMatch(/azimuth/i);
  });

  it('never says a sketch is saved when its save failed, and offers to try again', () => {
    const s = parseDescription('N 0 E 100 ft; East 100 ft; South 100 ft; West 100 ft');
    const sketch = {
      format: 'mapapp-sketch',
      version: 1,
      id: 'x1',
      name: 'Test lot',
      createdAt: '2026-12-03T15:00:00.000Z',
      updatedAt: '2026-12-03T15:00:00.000Z',
      source: { kind: 'description', text: '', calls: s.calls, ties: [] },
      placement: null,
      options: { figure: 'as-written', scaleToSecond: false, bearingBasis: 'not-stated', turnAllowanceDeg: 1 },
    } as const satisfies Parameters<typeof savedRowText>[0];
    expect(savedRowText(sketch, false)).toBe('Saved December 3, 2026, not placed yet');
    expect(savedRowText(sketch, true)).toBe('Not saved on this phone. It is kept until the app is closed.');
    expect(savedRowText(sketch, true)).not.toMatch(/^Saved/);
    expect(RETRY_SAVE_TEXT).toBe('Try saving again');
  });

  it('names corners from 1, and a rectangle’s corners by their place', () => {
    expect(cornerName(0)).toBe('corner 1');
    expect(cornerName('commencement')).toBe('the starting point it commences from');
    expect(shapeCornerName(0, 'front-left')).toBe('corner 1 (front left)');
    expect(shapeCornerName(3, 'front-right')).toBe('corner 4 (front left)');
  });

  it('writes a part of a section as on a deed, smallest first', () => {
    expect(partText([{ kind: 'quarter', which: 'se' }, { kind: 'quarter', which: 'nw' }])).toBe('NW 1/4 of the SE 1/4');
    expect(partText([{ kind: 'half', which: 'n' }])).toBe('N 1/2');
    expect(sectionCornerText('ne', [])).toBe('The north-east corner of the section');
    expect(sectionCornerText('sw', [{ kind: 'quarter', which: 'se' }])).toBe('The south-west corner of the SE 1/4');
  });

  it('says what pointing did, and that it sets the direction only', () => {
    expect(aimText({ rotationDeg: 75, deedDistanceFt: 66, groundDistanceFt: 40, mismatchFt: -26, scaleToFit: 40 / 66 }, 'corner 2')).toEqual([
      t('The figure was turned so the line from the corner you marked toward corner 2 runs toward the spot you pointed at, 40.0~ft away.'),
      'Pointing sets the direction only. The sizes are as you typed them.',
    ]);
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 40 }, scaled: false, misclosureFt: 0, distancesFt: [0, 66, 147, 132] });
    expect(uncertaintyText(u, true, true).at(-1)).toBe('The spot you pointed at is too close to the corner to fix the direction well. A spot farther along the line does better.');
    // A lot with no typed direction has nothing better to compare its two points with.
    expect(uncertaintyText(u, true, true, true)).toHaveLength(3);
    expect(uncertaintyText(u, true, true, true).at(-1)).toBe('It cannot know whether the corner you marked is the right one.');
  });

  it('gives every problem a sentence', () => {
    for (const p of ['not-placed', 'shape-cannot-be-drawn', 'corner-not-in-figure', 'second-point-on-anchor', 'direction-not-set', 'aim-on-anchor', 'aliquot-corners-out-of-order', 'aliquot-strip-too-large', 'aliquot-steps-mismatch'] as const) {
      expect(placeProblemText(p)).toMatch(/^[A-Z].*\.$/);
    }
  });
});

describe('the read-back', () => {
  it('reads each call back in plain form', () => {
    const p = parseDescription("thence N 89°30' E 660 feet; thence along a curve to the right having a radius of 100.00 feet and a central angle of 60°00'00\", the chord of which bears S 90°00'00\" W, 100.00 feet");
    expect(callPlainText(p.calls[0]!)).toEqual({ direction: `N 89°30'00" E`, distance: t('660~ft') });
    expect(callPlainText(p.calls[1]!)).toEqual({ direction: t(`Curve to the right, radius 100~ft, chord West 100~ft`), distance: t('104.72~ft along the curve') });
    expect(callPlainText(parseDescription('N 89 15 17 E 1771.18 feet').calls[0]!).distance).toBe(t('1,771.18~ft'));
  });

  it('says how many lines were read, and which lead to the start', () => {
    expect(readSummaryText(parseDescription('N 0 E 100 ft; East 100 ft; South 100 ft; West 100 ft'))).toBe('All 4 lines were read.');
    expect(readSummaryText(parseDescription('N 0 E 100 ft; Eastish 100 ft; South 100 ft; West 100 ft'))).toBe('3 lines read, 1 could not be read.');
    expect(readSummaryText(parseDescription('Commencing at the SW corner; thence North 20 ft to the point of beginning; thence North 100 ft; East 100 ft; South 100 ft; West 100 ft'))).toBe(
      'All 5 lines were read. The first line leads to the point of beginning and is not a side of the lot.',
    );
    expect(readSummaryText(parseDescription('Beginning at an iron pin'))).toMatch(/^No lines were found/);
    expect(CHECK_PAPER_TEXT).toBe('The app can misread a deed. Check every line below against the paper before you place the sketch.');
    expect([COMMENCES_TEXT, FIX_FIRST_TEXT, CHECK_PAPER_TEXT].join(' ')).not.toMatch(/—|(?:traverse|misclosure|azimuth|aliquot|geodesic|parse)/i);
  });
});
