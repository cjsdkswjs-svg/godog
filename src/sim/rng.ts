/**
 * Mulberry32 deterministic 32-bit PRNG returning values in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mix multiple integers deterministically into a 32-bit unsigned seed.
 */
export function hashSeed(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const part of parts) {
    h ^= part | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/**
 * Standard normal sample via Box-Muller transform.
 */
export function normalSample(rng: () => number, mean = 0, std = 1): number {
  let u1 = rng();
  while (u1 <= 1e-12) {
    u1 = rng();
  }
  const u2 = rng();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + std * z0;
}

/**
 * Poisson sample via Knuth algorithm.
 * Splits large lambda (> 50) into additive Knuth chunks to prevent Math.exp(-lambda) underflow.
 */
export function poissonSample(rng: () => number, lambda: number): number {
  if (lambda <= 0) return 0;
  let remaining = lambda;
  let total = 0;
  while (remaining > 50) {
    total += knuthChunk(rng, 50);
    remaining -= 50;
  }
  total += knuthChunk(rng, remaining);
  return total;
}

function knuthChunk(rng: () => number, lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L);
  return k - 1;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function uniform(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}
