import { loadFrames } from './frames.ts';
import { distanceMatrix } from './distance.ts';
import { shortestPath } from './path.ts';
import { skew } from './direction.ts';

const frames = await loadFrames(process.argv[2] ?? '/frames');
const dist = distanceMatrix(frames);
const order = shortestPath(dist, frames.length);
if (skew(frames, order, dist) < 0) order.reverse();
process.stdout.write(order.map(i => frames[i].name + '\n').join(''));
