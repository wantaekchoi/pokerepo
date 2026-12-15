// Pulls species, evolutions, experience tables and sprite addresses from PokéAPI
// and freezes them into data/species.json. No generation cutoff is written down,
// so a new generation only needs this script to run again.
import { readFile, writeFile } from 'node:fs/promises';
import { lostData } from '../src/checks.mjs';

// PokéAPI's GraphQL endpoint. v1beta2 is the version its docs describe; the old
// beta.pokeapi.co/graphql/v1beta address now answers with an HTML page. Types and
// relations in v1beta2 drop the pokemon_v2_ prefix. https://pokeapi.co/docs/graphql
const POKEAPI_GRAPHQL = 'https://graphql.pokeapi.co/v1beta2';

const fail = (message) => {
  console.error(`build-data: ${message}`);
  process.exit(1);
};

const ask = async (query) => {
  let r;
  try {
    r = await fetch(POKEAPI_GRAPHQL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  } catch (e) {
    fail(`could not reach ${POKEAPI_GRAPHQL}: ${e.cause?.message ?? e.message}`);
  }
  const body = await r.text();
  if (!r.ok) fail(`${POKEAPI_GRAPHQL} answered HTTP ${r.status}: ${body.slice(0, 200)}`);
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    fail(`${POKEAPI_GRAPHQL} answered ${r.headers.get('content-type') ?? 'no content type'}, not JSON: ${body.slice(0, 200)}`);
  }
  if (parsed.errors) fail(`${POKEAPI_GRAPHQL} rejected the query: ${JSON.stringify(parsed.errors)}`);
  if (!parsed.data) fail(`${POKEAPI_GRAPHQL} answered without data: ${body.slice(0, 200)}`);
  return parsed.data;
};

const data = await ask(`{
  species: pokemonspecies(order_by:{id:asc}) {
    id name capture_rate is_legendary is_mythical is_baby generation_id
    evolution_chain_id evolves_from_species_id
    growthrate { id name }
  }
  evolution: pokemonevolution(where:{is_default:{_eq:true}}, order_by:{id:asc}) {
    evolved_species_id min_level min_happiness time_of_day
    evolutiontrigger { name }
    item { name }
  }
  exp: experience(order_by:{level:asc}) { level experience growth_rate_id }
  forms: pokemon(where:{is_default:{_eq:true}}) {
    pokemon_species_id
    pokemonsprites { sprites }
  }
}`);

// PokéAPI reports sprite addresses itself. Nothing is scraped and no URL is assembled here.
const dig = (o, ...path) => path.reduce((a, k) => (a && typeof a === 'object' ? a[k] : undefined), o);
const sprites = {};
for (const f of data.forms) {
  let s = f.pokemonsprites[0]?.sprites;
  if (typeof s === 'string') s = JSON.parse(s);
  sprites[f.pokemon_species_id] = {
    animated: dig(s, 'versions', 'generation-v', 'black-white', 'animated', 'front_default') ?? null,
    artwork: dig(s, 'other', 'official-artwork', 'front_default') ?? null,
    home: dig(s, 'other', 'home', 'front_default') ?? null,
    front: dig(s, 'front_default') ?? null,
  };
}

// Only the animated set varies in size — artwork, home and front are square and uniform.
// Ten bytes of the GIF header carry the dimensions, so a ranged request is enough.
const gifSize = async (url) => {
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-9' } });
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length < 10 || b[0] !== 0x47 || b[1] !== 0x49 || b[2] !== 0x46) return null;
    return [b[6] | (b[7] << 8), b[8] | (b[9] << 8)];
  } catch {
    return null;
  }
};

const animated = Object.entries(sprites).filter(([, v]) => v.animated);
for (let i = 0; i < animated.length; i += 32) {
  const batch = animated.slice(i, i + 32);
  const sizes = await Promise.all(batch.map(([, v]) => gifSize(v.animated)));
  batch.forEach(([id], j) => { if (sizes[j]) sprites[id].animatedSize = sizes[j]; });
}

const curves = {};
for (const e of data.exp) (curves[e.growth_rate_id] ??= {})[e.level] = e.experience;

// A species can have several rows, one per game. Only PokéAPI's default rows are asked for,
// in id order, so a condition added for another game does not replace the usual one.
const evo = {};
for (const e of data.evolution) {
  evo[e.evolved_species_id] = {
    trigger: e.evolutiontrigger?.name ?? 'other',
    minLevel: e.min_level ?? null,
    minHappiness: e.min_happiness ?? null,
    timeOfDay: e.time_of_day || null,
    item: e.item?.name ?? null,
  };
}

const species = data.species.map((s) => ({
  id: s.id, name: s.name, captureRate: s.capture_rate,
  growthRateId: s.growthrate?.id, growthRate: s.growthrate?.name,
  chainId: s.evolution_chain_id, from: s.evolves_from_species_id ?? null, gen: s.generation_id,
  legendary: s.is_legendary, mythical: s.is_mythical, baby: s.is_baby,
  sprites: sprites[s.id] ?? {},
  evo: evo[s.id] ?? null,
}));

// Check the result before anything is written, so a bad answer never replaces good data.
// The previous file sets the floor: a refresh may add species, never lose them.
const previous = await readFile(new URL('../data/species.json', import.meta.url), 'utf8')
  .then((t) => JSON.parse(t).species ?? [], () => []);
const problems = lostData(previous, species);
species.forEach((s, i) => {
  if (s.id !== i + 1) problems.push(`species ids are not 1..n in order (position ${i + 1} holds id ${s.id})`);
  if (!s.name) problems.push(`species ${s.id} has no name`);
  if (!curves[s.growthRateId]) problems.push(`species ${s.id} uses growth rate ${s.growthRateId}, which has no experience curve`);
});
for (const [id, curve] of Object.entries(curves)) {
  if (Object.keys(curve).length !== 100) problems.push(`growth rate ${id} has ${Object.keys(curve).length} levels, not 100`);
}
const withArtwork = species.filter((s) => s.sprites.artwork).length;
if (withArtwork < species.length * 0.95) problems.push(`only ${withArtwork} of ${species.length} species have artwork`);
if (problems.length) fail(`the data from PokéAPI failed its checks, nothing was written:\n  - ${[...new Set(problems)].slice(0, 20).join('\n  - ')}`);

await writeFile(new URL('../data/species.json', import.meta.url),
  JSON.stringify({ source: 'PokeAPI GraphQL (BSD-3-Clause data)', builtFrom: species.length, curves, species }));

// What the Dex page draws, plus what an entry needs to work out its next evolution.
// Positional so the file stays small: the page names the columns when it reads them.
const flags = (s) => (s.legendary ? 1 : 0) | (s.mythical ? 2 : 0) | (s.baby ? 4 : 0);
await writeFile(new URL('../docs/dex.json', import.meta.url), JSON.stringify({
  curves,
  species: species.map((s) => [
    s.id, s.name,
    s.sprites.animated ?? s.sprites.artwork ?? s.sprites.front ?? null,
    s.sprites.front ?? null,
    s.gen, s.growthRateId, s.from,
    s.evo?.trigger ?? null, s.evo?.minLevel ?? null, s.evo?.item ?? null,
    flags(s),
    s.sprites.animatedSize ?? null,
  ]),
}));

console.log(`species ${species.length} (max id ${Math.max(...species.map((s) => s.id))}) · evolutions ${Object.keys(evo).length} · animated ${species.filter((s) => s.sprites.animated).length} · artwork ${species.filter((s) => s.sprites.artwork).length}`);
