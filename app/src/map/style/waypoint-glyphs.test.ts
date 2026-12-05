// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { WAYPOINT_TYPES } from '../../waypoints/waypoint';
import { STYLE_IMAGE_IDS, styleImage, waypointGlyphImage } from './images';
import { GLYPH_GRID, WAYPOINT_GLYPHS, arcEnds, glyphDistance, partDistance } from './waypoint-glyphs';

describe('waypoint pictures', () => {
  it('measures distance to each kind of part', () => {
    expect(partDistance({ k: 'seg', a: [0, 0], b: [10, 0], w: 2 }, 5, 3)).toBeCloseTo(2);
    expect(partDistance({ k: 'disc', c: [0, 0], r: 2 }, 0, 0)).toBe(-2);
    expect(partDistance({ k: 'ring', c: [0, 0], r: 5, w: 2 }, 0, 0)).toBe(4);
    // The right half of a ring: inside it on the right, measured to its ends on the left.
    const arc = { k: 'arc' as const, c: [0, 0] as const, r: 5, from: -90, to: 90, w: 2 };
    expect(partDistance(arc, 5, 0)).toBeCloseTo(-1);
    expect(partDistance(arc, -5, 0)).toBeCloseTo(Math.hypot(5, 5) - 1);
    const [s, e] = arcEnds(arc);
    expect(s[0]).toBeCloseTo(0);
    expect(s[1]).toBeCloseTo(-5);
    expect(e[1]).toBeCloseTo(5);
  });

  it('keeps every picture inside the grid with a margin, and roughly in its middle', () => {
    for (const t of WAYPOINT_TYPES) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let y = 0; y <= GLYPH_GRID; y += 0.25) {
        for (let x = 0; x <= GLYPH_GRID; x += 0.25) {
          if (glyphDistance(WAYPOINT_GLYPHS[t], x, y) > 0) continue;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
      expect(minX, t).toBeGreaterThanOrEqual(2);
      expect(maxX, t).toBeLessThanOrEqual(GLYPH_GRID - 2);
      expect(minY, t).toBeGreaterThanOrEqual(2);
      expect(maxY, t).toBeLessThanOrEqual(GLYPH_GRID - 2);
      expect(Math.abs((minX + maxX) / 2 - GLYPH_GRID / 2), t).toBeLessThan(1.6);
      expect(Math.abs((minY + maxY) / 2 - GLYPH_GRID / 2), t).toBeLessThan(1.6);
    }
  });

  it('draws each type white and dark, as images the style can ask for', () => {
    for (const t of WAYPOINT_TYPES) {
      for (const dark of [false, true]) {
        const id = waypointGlyphImage(t, dark);
        expect(STYLE_IMAGE_IDS).toContain(id);
        const img = styleImage(id, 2)!.data;
        let inked = 0;
        let rgb: number[] = [];
        for (let i = 0; i < img.data.length; i += 4) {
          if (img.data[i + 3]! > 200) {
            inked++;
            rgb = [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!];
          }
        }
        expect(inked, id).toBeGreaterThan(40);
        expect(rgb[0]! > 128, id).toBe(!dark);
      }
    }
    expect(styleImage('waypoint-nothing', 2)).toBeNull();
  });
});
