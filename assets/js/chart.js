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
export const YEARS = Object.keys(SOUTH).map(Number);
const MOST = [180, 160];

/* Место каждого года на экране: первый год у левого края, последний у правого.
   В Судане выборка начинается с 2012 года, поэтому 2011-й лежит под ним и не показан. */
const country = (data, rest) => {
  const first = Math.min(...Object.keys(data)), last = 2024, own = year => data[Math.max(year, first)];
  return {
    ...rest, first: YEARS.indexOf(first),
    x: YEARS.map(year => Math.max(0, year - first) / (last - first)),
    oil: YEARS.map(year => own(year)[0] / MOST[0]),
    arms: YEARS.map(year => own(year)[1] / MOST[1]),
    values: YEARS.map(own)
  };
};
export const COUNTRIES = [
  country(SUDAN, { r: .76, p: '0,003', about: 'Судан, 2012-2024 годы. Добыча нефти снизилась со 103 до 38 тысяч баррелей в сутки, импорт оружия со 119 до 50 единиц TIV, в 2020 и 2021 годах он был нулевым. Коэффициент корреляции плюс 0,76.' }),
  country(SOUTH, { r: -.49, p: '0,076', about: 'Южный Судан, 2011-2024 годы. Добыча нефти выросла до 172 тысяч баррелей в сутки в 2019 году, импорт оружия с 2017 по 2020 год был нулевым. Коэффициент корреляции минус 0,49.' })
];

/* Монотонная кривая: проходит через каждый год и не проваливается ниже нуля. */
function slopes(x, y) {
  const d = y.slice(1).map((v, i) => x[i + 1] - x[i] > .5 ? (v - y[i]) / (x[i + 1] - x[i]) : null);
  return y.map((_, i) => {
    const a = d[i - 1] ?? null, b = d[i] ?? null;
    if (a === null) return b ?? 0;
    if (b === null) return a;
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
}
/* Точки линии: место, высота, половина толщины. Крайние лежат за экраном, чтобы срез не был виден. */
export function trace(x, y, half, parts = 14) {
  const my = slopes(x, y), mh = slopes(x, half), end = x.length - 1, out = [];
  const point = (px, py, h) => out.push([px, py, Math.max(0, h)]);
  point(x[0] - 60, y[0] - my[0] * 60, half[0] - mh[0] * 60);
  for (let i = 0; i < end; i++) {
    const w = x[i + 1] - x[i];
    if (w < .5) continue;
    for (let k = 0; k < parts; k++) {
      const u = k / parts, a = 2 * u ** 3 - 3 * u * u + 1, b = u ** 3 - 2 * u * u + u, c = 3 * u * u - 2 * u ** 3, d = u ** 3 - u * u;
      point(x[i] + w * u, a * y[i] + b * w * my[i] + c * y[i + 1] + d * w * my[i + 1], a * half[i] + b * w * mh[i] + c * half[i + 1] + d * w * mh[i + 1]);
    }
  }
  point(x[end], y[end], half[end]);
  point(x[end] + 60, y[end] + my[end] * 60, half[end] + mh[end] * 60);
  return out;
}
/* Лента и линия до отметки till, у бегущего конца лента сходит на нет. */
export function outline(points, till = Infinity, taper = 1) {
  const list = points.filter(p => p[0] <= till);
  if (list.length < 2) return { band: '', line: '' };
  const up = [], down = [];
  list.forEach((p, i) => {
    const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const h = p[2] * (till === Infinity ? 1 : 1 - (1 - Math.min(1, (till - p[0]) / taper)) ** 3);
    up.push(`${(p[0] - dy / l * h).toFixed(1)} ${(p[1] + dx / l * h).toFixed(1)}`);
    down.push(`${(p[0] + dy / l * h).toFixed(1)} ${(p[1] - dx / l * h).toFixed(1)}`);
  });
  return { band: `M${up.join('L')}L${down.reverse().join('L')}Z`, line: 'M' + list.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') };
}
/* Поля ленты внутри рисунка высотой H. */
export function frame(H, small) {
  const most = small ? 34 : Math.min(74, H * .15);
  return { most, top: most + (small ? 16 : 10), low: H - most * .55 - 8 };
}

/* Без сценариев страница показывает готовую ленту по Судану. */
export function stillFlow(W = 1600, H = 480) {
  const { most, top, low } = frame(H), [c] = COUNTRIES;
  const { band, line } = outline(trace(c.x.map(v => v * W), c.oil.map(v => low - v * (low - top)), c.arms.map(v => v * most)));
  return `<path class="floor" d="M0 ${low}H${W}"/><path class="band" d="${band}"/><path class="oil" d="${line}"/>`;
}
