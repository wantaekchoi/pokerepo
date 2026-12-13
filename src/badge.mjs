// A shields.io endpoint badge: https://shields.io/badges/endpoint-badge
// The icon is drawn for this project — a grid of slots, most of them filled — so the
// badge carries no Pokémon design.
export const GRID_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14">'
  + [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => {
    const x = 0.5 + c * 4.6, y = 0.5 + r * 4.6;
    return r + c < 3
      ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="3.8" height="3.8" rx="0.8" fill="#e3350d"/>`
      : `<rect x="${(x + 0.4).toFixed(1)}" y="${(y + 0.4).toFixed(1)}" width="3" height="3" rx="0.6" fill="none" stroke="#fff" stroke-width="0.8"/>`;
  })).join('')
  + '</svg>';

export const badge = (caught) => ({
  schemaVersion: 1,
  label: 'PokeRepo',
  message: `${caught} caught`,
  color: 'e3350d',
  logoSvg: GRID_LOGO,
});
