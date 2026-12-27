"""Transfer paint and dried mud from the original Ranger photo mesh to new panels."""
import io
import json
import struct

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree


class Finish:
    def __init__(self, path):
        data = path.read_bytes()
        length = struct.unpack_from('<I', data, 12)[0]
        doc = json.loads(data[20:20 + length])
        def view(index):
            info = doc['bufferViews'][index]
            start = 28 + length + info.get('byteOffset', 0)
            return data[start:start + info['byteLength']]

        # The old GLB has a single body, with duplicated vertices at UV seams.
        points = np.frombuffer(view(0), '<f4').reshape(-1, 3).astype(float)
        uv = np.frombuffer(view(1), '<f4').reshape(-1, 2)
        atlas = np.asarray(Image.open(io.BytesIO(view(doc['images'][0]['bufferView']))))
        u, v = np.minimum((uv * atlas.shape[1::-1]).astype(int), np.array(atlas.shape[1::-1])-1).T
        self.rgb = atlas[v, u, :3].astype(float)/255
        # Align the bed centreline with +Z and level the top edge of the tray.
        x, y, z = points.copy().T
        points[:, 0] = x - .057*(z-1.56)
        points[:, 1] = y + .019*(z-.96)
        points[:, 2] = z + .057*x
        self.tree = cKDTree(points)

    def colour(self, xyz, tint):
        # Average neighbours on the same side of the vehicle. Fall back to
        # the underlying paint around missing or badly reflected surfaces.
        distance, index = self.tree.query(xyz, k=5)
        weight = 1/(.00015+distance**2)
        rgb = np.sum(self.rgb[index]*weight[..., None], axis=1)/weight.sum(1)[:, None]
        # Suppress highlights from the carport and pale dust blown out by
        # the scan camera. Glass and chrome have their own reflections.
        rgb = np.clip(rgb, .12, .69)**2.2
        rgb *= np.minimum(1, .26/rgb.mean(axis=1,keepdims=True))
        amount = np.clip(1.25-7*distance[:, 0], 0, .75)[:, None]
        # The tailgate in particular was facing the sun.
        amount[xyz[:, 2] < -.5] *= .32
        return amount*rgb + (1-amount)*tint
