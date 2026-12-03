# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

# Colour check for the sketch line (app/src/map/style/palette.ts sketchPalette): its
# colour against every other line colour on the map, under normal vision and
# protanopia, deuteranopia and tritanopia (Machado 2009, severity 1.0), CIEDE2000.
import math, itertools

def hex2rgb(h): h = h.lstrip('#'); return [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
def over(rgba, base):
    r, g, b, a = rgba; return [r/255*a + base[0]*(1-a), g/255*a + base[1]*(1-a), b/255*a + base[2]*(1-a)]
def lin(c): return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
def gam(c): c = min(1, max(0, c)); return 12.92*c if c <= 0.0031308 else 1.055*c**(1/2.4)-0.055
M = {
 'protan': [[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
 'deutan': [[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
 'tritan': [[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]],
}
def sim(rgb, k):
    if k == 'normal': return rgb
    l = [lin(c) for c in rgb]; m = M[k]
    return [gam(sum(m[i][j]*l[j] for j in range(3))) for i in range(3)]
def lab(rgb):
    r, g, b = [lin(c) for c in rgb]
    x = (0.4124*r+0.3576*g+0.1805*b)/0.95047; y = 0.2126*r+0.7152*g+0.0722*b; z = (0.0193*r+0.1192*g+0.9505*b)/1.08883
    f = lambda t: t**(1/3) if t > 0.008856 else 7.787*t+16/116
    return [116*f(y)-16, 500*(f(x)-f(y)), 200*(f(y)-f(z))]
def de2000(l1, l2):
    L1,a1,b1 = l1; L2,a2,b2 = l2
    C1 = math.hypot(a1,b1); C2 = math.hypot(a2,b2); Cb = (C1+C2)/2
    G = 0.5*(1-math.sqrt(Cb**7/(Cb**7+25**7)))
    a1p, a2p = a1*(1+G), a2*(1+G)
    C1p, C2p = math.hypot(a1p,b1), math.hypot(a2p,b2)
    h1p = math.degrees(math.atan2(b1,a1p)) % 360; h2p = math.degrees(math.atan2(b2,a2p)) % 360
    dL = L2-L1; dC = C2p-C1p
    dh = 0 if C1p*C2p == 0 else (h2p-h1p if abs(h2p-h1p) <= 180 else h2p-h1p-360 if h2p-h1p > 180 else h2p-h1p+360)
    dH = 2*math.sqrt(C1p*C2p)*math.sin(math.radians(dh/2))
    Lb = (L1+L2)/2; Cbp = (C1p+C2p)/2
    hb = h1p+h2p if C1p*C2p == 0 else ((h1p+h2p)/2 if abs(h1p-h2p) <= 180 else (h1p+h2p+360)/2 if h1p+h2p < 360 else (h1p+h2p-360)/2)
    T = 1-0.17*math.cos(math.radians(hb-30))+0.24*math.cos(math.radians(2*hb))+0.32*math.cos(math.radians(3*hb+6))-0.20*math.cos(math.radians(4*hb-63))
    Sl = 1+0.015*(Lb-50)**2/math.sqrt(20+(Lb-50)**2); Sc = 1+0.045*Cbp; Sh = 1+0.015*Cbp*T
    Rt = -2*math.sqrt(Cbp**7/(Cbp**7+25**7))*math.sin(math.radians(60*math.exp(-((hb-275)/25)**2)))
    return math.sqrt((dL/Sl)**2+(dC/Sc)**2+(dH/Sh)**2+Rt*(dC/Sc)*(dH/Sh))

fills = {'floodway': (10,112,200,0.34), 'high': (22,140,222,0.24), 'moderate': (70,160,225,0.10), 'undetermined': (96,96,96,0.16)}

others = {
  'property line core': '#c8f53a', 'tapped selection': '#ffd400', 'address mark': '#b02ad0',
  'position marker': '#1559d6', 'caution amber': '#ffb000', 'water line': '#3f88c5', 'lake fill': '#9ec7e6',
  'public state': '#4b2a8a', 'public district': '#cc5a0a', 'public local': '#c2185b', 'public university': '#7a4a1e',
  'public federal': '#1f5f99', 'public land trust': '#0b8276', 'public other': '#6b6b6b',
  'woods (map)': '#abcd94', 'motorway': '#f4b740', 'county line band': '#9c8fb0',
}
grounds = {'map open ground': '#f5f2e7', 'dark woods (imagery)': '#3d4a35', 'pale field (imagery)': '#b9b39a'}
import sys
cands = sys.argv[1:] or ['#19d3f0']
for c in cands:
    print(f'\ncandidate {c}')
    for vision in ['normal', 'protan', 'deutan', 'tritan']:
        ds = sorted((de2000(lab(sim(hex2rgb(c), vision)), lab(sim(hex2rgb(v), vision))), k) for k, v in others.items())
        print(f'  {vision:7s} nearest: ' + '; '.join(f'{k} {d:.1f}' for d, k in ds[:3]))
    for g, gv in grounds.items():
        print(f'  against {g}: ' + ', '.join(f'{v} {de2000(lab(sim(hex2rgb(c), v)), lab(sim(hex2rgb(gv), v))):.1f}' for v in ['normal','protan','deutan','tritan']))
    for k in ['property line core', 'position marker', 'address mark', 'caution amber']:
        print(f'  against {k}: ' + ', '.join(f'{v} {de2000(lab(sim(hex2rgb(c), v)), lab(sim(hex2rgb(others[k]), v))):.1f}' for v in ['normal','protan','deutan','tritan']))
