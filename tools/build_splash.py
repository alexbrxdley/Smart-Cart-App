"""Writes assets/splash.svg: the lime S, built in the order the opening animation draws it (css/app.css, .splash).
Same geometry as tools/build_icons.py. Run: python3 tools/build_splash.py"""
import math, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = 10; R = 12 * U; N = 5; CX = 256; RIND = U; PITH = U; GAP = U; O = RIND
CY1 = 256 - (4 * R - O) / 2 + R; CY2 = CY1 + 2 * R - O
def P(cy, r, a): return (CX + r * math.cos(a), cy + r * math.sin(a))
def arc(cy, r, a0, sweep):          # a half circle from angle a0, sweep 1 = clockwise
    x0, y0 = P(cy, r, a0); x1, y1 = P(cy, r, a0 + math.pi)
    return x0, y0, f"A{r} {r} 0 0 {sweep} {x1:.2f} {y1:.2f}"
def _unused(cy, r, a, b, inset):
    # a wedge with straight sides pulled in by half the gap, so neighbours have an even gap between them
    m = (a + b) / 2; off = inset / math.sin((b - a) / 2)
    cx, cyy = CX + off * math.cos(m), cy + off * math.sin(m)
    x0, y0 = CX + r * math.cos(a + inset / r), cy + r * math.sin(a + inset / r)
    x1, y1 = CX + r * math.cos(b - inset / r), cy + r * math.sin(b - inset / r)
    return f"M{cx:.2f} {cyy:.2f} L{x0:.2f} {y0:.2f} A{r} {r} 0 0 1 {x1:.2f} {y1:.2f} Z"

top0, bot0 = CY1 - R, CY2 + R
rp = R - RIND / 2                   # the middle of the peel
rw = R - RIND - PITH / 2            # the middle of the white
rf = R - RIND - PITH                # the fruit
# the S: down the top lime's peel on the left, on through the shared peel, round the bottom lime on the right
xa, ya, A1 = arc(CY1, rp, -math.pi / 2, 0)
_, _, A2 = arc(CY2, rp, -math.pi / 2, 1)
S = f"M{xa:.2f} {ya:.2f} {A1} {A2}"
# the C: the top lime's white, top to bottom round the left; then the rest of the white: the bottom lime's, round the right
xc, yc, C1 = arc(CY1, rw, -math.pi / 2, 0)
xd, yd, C2 = arc(CY2, rw, -math.pi / 2, 1)
C = f"M{xc:.2f} {yc:.2f} {C1}"; W = f"M{xd:.2f} {yd:.2f} {C2}"
def wedge(cy, a, b):
    x0, y0 = P(cy, rf, a); x1, y1 = P(cy, rf, b)
    return f"M{CX} {cy:.2f} L{x0:.2f} {y0:.2f} A{rf} {rf} 0 0 1 {x1:.2f} {y1:.2f} Z"
def lines(cy, a0):                  # the cuts between the wedges (only inside: none along the straight edge)
    return " ".join(f"M{CX} {cy:.2f} L{P(cy, R + 5, a0 + math.pi * k / N)[0]:.2f} {P(cy, R + 5, a0 + math.pi * k / N)[1]:.2f}" for k in range(1, N))
wedges = []
for k in range(N):                  # k = 0: the wedge by the middle in each lime; then up the top one, down the bottom one
    a = math.pi / 2 + math.pi * k / N                 # top lime: from straight down, round the left, upwards
    wedges.append(f'<path class="w w{k}" d="{wedge(CY1, a, a + math.pi / N)}" style="transform-origin:{CX}px {CY1}px" fill="url(#flT)" mask="url(#cutT)"/>')
    a2 = -math.pi / 2 + math.pi * k / N               # bottom lime: from straight up, round the right, downwards
    wedges.append(f'<path class="w w{k}" d="{wedge(CY2, a2, a2 + math.pi / N)}" style="transform-origin:{CX}px {CY2}px" fill="url(#flB)" mask="url(#cutB)"/>')
x0, y0 = P(CY1, R - RIND, math.pi / 2); x1, y1 = P(CY1, R - RIND, -math.pi / 2)
x2, y2 = P(CY2, R - RIND, -math.pi / 2); x3, y3 = P(CY2, R - RIND, math.pi / 2)
inner = (f'<path class="sp-in" d="M{x0:.2f} {y0:.2f} A{R - RIND} {R - RIND} 0 0 1 {x1:.2f} {y1:.2f} Z M{x2:.2f} {y2:.2f} A{R - RIND} {R - RIND} 0 0 1 {x3:.2f} {y3:.2f} Z" fill="#F7FBEA"/>')
masks = (f'<mask id="cutT" maskUnits="userSpaceOnUse" x="-50" y="-50" width="612" height="612"><rect x="-50" y="-50" width="612" height="612" fill="#fff"/><path d="{lines(CY1, math.pi / 2)}" stroke="#000" stroke-width="{GAP}"/></mask>'
         f'<mask id="cutB" maskUnits="userSpaceOnUse" x="-50" y="-50" width="612" height="612"><rect x="-50" y="-50" width="612" height="612" fill="#fff"/><path d="{lines(CY2, -math.pi / 2)}" stroke="#000" stroke-width="{GAP}"/></mask>')
side = (bot0 - top0) * 1.12
vb = f"{256 - side / 2:.1f} {256 - side / 2:.1f} {side:.1f} {side:.1f}"
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" class="splash-s" aria-hidden="true">
<defs>
<linearGradient id="rindS" gradientUnits="userSpaceOnUse" x1="{CX - R}" y1="{top0}" x2="{CX + R}" y2="{bot0}"><stop offset="0" stop-color="#52BD4A"/><stop offset="1" stop-color="#1F7D33"/></linearGradient>
<radialGradient id="flT" gradientUnits="userSpaceOnUse" cx="{CX}" cy="{CY1}" r="{rf}"><stop offset="0" stop-color="#DDFB94"/><stop offset="1" stop-color="#7CC83A"/></radialGradient>
<radialGradient id="flB" gradientUnits="userSpaceOnUse" cx="{CX}" cy="{CY2}" r="{rf}"><stop offset="0" stop-color="#DDFB94"/><stop offset="1" stop-color="#7CC83A"/></radialGradient>
{masks}</defs>
{inner}
<path class="sp-s" d="{S}" pathLength="100" fill="none" stroke="url(#rindS)" stroke-width="{RIND + 0.6}" stroke-linecap="butt"/>
<path class="sp-c" d="{C}" pathLength="100" fill="none" stroke="#F7FBEA" stroke-width="{PITH + 0.6}" stroke-linecap="butt"/>
<path class="sp-w" d="{W}" pathLength="100" fill="none" stroke="#F7FBEA" stroke-width="{PITH + 0.6}" stroke-linecap="butt"/>
{"".join(wedges)}
</svg>'''
open(os.path.join(ROOT, "app/assets/splash.svg"), "w").write(svg)
# and inline in index.html, so it's on screen the moment the app opens (before any script has loaded)
# (and on the website's landing page, much bigger: index.html)
for page in ("app/index.html", "index.html"):
    ip = os.path.join(ROOT, page); html = open(ip).read()
    a, b = html.index("<!--splash-->"), html.index("<!--/splash-->")
    html = html[:a] + "<!--splash-->" + svg.replace("\n", "") + html[b:]
    open(ip, "w").write(html)
print("splash written")
