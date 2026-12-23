import { type Frame, W, H } from './frames.ts';

const BLOCK = 6;
const SEARCH = 4;

function pixelDistance(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

/** L1 error after letting every block of `a` move a few pixels to find its match in `b`. */
function motionDistance(a: Uint8Array, b: Uint8Array): number {
  let total = 0;
  for (let by = 0; by + BLOCK <= H; by += BLOCK) {
    for (let bx = 0; bx + BLOCK <= W; bx += BLOCK) {
      let best = Infinity;
      for (let dy = -SEARCH; dy <= SEARCH; dy++) {
        if (by + dy < 0 || by + dy + BLOCK > H) continue;
        for (let dx = -SEARCH; dx <= SEARCH; dx++) {
          if (bx + dx < 0 || bx + dx + BLOCK > W) continue;
          // A small cost per pixel of movement breaks ties in favour of staying put.
          let err = (Math.abs(dx) + Math.abs(dy)) * BLOCK * BLOCK * 0.25;
          for (let y = 0; y < BLOCK && err < best; y++) {
            let p = ((by + y) * W + bx) * 3;
            let q = ((by + y + dy) * W + bx + dx) * 3;
            for (let k = 0; k < BLOCK * 3; k++) err += Math.abs(a[p++] - b[q++]);
          }
          if (err < best) best = err;
        }
      }
      total += best;
    }
  }
  return total / (Math.floor(W / BLOCK) * BLOCK * Math.floor(H / BLOCK) * BLOCK * 3);
}

export function nearest(dist: Float32Array, n: number, k: number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => j)
      .filter(j => j !== i)
      .sort((x, y) => dist[i * n + x] - dist[i * n + y])
      .slice(0, k));
}

/**
 * Plain pixel difference for every pair, then motion compensation for the pairs that could
 * plausibly be neighbours. Block matching every pair would be far too slow.
 */
export function distanceMatrix(frames: Frame[], k = 16): Float32Array {
  const n = frames.length;
  const dist = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      dist[i * n + j] = dist[j * n + i] = pixelDistance(frames[i].thumb, frames[j].thumb);
    }
  }
  const candidates = nearest(dist, n, k);
  const done = new Set<number>();
  const refined: [number, number, number][] = [];
  candidates.forEach((list, i) => {
    for (const j of list) {
      const key = Math.min(i, j) * n + Math.max(i, j);
      if (done.has(key)) continue;
      done.add(key);
      const motion = (motionDistance(frames[i].thumb, frames[j].thumb)
        + motionDistance(frames[j].thumb, frames[i].thumb)) / 2;
      // Keep some of the raw difference: block matching alone forgives too much.
      refined.push([i, j, 0.7 * motion + 0.3 * dist[i * n + j]]);
    }
  });
  for (const [i, j, d] of refined) dist[i * n + j] = dist[j * n + i] = d;
  return dist;
}
