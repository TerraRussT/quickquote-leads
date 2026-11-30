"""Turn the 3060's photo-renders into the website's pictures (run with plain Python 3, not Blender).

    python3 compose_site.py --renders photo-renders --photos ../photo --masks masks --out site-renders
    python3 compose_site.py --mount freestanding --renders photo-renders-freestanding --photos ../photo --masks masks-freestanding --out site-renders

For each view it writes, as 1600 x 1195 WebP:
  base pictures   <prefix>-<view>-l<0|50|100>-<day|dusk>[_dark].webp   photo + roof (lights off at dusk)
  light to add    <prefix>-<view>-add-<strip|down|heaters>.webp         what each light adds at dusk
  overlays        <prefix>-<view>-layer-<screen-front|screen-left|screen-right|fan|heaters|heaters-dusk>.webp
  masks           <prefix>-<view>-l<louver>_mask.png                    red = frame, green = louvers
and manifest.json. Anything not rendered yet is skipped, and the site leaves that option out."""
import argparse, json, os
import numpy as np
from PIL import Image

VIEWS = {'front': 'front', 'corner': 'corner', 'eye': 'side', 'under': 'under', 'above': 'above'}  # site view -> photo name
OW, OH = 1600, 1195
FABRIC_ALBEDO = 0.22

ap = argparse.ArgumentParser()
ap.add_argument('--renders', required=True); ap.add_argument('--photos', required=True)
ap.add_argument('--masks', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--only', default='')
ap.add_argument('--mount', default='attached')
o = ap.parse_args()
PREFIX = 'traditional-%s-medium' % o.mount
os.makedirs(o.out, exist_ok=True)
R = lambda f: os.path.join(o.renders, f)


def load(p, mode='RGBA'):
    return np.asarray(Image.open(p).convert(mode).resize((OW, OH), Image.LANCZOS)).astype(np.float32) / 255


def save(a, name, alpha=None):
    a = np.clip(a, 0, 1)
    if alpha is not None: a = np.concatenate([a, np.clip(alpha, 0, 1)], 2)
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(o.out, name), 'WEBP', quality=80, method=6)


lin = lambda c: np.power(np.clip(c, 0, 1), 2.2)
srgb = lambda c: np.power(np.clip(c, 0, 1), 1 / 2.2)
WARM = np.array([1.0, 0.8, 0.55]); HEAT = np.array([1.0, 0.55, 0.25])


def dusk_tone(rgb):
    """Blender's dusk roof sits a little bright and warm against the photos' dusk: tone it down,
    but keep the light fittings themselves (near white) bright."""
    lum = rgb.mean(2, keepdims=True)
    return np.clip(rgb * np.where(lum > 0.93, 1.0, 0.72) * np.array([0.95, 0.97, 1.04]), 0, 1)


def glow(name):
    p = R(name)
    if not os.path.exists(p): return None
    g = np.load(p).astype(np.float32).mean(2)
    return np.asarray(Image.fromarray(g).resize((OW, OH), Image.BILINEAR))[..., None]


def over(photo, layer_path, dusk=False):
    L = load(layer_path); a = L[..., 3:]; rgb = dusk_tone(L[..., :3]) if dusk else L[..., :3]
    return photo * (1 - a) + rgb * a


items, options = {}, {}
for view, src in VIEWS.items():
    if o.only and view != o.only: continue
    day_p, dusk_p = os.path.join(o.photos, 'colonial-%s-day.jpg' % src), os.path.join(o.photos, 'colonial-%s-dusk.jpg' % src)
    if not os.path.exists(day_p): continue
    day, dusk = load(day_p, 'RGB'), load(dusk_p, 'RGB')
    pre = '%s-%s' % (PREFIX, view)
    got = []
    for lv in (0, 50, 100):
        base = '%s-l%d' % (pre, lv)
        times = []
        for fr, suf in (('light', ''), ('dark', '_dark')):
            f = R('colonial-%s-day-day-l%d-%s.png' % (src, lv, fr))
            if os.path.exists(f):
                save(over(day, f), '%s-day%s.webp' % (base, suf)); times.append('day')
            f = R('colonial-%s-dusk-dusk-l%d-%s.png' % (src, lv, fr))
            if os.path.exists(f):
                save(over(dusk, f, dusk=True), '%s-dusk%s.webp' % (base, suf)); times.append('dusk')
        m = os.path.join(o.masks, 'colonial-%s-l%d_mask.png' % (src, lv))
        if times and os.path.exists(m):
            Image.open(m).convert('RGB').resize((OW, OH), Image.LANCZOS).save(os.path.join(o.out, base + '_mask.png'), optimize=True)
            items[base] = sorted(set(times))
    # lights: what each adds at dusk = (photo lit by it + roof with it on) - (photo + roof off)
    off_layer = R('colonial-%s-dusk-dusk-l50-light.png' % src)
    if os.path.exists(off_layer):
        off = lin(over(dusk, off_layer, dusk=True))
        for kind in ('strip', 'down'):
            on_layer = R('colonial-%s-dusk-duskon-l50-light-%s.png' % (src, kind))
            g = glow('colonial-%s-dusk-duskon-l50-light-%s_glow.npy' % (src, kind))
            if not os.path.exists(on_layer): continue
            lit = lin(dusk) * (1 + (0.4 * g * WARM if g is not None else 0))
            on = lin(over(srgb(lit), on_layer, dusk=True))
            save(srgb(np.maximum(on - off, 0)), '%s-add-%s.webp' % (pre, kind)); got.append('add-' + kind)
    g = glow('colonial-%s-dusk-duskon-layer-heaters_glow.npy' % src)
    if g is not None:
        # the glow falls on the patio and wall, not on the roof, posts or furniture in front of them
        # (without this, the photo behind showed through them: a see-through post)
        cover = load(off_layer)[..., 3:] if os.path.exists(off_layer) else 0
        save(srgb(lin(dusk) * 0.4 * g * HEAT * (1 - cover)), '%s-add-heaters.webp' % pre); got.append('add-heaters')
    # overlays
    for layer, f, dk in (('screen-front', 'day-day-layer-screen-front', False), ('screen-left', 'day-day-layer-screen-left', False),
                         ('screen-right', 'day-day-layer-screen-right', False), ('screen-back', 'day-day-layer-screen-back', False), ('fan', 'day-day-layer-fan', False),
                         ('heaters', 'day-day-layer-heaters', False), ('heaters-dusk', 'dusk-duskon-layer-heaters', True)):
        p = R('colonial-%s-%s.png' % (src, f))
        if not os.path.exists(p): continue
        L = load(p); rgb = dusk_tone(L[..., :3]) if dk else L[..., :3]
        save(rgb, '%s-layer-%s.webp' % (pre, layer), alpha=L[..., 3:]); got.append('layer-' + layer)
    options[pre] = got
    print(view, 'louvers', [k for k in items if k.startswith(pre)], 'options', got)

mp = os.path.join(o.out, 'manifest.json')
if os.path.exists(mp):
    old = json.load(open(mp)); items = {**old.get('items', {}), **items}; options = {**old.get('options', {}), **options}
man = dict(version=3, w=OW, h=OH, light_albedo=0.80, dark_albedo=0.06, fabric_albedo=FABRIC_ALBEDO,
           times={'day': 13.0, 'dusk': 20.25}, sizes={'medium': [14, 13]}, views=list(VIEWS), items=items, options=options)
json.dump(man, open(os.path.join(o.out, 'manifest.json'), 'w'), indent=0)
print('done:', len(os.listdir(o.out)), 'files')
