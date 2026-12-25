"""Builds every Smart Cart logo and icon file from one drawing of the lime S.
Run: python3 tools/build_icons.py  (needs: pip install playwright pillow && playwright install chromium)"""
import math, os, json
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = 10; R = 12 * U; N = 5; CX = 256; RIND = U; PITH = U; GAP = U
O = RIND                                   # the halves overlap by exactly one peel, so the peels join
CY1 = 256 - (4 * R - O) / 2 + R; CY2 = CY1 + 2 * R - O
TOP, BOT = CY1 - R, CY2 + R

def P(cx, cy, r, a): return (cx + r * math.cos(a), cy + r * math.sin(a))
def half(cy, r, a0):
    x0, y0 = P(CX, cy, r, a0); x1, y1 = P(CX, cy, r, a0 + math.pi)
    return f'M{x0:.3f} {y0:.3f} A{r} {r} 0 0 1 {x1:.3f} {y1:.3f} Z'

def mark(mono=None, pre="s", solid=False):
    """The lime S as SVG elements in a 512 box. mono = a single color (for badges and tinted icons)."""
    out = ''
    if not mono:
        out += (f'<defs><linearGradient id="{pre}rind" gradientUnits="userSpaceOnUse" x1="{CX-R}" y1="{TOP}" x2="{CX+R}" y2="{BOT}">'
                f'<stop offset="0" stop-color="#52BD4A"/><stop offset="1" stop-color="#1F7D33"/></linearGradient></defs>')
    for i, (cy, a0) in enumerate(((CY1, math.pi / 2), (CY2, -math.pi / 2))):
        rf = R - RIND - PITH
        lines = ' '.join(f'M{CX} {cy:.3f} L{P(CX,cy,R+5,a0+math.pi*k/N)[0]:.3f} {P(CX,cy,R+5,a0+math.pi*k/N)[1]:.3f}' for k in range(1, N))
        mid = f'{pre}seg{i}'
        if mono and solid:   # a plain silhouette for tiny sizes (notification badge)
            out += f'<path d="{half(cy,R,a0)}" fill="{mono}"/>'; continue
        if mono:   # one color: rind + wedges, the white parts become see-through
            out += (f'<mask id="{mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="{half(cy,R,a0)}" fill="#fff"/>'
                    f'<path d="{half(cy,R-RIND,a0)}" fill="#000"/><path d="{half(cy,rf,a0)}" fill="#fff"/>'
                    f'<path d="{lines}" stroke="#000" stroke-width="{GAP}"/></mask><path d="{half(cy,R,a0)}" fill="{mono}" mask="url(#{mid})"/>')
            continue
        out += (f'<defs><radialGradient id="{pre}fl{i}" gradientUnits="userSpaceOnUse" cx="{CX}" cy="{cy:.3f}" r="{rf}">'
                f'<stop offset="0" stop-color="#DDFB94"/><stop offset="1" stop-color="#7CC83A"/></radialGradient>'
                f'<mask id="{mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><path d="{half(cy,rf,a0)}" fill="#fff"/>'
                f'<path d="{lines}" stroke="#000" stroke-width="{GAP}"/></mask></defs>'
                f'<path d="{half(cy,R,a0)}" fill="url(#{pre}rind)"/><path d="{half(cy,R-RIND,a0)}" fill="#F7FBEA"/>'
                f'<path d="{half(cy,rf,a0)}" fill="url(#{pre}fl{i})" mask="url(#{mid})"/>')
    return out

BG = ('<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C2C2C"/><stop offset="1" stop-color="#000"/></linearGradient></defs>'
      '<rect width="512" height="512" fill="url(#bg)"/>')
def svg(body, vb="0 0 512 512"): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{body}</svg>'
def scaled(body, k): return f'<g transform="translate(256 256) scale({k}) translate(-256 -256)">{body}</g>'

def square_vb(pad):   # a square box around the S with some padding
    side = (BOT - TOP) * pad; return f'{256-side/2:.3f} {256-side/2:.3f} {side:.3f} {side:.3f}'

FILES = {
    # in the app and the browser tab: transparent
    "app/assets/logo.svg": svg(mark(), f'{CX-R} {TOP} {2*R} {BOT-TOP}'),
    "app/assets/favicon.svg": svg(mark(), square_vb(1.06)),
    # the app icon: the S on the black gradient (main iPhone icon, Android, home-screen web app)
    "app/assets/icon-app.svg": svg(BG + scaled(mark(), 0.86)),
    "app/assets/icon-maskable.svg": svg(BG + scaled(mark(), 0.66)),          # Android crops to a circle: keep inside the safe zone
    "app/assets/icon-dark.svg": svg(scaled(mark(), 0.86)),                     # iOS 18 dark icon: transparent, iOS adds its own dark backdrop
    "app/assets/icon-tinted.svg": svg(scaled(mark("#FFFFFF"), 0.86)),          # iOS 18 tinted icon: one color, iOS tints it
    "app/assets/icon-mono.svg": svg(scaled(mark("#FFFFFF"), 0.66)),            # Android themed icon
    "app/assets/icon-badge.svg": svg(scaled(mark("#FFFFFF", solid=True), 0.9)),  # notification badge: a plain white S
}
PNG = [  # (svg, out path, size, transparent)
    ("app/assets/favicon.svg", "app/assets/icons/favicon-32.png", 32, True), ("app/assets/favicon.svg", "app/assets/icons/favicon-48.png", 48, True),
    ("app/assets/favicon.svg", "app/assets/icons/logo-512.png", 512, True), ("app/assets/favicon.svg", "app/assets/icons/logo-2048.png", 2048, True),
    ("app/assets/icon-app.svg", "app/assets/icons/icon-180.png", 180, False), ("app/assets/icon-app.svg", "app/assets/icons/icon-192.png", 192, False),
    ("app/assets/icon-app.svg", "app/assets/icons/icon-512.png", 512, False), ("app/assets/icon-maskable.svg", "app/assets/icons/maskable-512.png", 512, False),
    ("app/assets/icon-badge.svg", "app/assets/icons/badge-96.png", 96, True),
    ("app/assets/icon-app.svg", "native/ios/AppIcon.appiconset/icon-1024.png", 1024, False),
    ("app/assets/icon-dark.svg", "native/ios/AppIcon.appiconset/icon-1024-dark.png", 1024, True),
    ("app/assets/icon-tinted.svg", "native/ios/AppIcon.appiconset/icon-1024-tinted.png", 1024, True),
    ("app/assets/icon-maskable.svg", "native/android/res/mipmap-xxxhdpi/ic_launcher_round.png", 192, False),
    ("app/assets/icon-app.svg", "native/android/res/mipmap-xxxhdpi/ic_launcher.png", 192, False),
    ("app/assets/icon-app.svg", "native/android/playstore-512.png", 512, False),
]
# Android adaptive icon layers are 108dp with the middle 72dp visible: foreground is the S alone (transparent)
FILES["native/android/foreground.svg"] = svg(scaled(mark(), 0.56))
FILES["native/android/monochrome.svg"] = svg(scaled(mark("#FFFFFF"), 0.56))
PNG += [("native/android/foreground.svg", "native/android/res/mipmap-xxxhdpi/ic_launcher_foreground.png", 432, True),
        ("native/android/monochrome.svg", "native/android/res/mipmap-xxxhdpi/ic_launcher_monochrome.png", 432, True),
        ("app/assets/icon-badge.svg", "native/android/res/drawable-xxxhdpi/ic_stat_smart_cart.png", 96, True)]

for p, s in FILES.items():
    os.makedirs(os.path.join(ROOT, os.path.dirname(p)), exist_ok=True); open(os.path.join(ROOT, p), "w").write(s)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for src, out, size, clear in PNG:
        pg = b.new_page(viewport={"width": size, "height": size})
        body = open(os.path.join(ROOT, src)).read().replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
        pg.set_content(f'<html><body style="margin:0;background:transparent">{body}</body></html>')
        dst = os.path.join(ROOT, out); os.makedirs(os.path.dirname(dst), exist_ok=True)
        pg.screenshot(path=dst, omit_background=clear); pg.close()
        if not clear: Image.open(dst).convert("RGB").save(dst)   # the App Store rejects icons with transparency
    b.close()
ico = Image.open(os.path.join(ROOT, "app/assets/icons/logo-512.png")); ico.save(os.path.join(ROOT, "app/favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
# iOS asset catalog: light (black gradient), dark (transparent) and tinted, single 1024 size (Xcode 15+/iOS 18)
json.dump({"images": [
    {"filename": "icon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"},
    {"appearances": [{"appearance": "luminosity", "value": "dark"}], "filename": "icon-1024-dark.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"},
    {"appearances": [{"appearance": "luminosity", "value": "tinted"}], "filename": "icon-1024-tinted.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
    "info": {"author": "xcode", "version": 1}}, open(os.path.join(ROOT, "native/ios/AppIcon.appiconset/Contents.json"), "w"), indent=2)
print("icons built")
