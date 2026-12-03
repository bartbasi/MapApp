# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

# Colour check for the flood fills: composite each fill over the map's open
# ground and over a dark woods tone, simulate protanopia, deuteranopia and
# tritanopia (Machado 2009, severity 1.0), and give CIEDE2000 between classes.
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
img = {'floodway': (60,165,255,0.30), 'high': (95,185,255,0.28), 'moderate': (170,215,255,0.16), 'undetermined': (215,215,215,0.22)}
for ground_name, ground, f in [('map open ground #f5f2e7', hex2rgb('#f5f2e7'), fills), ('dark woods #3d4a35 (imagery)', hex2rgb('#3d4a35'), img)]:
    cols = {k: over(v, ground) for k, v in f.items()}; cols['not shaded'] = ground
    water = hex2rgb('#9ec7e6')
    print(f'\n{ground_name}: fill only, no pattern')
    for vision in ['normal', 'protan', 'deutan', 'tritan']:
        pairs = []
        for a, b in itertools.combinations(cols, 2):
            pairs.append((de2000(lab(sim(cols[a], vision)), lab(sim(cols[b], vision))), a, b))
        pairs.sort()
        print(f'  {vision:7s} smallest: ' + '; '.join(f'{a}/{b} {d:.1f}' for d, a, b in pairs[:3]))
    if 'map' in ground_name:
        for k in ['floodway', 'high']:
            print(f'  {k} vs lake water fill: ' + ', '.join(f'{v} {de2000(lab(sim(cols[k], v)), lab(sim(water, v))):.1f}' for v in ['normal','protan','deutan','tritan']))
