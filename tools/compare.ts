import type { PNG } from "pngjs";
export function compare(
  a: PNG,
  b: PNG,
  diff: PNG,
  region: number[],
  limit: number,
) {
  const [left, top, right, bottom] = region;
  let changed = 0,
    total = 0,
    low = [255, 255, 255],
    high = [0, 0, 0];
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const i = (y * a.width + x) * 4;
      let delta = 0;
      for (let c = i; c < i + 3; c++) {
        delta = Math.max(delta, Math.abs(a.data[c] - b.data[c]));
        low[c - i] = Math.min(low[c - i], a.data[c]);
        high[c - i] = Math.max(high[c - i], a.data[c]);
      }
      if (delta > 24) changed++;
      total++;
      diff.data.set([delta, 0, delta, 255], i);
    }
  const fraction = total ? changed / total : 1;
  return {
    region,
    total,
    changed,
    fraction,
    limit,
    pass:
      total >= 64 && high.some((v, k) => v - low[k] > 8) && fraction <= limit,
  };
}
