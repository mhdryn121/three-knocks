// Every wasted knock is one band of the jumper, from the bottom up.
const WIDE = 36, HIGH = 22, TALL = 5, SVG = 'http://www.w3.org/2000/svg';
const BANDS = [
  { colours: { '.': '#f2b705', x: '#7b2d8e', o: '#f3f6f9' }, rows: ['.xxx...', '...x...', '..x....', '.......', '..x....'] },
  { colours: { '.': '#e4007c', x: '#0fa39a', o: '#f2b705' }, rows: ['xxxxxxx', '.xxxxx.', '..xxx..', '...x...', '...o...'] },
  { colours: { '.': '#0fa39a', x: '#f25c05', o: '#f3f6f9' }, rows: ['x......', '.x....x', '..x..x.', '...xx..', 'oooooo.'] },
  { colours: { '.': '#f25c05', x: '#2438a8', o: '#f3f6f9' }, rows: ['.......', '.xx.xx.', '.xxxxx.', '..xxx..', '...x...'] },
];

export function drawJumper(group, bands) {
  const shown = bands.slice(-4), out = document.createDocumentFragment();
  for (let row = 0; row < HIGH; row++) {
    const up = HIGH - 1 - row, band = shown[Math.floor(up / TALL)], motif = band === undefined ? null : BANDS[band % BANDS.length];
    for (let col = 0; col < WIDE; col++) {
      const stitch = document.createElementNS(SVG, 'use');
      stitch.setAttribute('href', '#stitch'); stitch.setAttribute('x', 82 + col * 10.2); stitch.setAttribute('y', 222 + row * 7.7);
      stitch.setAttribute('fill', motif ? motif.colours[motif.rows[TALL - 1 - (up % TALL)][col % 7]] : (row + col) % 9 ? '#7fa03f' : '#92b34e');
      out.append(stitch);
    }
  }
  group.replaceChildren(out);
}
