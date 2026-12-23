/**
 * Shortest Hamiltonian path: the order in which neighbouring frames differ the least.
 * Greedy edge matching to start, then 2-opt and Or-opt until nothing improves.
 * A dummy node at distance 0 from everything turns the open path into a closed tour.
 */
import { nearest } from './distance.ts';

function greedy(dist: Float32Array, n: number): number[] {
  const edges: [number, number, number][] = [];
  nearest(dist, n, 24).forEach((list, i) => {
    for (const j of list) edges.push([dist[i * n + j], i, j]);
  });
  edges.sort((a, b) => a[0] - b[0]);
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  const links: number[][] = Array.from({ length: n }, () => []);
  const join = (i: number, j: number) => {
    if (links[i].length > 1 || links[j].length > 1 || find(i) === find(j)) return;
    links[i].push(j);
    links[j].push(i);
    parent[find(i)] = find(j);
  };
  for (const [, i, j] of edges) join(i, j);
  // Join whatever fragments are left, closest ends first.
  for (;;) {
    const ends = [...links.keys()].filter(i => links[i].length < 2);
    let best: [number, number, number] | undefined;
    for (const i of ends) {
      for (const j of ends) {
        if (i < j && find(i) !== find(j) && (!best || dist[i * n + j] < best[0])) best = [dist[i * n + j], i, j];
      }
    }
    if (!best) break;
    join(best[1], best[2]);
  }
  const order: number[] = [];
  let prev = -1;
  let node = links.findIndex(l => l.length < 2);
  while (node !== undefined && order.length < n) {
    order.push(node);
    const next = links[node].find(x => x !== prev);
    prev = node;
    node = next!;
  }
  return order;
}

export function shortestPath(dist: Float32Array, n: number): number[] {
  if (n < 3) return Array.from({ length: n }, (_, i) => i);
  const dummy = n;
  const d = (a: number, b: number) => (a === dummy || b === dummy ? 0 : dist[a * n + b]);
  const tour = [dummy, ...greedy(dist, n)];
  const m = tour.length;
  const EPS = 1e-4;
  const deadline = Date.now() + 120_000;
  let improved = true;
  while (improved && Date.now() < deadline) {
    improved = false;
    // 2-opt: reverse a stretch of the tour.
    for (let i = 0; i < m - 2; i++) {
      for (let j = i + 2; j < m; j++) {
        const a = tour[i], b = tour[i + 1], c = tour[j], e = tour[(j + 1) % m];
        if (a === e) continue;
        if (d(a, c) + d(b, e) < d(a, b) + d(c, e) - EPS) {
          for (let l = i + 1, r = j; l < r; l++, r--) [tour[l], tour[r]] = [tour[r], tour[l]];
          improved = true;
        }
      }
    }
    // Or-opt: lift a short run of frames and drop it somewhere better, either way round.
    for (let len = 1; len <= 12 && len < m - 2; len++) {
      for (let i = 1; i + len <= m; i++) {
        const before = tour[i - 1], first = tour[i], last = tour[i + len - 1], after = tour[(i + len) % m];
        const saved = d(before, first) + d(last, after) - d(before, after);
        if (saved <= EPS) continue;
        for (let j = 0; j < m; j++) {
          if (j >= i - 1 && j < i + len) continue;
          const p = tour[j], q = tour[(j + 1) % m];
          const forward = d(p, first) + d(last, q) - d(p, q);
          const backward = d(p, last) + d(first, q) - d(p, q);
          if (Math.min(forward, backward) >= saved - EPS) continue;
          const run = tour.splice(i, len);
          if (backward < forward) run.reverse();
          tour.splice((j < i ? j : j - len) + 1, 0, ...run);
          improved = true;
          break;
        }
      }
    }
  }
  const cut = tour.indexOf(dummy);
  return [...tour.slice(cut + 1), ...tour.slice(0, cut)];
}
