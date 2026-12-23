# Notes

Built with an AI coding agent. TypeScript on Node 22, with `sharp` for decoding.

## How it works

1. **Distance.** Each frame becomes a 96x54 thumbnail. Every pair gets a plain L1 difference.
   For each frame's 16 closest candidates I then recompute it with small-block motion
   compensation (blended 70/30 with the raw difference), which helps with pans and movement.
2. **Order.** The video is taken to be the shortest path through all frames: greedy edge
   matching, then 2-opt and Or-opt until nothing improves.
3. **Direction.** A path and its reverse cost the same. Lossy encoders make fine detail jump
   up at key frames and drift down afterwards, so the frame-to-frame steps in sharpness
   should be positively skewed when played forwards. If they are negative, I reverse.

## What I measured

Shuffled clips cut from the Sintel trailer (H.264, 854x480, 24 fps). "Adjacent" is the share
of neighbouring output frames that really are neighbours. Kendall tau is +1 for perfect
order and -1 for perfectly reversed.

| frames | adjacent | tau   |
|-------:|---------:|------:|
|    192 |     0.97 |  1.00 |
|    192 |     0.83 |  0.18 |
|    240 |     0.91 |  0.15 |
|    240 |     0.98 |  1.00 |
|    240 |     0.84 |  0.98 |
|    960 |     0.92 | -0.13 |

This is one source only, so treat the numbers as an indication.

## Where it goes wrong

- **Shot order.** Across a cut, pixel difference says almost nothing about which shot comes
  next. Runs inside a shot are mostly right, but the shots can be shuffled or individually
  reversed, which is what the low tau rows are.
- **Direction.** The sharpness cue is strong on some clips and close to zero (or wrong) on
  others, and it cannot work on lossless or all-intra sources. Something that looks at
  motion itself (gravity, smoke, walking) would be the next thing to try.
- **Fades and still passages.** Near-identical frames end up in arbitrary order among
  themselves.
- **Long videos.** The distance matrix is O(n^2). 960 frames take about 45 s here; many
  thousands would need a coarse first pass to limit which pairs are compared.
