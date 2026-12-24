// Illustrated mountain scenery, drawn as SVG from a chapter's colours. Light comes from the left.
const f = (n) => Math.round(n * 10) / 10;

function peak(c, x, y, w) {
  const b = y + w * 1.1; // foot of the mountain, hidden behind the ridges
  return `<path fill="${c.hills[0]}" d="M${f(x - w)} ${f(b)}Q${f(x - w * 0.4)} ${f(y + w * 0.55)} ${x} ${y}Q${f(x + w * 0.45)} ${f(y + w * 0.5)} ${f(x + w)} ${f(b)}V900H${f(x - w)}z"/>
  <path fill="${c.hills[1]}" opacity=".5" d="M${x} ${y}Q${f(x + w * 0.45)} ${f(y + w * 0.5)} ${f(x + w)} ${f(b)}V900H${f(x + w * 0.1)}V${f(b)}Q${f(x + w * 0.22)} ${f(y + w * 0.6)} ${x} ${y}z"/>
  <path fill="#fff8e8" opacity=".92" d="M${x} ${y}L${f(x + w * 0.21)} ${f(y + w * 0.27)}l${f(-w * 0.1)} ${f(-w * 0.03)}l${f(-w * 0.08)} ${f(w * 0.1)}l${f(-w * 0.12)} ${f(-w * 0.09)}l${f(-w * 0.11)} ${f(w * 0.05)}z"/>`;
}

function ridge(color, y, amp, seed) {
  const pts = Array.from({ length: 10 }, (_, i) => [i * 52 - 34, y + Math.sin(i * 2.1 + seed) * amp + Math.sin(i * 5.3 + seed * 3) * amp * 0.45]);
  let d = `M-40 900V${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++)
    d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
  return `<path fill="${color}" d="${d}H460V900z"/>`;
}

function trees(color, base, size) {
  let out = "";
  for (let i = 0; i < 22; i++) {
    const h = size * (0.65 + ((i * 37) % 23) / 40), x = i * 20 - 6 + ((i * 7) % 9);
    out += `<path d="M${x} ${f(base - h)}l${f(h * 0.16)} ${f(h * 0.36)}h${f(-h * 0.06)}l${f(h * 0.13)} ${f(h * 0.32)}h${f(-h * 0.07)}l${f(h * 0.12)} ${f(h * 0.5)}h${f(-h * 0.56)}l${f(h * 0.12)} ${f(-h * 0.5)}h${f(-h * 0.07)}l${f(h * 0.13)} ${f(-h * 0.32)}h${f(-h * 0.06)}z"/>`;
  }
  return `<g fill="${color}">${out}</g>`;
}

/** `drop` moves the peaks and the sun down, to leave clear sky behind a title. The sky itself is a CSS gradient. */
export function sceneSvg(c, drop = 0) {
  const stars = c.stars
    ? Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 61) % 400}" r="${0.7 + (i % 3) * 0.5}" fill="#fff" opacity="${0.5 + (i % 4) / 8}"/>`).join("")
    : "";
  return `<svg viewBox="0 0 400 860" preserveAspectRatio="xMidYMax slice">${stars}<g transform="translate(0 ${drop})"><circle cx="312" cy="212" r="58" fill="${c.sun}" opacity=".18"/><circle cx="312" cy="212" r="36" fill="${c.sun}"/>
  ${peak(c, 72, 292, 190)}${peak(c, 338, 310, 180)}${peak(c, 205, 232, 230)}</g>
  ${ridge(c.hills[1], 556, 22, 1)}${ridge(c.hills[2], 648, 17, 4)}${trees(c.hills[3], 742, 52)}${ridge(c.hills[3], 716, 6, 2)}</svg>`;
}

/** Small landscape strip for chapter headings. */
export const stripSvg = (c, id) =>
  `<svg viewBox="0 470 400 130" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient></defs><rect y="470" width="400" height="130" fill="url(#${id})"/><circle cx="352" cy="505" r="15" fill="${c.sun}"/>${peak(c, 235, 505, 100)}${peak(c, 325, 520, 90)}${ridge(c.hills[2], 578, 8, 3)}${trees(c.hills[3], 606, 26)}</svg>`;
