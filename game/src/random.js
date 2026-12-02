// VOID HARVEST — a tiny seeded random generator (mulberry32) plus the helpers the
// game uses. Seeding makes the screenshot scenes deterministic: the same seed
// always stages the same arrangement of enemies, cells and particles.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, array) {
  return array[Math.floor(rng() * array.length)];
}

// A random point just outside one edge of the arena, for spawning enemies.
export function edgePoint(rng, width, height, margin) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, 0, width), y: -margin };
  if (side === 1) return { x: width + margin, y: range(rng, 0, height) };
  if (side === 2) return { x: range(rng, 0, width), y: height + margin };
  return { x: -margin, y: range(rng, 0, height) };
}
