import { glyph, share, stem, METRICS } from './glyphs.js';
import { YEARS, COUNTRIES, trace, outline, frame as fieldOf } from './chart.js';
import { DRAWINGS, sample } from './lines.js';
import Lenis from './lenis.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const scaleTo = (a, b, t) => a * Math.pow(b / a, t);
const smooth = t => t * t * (3 - 2 * t);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const SVG = 'http://www.w3.org/2000/svg';
const pageTop = node => node.getBoundingClientRect().top + scrollY;
const narrow = () => innerWidth < 900;
/* Высота экрана, когда панели браузера на телефоне открыты. От неё считается всё, что должно поместиться целиком. */
const ruler = document.body.appendChild(document.createElement('i'));
ruler.style.cssText = 'position:absolute;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
const tall = () => ruler.offsetHeight || innerHeight;

/* ---------- Пружина: продолжает движение с текущей скоростью, её можно перебить в любой момент ---------- */
class Spring {
  constructor(x = 0, response = .5) {
    this.x = this.to = x;
    this.v = 0;
    this.w = 2 * Math.PI / response;
  }
  jump(x) { this.x = this.to = x; this.v = 0; }
  step(dt) {
    const d = this.x - this.to;
    if (calm.matches || (Math.abs(d) < 1e-4 && Math.abs(this.v) < 1e-3)) {
      this.jump(this.to);
      return false;
    }
    const c = this.v + this.w * d, e = Math.exp(-this.w * dt);
    this.x = this.to + (d + c * dt) * e;
    this.v = (this.v - this.w * c * dt) * e;
    return true;
  }
}

/* Один общий кадр на всю страницу. Когда всё остановилось, он тоже останавливается. */
const running = new Set();
let frame = 0, last = 0;
function tick(now) {
  const dt = clamp((now - last) / 1000, .001, .04);
  last = now;
  /* Сцены будят друг друга прямо во время кадра. Следующий кадр всё равно заказывается один раз, иначе время пойдёт вдвое быстрее. */
  try {
    for (const scene of [...running]) if (!scene.step(dt, now)) running.delete(scene);
  } finally {
    frame = running.size ? requestAnimationFrame(tick) : 0;
  }
}
function wake(scene) {
  running.add(scene);
  if (!frame) {
    last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  }
}

/* ---------- Мягкая прокрутка колесом ---------- */
const scroller = { lenis: null, idle: 0 };
if (mouse.matches && !calm.matches) {
  scroller.lenis = new Lenis({ lerp: .1, wheelMultiplier: 1, prevent: node => node.closest?.('dialog') });
  addEventListener('wheel', () => { scroller.idle = 0; wake(scroller); }, { passive: true });
}
scroller.step = function (dt, now) {
  this.lenis.raf(now);
  this.idle = this.lenis.isScrolling ? 0 : this.idle + 1;
  return this.idle < 20;
};
function scrollToY(top, smoothly = true) {
  if (scroller.lenis && smoothly) {
    scroller.idle = 0;
    scroller.lenis.scrollTo(top, { duration: 1.3, easing: t => 1 - (1 - t) ** 4, force: true });
    wake(scroller);
  } else {
    scrollTo({ top, behavior: smoothly && !calm.matches ? 'smooth' : 'instant' });
  }
}

/* ---------- Цвета: белое перетекает в чёрное вместе с прокруткой ---------- */
const tone = {};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const blend = (a, b, t) => a.map((v, i) => Math.round(mix(v, b[i], t)));
const css = color => `rgb(${color.join(' ')})`;
const hsl = ([r, g, b]) => {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const h = max === r / 255 ? ((g - b) / 255 / d + 6) % 6 : max === g / 255 ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
/* Разогрев буквы: сразу чистый тон акцента, меняется только светлота. */
const heatUp = (base, accent, t) => {
  const [, , from] = hsl(base), [h, s, to] = hsl(accent);
  return `hsl(${h.toFixed(0)} ${(s * Math.min(1, t * 4) * 100).toFixed(1)}% ${(mix(from, to, t) * 100).toFixed(1)}%)`;
};
const ground = { k: -1, zones: [] };
ground.read = function () {
  const style = getComputedStyle(root);
  for (const name of ['paper', 'ink', 'mut', 'night', 'on-night', 'mut-night', 'accent']) {
    tone[name] = rgb(style.getPropertyValue('--' + name).trim());
  }
  this.k = -1;
};
ground.measure = function () {
  this.read();
  this.zones = $$('[data-ground]').map(node => {
    const top = pageTop(node);
    return [top, top + node.offsetHeight, node.tagName === 'FOOTER'];
  });
  this.scrolled();
};
ground.scrolled = function () {
  const y = scrollY, v = innerHeight;
  if (narrow()) return this.dusk(this.zones.some(([a, b, end]) => y + v * .74 > a && (end || y + v * .56 < b)));
  let k = 0;
  for (const [a, b, end] of this.zones) {
    const enter = smooth(clamp((y + v * .8 - a) / (v * .5)));
    const leave = end ? 0 : smooth(clamp((y + v * .96 - b) / (v * .5)));
    k = Math.max(k, enter * (1 - leave));
  }
  this.paint(k);
};
/* Палец останавливает страницу где угодно, поэтому на телефоне цвет не зависает серым посередине: здесь только решается,
   ночь или день, а переход целиком проигрывает стиль. Он не ждёт сценарий и потому не дёргается. */
ground.dusk = function (dark) {
  if (dark === this.dark) return;
  const first = this.dark === undefined;
  this.dark = dark;
  for (const name of ['--bg', '--fg', '--soft']) root.style.removeProperty(name);
  root.classList.toggle('night', dark);
  /* Свой фон страницы чернеет, когда чёрный слой уже закрыл экран, и белеет до того, как слой начал таять. */
  root.classList.toggle('deep', dark && first);
  root.classList.toggle('turning', !first);
  $('meta[name="theme-color"]').content = css(tone[dark ? 'night' : 'paper']);
  this.clock = first ? 0 : 1;
  wake(this);
};
/* Оранжевый в буквах смешивается с цветом текста, поэтому, пока тот меняется, буквы спрашивают его у стиля. */
ground.step = function (dt) {
  if (!narrow()) return false;
  const was = String(this.fg), now = (this.clock -= dt) > 0 && getComputedStyle(document.body).color.match(/^rgba?\((\d+)\D+(\d+)\D+(\d+)/);
  this.fg = now ? now.slice(1).map(Number) : tone[this.dark ? 'on-night' : 'ink'];
  if (String(this.fg) !== was) {
    wake(name);
    wake(write);
  }
  return this.clock > 0;
};
document.body.addEventListener('transitionend', event => {
  if (event.target !== document.body || event.pseudoElement !== '::before') return;
  root.classList.toggle('deep', !!ground.dark);
  root.classList.remove('turning');
});
ground.paint = function (k) {
  if (Math.abs(k - this.k) < .002) return;
  this.k = k;
  if (this.dark !== undefined) {
    this.dark = undefined;
    root.classList.remove('night', 'deep', 'turning');
  }
  const text = smooth(clamp((k - .32) / .3));
  this.fg = blend(tone.ink, tone['on-night'], text);
  root.style.setProperty('--bg', css(blend(tone.paper, tone.night, k)));
  root.style.setProperty('--fg', css(this.fg));
  root.style.setProperty('--soft', css(blend(tone.mut, tone['mut-night'], text)));
  $('meta[name="theme-color"]').content = css(blend(tone.paper, tone.night, Math.round(k)));
  wake(name);
  wake(write);
};

/* ---------- Строка, ширину которой буквы делят между собой ---------- */
class Row {
  constructor(text, parent, { amp = 2.6, reach = 1, response = .55, air = .95 } = {}) {
    this.split = [...text].indexOf(' ');
    this.text = [...text].filter(ch => ch !== ' ');
    this.amp = amp;
    this.reach = reach;
    this.air = air;
    this.base = this.text.map(ch => METRICS[ch][0]);
    const sum = this.base.reduce((a, b) => a + b, 0);
    let run = 0;
    this.centre = this.base.map(b => (run += b) / sum - b / sum / 2);
    this.d = this.base.map(b => new Spring(b, response));
    this.paths = this.text.map(() => parent.appendChild(document.createElementNS(SVG, 'path')));
  }
  aim(u, force = 1) {
    const spread = this.reach / this.text.length;
    this.d.forEach((d, i) => {
      const pull = u == null ? 0 : Math.exp(-(((this.centre[i] - u) / spread) ** 2) / 2);
      d.to = this.base[i] * (1 + this.amp * force * pull);
    });
  }
  move(dt) {
    let live = false;
    for (const d of this.d) live = d.step(dt) || live;
    return live;
  }
  /* Чем больше места отвоевала буква, тем ярче она окрашена. */
  draw(x, y, w, h, s, { t = Math.min(s * .92, h * .17), color = 1, base = ground.fg, space = this.split > 0 ? w * .036 : 0 } = {}) {
    const cells = share(this.text.join(''), w - space, s * this.air, this.d.map(d => Math.max(.02, d.x)));
    cells.forEach((c, i) => {
      const path = this.paths[i], k = stem(c.ch, c.w, s);
      path.setAttribute('d', glyph(c.ch, c.w, h, k, Math.min(t, k * 1.02)));
      path.setAttribute('transform', `translate(${(x + c.x + (this.split > 0 && i >= this.split ? space : 0)).toFixed(2)} ${y.toFixed(2)})`);
      const heat = smooth(clamp((this.d[i].x / this.base[i] - 1) / this.amp * 1.25)) * color;
      const fill = heat > .004 ? heatUp(base, tone.accent, heat) : 'currentColor';
      if (path.fillNow !== fill) path.setAttribute('fill', path.fillNow = fill);
    });
  }
}

/* ---------- Имя: первый экран, а при прокрутке логотип в шапке ---------- */
const bar = $('.bar'), slot = $('.slot'), home = $('.home');
/* Пока Safari на айфоне прячет свои панели, о прокрутке он сообщает раз в десятую долю секунды. Поэтому на телефоне имя идёт
   не за самой прокруткой, а за пружиной pos, и та, зная скорость пальца, забегает чуть вперёд. Рывков нет, отставания почти тоже. */
const name = { svg: $('.name'), rows: [], u: null, wave: null, e: 0, waves: 0, pos: new Spring(0, .3), seen: 0, told: 0, pace: 0 };
name.measure = function () {
  const small = narrow(), two = small && innerWidth < innerHeight;
  if (small !== this.small || two !== this.two) {
    this.small = small;
    this.two = two;
    this.svg.replaceChildren();
    this.rows = (two ? ['ЭРИК', 'ИМАНАЛИЕВ'] : ['ЭРИК ИМАНАЛИЕВ'])
      .map(text => new Row(text, this.svg, { reach: two ? .8 : 1.05, amp: two ? 2.2 : 2.9 }));
  }
  this.W = slot.clientWidth;
  this.x = slot.getBoundingClientRect().left;
  this.s = this.W * (two ? .0205 : .0136);
  this.pin = bar.offsetHeight + (small ? 16 : 8);
  this.flat = small ? 26 : 44;
  this.run = small ? 110 : 240;
  this.dock = two ? { w: 138, h: 15, s: 1.9 } : small ? { w: 206, h: 15, s: 1.9 } : { w: 232, h: 16, s: 2 };
  this.dock.y = (bar.offsetHeight - this.dock.h) / 2;
  const top = pageTop(slot), H = slot.clientHeight, gap = clamp(H * .04, 12, 22);
  this.rest = two
    ? [[top, (H - gap) * .42], [top + (H - gap) * .42 + gap, (H - gap) * .58]]
    : [[top, H]];
  this.seen = Math.max(0, scrollY);
  this.pace = 0;
  /* Дальше этой прокрутки имя уже логотип и больше не меняется. */
  this.far = this.rest.at(-1)[0] + this.rest.at(-1)[1] - this.pin + this.run;
  this.pos.jump(Math.min(this.seen, this.far));
  this.key = '';
  wake(this);
};
name.scrolled = function () {
  const y = Math.max(0, scrollY), now = performance.now(), gap = (now - this.told) / 1000;
  if (y !== this.seen) {
    const pace = gap < .25 ? (y - this.seen) / Math.max(gap, .008) : 0;
    this.pace = mix(pace, this.pace, Math.exp(-gap / .07));
    this.seen = y;
    this.told = now;
  }
  wake(this);
};
name.follow = function (dt) {
  if (!this.small || calm.matches) return !!this.pos.jump(this.seen);
  const quiet = (performance.now() - this.told) / 1000 - .13, pace = this.pace * Math.exp(-Math.max(0, quiet) / .05);
  this.pos.to = Math.min(this.seen + clamp(pace * .1, 0, 100), this.far);
  return this.pos.step(dt) || (pace > 5 && this.pos.to < this.far);
};
name.aim = function () {
  const lead = this.rows.length - 1;
  this.rows.forEach((row, i) => {
    if (this.e > .6) return row.aim(i === lead ? this.home : null, .8);
    if (this.wave != null) return row.aim(this.wave, .85);
    if (this.u != null) return row.aim(this.u, 1);
    if (!mouse.matches && !calm.matches) return row.aim(mix(-.6, 1.25, clamp(this.pos.x / (tall() * .62) - i * .12)), .9);
    row.aim(null);
  });
};
name.step = function (dt) {
  let live = this.follow(dt);
  const y = this.pos.x, { pin, dock, W } = this, still = calm.matches;
  const stroke = h => Math.min(this.s, h * .26 + this.s * .1);
  if (this.wave != null) {
    this.clock += dt;
    const t = clamp(this.clock / 2.1);
    this.wave = mix(-.16, 1.16, smooth(t));
    if (t === 1 || y > 60) this.wave = null;
    live = true;
  }
  const lead = this.rows.length - 1, [top0, high0] = this.rest[lead];
  const left = high0 - Math.max(0, y - (top0 - pin));
  this.e = still ? +(left < this.flat) : smooth(clamp((this.flat - left) / this.run));
  this.aim();
  for (const row of this.rows) live = row.move(dt) || live;
  const key = live ? '' : `${y} ${ground.fg}`;
  if (key && key === this.key) return false;
  this.key = key;

  this.rows.forEach((row, i) => {
    const [rest, high] = this.rest[i];
    const top = still ? rest - y : Math.max(pin, rest - y), h = rest + high - y - top;
    if (i < lead) {
      const seen = h > 3 && top + h > 0;
      row.paths.forEach(p => { p.style.visibility = seen ? '' : 'hidden'; });
      if (seen) row.draw(this.x, top, W, h, stroke(h));
      return;
    }
    const e = this.e, tall = Math.max(this.flat, h);
    this.bottom = top + tall;
    row.draw(this.x, mix(top, dock.y, e), scaleTo(W, dock.w, e), scaleTo(still ? high : tall, dock.h, e), scaleTo(stroke(tall), dock.s, e));
  });
  const docked = this.e > (this.small ? .04 : .3), over = !this.small || this.e > 0;
  if (docked !== this.docked) {
    this.docked = docked;
    bar.classList.toggle('docked', docked);
  }
  /* Большое имя лежит под страницей, логотип над шапкой. */
  if (over !== this.over) this.svg.classList.toggle('under', !(this.over = over));
  return live;
};
name.play = function () {
  if (calm.matches || scrollY > 40) return;
  this.clock = 0;
  this.wave = -.16;
  this.waves += 1;
  wake(this);
};
addEventListener('pointermove', event => {
  if (calm.matches || name.e > .5 || event.target.closest?.('dialog')) return;
  const u = (event.clientX - name.x) / name.W;
  const inside = u > -.02 && u < 1.02 && event.clientY > name.rest[0][0] - scrollY - 24 && event.clientY < name.bottom + 24;
  if (!inside && name.u == null) return;
  name.u = inside ? clamp(u) : null;
  if (inside) name.wave = null;
  wake(name);
}, { passive: true });
const release = event => {
  if (event.type === 'pointerup' && event.pointerType === 'mouse') return;
  name.u = null;
  wake(name);
};
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, release);
root.addEventListener('pointerleave', release);
home.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || calm.matches) return;
  name.home = clamp((event.clientX - name.x) / name.dock.w);
  wake(name);
});
home.addEventListener('pointerleave', () => { name.home = null; wake(name); });
/* Пока человек ничего не делает, волна изредка напоминает, что буквы живые. */
setInterval(() => {
  if (!document.hidden && name.waves < 5 && name.wave == null && name.u == null && scrollY < 40) name.play();
}, 7000);

/* ---------- Слова проявляются по ходу чтения ---------- */
const lit = { node: $('.lit'), pos: new Spring(0, .5) };
lit.node.replaceChildren(...lit.node.textContent.trim().split(' ').flatMap((word, i) => {
  const span = document.createElement('span');
  span.textContent = word;
  return i ? [' ', span] : [span];
}));
lit.words = $$('span', lit.node);
lit.scrolled = function () {
  const box = this.node.getBoundingClientRect(), v = innerHeight;
  if (!calm.matches && (box.top > v || box.bottom < -v)) return;
  const p = calm.matches ? 1 : clamp((v * .84 - box.top) / (box.height + v * .22));
  if (!narrow()) return this.paint(p);
  this.pos.to = p;
  wake(this);
};
lit.step = function (dt) {
  const live = this.pos.step(dt);
  this.paint(this.pos.x);
  return live;
};
lit.paint = function (p) {
  const n = this.words.length;
  this.words.forEach((word, i) => {
    const seen = mix(.14, 1, smooth(clamp((p * (n + 5) - i) / 5))).toFixed(3);
    if (word.seen !== seen) word.style.opacity = word.seen = seen;
  });
};

/* ---------- Дипломы: ширина ряда одна на всех, открытый документ берёт место у соседей ---------- */
const docs = {
  section: $('.awards'), stage: $('.stage'), list: $('.docs'), cap: $('.cap'),
  at: 0, born: -1, tour: 0, ready: false, own: false, slide: new Spring(0, .5),
  /* На телефоне ряд листается пальцем: pos это номер открытого документа, дробный во время движения. */
  pos: new Spring(0, .55), grow: new Spring(0, .62),
  items: $$('.docs li').map(li => {
    const img = $('img', li);
    return {
      li, img, a: $('a', li), note: $('.note', li),
      ratio: img.getAttribute('width') / img.getAttribute('height'),
      wide: new Spring(1, .62), open: new Spring(0, .5)
    };
  })
};
docs.measure = function () {
  const small = narrow(), n = this.items.length, W = this.list.clientWidth;
  this.small = small;
  this.W = W;
  this.gap = small ? 4 : 6;
  this.thin = clamp(W * .058, 18, 30);
  this.room = W - this.gap * (n - 1);
  /* Сколько ширины может занять один документ: соседи сжимаются, но не исчезают. */
  this.most = small ? W - 3 * (this.thin + this.gap) : this.room * .52;
  this.hold();
  const view = small ? tall() : calm.matches ? innerHeight : this.stage.clientHeight;
  /* Когда телефон лежит, на экран помещаются только сам документ и подпись, заголовок уходит вверх. */
  const over = small && innerWidth > innerHeight ? bar.offsetHeight + 10 : this.list.offsetTop;
  const H = clamp(Math.min(view - over - (small ? this.cap.offsetHeight + 30 : 146), this.most / .707), small ? 132 : 120, 760);
  this.list.style.height = H + 'px';
  for (const d of this.items) {
    d.full = H * d.ratio;
    d.fit = Math.min(1, this.most / d.full);
    d.a.style.width = d.full + 'px';
  }
  /* Если экран широкий, корешки толще, чтобы ряд дошёл до правого края. */
  if (small) this.thin = Math.max(this.thin, (W - Math.min(...this.items.map(d => d.full))) / (n - 1) - this.gap);
  this.play = W - this.cap.offsetWidth;
  if (calm.matches && !this.ready) {
    this.born = 9;
    this.ready = true;
    this.say();
  }
  this.aim();
  for (const d of this.items) { d.wide.jump(d.wide.to); d.open.jump(d.open.to); }
  this.pos.jump(this.pos.to);
  this.grow.jump(this.grow.to);
  this.slide.jump(this.slide.to);
  this.draw();
  this.scrolled();
};
/* Подписи разной длины. На телефоне под них сразу оставлено место, чтобы страница ниже не прыгала. */
docs.hold = function () {
  const { cap } = this, [title, details] = cap.children, now = [title.textContent, details.textContent];
  cap.style.minHeight = '';
  if (!this.small) return;
  let most = 0;
  for (const d of this.items) {
    this.fill(d);
    most = Math.max(most, cap.offsetHeight);
  }
  [title.textContent, details.textContent] = now;
  cap.style.minHeight = most + 'px';
};
docs.fill = function (d) {
  $('b', this.cap).textContent = d.li.dataset.short || $('b', d.note).textContent;
  $('span', this.cap).textContent = $('b ~ span', d.note).textContent;
};
docs.aim = function () {
  if (this.small) {
    this.pos.to = this.at;
    this.grow.to = +this.ready;
    this.slide.to = 0;
    return;
  }
  const { items, at, room, ready } = this, big = ready ? Math.min(items[at].full, this.most) : room / items.length;
  const share = items.map((d, i) => i === at ? 0 : ready ? 1 + 1.1 * Math.exp((1 - Math.abs(i - at)) / 1.1) : 1);
  const all = share.reduce((a, b) => a + b, 0);
  let left = 0;
  items.forEach((d, i) => {
    d.wide.to = i === at ? big : (room - big) * share[i] / all;
    d.open.to = ready && i === at ? 1 : 0;
    if (i < at) left += d.wide.to + this.gap;
  });
  this.slide.to = clamp(left, 0, Math.max(0, this.play));
};
docs.say = function () {
  const { cap } = this, d = this.items[this.at], first = !this.said;
  const put = () => {
    this.fill(d);
    cap.style.opacity = 1;
  };
  this.said = true;
  clearTimeout(this.words);
  if (first || calm.matches) return put();
  cap.style.opacity = 0;
  this.words = setTimeout(put, 130);
};
docs.turn = function (i, byHand) {
  if (byHand) this.own = true;
  if (i === this.at) return;
  this.at = i;
  this.aim();
  if (this.ready) this.say();
  wake(this);
};
/* Пока ряд никто не трогал, четыре главных документа по очереди открываются сами. */
docs.next = function () {
  clearTimeout(this.timer);
  if (this.own || calm.matches || this.tour > 3) return;
  this.timer = setTimeout(() => {
    if (!this.own && this.seen && !document.hidden) this.turn(++this.tour % 4);
    this.next();
  }, 2600);
};
/* Ширина и раскрытие каждого документа и место, откуда начинается ряд. */
docs.cells = function () {
  const { items, room, gap, small, most, thin, W } = this, end = items.length - 1;
  if (!small) {
    const sum = items.reduce((a, d) => a + d.wide.x, 0);
    return { x: 0, list: items.map(d => [d.wide.x * room / sum, clamp(d.open.x)]) };
  }
  const grow = this.grow.x, over = this.pos.x - clamp(this.pos.x, 0, end), p = this.pos.x - over, step = thin + gap;
  const big = d => Math.min(d.full, most);
  /* Открытый документ стоит у левого края, слева выглядывает предыдущий. Последние прижаты к правому краю. */
  const place = i => Math.max(Math.min(i, 1) * step, W - big(items[i]) - (end - i) * step) - i * step;
  const a = Math.min(Math.floor(p), end - 1);
  return {
    x: mix(place(a), place(a + 1), p - a) * grow - over * most,
    list: items.map((d, i) => {
      const open = clamp(1 - Math.abs(i - p)) * grow;
      return [thin + (big(d) - thin) * open, open];
    })
  };
};
docs.draw = function () {
  const { items, gap, born } = this, row = this.cells();
  let { x } = row;
  items.forEach((d, i) => {
    const [w, open] = row.list[i], k = mix(1, d.fit, open);
    const hidden = (1 - clamp((born - i * .028) / .75)) ** 3, side = Math.max(0, (d.full - w / k) / 2);
    d.a.style.transform = `translateX(${(x + (w - d.full) / 2).toFixed(2)}px) scale(${k.toFixed(4)})`;
    d.a.style.clipPath = `inset(${(hidden * 100).toFixed(2)}% ${side.toFixed(2)}px 0 round 4px)`;
    d.img.style.opacity = open.toFixed(3);
    d.mid = x + w / 2;
    x += w + gap;
  });
  this.cap.style.transform = `translateX(${this.slide.x.toFixed(1)}px)`;
};
docs.step = function (dt) {
  let busy = false;
  if (this.born >= 0 && this.born < 1.3) {
    this.born += dt;
    busy = true;
    if (!this.ready && this.born > .75) {
      this.ready = true;
      this.aim();
      this.slide.jump(this.slide.to);
      this.say();
      this.next();
    }
  }
  for (const d of this.items) busy = [d.wide.step(dt), d.open.step(dt)].includes(true) || busy;
  busy = [this.slide.step(dt), this.pos.step(dt), this.grow.step(dt)].includes(true) || busy;
  this.draw();
  return busy;
};
docs.scrolled = function () {
  const top = this.section.offsetTop, v = innerHeight;
  this.seen = scrollY + v * .4 > top && scrollY < top + this.section.offsetHeight - v * .4;
  /* На телефоне ряд раскрывается, как только показался снизу: иначе под заголовком на миг пусто. */
  if (this.born < 0 && scrollY + v * .4 > top + (this.small ? this.list.offsetTop - v * .5 : 0)) {
    this.born = 0;
    wake(this);
  }
};
/* Ряд едет ровно за пальцем, а отпущенный доезжает до документа, к которому его толкнули. */
docs.reach = function () { return Math.min(this.items[this.at].full, this.most) + this.gap; };
docs.pull = function (p) {
  const end = this.items.length - 1, over = p - clamp(p, 0, end), now = clamp(Math.round(p), 0, end);
  this.pos.jump(p - over + over * .28);
  if (now !== this.at) {
    this.at = now;
    this.say();
  }
  wake(this);
};
docs.release = function (speed, start) {
  const end = this.items.length - 1, now = this.at;
  let to = clamp(Math.round(this.pos.x + speed * .16), start - 3, start + 3);
  if (to === start && Math.abs(speed) > .9) to += Math.sign(speed);
  this.at = clamp(to, 0, end);
  this.aim();
  this.pos.v = clamp(speed, -9, 9);
  if (this.at !== now) this.say();
  wake(this);
};
{
  const { list, items } = docs;
  let touch = false, from = null, swipe = null, moved = false;
  /* Мышь и палец ведут по ряду целиком: каждому документу своя доля ширины, поэтому ничего не дёргается. */
  const along = event => {
    const box = list.getBoundingClientRect();
    docs.turn(Math.floor(clamp((event.clientX - box.left) / box.width, 0, .9999) * items.length), true);
  };
  /* Телефон засчитывает и касание рядом с корешком, поэтому палец это или мышь, запоминаем по всей странице. */
  addEventListener('pointerdown', event => {
    touch = event.pointerType !== 'mouse';
    moved = false;
  }, true);
  list.addEventListener('pointerdown', event => {
    from = event.clientX;
    swipe = docs.small && docs.ready && event.isPrimary ? { x: from, y: event.clientY, live: false, trail: [[event.timeStamp, from]] } : null;
  });
  list.addEventListener('pointermove', event => {
    if (docs.small) {
      if (!swipe || !event.isPrimary) return;
      const dx = event.clientX - swipe.x;
      swipe.trail = [...swipe.trail.filter(([t]) => event.timeStamp - t < 90), [event.timeStamp, event.clientX]];
      if (!swipe.live) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - swipe.y)) return;
        Object.assign(swipe, { live: true, x: event.clientX, at: docs.at, pos: docs.pos.x, reach: docs.reach() });
        moved = docs.own = true;
        list.setPointerCapture(event.pointerId);
      }
      return docs.pull(swipe.pos - (event.clientX - swipe.x) / swipe.reach);
    }
    if (event.pointerType === 'mouse' || (from !== null && Math.abs(event.clientX - from) > 8)) along(event);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    list.addEventListener(type, event => {
      from = null;
      if (swipe?.live) {
        const [first] = swipe.trail, last = swipe.trail.at(-1), time = last[0] - first[0];
        const fresh = event.timeStamp - last[0] < 90 && time > 8;
        docs.release(fresh ? -(last[1] - first[1]) / time * 1000 / swipe.reach : 0, swipe.at);
      }
      swipe = null;
    });
  }
  list.addEventListener('dragstart', event => event.preventDefault());
  list.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const hit = items.findIndex(d => d.a === event.target.closest('a')), byKey = event.detail === 0;
    if (moved && !byKey) return;
    /* Пальцем: первое касание раскрывает, второе открывает крупно. Попасть в узкий корешок сложно, берём ближайший. */
    if ((touch || docs.small) && !byKey && hit !== docs.at) {
      const x = event.clientX - list.getBoundingClientRect().left, gap = d => Math.abs(d.mid - x);
      return docs.turn(items.reduce((best, d, i) => i !== docs.at && (best < 0 || gap(d) < gap(items[best])) ? i : best, -1), true);
    }
    docs.own = true;
    viewer.show(items[byKey && hit >= 0 ? hit : docs.at]);
  });
  items.forEach((d, i) => d.a.addEventListener('focus', () => { if (d.a.matches(':focus-visible')) docs.turn(i, true); }));
}

/* ---------- Документ вырастает из своего места и туда же возвращается ---------- */
const viewer = { box: $('.viewer'), img: $('.viewer img'), about: $('.about-doc'), close: $('.viewer .close') };
viewer.place = function (d) {
  /* На лежащем телефоне подпись не помещается под документом и встаёт сбоку, как на компьютере. */
  const W = innerWidth, H = innerHeight, small = W < 900 && W < H, low = !small && H < 500, from = d.a.getBoundingClientRect();
  const m = small ? 20 : low ? 28 : 48, side = small ? 0 : Math.min(380, W * (low ? .32 : .3)), head = 64, gap = low ? m : 56;
  /* На телефоне документ занимает всё, что осталось над подписью. */
  if (small) Object.assign(this.about.style, { left: m + 'px', right: m + 'px', width: 'auto', top: 0, bottom: 'auto' });
  const room = small ? H - head - this.about.offsetHeight - 48 : H - (low ? 40 : 120);
  const w = Math.min(room * d.ratio, small ? W - 2 * m : W - side - 3 * m), h = w / d.ratio;
  const x = small ? (W - w) / 2 : low ? m : (W - w - side - gap) / 2, y = small ? head + (room - h) / 2 : (H - h) / 2;
  Object.assign(this.img.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  if (small) this.about.style.top = y + h + 20 + 'px';
  else Object.assign(this.about.style, { left: x + w + gap + 'px', right: 'auto', width: side + 'px', top: 'auto', bottom: H - y - h + 'px' });
  return calm.matches ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ transform: `translate(${from.left - x}px,${from.top - y}px) scale(${from.width / w},${from.height / h})` }, { transform: 'none' }];
};
viewer.show = function (d) {
  const soft = calm.matches;
  this.img.src = d.img.currentSrc || d.img.src;
  this.img.alt = d.img.alt;
  $('.title', this.about).textContent = $('b', d.note).textContent;
  $('.details', this.about).textContent = $('b ~ span', d.note).textContent;
  $('a', this.about).href = d.a.href;
  this.box.showModal();
  const path = this.place(d);
  this.doc = d;
  this.source = d.a;
  d.a.style.visibility = 'hidden';
  const out = 'cubic-bezier(.22,1,.36,1)', fade = [{ opacity: 0 }, { opacity: 1 }];
  this.moves = [
    this.img.animate(path, { duration: soft ? 180 : 620, easing: out, fill: 'both' }),
    this.box.animate(fade, { duration: 260, easing: 'ease', fill: 'both', pseudoElement: '::backdrop' }),
    this.about.animate(soft ? fade : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
      { duration: soft ? 180 : 480, delay: soft ? 0 : 160, easing: out, fill: 'both' }),
    this.close.animate(fade, { duration: 200, delay: soft ? 0 : 140, easing: 'ease', fill: 'both' })
  ];
};
/* Телефон повернули, пока документ открыт. */
viewer.turned = function () {
  if (this.moves && !this.closing) this.moves[0].effect.setKeyframes(this.place(this.doc));
};
viewer.hide = function () {
  if (!this.moves || this.closing) return;
  this.closing = true;
  const [fly, dark, ...words] = this.moves, back = (move, speed) => { move.playbackRate = -speed; move.play(); };
  /* Подпись уходит первой, темнота последней: иначе на мгновение видно два текста друг на друге. */
  if (fly.playState === 'finished') fly.effect.updateTiming({ easing: 'cubic-bezier(.64,0,.78,0)' });
  back(fly, 1.5);
  back(dark, .8);
  words.forEach(move => back(move, 4));
  fly.finished.catch(() => {}).then(() => {
    this.source.style.visibility = '';
    this.box.close();
    this.source.focus({ preventScroll: true });
    for (const move of this.moves) move.cancel();
    this.moves = null;
    this.closing = false;
  });
};
viewer.box.addEventListener('cancel', event => { event.preventDefault(); viewer.hide(); });
viewer.box.addEventListener('click', event => { if (!event.target.closest('.about-doc')) viewer.hide(); });

/* ---------- Исследования: линия идёт за добычей нефти, её толщина это импорт оружия ---------- */
const flow = {
  box: $('.flow'), svg: $('.flow svg'), tabs: $$('.tabs button'), tales: $$('.tale p'),
  value: $('.corr b'), odds: $('.odds'), at: -1, near: -1, born: -1, tour: 0, own: false,
  r: new Spring(0, .9), lead: new Spring(0, .28), shown: new Spring(0, .35),
  dots: YEARS.map((_, i) => ({
    x: new Spring(COUNTRIES[0].x[i], .85), oil: new Spring(COUNTRIES[0].oil[i], .95), arms: new Spring(COUNTRIES[0].arms[i], .95), wait: 0
  }))
};
flow.svg.removeAttribute('viewBox');
flow.svg.innerHTML = '<path class="floor"/><path class="band"/><path class="oil"/><g class="mark"><circle/><text></text><text></text></g>';
[flow.floor, flow.band, flow.oil] = $$('path', flow.svg);
flow.mark = $('.mark', flow.svg);
flow.words = $$('text', flow.mark);
flow.years = YEARS.map(year => {
  const span = document.createElement('span');
  span.textContent = year;
  return $('.years').appendChild(span);
});
flow.measure = function () {
  this.W = this.svg.clientWidth;
  this.H = this.svg.clientHeight;
  this.small = this.W < 700;
  this.field = fieldOf(this.H, this.small);
  const wide = Math.max(...this.years.map(span => span.offsetWidth));
  this.wide = wide;
  this.rim = wide / 2 + (this.W - this.box.clientWidth) / 2 * .35;
  this.floor.setAttribute('d', `M0 ${this.field.low.toFixed(1)}H${this.W}`);
  $('circle', this.mark).setAttribute('r', narrow() ? 6 : 9);
  this.draw();
};
flow.turn = function (at, byHand) {
  if (byHand) this.own = true;
  if (at === this.at) return;
  const first = this.at < 0, now = COUNTRIES[at];
  this.at = at;
  this.tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === at));
  this.tales.forEach((p, i) => p.classList.toggle('on', i === at));
  this.svg.setAttribute('aria-label', now.about);
  this.odds.textContent = 'p = ' + now.p;
  if (!first || this.born >= 0) this.r.to = now.r;
  this.dots.forEach((d, i) => {
    d.goal = [now.x[i], now.oil[i], now.arms[i]];
    /* Волна идёт слева направо. */
    d.wait = first || calm.matches ? 0 : .012 + now.x[i] * .36;
    if (!d.wait) [d.x.to, d.oil.to, d.arms.to] = d.goal;
  });
  if (this.near >= 0) this.point(Math.max(this.near, now.first));
  wake(this);
};
/* Пока график никто не трогал, он один раз сам показывает вторую страну и возвращается. */
flow.next = function () {
  clearTimeout(this.timer);
  if (this.own || calm.matches || this.tour > 1) return;
  this.timer = setTimeout(() => {
    if (!this.own && this.seen && !document.hidden) this.turn(++this.tour % 2);
    this.next();
  }, 7000);
};
flow.point = function (i) {
  const now = COUNTRIES[this.at];
  if (i < 0) this.shown.to = 0;
  else {
    if (this.shown.x < .02) this.lead.jump(now.x[i]);
    this.lead.to = now.x[i];
    this.shown.to = 1;
    this.words[0].textContent = now.values[i][0] + ' нефть';
    this.words[1].textContent = now.values[i][1] + ' оружие';
    this.span = Math.max(...this.words.map(text => text.getComputedTextLength()));
  }
  this.near = i;
  this.years.forEach((span, k) => span.classList.toggle('on', k === i));
  wake(this);
};
flow.draw = function () {
  const { W, H, dots, born, field: { most, top, low } } = this;
  if (!W) return;
  const x = dots.map(d => d.x.x * W), y = dots.map(d => low - d.oil.x * (low - top)), half = dots.map(d => Math.max(0, d.arms.x) * most);
  const points = trace(x, y, half), run = 1 - (1 - clamp((born - .1) / 1.9)) ** 3;
  const { band, line } = born < 0 ? { band: '', line: '' } : run < 1 ? outline(points, mix(-60, W + 80, run), W * .12) : outline(points);
  this.band.setAttribute('d', band);
  this.oil.setAttribute('d', line);
  this.value.textContent = (this.r.x < -.004 ? '−' : '+') + Math.abs(this.r.x).toFixed(2).replace('.', ',');
  const late = clamp((born - 1.2) / .6), lone = clamp((x[1] - x[0]) / W * 40 - .6);
  const spot = i => clamp(x[i], this.rim, W - this.rim), few = narrow();
  this.years.forEach((span, i) => {
    const on = i === this.near, shy = few && !on && this.near >= 0 && Math.abs(spot(i) - spot(this.near)) < this.wide + 12;
    const kept = !few || on || (!shy && (YEARS[i] - 2012) % 3 === 0);
    span.style.transform = `translateX(${spot(i).toFixed(1)}px) translateX(-50%)`;
    span.style.opacity = (kept ? late * (i ? 1 : lone) : 0).toFixed(2);
  });
  const shown = clamp(this.shown.x) * late;
  this.mark.style.opacity = shown.toFixed(2);
  if (shown < .01) return;
  const px = few ? clamp(this.lead.x * W, 9, W - 9) : this.lead.x * W;
  let k = 0;
  while (k < points.length - 2 && points[k + 1][0] < px) k++;
  const a = points[k], b = points[k + 1], u = clamp((px - a[0]) / ((b[0] - a[0]) || 1)), py = mix(a[1], b[1], u), h = mix(a[2], b[2], u);
  const step = few ? 19 : 28, above = py - h - (few ? 16 : 24), anchor = px < 110 ? 'start' : px > W - 110 ? 'end' : 'middle', at = clamp(px, 12, W - 12);
  let base = above - step * 1.8 < 0 ? py + h + step * 2.1 : above;
  if (few) {
    /* На телефоне подпись шире, чем расстояние между годами: ставим её выше или ниже всей ленты, которая под ней проходит. */
    const from = at - { start: 0, middle: .5, end: 1 }[anchor] * this.span, near = points.filter(p => p[0] > from - 8 && p[0] < from + this.span + 8);
    const high = Math.min(above, ...near.map(p => p[1] - p[2] - 10)), deep = Math.max(py + h + 14, ...near.map(p => p[1] + p[2] + 8));
    base = high - step * 1.8 < 0 ? deep + step * 1.8 : high;
  }
  const c = $('circle', this.mark);
  c.setAttribute('cx', px.toFixed(1));
  c.setAttribute('cy', py.toFixed(1));
  this.words.forEach((text, i) => {
    text.setAttribute('x', at.toFixed(1));
    text.setAttribute('y', (base - (i ? 0 : step)).toFixed(1));
    text.setAttribute('text-anchor', anchor);
  });
};
flow.step = function (dt) {
  let live = false;
  if (this.born >= 0 && this.born < 2.1) {
    this.born += dt;
    live = true;
  }
  for (const d of this.dots) {
    if (d.wait > 0 && (d.wait -= dt) <= 0) [d.x.to, d.oil.to, d.arms.to] = d.goal;
    live = [d.x.step(dt), d.oil.step(dt), d.arms.step(dt), d.wait > 0].includes(true) || live;
  }
  live = [this.r.step(dt), this.lead.step(dt), this.shown.step(dt)].includes(true) || live;
  this.draw();
  return live;
};
flow.scrolled = function () {
  const box = this.svg.getBoundingClientRect(), v = innerHeight;
  this.seen = box.top < v * .72 && box.bottom > v * .25;
  if (this.born >= 0 || box.top > v * .8) return;
  this.born = calm.matches ? 9 : 0;
  this.r.to = COUNTRIES[this.at].r;
  wake(this);
  this.next();
};
flow.turn(0);
flow.tabs.forEach((tab, i) => tab.addEventListener('click', () => flow.turn(i, true)));
{
  const { svg } = flow;
  let wait;
  const aim = event => {
    const box = svg.getBoundingClientRect(), now = COUNTRIES[flow.at], u = (event.clientX - box.left) / box.width;
    let best = now.first;
    now.x.forEach((x, i) => { if (i >= now.first && Math.abs(x - u) < Math.abs(now.x[best] - u)) best = i; });
    clearTimeout(wait);
    flow.own = true;
    if (best !== flow.near) flow.point(best);
  };
  svg.addEventListener('pointermove', aim);
  svg.addEventListener('pointerdown', aim);
  svg.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') flow.point(-1); });
  for (const type of ['pointerup', 'pointercancel']) {
    svg.addEventListener(type, event => { if (event.pointerType !== 'mouse') wait = setTimeout(() => flow.point(-1), 1800); });
  }
}

/* ---------- Проекты: одна линия перетекает из рисунка в рисунок ---------- */
const thread = {
  box: $('.thread'), path: $('.thread path'), cards: $$('.texts article'), key: '',
  pos: new Spring(0, .95), ink: new Spring(0, 1.15)
};
thread.measure = function () {
  this.shapes ||= DRAWINGS.map(d => sample(d));
  this.marks = this.cards.map(card => pageTop(card) + (narrow() ? 0 : card.offsetHeight / 2));
  this.top = pageTop(this.cards[0]);
  this.key = '';
  this.scrolled();
};
/* Чем дальше линия от рисунка, тем сильнее она расслаблена. */
function relax(points, radius) {
  const n = points.length / 2, out = new Float32Array(points.length);
  for (const axis of [0, 1]) {
    const sums = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + points[i * 2 + axis];
    for (let i = 0; i < n; i++) {
      const reach = Math.min(radius, i, n - 1 - i), whole = Math.floor(reach), part = reach - whole;
      const a = i - whole, b = i + whole;
      let total = sums[b + 1] - sums[a], weight = 2 * whole + 1;
      if (part && a > 0 && b < n - 1) {
        total += part * (points[(a - 1) * 2 + axis] + points[(b + 1) * 2 + axis]);
        weight += 2 * part;
      }
      out[i * 2 + axis] = total / weight;
    }
  }
  return out;
}
thread.scrolled = function () {
  const v = innerHeight, pos = scrollY + v * .5;
  if (narrow()) return this.follow(v);
  if (pos < this.top - v || pos > this.marks.at(-1) + v * 1.5) return;
  let i = this.marks.findLastIndex(mark => mark <= pos);
  const edge = i < 0 || i === this.marks.length - 1;
  const t = edge ? 0 : smooth(clamp(((pos - this.marks[i]) / (this.marks[i + 1] - this.marks[i]) - .24) / .52));
  i = Math.max(0, i);
  const drawn = calm.matches ? 1 : smooth(clamp((scrollY + v * .72 - this.top) / (v * .62)));
  const step = calm.matches ? Math.round(t) : t;
  const key = `${i} ${step.toFixed(4)} ${drawn.toFixed(4)}`;
  if (key === this.key) return;
  this.key = key;
  this.mould(i, step, drawn);
};
/* На телефоне рисунок не зависит от того, где остановился палец: дошёл заголовок, и линия сама доходит до нового рисунка. */
thread.follow = function (v) {
  const line = scrollY + v * .78;
  this.pos.to = Math.max(0, this.marks.findLastIndex(mark => mark <= line));
  if (this.box.getBoundingClientRect().top < v * .72) this.ink.to = 1;
  if (!this.points || calm.matches) {
    this.pos.jump(this.pos.to);
    if (calm.matches) this.ink.jump(1);
  }
  wake(this);
};
thread.mould = function (i, step, drawn) {
  let points = this.shapes[i];
  if (step > 0) {
    const next = this.shapes[i + 1];
    points = points.map((p, j) => mix(p, next[j], step));
    const loose = 34 * Math.sin(Math.PI * step) ** 1.2;
    points = relax(relax(points, loose), loose * .6);
  }
  this.points = points;
  this.path.style.strokeDasharray = drawn < 1 ? `${drawn} 1` : '';
  this.path.style.opacity = drawn > .004 ? 1 : 0;
  this.draw();
};
thread.draw = function () {
  const { points, bend } = this;
  let d = '';
  for (let j = 0; j < points.length; j += 2) {
    const x = points[j] + (bend ? bend[j] : 0), y = points[j + 1] + (bend ? bend[j + 1] : 0);
    d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  this.path.setAttribute('d', d);
};
/* Под курсором линия прогибается, как нить, и упруго возвращается. */
thread.step = function (dt) {
  if (narrow()) {
    const live = [this.pos.step(dt), this.ink.step(dt)].includes(true), i = Math.min(Math.floor(this.pos.x), this.shapes.length - 1);
    const key = `${this.pos.x} ${this.ink.x}`;
    this.bend = this.speed = null;
    if (key !== this.key) this.mould(i, i < this.shapes.length - 1 ? this.pos.x - i : 0, this.ink.x > .996 ? 1 : this.ink.x);
    this.key = key;
    return live;
  }
  const { points, at } = this;
  if (!points) return false;
  const n = points.length;
  this.bend ||= new Float32Array(n);
  this.speed ||= new Float32Array(n);
  const { bend, speed } = this, w = 2 * Math.PI / .55, z = .62;
  let most = 0;
  for (let j = 0; j < n; j += 2) {
    let tx = 0, ty = 0;
    if (at) {
      const dx = points[j] - at[0], dy = points[j + 1] - at[1], far = Math.hypot(dx, dy) || 1;
      const push = 46 * Math.exp(-((far / 74) ** 2));
      tx = dx / far * push;
      ty = dy / far * push;
    }
    for (const [k, to] of [[j, tx], [j + 1, ty]]) {
      speed[k] += ((to - bend[k]) * w * w - 2 * z * w * speed[k]) * dt;
      bend[k] += speed[k] * dt;
      most = Math.max(most, Math.abs(bend[k]), Math.abs(speed[k]) * .05);
    }
  }
  const live = !!at || most > .04;
  if (!live) this.bend = this.speed = null;
  this.draw();
  return live;
};
{
  const svg = $('svg', thread.box);
  thread.box.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || calm.matches) return;
    const box = svg.getBoundingClientRect(), k = 600 / Math.min(box.width, box.height);
    thread.at = [(event.clientX - box.left - box.width / 2) * k + 300, (event.clientY - box.top - box.height / 2) * k + 300];
    wake(thread);
  });
  thread.box.addEventListener('pointerleave', () => { thread.at = null; wake(thread); });
}

/* ---------- Большое слово в конце ---------- */
const write = { link: $('.write'), svg: $('.write svg') };
write.svg.replaceChildren();
write.svg.removeAttribute('viewBox');
write.row = new Row(write.svg.dataset.word, write.svg, { amp: 2.4, reach: .9, response: .55 });
write.measure = function () {
  this.w = this.svg.clientWidth;
  this.h = this.svg.clientHeight;
  wake(this);
};
write.scrolled = function () {
  if (mouse.matches || calm.matches) return;
  const box = this.svg.getBoundingClientRect();
  if (box.top > innerHeight || box.bottom < 0) return;
  this.row.aim(clamp(1.2 - (box.top + box.height / 2) / innerHeight * 1.35, -.2, 1.2), .9);
  wake(this);
};
write.step = function (dt) {
  const live = this.row.move(dt);
  if (this.w) this.row.draw(0, 0, this.w, this.h, this.w * (narrow() ? .019 : .0142));
  return live;
};
write.link.addEventListener('pointermove', event => {
  if (calm.matches) return;
  const box = write.svg.getBoundingClientRect();
  write.row.aim((event.clientX - box.left) / box.width);
  wake(write);
});
for (const type of ['pointerleave', 'pointercancel']) {
  write.link.addEventListener(type, () => { write.row.aim(null); wake(write); });
}

/* ---------- Почта копируется сразу: письмо по ссылке открывается не на каждом компьютере ---------- */
{
  const toast = $('.toast');
  let wait;
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="mailto:"]');
    if (!link || !navigator.clipboard) return;
    navigator.clipboard.writeText(link.href.replace('mailto:', '')).then(() => {
      toast.textContent = 'Почта скопирована';
      toast.classList.add('in');
      clearTimeout(wait);
      wait = setTimeout(() => toast.classList.remove('in'), 3600);
    }, () => {});
  });
}

/* ---------- Мягкое появление текста ---------- */
{
  const late = [0, .08, .15, .21, .26, .3];
  const watcher = new IntersectionObserver(entries => {
    const seen = entries.filter(e => e.isIntersecting);
    seen.forEach((entry, i) => {
      entry.target.style.setProperty('--late', late[Math.min(i, late.length - 1)] + 's');
      entry.target.classList.add('in');
      watcher.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -9% 0px' });
  $$('[data-rise]').forEach((node, i) => {
    if (!node.closest('.hero')) return watcher.observe(node);
    node.style.setProperty('--late', .35 + i * .12 + 's');
    requestAnimationFrame(() => node.classList.add('in'));
  });
}

/* ---------- Меню и разделы ---------- */
const menu = $('.menu');
$('.open-menu').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', event => { if (event.target.closest('a, .close')) menu.close(); });
const places = $$('.bar nav a').map(link => ({ link, target: $(link.hash) }));
places.measure = () => {
  places.forEach(p => { p.top = pageTop(p.target); });
  places.end = pageTop($('.english'));
};
places.scrolled = () => {
  const line = scrollY + innerHeight * .5;
  let now = null;
  if (line < places.end) for (const p of places) if (p.top <= line) now = p;
  if (now === places.now) return;
  places.now = now;
  for (const p of places) if (p === now) p.link.setAttribute('aria-current', 'true'); else p.link.removeAttribute('aria-current');
};

function visit(hash, smoothly, focus = true) {
  const target = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!target) return false;
  let top = pageTop(target);
  if (target.closest('.docs')) {
    top = docs.section.offsetTop + (narrow() ? 0 : innerHeight * .1);
    docs.turn(docs.items.findIndex(d => d.li === target), true);
  }
  else if (target.closest('.texts')) top = thread.marks[thread.cards.indexOf(target)] - (narrow() ? thread.box.offsetHeight + 2 : innerHeight * .5);
  else if (target.tagName === 'ARTICLE' || target.id === 'skills') top -= bar.offsetHeight + 40;
  else if (target.id === 'about') top -= innerHeight * .04;
  else if (target.id !== 'top' && target.id !== 'awards') top += parseFloat(getComputedStyle(target).paddingTop) - bar.offsetHeight - 40;
  scrollToY(Math.max(0, top), smoothly);
  if (focus) (target.closest('.docs') ? $('a', target) : target).focus({ preventScroll: true });
  return true;
}
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (!visit(link.hash, event.detail > 0)) return;
  event.preventDefault();
  if (location.hash !== link.hash) {
    try { history.pushState(null, '', link.hash); } catch { /* просмотр внутри чужой рамки */ }
  }
});

/* ---------- Запуск ---------- */
const scenes = [ground, docs, flow, thread, write, places, name];
const measure = () => { scenes.forEach(s => s.measure()); scrolled(); };
const scrolled = () => {
  ground.scrolled();
  lit.scrolled();
  docs.scrolled();
  flow.scrolled();
  thread.scrolled();
  write.scrolled();
  places.scrolled();
  name.scrolled();
};
measure();
root.classList.add('ready');
if (!location.hash) name.play();
let touched = performance.getEntriesByType('navigation')[0]?.type !== 'navigate';
for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
  addEventListener(type, () => { touched = true; }, { once: true, passive: true });
}
const land = () => { if (location.hash && !touched) visit(location.hash, false, false); };
requestAnimationFrame(land);
addEventListener('load', () => { measure(); setTimeout(land, 80); });
addEventListener('hashchange', () => visit(location.hash, false));
addEventListener('scroll', scrolled, { passive: true });
let width = innerWidth, height = innerHeight;
addEventListener('resize', () => {
  if (innerWidth === width && Math.abs(innerHeight - height) < 120 && !mouse.matches) return;
  width = innerWidth;
  height = innerHeight;
  measure();
  viewer.turned();
});
document.fonts?.ready.then(measure);
calm.addEventListener('change', measure);
root.addEventListener('repaint', measure);
