# writes a .glb (no other tools needed)
import numpy as np, json, struct
def save(path, nodes, mats, images=()):
    """nodes: {name: (origin, {mat: (V, N, C, T, F)})}; mats: {name: gltf material}; images: [(bytes, mime)]"""
    buf = bytearray(); views, acc, meshes, nds = [], [], [], []
    def put(a, target=None, typ='VEC3', comp=5126, norm=False, mm=None, step=0):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {}), **({'byteStride': step} if step else {})}); buf.extend(a.tobytes()); acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ, **({'normalized': True} if norm else {}), **({} if mm is None else {'min': mm.min(0).tolist(), 'max': mm.max(0).tolist()})}); return len(acc) - 1
    names = list(mats); tex = {n for n, m in mats.items() if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}; q16 = lambda a, bits: np.round(np.clip(a, -1, 1) * (2 ** bits - 1)) / (2 ** bits - 1); four = lambda a: np.c_[a, np.zeros(len(a), a.dtype)]
    for n, (o, ms) in nodes.items():      # a node at the hinge (or hub), and under it the mesh, its places kept as whole numbers from -1 to 1
        prim = []; A = np.concatenate([q[0] for q in ms.values()]) - o; mid = (A.min(0) + A.max(0)) / 2; k = float((A.max(0) - A.min(0)).max() / 2)
        for m, (V, N, C, T, F) in ms.items():
            p = np.round(q16((V - o - mid) / k, 14) * 32767).astype('<i2'); at = {'POSITION': put(four(p), 34962, comp=5122, norm=True, step=8, mm=p), 'NORMAL': put(four(np.round(q16(N, 10) * 32767).astype('<i2')), 34962, comp=5122, norm=True, step=8), 'COLOR_0': put((np.round(np.clip(C, 0, 1) * 4095) / 4095 * 65535 + .5).astype('<u2'), 34962, 'VEC4', 5123, True)}
            if m in tex: at['TEXCOORD_0'] = put((np.round(np.clip(T, 0, 1) * 4095) / 4095 * 65535 + .5).astype('<u2'), 34962, 'VEC2', 5123, True)
            prim.append({'attributes': at, 'indices': put(F.astype('<u2' if len(V) < 65536 else '<u4').ravel(), 34963, 'SCALAR', 5123 if len(V) < 65536 else 5125), 'material': names.index(m)})
        meshes.append({'primitives': prim, 'name': n}); nds.append({'name': n, 'translation': [float(x) for x in o], 'children': [len(nds) + 1]}); nds.append({'name': n + ' mesh', 'mesh': len(meshes) - 1, 'translation': [float(x) for x in mid], 'scale': [k] * 3})
    js = {'asset': {'version': '2.0', 'generator': 'tools/ute'}, 'scene': 0, 'scenes': [{'nodes': list(range(0, len(nds), 2))}], 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'nodes': nds, 'meshes': meshes, 'materials': [{'name': n, **m} for n, m in mats.items()], 'accessors': acc}
    if images:
        js['images'] = []; js['textures'] = []; js['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
        for i, (b, mime) in enumerate(images):
            while len(buf) % 4: buf.append(0)
            views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}); buf.extend(b); js['images'].append({'bufferView': len(views) - 1, 'mimeType': mime}); js['textures'].append({'sampler': 0, 'source': i})
    while len(buf) % 4: buf.append(0)
    js['bufferViews'] = views; js['buffers'] = [{'byteLength': len(buf)}]; j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546c67, 2, 12 + 8 + len(j) + 8 + len(buf)) + struct.pack('<II', len(j), 0x4e4f534a) + j + struct.pack('<II', len(buf), 0x4e4942) + bytes(buf))
def weld(parts):      # join a list of (V, N, C, T, F), corners that match exactly shared
    V, N, C, T, F, n = [], [], [], [], [], 0
    for v, a, c, t, f in parts: V.append(v); N.append(a); C.append(c); T.append(t); F.append(f + n); n += len(v)
    V, N, C, T, F = map(np.concatenate, (V, N, C, T, F)); k = np.concatenate([np.round(V * 2e4), np.round(N * 200), np.round(C * 2000), np.round(T * 4096)], 1).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; A = V[i][F]; ok = (np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) > 1e-9) & (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F = F[ok]; u = np.unique(F); m = np.zeros(len(i), int); m[u] = np.arange(len(u)); i = i[u]; return V[i], N[i], C[i], T[i], m[F]
