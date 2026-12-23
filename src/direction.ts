/**
 * Which way does time run? A path and its reverse have the same length, so this needs a
 * cue that is not symmetric.
 *
 * Lossy video encoders spend many bits on a key frame and fewer on the frames predicted
 * from it, so fine detail jumps up sharply once per group of pictures and then drifts
 * down. Played forwards, the steps in sharpness are therefore positively skewed: a few
 * big rises, many small falls. It says nothing about lossless or all-intra sources.
 */
import type { Frame } from './frames.ts';

export function skew(frames: Frame[], order: number[], dist: Float32Array): number {
  const n = frames.length;
  const steps = order.slice(1).map((b, i) => ({
    gap: dist[order[i] * n + b],
    rise: frames[b].sharpness - frames[order[i]].sharpness,
  }));
  const typical = [...steps].map(s => s.gap).sort((a, b) => a - b)[steps.length >> 1] ?? 0;
  // A change of shot changes sharpness for reasons that have nothing to do with time.
  const rises = steps.filter(s => s.gap <= typical * 3 + 1).map(s => s.rise);
  if (!rises.length) return 0;
  const mean = rises.reduce((a, b) => a + b, 0) / rises.length;
  const variance = rises.reduce((a, b) => a + (b - mean) ** 2, 0) / rises.length;
  if (variance === 0) return 0;
  return rises.reduce((a, b) => a + (b - mean) ** 3, 0) / rises.length / variance ** 1.5;
}
