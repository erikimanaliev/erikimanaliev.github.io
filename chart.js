/* Данные рисунка 2 из статьи «Экономические факторы геополитической дестабилизации
   Судана и Южного Судана» (РУДН, 2026). [добыча нефти, тыс. барр./сут.; импорт вооружений, TIV].
   Коэффициенты Пирсона по этим точкам совпадают с таблицей 1: 0,7607 и -0,4893. */
const SUDAN = {
  2012: [103, 119], 2013: [118, 155], 2014: [120, 70], 2015: [109, 136], 2016: [84, 110],
  2017: [70, 66], 2018: [74, 35], 2019: [72, 20], 2020: [63, 0], 2021: [64, 0],
  2022: [62, 3], 2023: [57, 6], 2024: [38, 50]
};
const SOUTH = {
  2011: [0, 65], 2012: [31, 2], 2013: [100, 13], 2014: [155, 41], 2015: [148, 19],
  2016: [137, 8], 2017: [147, 0], 2018: [144, 0], 2019: [172, 0], 2020: [165, 0],
  2021: [153, 8], 2022: [141, 10], 2023: [148, 0], 2024: [86, 0]
};

export const SAMPLES = {
  1: { name: 'Судан, 2012-2024', points: SUDAN, r: .76, named: [2013, 2016, 2024], from: 43.7, to: 131 },
  2: { name: 'Судан без 2024 года', points: SUDAN, r: .85, named: [2024], out: 2024, from: 54.5, to: 129 },
  3: { name: 'Южный Судан, 2011-2024', points: SOUTH, r: -.49, named: [2011, 2014, 2024], from: 0, to: 176 }
};
export const YEARS = Object.keys(SOUTH).map(Number);
export const FRAME = { left: 58, right: 704, top: 26, bottom: 494, maxX: 180, maxY: 160 };
export const scaleX = v => FRAME.left + v / FRAME.maxX * (FRAME.right - FRAME.left);
export const scaleY = v => FRAME.bottom - v / FRAME.maxY * (FRAME.bottom - FRAME.top);

/* Линия тренда по методу наименьших квадратов. */
export function regression(points) {
  const list = Object.values(points), n = list.length;
  const mx = list.reduce((a, p) => a + p[0], 0) / n, my = list.reduce((a, p) => a + p[1], 0) / n;
  let xy = 0, xx = 0, yy = 0;
  for (const [x, y] of list) {
    xy += (x - mx) * (y - my);
    xx += (x - mx) ** 2;
    yy += (y - my) ** 2;
  }
  const slope = xy / xx;
  return { slope, start: my - slope * mx, r: xy / Math.sqrt(xx * yy) };
}
export function fitLine({ points, out, from, to }) {
  const kept = Object.fromEntries(Object.entries(points).filter(([year]) => +year !== out));
  const { slope, start } = regression(kept);
  return [scaleX(from), scaleY(start + slope * from), scaleX(to), scaleY(start + slope * to)];
}

/* Без сценариев страница показывает готовый график по Судану. */
export function plotMarkup(still = false) {
  const { left, right, top, bottom } = FRAME;
  const ghosts = [SUDAN, SOUTH].flatMap(set => Object.values(set))
    .map(([x, y]) => `<circle class="ghost" cx="${scaleX(x).toFixed(1)}" cy="${scaleY(y).toFixed(1)}" r="7"/>`).join('');
  const ticksX = [0, 50, 100, 150].map(v => `<text x="${scaleX(v).toFixed(1)}" y="${bottom + 26}" text-anchor="middle">${v}</text>`).join('');
  const ticksY = [50, 100, 150].map(v => `<text x="${left - 12}" y="${(scaleY(v) + 5).toFixed(1)}" text-anchor="end">${v}</text>`).join('');
  const dots = YEARS.map(year => {
    const p = SUDAN[year] || [0, 0];
    const named = SAMPLES[1].named.includes(year);
    return `<circle class="dot" data-year="${year}" cx="${scaleX(p[0]).toFixed(1)}" cy="${scaleY(p[1]).toFixed(1)}" r="${still && SUDAN[year] ? 9 : 0}"/>` +
      `<text class="yr" data-label="${year}" x="${(scaleX(p[0]) + 14).toFixed(1)}" y="${(scaleY(p[1]) + 5).toFixed(1)}" style="opacity:${still && named ? 1 : 0}">${year}</text>`;
  }).join('');
  const [a, b, c, d] = fitLine(SAMPLES[1]).map(v => v.toFixed(1));
  return `<path class="axis" d="M${left} ${top}V${bottom}H${right}"/>${ticksX}${ticksY}` +
    `<text x="${right}" y="${bottom + 50}" text-anchor="end">Добыча нефти, тыс. баррелей в сутки</text>` +
    `<text x="${left + 12}" y="${top + 8}">Импорт оружия, TIV</text>` +
    ghosts + `<path class="fit" d="M${a} ${b}L${c} ${d}" style="opacity:${still ? 1 : 0}"/>` + dots +
    `<text class="r" x="${left + 12}" y="${top + 62}" style="opacity:${still ? 1 : 0}">r = +0,76</text>` +
    `<text class="who" x="${left + 13}" y="${top + 88}" style="opacity:${still ? 1 : 0}">${SAMPLES[1].name}</text>`;
}
