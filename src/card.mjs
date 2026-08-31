// The card is plain markup: an image per repository, wrapped in a link to it.
// No artwork is embedded — every sprite is referenced where PokéAPI reports it.
import { sprite, spriteBox } from './config.mjs';

// A description is written by whoever owns the repository, so it is escaped before it
// lands in the card's markup.
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = (n) => n.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase());
const WIDTH = 880; // roughly the readable width of a rendered README

const monUrlOf = (p, dexUrl) =>
  (dexUrl ? `${dexUrl}&m=${p.mon.id}` : `https://github.com/${p.upstream}`);

// Sprites and names live in separate rows. Sharing a cell made the name sit wherever
// that sprite happened to end, so a row of six put its names at six different heights —
// the animated sets are trimmed to their subject and almost none of them are square.
// A row of its own gives every sprite the same square slot, and the names below line up
// because table rows do. Bottom, not middle: these stand on ground, and centring makes
// the short ones (Diglett, Onix) hover.
const spriteCell = (p, width, dexUrl) => {
  const { url: src, width: w, height: h } = sprite(p.mon);
  const box = spriteBox();
  return (
    `<td align="center" valign="bottom" width="${width}" height="${box}">` +
    `<a href="${monUrlOf(p, dexUrl)}" title="${cap(p.mon.name)} in the Dex">` +
    `<img src="${src}" width="${w}" height="${h}" alt="${p.mon.name}"></a></td>`
  );
};

// A README strips style and script, so size comes from the tags themselves: <b> for the
// repository, <sub> for the species beneath it. The repository is what a reader is here
// for, so it takes the larger line and the species reads as its caption.
//
// The name is written out in full. Truncating at twelve characters kept a row of six
// from stretching its columns, but a list has one repository per row and the width to
// spend on it. nowrap stays, because a hyphen is where a browser breaks a line and
// repository names are full of them.
const textCell = (p, dexUrl, align = 'center', valign = 'top') => {
  const repoUrl = `https://github.com/${p.upstream}`;
  const repo = p.upstream.split('/')[1];
  const parked = p.alive ? '' : ' · parked';
  return (
    `<td align="${align}" valign="${valign}" nowrap>` +
    `<a href="${repoUrl}" title="${p.upstream}"><b>${repo}</b></a><br>` +
    `<sub><a href="${monUrlOf(p, dexUrl)}">${cap(p.mon.name)}</a> · Lv.${p.level}${parked}</sub>` +
    `</td>`
  );
};

// A list has room for a column the grid does not. Set beside the name rather than under
// it, the descriptions line up down the rows and the names keep their own scannable edge;
// a repository without one leaves the cell empty and the column holds its shape. Long
// ones are cut, so a single verbose repository cannot set the width of every row.
const descCell = (p) => {
  const about = (p.description ?? '').trim().replace(/\s+/g, ' ');
  const summary = about.length > 80 ? `${about.slice(0, 79)}…` : about;
  return `<td align="left" valign="middle">${summary ? `<sub>${esc(summary)}</sub>` : ''}</td>`;
};

export function card(lineup, columns, dexUrl, login) {
  // 0 keeps everything on one row; GitHub wraps wide tables in a scrolling container.
  const per = columns || lineup.length || 1;
  const width = Math.floor(WIDTH / Math.min(per, lineup.length || 1));
  // One per row reads as a list, so the sprite sits beside its name instead of above it.
  // Splitting the two into separate rows exists to keep a row of six aligned; a row
  // holding one has nothing to line up against, and the split only leaves a full-width
  // cell with a 64px sprite adrift in the middle of it.
  const table = per === 1
    ? ['<table>', ...lineup.map((p) =>
        `<tr>\n${spriteCell(p, spriteBox(), dexUrl)}\n${textCell(p, dexUrl, 'left', 'middle')}\n${descCell(p)}\n</tr>`),
       '</table>']
    : ['<table>', ...lineup
        .reduce((acc, p, i) => (i % per ? acc : [...acc, lineup.slice(i, i + per)]), [])
        .flatMap((r) => [
          `<tr>\n${r.map((p) => spriteCell(p, width, dexUrl)).join('\n')}\n</tr>`,
          `<tr>\n${r.map((p) => textCell(p, dexUrl)).join('\n')}\n</tr>`,
        ]), '</table>'];
  // The card shows a party; the Dex holds every entry and every repository. Naming the
  // owner says whose it is on a profile a stranger is reading — but the page is a list of
  // everything worked on, so POKEREPO_DEX_LABEL can say that instead.
  const label = process.env.POKEREPO_DEX_LABEL || (login ? `${login}'s Dex` : 'Dex');
  return [...table, ...(dexUrl ? ['', `<sub><a href="${dexUrl}">${esc(label)}</a></sub>`] : [])].join('\n');
}
