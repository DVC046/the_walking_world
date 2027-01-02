// A textured asset's glb, meshopt-compressed for the download (EXT_meshopt_compression; the client's
// loader decodes it). The kit's own untextured models stay as they are: small, and pinned by their bytes.
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { mendPaint } from './mend';

/** `mend`: its torn paint mended first (mend.ts), for the game; a source is kept as it was imported. */
export async function compressGlb(bytes: Uint8Array, mend = false): Promise<Uint8Array> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });
  const doc = (await io.readBinary(bytes)).setLogger(new Logger(Logger.Verbosity.WARN));
  // A carved rework is unwrapped anew (bake.ts): nothing of it is torn.
  const carved = doc
    .getRoot()
    .listMaterials()
    .some((m) => m.getNormalTexture());
  if (mend && !carved) await mendPaint(doc);
  // Vertices in the order the triangles use them: what compresses and draws best. No quantization: it
  // would move the nodes the clips turn.
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  return io.writeBinary(doc);
}
