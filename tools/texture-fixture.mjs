// Build an asymmetric calibration pattern. Four distinct colors expose UV flips.
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
export function beacon(format = "png") {
  const source = readFileSync("tools/fixtures/beacon.glb");
  const end = 20 + source.readUInt32LE(12);
  const doc = JSON.parse(source.subarray(20, end).toString());
  const image = new PNG({ width: 64, height: 64 });
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const color =
        y < 18
          ? [255, 171, 68]
          : x < 27
            ? [31, 166, 197]
            : y < 46
              ? [91, 249, 204]
              : [203, 89, 165];
      image.data.set([...color, 255], 4 * (64 * y + x));
    }
  const pixels =
    format === "png" ? PNG.sync.write(image) : jpeg.encode(image, 95).data;
  const uv = Buffer.from(
    new Float32Array(
      Array.from({ length: 4 }, () => [
        0.5, 0, 1, 0.5, 0, 0.5, 0.5, 1, 0, 0.5, 1, 0.5,
      ]).flat(),
    ).buffer,
  );
  const bin = Buffer.concat([source.subarray(end + 8), uv, pixels]);
  doc.bufferViews.push(
    {
      buffer: 0,
      byteOffset: source.length - end - 8,
      byteLength: uv.length,
      target: 34962,
    },
    {
      buffer: 0,
      byteOffset: bin.length - pixels.length,
      byteLength: pixels.length,
    },
  );
  doc.accessors.push({
    bufferView: 1,
    componentType: 5126,
    count: 24,
    type: "VEC2",
  });
  doc.meshes[0].primitives[0].attributes.TEXCOORD_0 = 1;
  doc.images = [{ bufferView: 2, mimeType: "image/" + format }];
  doc.textures = [{ source: 0 }];
  doc.materials[0].pbrMetallicRoughness = { baseColorTexture: { index: 0 } };
  doc.buffers[0].byteLength = bin.length;
  const chunk = (data, type, pad = 0) => {
    const header = Buffer.alloc(8);
    const body = Buffer.concat([
      data,
      Buffer.alloc((4 - (data.length % 4)) % 4, pad),
    ]);
    header.writeUInt32LE(body.length);
    header.write(type, 4);
    return Buffer.concat([header, body]);
  };
  const result = Buffer.concat([
    source.subarray(0, 12),
    chunk(Buffer.from(JSON.stringify(doc)), "JSON", 32),
    chunk(bin, "BIN"),
  ]);
  result.writeUInt32LE(result.length, 8);
  return result;
}
if (import.meta.main) writeFileSync("game/models/beacon.glb", beacon());
