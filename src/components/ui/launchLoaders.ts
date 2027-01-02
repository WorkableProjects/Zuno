/**
 * Each game's own sign that it is loading (launchShow.ts): a small drawing that goes round under the icon for as long as the
 * page takes. All of them are 200 by 80, drawn here, and moved by launchShow.css with position, size, turn and opacity only.
 */

const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
/** Where this one comes in its turn. */
const at = (i: number, step: number) => `style="animation-delay:${Math.round(i * step)}ms"`;
const suit = ["M0-9C3-4 10-1 7 4C5 7 1 5 0 3C-1 5-5 7-7 4C-10-1-3-4 0-9ZM-2 10L0 3L2 10Z", "M0 9C-4 4-10 1-9-4C-8-9-2-9 0-4C2-9 8-9 9-4C10 1 4 4 0 9Z"];

export const LOADERS: Record<string, string> = {
  // The board, its values lighting up one after another.
  jeopardy: many(15, (i) => `<g class="ld-cell" ${at((i % 5) + Math.floor(i / 5) * 2, 110)}><rect x="${22 + (i % 5) * 32}" y="${6 + Math.floor(i / 5) * 24}" width="28" height="20" rx="3"/></g>`),
  // Cards nobody can see the front of, turning up one by one, and the clock going round.
  headbands: `${many(3, (i) => `<g class="ld-turn" ${at(i, 260)}><rect x="${30 + i * 36}" y="16" width="30" height="42" rx="5"/><text x="${45 + i * 36}" y="45">?</text></g>`)}<g transform="translate(166 37)"><circle class="ld-ring" r="17"/><path class="ld-hand" d="M-1.5 0V-13H1.5V0Z"/><circle r="3.5"/></g>`,
  // A lie detector drawing.
  liar: `<defs><clipPath id="ld-lie"><rect x="10" y="6" width="180" height="68" rx="8"/></clipPath></defs><rect class="ld-paper" x="10" y="6" width="180" height="68" rx="8"/><g clip-path="url(#ld-lie)"><g class="ld-scroll">${many(3, (i) => `<path d="M${i * 120} 40h14l5-7 6 13 8-32 9 50 7-30 6 6h20l5-12 7 20 6-8h27"/>`)}</g></g><circle class="ld-lamp" cx="176" cy="19" r="5"/>`,
  // Rock, paper, scissors, taking turns.
  rpg: `<circle class="ld-ring" cx="100" cy="40" r="34"/><g transform="translate(100 40)"><g class="ld-hands" style="animation-delay:0ms"><path d="M-18 6C-20-10-8-19 4-17C16-15 21-4 17 8C13 18-14 19-18 6Z"/></g><g class="ld-hands" style="animation-delay:-800ms"><path d="M-14-19H8L16-11V19H-14Z"/></g><g class="ld-hands" style="animation-delay:-400ms"><path class="ld-line" d="M-16-18L10 8M16-18L-10 8"/><circle class="ld-line" cx="-12" cy="13" r="6"/><circle class="ld-line" cx="12" cy="13" r="6"/></g></g>`,
  // Cards dealt into a hand from a shoe.
  blackjack: `<g transform="translate(176 20)"><rect class="ld-back" x="-14" y="-12" width="28" height="36" rx="4"/></g>${many(5, (i) => `<g class="ld-deal" style="animation-delay:${i * 180}ms; --x:${36 + i * 27}px; --r:${(i - 2) * 9}deg; --y:${40 + Math.abs(i - 2) * 4}px"><rect class="ld-card" x="-14" y="-20" width="28" height="40" rx="4"/><path class="ld-suit${i % 2 ? " is-red" : ""}" d="${suit[i % 2]}"/></g>`)}`,
  // A pencil writing a line.
  drawit: `${many(16, (i) => `<circle class="ld-dot" ${at(i, 90)} cx="${28 + i * 9}" cy="${Math.round(48 + Math.sin(i * 0.9) * 15)}" r="4.5"/>`)}<g class="ld-pencil"><g transform="rotate(35)"><path class="ld-wood" d="M0 0L-6-12H6Z"/><rect x="-6" y="-44" width="12" height="32"/><rect class="ld-wood" x="-6" y="-52" width="12" height="8" rx="2"/></g></g>`,
  // The survey board, answers flipping over, and then the strikes.
  feud: `${many(4, (i) => `<g class="ld-answer" ${at(i, 220)}><rect x="${i < 2 ? 14 : 80}" y="${14 + (i % 2) * 28}" width="60" height="23" rx="4"/><circle cx="${i < 2 ? 26 : 92}" cy="${25.5 + (i % 2) * 28}" r="6"/></g>`)}${many(3, (i) => `<g transform="translate(168 ${18 + i * 22})"><path class="ld-strike" ${at(i, 260)} d="M-8-8L8 8M8-8L-8 8"/></g>`)}`,
  // A spiral over the yard lines, on the way to the posts.
  gridiron: `<rect class="ld-paper" x="6" y="58" width="188" height="6" rx="3"/><g class="ld-yards">${many(9, (i) => `<path class="ld-line" d="M${i * 30 - 20} 52l-6 18"/>`)}</g><path class="ld-line ld-posts" d="M180 66V42M166 8V42H194V8"/><g class="ld-ball"><g class="ld-spiral"><path d="M-20 0C-12-15 12-15 20 0C12 15-12 15-20 0Z"/><path class="ld-lace" d="M-8 0H8M-4-4V4M0-4V4M4-4V4"/></g></g>`,
  // A float on the water.
  tidewater: `<g class="ld-bob"><path class="ld-line" d="M100 4V22"/><path class="is-red" d="M86 40C86 16 114 16 114 40Z"/><path class="ld-card" d="M86 40C86 58 114 58 114 40Z"/></g>${many(2, (i) => `<g class="ld-wave" style="animation-duration:${1400 + i * 700}ms; opacity:${0.95 - i * 0.45}"><path class="ld-line" d="M-40 ${46 + i * 14}${"q10-8 20 0t20 0".repeat(8)}"/></g>`)}`,
  // Waystones catching light round a ring, a pixel at a time.
  kithward: many(10, (i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, x = Math.round(100 + Math.cos(a) * 46), y = Math.round(40 + Math.sin(a) * 28); return `<g class="ld-stone" ${at(i, 120)}><path d="M${x - 6} ${y - 4}h3v-4h6v4h3v12h-12Z"/></g>`; }) + `<path class="ld-flame" d="M96 44h8v-12h-4v-4h-4v8h-4v8h4Z"/>`,
  // Two cogs and a bar filling with parts.
  upcycle: `${[[62, 34, 1], [102, 46, -1]].map(([x, y, way]) => `<g transform="translate(${x} ${y})"><g class="ld-cog${way < 0 ? " is-back" : ""}">${many(8, (i) => `<rect x="-5" y="-27" width="10" height="11" rx="2" transform="rotate(${i * 45})"/>`)}<path fill-rule="evenodd" d="M-20 0a20 20 0 1 0 40 0a20 20 0 1 0-40 0ZM-7 0a7 7 0 1 1 14 0a7 7 0 1 1-14 0Z"/></g></g>`).join("")}${many(5, (i) => `<rect class="ld-part" ${at(i, 200)} x="140" y="${60 - i * 13}" width="40" height="10" rx="3"/>`)}`,
  // Server rack bays sliding in and status lamps waking up down a cold aisle.
  coldaisle: `<rect class="ld-paper" x="34" y="8" width="132" height="64" rx="4"/>${many(4, (i) => `<g class="ld-ca-blade" ${at(i, 170)}><rect x="44" y="${15 + i * 13}" width="112" height="10" rx="2"/><circle cx="52" cy="${20 + i * 13}" r="2.2"/><rect class="ld-ca-vent" x="64" y="${18 + i * 13}" width="84" height="4" rx="1"/></g>`)}`,
};
