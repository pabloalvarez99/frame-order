import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const W = 96;
export const H = 54;

export interface Frame {
  name: string;
  /** W x H RGB thumbnail, used to compare frames. */
  thumb: Uint8Array;
  /** Mean absolute Laplacian at (near) full size: how much fine detail survived encoding. */
  sharpness: number;
}

async function load(dir: string, name: string): Promise<Frame> {
  const path = join(dir, name);
  const thumb = await sharp(path).removeAlpha().toColourspace('srgb').resize(W, H, { fit: 'fill' }).raw().toBuffer();
  const { data, info } = await sharp(path)
    .resize({ width: 640, withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let sum = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * channels;
      const lap = 4 * data[i] - data[i - channels] - data[i + channels]
        - data[i - width * channels] - data[i + width * channels];
      sum += Math.abs(lap);
    }
  }
  return { name, thumb, sharpness: sum / Math.max(1, (width - 2) * (height - 2)) };
}

export async function loadFrames(dir: string): Promise<Frame[]> {
  // Sorted so that the same input always gives the same output.
  const names = readdirSync(dir).filter(n => n.toLowerCase().endsWith('.png')).sort();
  const frames: Frame[] = [];
  for (let i = 0; i < names.length; i += 8) {
    frames.push(...await Promise.all(names.slice(i, i + 8).map(n => load(dir, n))));
  }
  return frames;
}
