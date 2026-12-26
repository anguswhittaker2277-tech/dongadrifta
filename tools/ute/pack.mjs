// Pack the ute for the web: corners and faces put in the order that squashes best, the picture sheet as WebP, all of it
// meshopt-compressed. The game finds the parts by name, so nothing gets merged or pruned.
// node pack.mjs in.glb out.glb   (needs @gltf-transform/{core,extensions,functions}@4, meshoptimizer, sharp)
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
const [,, inp, out] = process.argv; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp); doc.setLogger(new Logger(Logger.Verbosity.WARN));
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const ix = new Uint32Array(p.getIndices().getArray()), [to] = MeshoptEncoder.reorderMesh(ix, true, true);
  p.getIndices().setArray(ix.length && Math.max(...to) > 65535 ? ix : new Uint16Array(ix));
  for (const a of p.listAttributes()) { const src = a.getArray(), k = a.getElementSize(), dst = src.slice(); for (let i = 0; i < to.length; i++) for (let j = 0; j < k; j++) dst[to[i] * k + j] = src[i * k + j]; a.setArray(dst); }
}
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 90 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc);
