# builds Madman's ute: python3 make.py raw.glb, then node pack.mjs raw.glb ../../ute-v2.glb (see the README here)
import sys, time, numpy as np; t0 = time.time()
from lib import *; import body, glb
import cab, nose, atlas, tray, wheel, inside, light
cab.UV.update(atlas.UV); K = Kit(); cnt = lambda: sum(len(f[4]) for v in K.m.values() for f in v); info = body.build(K); c_ = [('body', cnt())]
for n_, f_ in (('cab', lambda: cab.build(K, info)), ('nose', lambda: nose.build(K, info)), ('tray', lambda: tray.build(K, info)), ('inside', lambda: inside.build(K, info)), ('wheel', lambda: wheel.build(K))): f_(); c_.append((n_, cnt()))
print('faces by part', {b[0]: b[1] - a[1] for a, b in zip([('', 0)] + c_, c_)}); print('shapes', round(time.time() - t0, 1), 's')
pbr = lambda c=1, r=.5, m=0, **k: {'pbrMetallicRoughness': {'baseColorFactor': [c, c, c, 1], 'metallicFactor': m, 'roughnessFactor': r}, **k}
MATS = {'paint': pbr(1, .3), 'trim': pbr(1, .62), 'alloy': pbr(1, .42, .65), 'chrome': pbr(1, .14, 1), 'glass': pbr(1, .05, alphaMode='BLEND'), 'decal': {'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .35}}}
O = {'door_FL': (.88, 0, 2.61), 'door_FR': (-.88, 0, 2.61), 'door_RL': (.88, 0, 1.565), 'door_RR': (-.88, 0, 1.565)}; N = {}
for (n, m), parts in K.m.items(): N.setdefault(n, (np.array(O.get(n, (0, 0, 0)), float), {}))[1][m] = glb.weld(parts)
WH = [(-.7749, .3875, 3.1672), (.7749, .3875, 3.1672), (-.7802, .3875, 0), (.7802, .3875, 0)]
solid = [(n, (q[0], q[4])) for n, (o, ms) in N.items() if n != 'wheel' for m, q in ms.items() if m != 'glass']; wv, wf = N['wheel'][1]['trim'][0], N['wheel'][1]['trim'][4]; tyres = [(wv * [np.sign(x), 1, 1] + [x, y, z], wf) for x, y, z in WH]; allw = [q for n, q in solid] + tyres; bare = [q for n, q in solid if n != 'box'] + tyres
for n, (o, ms) in N.items():
    for m, q in ms.items():
        if m == 'glass': continue
        a = light.ao(q[0], q[1], [(wv, wf)] if n == 'wheel' else allw, reach=.35 if n == 'wheel' else 1.1, ground=0 if n == 'wheel' else .22); a = np.clip(a, 0, 1)
        if n == 'body': a = np.maximum(a, .55 * np.clip(light.ao(q[0], q[1], bare, reach=1.1, ground=.22), 0, 1))      # (so there's no black hole where the toolbox stood when it's off)
        k = .45 if m == 'chrome' else .55 if m == 'decal' and n in ('body', 'box') else 1. if n in ('body', 'box') else .8 if n == 'wheel' else .85; q[2][:, :3] *= (1 - k + k * (a * 1.06).clip(0, 1) ** 1.15)[:, None]
print('light', round(time.time() - t0, 1), 's')
N.setdefault('steer', None); N = {k: v for k, v in N.items() if v}; c = info['steer'][0]; N['steer'] = (c, N['steer'][1]); print('steering wheel turns about', np.round(info['steer'][1], 4), 'at', np.round(c, 3)); print({k: [list(np.round(p, 3)) for p in info[k]] for k in ('tail', 'work', 'spots')}, 'headlight', np.round(info['headlight'], 3))
for n, (o, ms) in N.items(): print(n, {m: (len(q[0]), len(q[4])) for m, q in ms.items()})
print('faces in all', sum(len(q[4]) for o, ms in N.values() for q in ms.values())); used = {m for o, ms in N.values() for m in ms}; glb.save(sys.argv[1], N, {m: v for m, v in MATS.items() if m in used}, [atlas.image(info)]); print(round(time.time() - t0, 1), 's')
