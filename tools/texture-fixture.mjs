// Build an asymmetric calibration pattern. Four distinct colors expose UV flips.
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
export function beacon(format = "png", lit = false) {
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
  let bin = Buffer.concat([source.subarray(end + 8), uv, pixels]);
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
  if (lit) {
    const append = (bytes) => {
      const pad = Buffer.alloc((4 - (bin.length % 4)) % 4);
      const bufferView =
        doc.bufferViews.push({
          buffer: 0,
          byteOffset: bin.length + pad.length,
          byteLength: bytes.length,
        }) - 1;
      bin = Buffer.concat([bin, pad, bytes]);
      return bufferView;
    };
    const pattern = (pixel) => {
      const img = new PNG({ width: 64, height: 64 });
      for (let i = 0; i < 4096; i++)
        img.data.set([...pixel(i % 64, i >> 6), 255], i * 4);
      const source =
        doc.images.push({
          bufferView: append(PNG.sync.write(img)),
          mimeType: "image/png",
        }) - 1;
      return { index: doc.textures.push({ source }) - 1 };
    };
    const pos = new Float32Array(
      source.buffer,
      source.byteOffset + end + 8,
      72,
    );
    const normals = [],
      tangents = [];
    for (let i = 0; i < 72; i += 9) {
      const [x, y, z] = pos.slice(i, i + 3);
      const [a, b, c, d, e, f] = Array.from(
        pos.slice(i + 3, i + 9),
        (v, k) => v - [x, y, z][k % 3],
      );
      const n = [b * f - c * e, c * d - a * f, a * e - b * d];
      const tangent = [a - d, b - e, c - f].map((v) => v * Math.sign(y));
      for (let j = 0; j < 3; j++) {
        normals.push(...n.map((v) => v / Math.hypot(...n)));
        tangents.push(...tangent.map((v) => v / Math.hypot(...tangent)), -1);
      }
    }
    doc.meshes[0].primitives[0].attributes.NORMAL =
      doc.accessors.push({
        bufferView: append(Buffer.from(new Float32Array(normals).buffer)),
        componentType: 5126,
        count: 24,
        type: "VEC3",
      }) - 1;
    doc.bufferViews.at(-1).target = 34962;
    doc.meshes[0].primitives[0].attributes.TANGENT =
      doc.accessors.push({
        bufferView: append(Buffer.from(new Float32Array(tangents).buffer)),
        componentType: 5126,
        count: 24,
        type: "VEC4",
      }) - 1;
    doc.bufferViews.at(-1).target = 34962;
    delete doc.extensionsUsed;
    const mat = doc.materials[0];
    delete mat.extensions;
    mat.pbrMetallicRoughness.metallicRoughnessTexture = pattern((x, y) => [
      255,
      y < 32 ? 100 : 200,
      x < 32 ? 175 : 30,
    ]);
    mat.normalTexture = pattern((x) => [x % 12 < 6 ? 144 : 112, 128, 254]);
    mat.emissiveTexture = pattern((x, y) =>
      y > 28 && y < 35 ? [30, 215, 195] : [0, 0, 0],
    );
    mat.emissiveFactor = [1, 1, 1];
  }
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
