/** Wave height used by both the particle shader and the data pins. Keep in sync with Waves.tsx. */
export function waveHeight(x: number, z: number, time: number, energy: number): number {
  const pace = 1 + energy * 1.4;
  const height =
    Math.sin(x * 0.55 + time * 0.55 * pace) * 0.38 +
    Math.sin(z * 0.9 + time * 0.4 * pace) * 0.22 +
    Math.sin((x + z) * 0.33 - time * 0.3 * pace) * 0.42;
  return height * (1 + energy * 0.6);
}
