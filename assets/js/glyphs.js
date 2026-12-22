/* Параметрический алфавит: каждая буква рисуется под заданные ширину и высоту.
   Толщина штриха остаётся постоянной, меняется только место внутри буквы. */

const HANDLE = 0.6;
const n = v => Math.round(v * 100) / 100;
const { min, max, abs, hypot, sqrt } = Math;

function poly(points) {
  let area = 0;
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length];
    area += x * v - u * y;
  });
  if (area < 0) points = points.slice().reverse();
  return 'M' + points.map(([x, y]) => n(x) + ' ' + n(y)).join('L') + 'Z';
}

const rect = (x, y, w, h) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;

/* Прямоугольник со скруглениями [tl, tr, br, bl]; hole меняет направление обхода. */
function block(x, y, w, h, corners, hole) {
  const c = corners.map(([rx, ry]) => [max(0, min(rx, w / 2 + 1e6)), max(0, ry)]);
  const [tl, tr, br, bl] = c;
  const X = x + w, Y = y + h, k = 1 - HANDLE;
  if (!hole) {
    return `M${n(x + tl[0])} ${n(y)}L${n(X - tr[0])} ${n(y)}` +
      `C${n(X - tr[0] * k)} ${n(y)} ${n(X)} ${n(y + tr[1] * k)} ${n(X)} ${n(y + tr[1])}` +
      `L${n(X)} ${n(Y - br[1])}` +
      `C${n(X)} ${n(Y - br[1] * k)} ${n(X - br[0] * k)} ${n(Y)} ${n(X - br[0])} ${n(Y)}` +
      `L${n(x + bl[0])} ${n(Y)}` +
      `C${n(x + bl[0] * k)} ${n(Y)} ${n(x)} ${n(Y - bl[1] * k)} ${n(x)} ${n(Y - bl[1])}` +
      `L${n(x)} ${n(y + tl[1])}` +
      `C${n(x)} ${n(y + tl[1] * k)} ${n(x + tl[0] * k)} ${n(y)} ${n(x + tl[0])} ${n(y)}Z`;
  }
  return `M${n(x + tl[0])} ${n(y)}` +
    `C${n(x + tl[0] * k)} ${n(y)} ${n(x)} ${n(y + tl[1] * k)} ${n(x)} ${n(y + tl[1])}` +
    `L${n(x)} ${n(Y - bl[1])}` +
    `C${n(x)} ${n(Y - bl[1] * k)} ${n(x + bl[0] * k)} ${n(Y)} ${n(x + bl[0])} ${n(Y)}` +
    `L${n(X - br[0])} ${n(Y)}` +
    `C${n(X - br[0] * k)} ${n(Y)} ${n(X)} ${n(Y - br[1] * k)} ${n(X)} ${n(Y - br[1])}` +
    `L${n(X)} ${n(y + tr[1])}` +
    `C${n(X)} ${n(y + tr[1] * k)} ${n(X - tr[0] * k)} ${n(y)} ${n(X - tr[0])} ${n(y)}Z`;
}

const Q = [0, 0];

/* Замкнутая чаша справа от стойки, слева от стойки или кругом. */
function bowl(x, y, w, h, s, t, side) {
  const span = side === 'all' ? w / 2 : w - s;
  const r = min(span, h / 2);
  const o = [r, min(h / 2, r * 1.04)];
  const deep = max(0, o[1] - t), room = max(0, side === 'all' ? w / 2 - s : w - 2 * s);
  const i = [max(0, r - s, min(deep, room)), deep];
  const on = { right: [Q, o, o, Q], left: [o, Q, Q, o], all: [o, o, o, o] }[side];
  const inn = { right: [Q, i, i, Q], left: [i, Q, Q, i], all: [i, i, i, i] }[side];
  return block(x, y, w, h, on) +
    block(x + s, y + t, max(0.1, w - 2 * s), max(0.1, h - 2 * t), inn, true);
}

/* Скоба, открытая влево: Э, З, нижняя часть S и 5. */
function openLeft(x, y, w, h, s, t, topFrom = 0, bottomFrom = 0, reach = 0.62) {
  const r = min(w * reach, h / 2), ry = min(h / 2, r * 1.04);
  s = min(s, r * 0.9);
  const ri = max(0, r - s), rj = max(0, ry - t), k = HANDLE;
  const X = x + w, Y = y + h, a = X - r, k1 = 1 - k;
  return `M${n(x + topFrom)} ${n(y)}L${n(a)} ${n(y)}` +
    `C${n(a + r * k)} ${n(y)} ${n(X)} ${n(y + ry * k1)} ${n(X)} ${n(y + ry)}` +
    `L${n(X)} ${n(Y - ry)}` +
    `C${n(X)} ${n(Y - ry * k1)} ${n(a + r * k)} ${n(Y)} ${n(a)} ${n(Y)}` +
    `L${n(x + bottomFrom)} ${n(Y)}L${n(x + bottomFrom)} ${n(Y - t)}L${n(a)} ${n(Y - t)}` +
    `C${n(a + ri * k)} ${n(Y - t)} ${n(X - s)} ${n(Y - t - rj * k1)} ${n(X - s)} ${n(Y - t - rj)}` +
    `L${n(X - s)} ${n(y + t + rj)}` +
    `C${n(X - s)} ${n(y + t + rj * k1)} ${n(a + ri * k)} ${n(y + t)} ${n(a)} ${n(y + t)}` +
    `L${n(x + topFrom)} ${n(y + t)}Z`;
}

/* Скоба, открытая вправо: С, G, верхняя часть S. */
function openRight(x, y, w, h, s, t, topTo = w, bottomTo = w, reach = 0.62) {
  const r = min(w * reach, h / 2), ry = min(h / 2, r * 1.04);
  s = min(s, r * 0.9);
  const ri = max(0, r - s), rj = max(0, ry - t), k = HANDLE, k1 = 1 - k;
  const Y = y + h, a = x + r;
  return `M${n(a)} ${n(y)}L${n(x + topTo)} ${n(y)}L${n(x + topTo)} ${n(y + t)}L${n(a)} ${n(y + t)}` +
    `C${n(a - ri * k)} ${n(y + t)} ${n(x + s)} ${n(y + t + rj * k1)} ${n(x + s)} ${n(y + t + rj)}` +
    `L${n(x + s)} ${n(Y - t - rj)}` +
    `C${n(x + s)} ${n(Y - t - rj * k1)} ${n(a - ri * k)} ${n(Y - t)} ${n(a)} ${n(Y - t)}` +
    `L${n(x + bottomTo)} ${n(Y - t)}L${n(x + bottomTo)} ${n(Y)}L${n(a)} ${n(Y)}` +
    `C${n(a - r * k)} ${n(Y)} ${n(x)} ${n(Y - ry * k1)} ${n(x)} ${n(Y - ry)}` +
    `L${n(x)} ${n(y + ry)}` +
    `C${n(x)} ${n(y + ry * k1)} ${n(a - r * k)} ${n(y)} ${n(a)} ${n(y)}Z`;
}

/* Горизонтальная ширина среза диагонали, чтобы её толщина равнялась d. */
function cut(run, rise, d) {
  let c = d;
  for (let i = 0; i < 6; i++) {
    const across = max(0.01, run - c);
    c = d * hypot(across, rise) / rise;
  }
  return min(c, run * 0.96);
}

/* Диагональ с горизонтальными срезами: от (x0, y0) вниз или вверх до (x1, y1). */
const slab = (x0, y0, x1, y1, c) =>
  poly([[x0, y0], [x0 + c, y0], [x1 + c, y1], [x1, y1]]);

/* Диагональ, которая упирается в вертикаль: срез вертикальный у xa и горизонтальный у конца. */
function strut(xa, ya, xb, yb, d, right) {
  const rise = abs(yb - ya), run = max(0.01, right - xa);
  let c = cut(run, rise, d);
  const cx = right - c / 2;
  const slope = (yb - ya) / (cx - xa);
  const v = d * sqrt(1 + slope * slope);
  return poly([[xa, ya - v / 2], [xa, ya + v / 2], [right - (yb < ya ? 0 : c), yb], [right - (yb < ya ? c : 0), yb]]);
}

const G = {
  'И': (w, H, s) => {
    const c = max(s, cut(w, H, s * 0.94));
    return rect(0, 0, s, H) + rect(w - s, 0, s, H) + slab(0, H, w - c, 0, c);
  },
  'Н': (w, H, s, t) => rect(0, 0, s, H) + rect(w - s, 0, s, H) + rect(s * 0.5, (H - t) * 0.49, w - s, t),
  'П': (w, H, s, t) => rect(0, 0, s, H) + rect(w - s, 0, s, H) + rect(s * 0.5, 0, w - s, t),
  'Ш': (w, H, s, t) => rect(0, 0, s, H) + rect((w - s) / 2, 0, s, H) + rect(w - s, 0, s, H) + rect(s * 0.5, H - t, w - s, t),
  'М': (w, H, s) => {
    const half = w / 2, c = max(s, cut(half + s * 0.5, H, s * 0.92));
    return rect(0, 0, s, H) + rect(w - s, 0, s, H) +
      slab(0, 0, half - c / 2, H, c) + slab(w - c, 0, half - c / 2, H, c);
  },
  'Л': (w, H, s) => {
    const c = cut(w / 2 + s * 0.5, H, s);
    return slab(0, H, w / 2 - c / 2, 0, c) + slab(w - c, H, w / 2 - c / 2, 0, c);
  },
  'А': (w, H, s, t) => {
    const c = cut(w / 2 + s * 0.5, H, s), y = H * 0.66;
    const e = (w / 2 - c / 2) * (1 - (y + t / 2) / H) + c * 0.5;
    return slab(0, H, w / 2 - c / 2, 0, c) + slab(w - c, H, w / 2 - c / 2, 0, c) +
      rect(e, y, max(0.1, w - 2 * e), t * 0.94);
  },
  'Д': (w, H, s, t) => {
    const f = H * 0.12, base = H - f, p = w * 0.07;
    const c = cut(w / 2 + s * 0.5 - p, base, s * 0.96);
    return slab(p, base, w / 2 - c / 2, 0, c) + slab(w - c - p, base, w / 2 - c / 2, 0, c) +
      rect(0, base - t, w, t) + rect(0, base - t, s * 0.9, t + f) + rect(w - s * 0.9, base - t, s * 0.9, t + f);
  },
  'К': (w, H, s) => {
    const y = H * 0.53;
    return rect(0, 0, s, H) + strut(s * 0.55, y, w, 0, s * 0.94, w) + strut(s * 0.55, y - s * 0.1, w, H, s * 0.98, w);
  },
  'Е': (w, H, s, t) => rect(0, 0, s, H) + rect(0, 0, w, t) + rect(0, H - t, w, t) + rect(s * 0.5, (H - t) * 0.485, w * 0.9 - s * 0.5, t),
  'Г': (w, H, s, t) => rect(0, 0, s, H) + rect(0, 0, w, t),
  'Т': (w, H, s, t) => rect(0, 0, w, t) + rect((w - s) / 2, 0, s, H),
  'Р': (w, H, s, t) => rect(0, 0, s, H) + bowl(0, 0, w, H * 0.575, s, t, 'right'),
  'Ь': (w, H, s, t) => rect(0, 0, s, H) + bowl(0, H * 0.43, w, H * 0.57, s, t, 'right'),
  'Б': (w, H, s, t) => rect(0, 0, s, H) + rect(0, 0, w * 0.93, t) + bowl(0, H * 0.4, w, H * 0.6, s, t, 'right'),
  'В': (w, H, s, t) => {
    const y = (H - t) * 0.48;
    return rect(0, 0, s, H) + bowl(0, 0, w * 0.93, y + t, s, t, 'right') + bowl(0, y, w, H - y, s, t, 'right');
  },
  'Ы': (w, H, s, t) => {
    const g = max(s * 0.7, w * 0.13), b = w - s - g;
    return rect(0, 0, s, H) + bowl(0, H * 0.43, b, H * 0.57, s, t, 'right') + rect(w - s, 0, s, H);
  },
  'Я': (w, H, s, t) => {
    const h = H * 0.58, c = cut(w * 0.72, H - h + t, s);
    return rect(w - s, 0, s, H) + bowl(0, 0, w, h, s, t, 'left') + slab(0, H, w * 0.62 - c, h - t, c);
  },
  'Э': (w, H, s, t) => openLeft(0, 0, w, H, s, t) + rect(w * 0.26, (H - t) * 0.49, w * 0.74 - s * 0.5, t),
  'З': (w, H, s, t) => {
    const y = (H - t) * 0.48;
    return openLeft(0, 0, w * 0.95, y + t, s, t, 0, w * 0.3) + openLeft(0, y, w, H - y, s, t, w * 0.3, 0);
  },
  'С': (w, H, s, t) => openRight(0, 0, w, H, s, t),
  'О': (w, H, s, t) => bowl(0, 0, w, H, s, t, 'all'),
  'У': (w, H, s) => {
    const c = cut(w * 0.86, H, s);
    const j = H * 0.62;
    const x = (w - c) - (w - c - w * 0.12) * (j / H);
    return slab(w - c, 0, w * 0.12, H, c) + slab(0, 0, x, j, cut(max(1, x + c), j, s));
  },
  'U': (w, H, s, t) => {
    const r = min(w / 2, H / 2), q = min(H, r * 1.04), j = max(0, q - t), i = max(0, r - s, min(j, w / 2 - s)), k = HANDLE, m = 1 - k;
    return `M0 0h${n(s)}V${n(H - t - j)}C${n(s)} ${n(H - t - j * m)} ${n(s + i * m)} ${n(H - t)} ${n(s + i)} ${n(H - t)}` +
      `L${n(w - s - i)} ${n(H - t)}C${n(w - s - i * m)} ${n(H - t)} ${n(w - s)} ${n(H - t - j * m)} ${n(w - s)} ${n(H - t - j)}` +
      `V0h${n(s)}V${n(H - q)}C${n(w)} ${n(H - q * m)} ${n(w - r * m)} ${n(H)} ${n(w - r)} ${n(H)}` +
      `L${n(r)} ${n(H)}C${n(r * m)} ${n(H)} 0 ${n(H - q * m)} 0 ${n(H - q)}Z`;
  },
  'S': (w, H, s, t) => {
    const y = (H - t) * 0.485, r = min(w * 0.62, (y + t) / 2), q = min(w * 0.62, (H - y) / 2);
    return openRight(0, 0, w * 0.97, y + t, s, t, w * 0.97, w - q) + openLeft(0, y, w, H - y, s, t, r, 0);
  },
  'Y': (w, H, s) => {
    const j = H * 0.56, c = cut(w / 2 + s * 0.5, j, s);
    return slab(0, 0, w / 2 - c / 2, j, c) + slab(w - c, 0, w / 2 - c / 2, j, c) + rect((w - s) / 2, j - s * 0.3, s, H - j + s * 0.3);
  },
  'R': (w, H, s, t) => {
    const h = H * 0.575, c = cut(w * 0.72, H - h + t, s);
    return rect(0, 0, s, H) + bowl(0, 0, w, h, s, t, 'right') + slab(w * 0.36, h - t, w - c, H, c);
  },
  '0': (w, H, s, t) => bowl(0, 0, w, H, s, t, 'all'),
  '2': (w, H, s, t) => {
    const y = (H - t) * 0.5, h = H - y, r = min(w * 0.62, h / 2), q = min(w * 0.62, (y + t) / 2);
    const ry = min(h / 2, r * 1.04), i = max(0, r - s), j = max(0, ry - t), m = 1 - HANDLE;
    return openLeft(0, 0, w, y + t, s, t, 0, r) +
      `M${n(r)} ${n(y)}L${n(w - q)} ${n(y)}L${n(w - q)} ${n(y + t)}L${n(r)} ${n(y + t)}` +
      `C${n(r - i * HANDLE)} ${n(y + t)} ${n(s)} ${n(y + t + j * m)} ${n(s)} ${n(y + t + j)}` +
      `L${n(s)} ${n(H - t)}L${n(w)} ${n(H - t)}L${n(w)} ${n(H)}L0 ${n(H)}L0 ${n(y + ry)}` +
      `C0 ${n(y + ry * m)} ${n(r - r * HANDLE)} ${n(y)} ${n(r)} ${n(y)}Z`;
  },
  '6': (w, H, s, t) => openRight(0, 0, w, H, s, t, w * 0.94, w * 0.5) +
    openLeft(0, H * 0.4, w, H * 0.6, s, t, s * 0.5, w * 0.4)
};
Object.assign(G, { 'E': G['Е'], 'O': G['О'], 'T': G['Т'], 'K': G['К'], 'M': G['М'], 'H': G['Н'], 'B': G['В'], 'P': G['Р'], 'C': G['С'], 'A': G['А'] });

/* Естественная доля буквы в строке и боковые просветы: [доля, слева, справа]. */
export const METRICS = {
  'И': [1, 1, 1], 'М': [1.24, 1, 1], 'А': [1.08, .22, .22], 'Н': [1, 1, 1], 'Л': [1, .22, .22],
  'Е': [.82, 1, .5], 'В': [.94, 1, .72], 'Э': [.96, .55, .75], 'Р': [.88, 1, .6], 'К': [.98, 1, .3],
  'П': [.98, 1, 1], 'Ш': [1.34, 1, 1], 'Д': [1.12, .45, .45], 'Г': [.76, 1, .3], 'Т': [.92, .35, .35],
  'Ь': [.86, 1, .72], 'Б': [.92, 1, .72], 'Ы': [1.2, 1, 1], 'Я': [.94, .6, 1], 'З': [.88, .5, .72],
  'С': [.92, .75, .5], 'О': [1, .75, .75], 'У': [.96, .25, .25],
  'U': [.98, 1, 1], 'S': [.9, .6, .6], 'Y': [.96, .2, .2], 'R': [.92, 1, .5], 'O': [1, .75, .75], 'T': [.92, .35, .35],
  'E': [.82, 1, .5], '0': [.96, .75, .75], '2': [.92, .6, .7], '6': [.94, .75, .7]
};

/* В узкой букве штрих тоньше, иначе просветы слипнутся. Букве с одной стойкой хватает меньшей ширины. */
const LIMIT = { 'М': .2, 'Ш': .2, 'Ы': .2, 'M': .2 };
for (const ch of 'ЕГТET') LIMIT[ch] = .4;
for (const ch of 'ВРКЬБЭЗСЯRSYBPKC') LIMIT[ch] = .36;
export const stem = (ch, w, s) => min(s, w * (LIMIT[ch] || .29));

export const glyph = (ch, w, H, s, t = s * 0.9) => G[ch](max(w, s * 1.2), H, s, t);

/* Делит ширину W между буквами: сумма долей всегда одна и та же. */
export function share(text, W, gap, demand) {
  const chars = [...text];
  const gaps = chars.slice(1).map((ch, i) => gap * (METRICS[chars[i]][2] + METRICS[ch][1]) / 2);
  const room = W - gaps.reduce((a, b) => a + b, 0);
  const total = demand.reduce((a, b) => a + b, 0);
  let x = 0;
  return chars.map((ch, i) => {
    const w = room * demand[i] / total, cell = { ch, x, w, part: demand[i] / total };
    x += w + (gaps[i] || 0);
    return cell;
  });
}
