// Compares a data refresh with the file it would replace.
const KEPT = 0.95; // evolutions and sprites may shift a little between refreshes; species may not

const count = (species) => ({
  species: species.length,
  evolutions: species.filter((s) => s.evo).length,
  animated: species.filter((s) => s.sprites?.animated).length,
  sized: species.filter((s) => s.sprites?.animated && s.sprites.animatedSize).length,
});

/** What the new data lost, one line each. Empty when it is safe to write. */
export function lostData(previous, next) {
  const was = count(previous), now = count(next);
  const problems = [];
  if (now.species < was.species) problems.push(`${now.species} species, fewer than the ${was.species} already in data/species.json`);
  if (now.evolutions === 0 || now.evolutions < was.evolutions * KEPT) problems.push(`${now.evolutions} evolutions, down from ${was.evolutions}`);
  if (now.animated < was.animated * KEPT) problems.push(`${now.animated} animated sprites, down from ${was.animated}`);
  // Without a size, a sprite is drawn as a square and comes out stretched.
  if (now.sized < now.animated * KEPT) problems.push(`only ${now.sized} of ${now.animated} animated sprites could be measured`);
  return problems;
}
