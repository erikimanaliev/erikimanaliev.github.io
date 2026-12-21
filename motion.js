(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const html = document.documentElement;
  const bar = $('.bar');
  const menu = $('.menu');
  const stage = $('.stage');
  const showcase = $('.showcase');
  const heading = $('#works');
  const marker = document.createElement('span');
  marker.tabIndex = -1;
  const gallery = $('.gallery');
  const cards = $$('.piece');
  const dialog = $('#detail');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      $('summary', menu).focus();
    }
  });
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });

  for (const thumbnail of $$('.piece img')) {
    const fallback = () => thumbnail.classList.add('broken');
    thumbnail.addEventListener('error', fallback);
    if (thumbnail.complete && !thumbnail.naturalWidth) fallback();
    thumbnail.decode?.().catch(() => {});
  }

  // One source of truth for the reader, in-page links and the printable résumé.
  if (typeof dialog.showModal === 'function') {
    for (const card of cards) {
      card.setAttribute('aria-haspopup', 'dialog');
      card.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
        const source = $(card.hash);
        if (!source) return;
        event.preventDefault();

        const poster = $('.poster', dialog);
        const image = $('img', card).cloneNode();
        image.alt = '';
        poster.replaceChildren(image);
        poster.hidden = image.classList.contains('broken');
        const body = $('.description', dialog);
        const title = document.createElement('h3');
        title.id = 'detail-title';
        const sourceTitle = $('h3', source);
        title.textContent = $('img', sourceTitle)?.alt || sourceTitle.textContent.replace(' ↗', '');
        body.replaceChildren(title);
        for (const node of $$('.role, .tag, .yr, p', source)) {
          body.append(node.cloneNode(true));
        }
        const original = source.matches('a') ? source : $('h3 a', source);
        if (original) {
          const link = original.cloneNode(false);
          link.removeAttribute('id');
          link.removeAttribute('class');
          link.textContent = source.matches('a') ? 'Открыть документ, PDF ↗' : 'Открыть в Telegram ↗';
          const p = document.createElement('p');
          p.append(link);
          body.append(p);
        }
        dialog.showModal();
        dialog.scrollTop = 0;
      });
    }
    $('.close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }

  const first = $('.first');
  const last = $('.last');
  const job = $('.profession');
  const introFooter = $('.stage-footer');
  const workFooter = $('.works-footer');
  const shutters = $$('.shutter i');
  const bio = $('.bio');
  const resume = $('.resume');
  const footer = $('#contacts');
  const clamp = value => Math.min(1, Math.max(0, value));
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, value) {
    const t = clamp((value - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  const motion = { entrance: 1650, follow: 73, pointer: 320, deal: .166 };
  let width, height, travel, cardW, cardH, columns, gap, left, top, portrait;
  let aboutStart, aboutEnd, englishStart, contactStart;
  let progress = 0, pointer = 0, pointerGoal = 0, start, previous, frame;
  let animated, observed;

  function measure() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    travel = showcase.offsetHeight - height;
    if (animated) {
      portrait = clamp((height / width - .79) / 1.28);
      columns = width > height ? 3 : 2;
      const rows = 6 / columns;
      gap = Math.max(7, Math.round(width * .01));
      const inset = Math.max(68, height * .128);
      const gridW = width * (columns === 3 ? .78 : .90);
      const gridH = height - 2 * inset;
      cardW = Math.round(Math.min((gridW - gap * (columns - 1)) / columns,
        (gridH - gap * (rows - 1)) * 1.46 / rows));
      gallery.style.setProperty('--card-width', cardW + 'px');
      cardH = cardW / 1.46;
      left = Math.round((width - cardW * columns - gap * (columns - 1)) / 2);
      top = Math.round((height - cardH * rows - gap * (rows - 1)) / 2);
    }
    const midBar = bar.offsetHeight / 2;
    aboutStart = bio.offsetTop - midBar;
    aboutEnd = resume.offsetTop - bar.offsetHeight;
    englishStart = $('#english').offsetTop - bar.offsetHeight;
    contactStart = footer.offsetTop - midBar;
    progress = target();
    if (animated && progress === 1) draw(1, 1);
    requestFrame();
  }

  // Project the two upright edges of each cover on a rising helix.
  // The farther half is small and the near half sweeps in front of the name.
  // A single, pre-rendered texture per cover keeps glyphs together on perspective turns.
  const positions = [.5, -.5, 1.5, 2.5, -1.5, 3.5, -2.5, -3.5];
  const pitch = .47;
  const depth = .44;
  function edge(angle) {
    const cosine = Math.cos(angle);
    const scale = 1 / (1 + depth * cosine);
    const radius = Math.min(width * mix(.377, 1.05, portrait), height * .705);
    const rise = .727 - .073 * angle + .139 * (1 - cosine) * Math.cos(angle / 2);
    const tail = Math.max(0, -angle) ** 2 * .096 * (1 - smooth(.025, .24, portrait));
    const y = rise + tail - portrait * .095 - .46 * smooth(6.15, 8.45, angle);
    return {
      x: width * (.5 + .022 * (1 - portrait) * (1 - smooth(0, 3.14, angle))) + radius * Math.sin(angle) * scale,
      y: height * y,
      h: radius * (pitch - .021) * scale / 1.46
    };
  }

  function orbit(card, angle) {
    let a = edge(angle - .225);
    let b = edge(angle + .225);
    // Keep the printed side facing the viewer as the strip turns.
    if (a.x > b.x) [a, b] = [b, a];
    const q = a.h / b.h;
    const shear = -.085 * (1 - Math.cos(angle)) / 2;
    const xx = (q * b.x - a.x) / cardW;
    const yx = (q * b.y - a.y) / cardW;
    const scale = a.h / cardH;
    // Planar perspective transform with the transform origin at the top left.
    card.style.transform = 'matrix3d(' + [
      xx, yx, 0, (q - 1) / cardW,
      shear * scale, scale, 0, 0,
      0, 0, 1, 0,
      a.x - shear * a.h / 2, a.y - a.h / 2, 0, 1
    ].join(',') + ')';
    card.style.zIndex = Math.round(120 - Math.cos(angle) * 100);
  }

  function deal(card, index, t) {
    const x = left + index % columns * (cardW + gap);
    const y = Math.round(top + Math.floor(index / columns) * (cardH + gap));
    const side = index % columns / (columns - 1) - .5;
    const from = index < 3 ? -1 : 1;
    const remaining = (1 - t) ** 3;
    const dx = side * width * .54 * remaining;
    const dy = (from < 0 ? -y - cardH * 1.25 : height - y + cardH * .25) * remaining;
    card.style.zIndex = 1;
    card.style.transform = 'translate3d(' + (x + dx) + 'px,' + (y + dy) + 'px,0)' +
      (t < 1 ? ' perspective(1000px) rotateX(' + (-from * 28 * remaining) + 'deg) rotateZ(' + (side * 16 * remaining) + 'deg)' : '');
  }

  function show(element, amount) {
    element.style.opacity = amount;
    element.inert = amount < .5;
  }

  function draw(p, entry) {
    const leaving = smooth(.02, .50, p);
    const arriving = (1 - smooth(0, .74, entry));
    const shift = (leaving - arriving) * width * .85;
    const opacity = smooth(0, .23, entry) * (1 - smooth(.34, .51, p));
    first.style.transform = 'translate3d(' + shift + 'px,0,0)';
    last.style.transform = 'translate3d(' + -shift + 'px,0,0)';
    first.style.opacity = last.style.opacity = opacity;
    job.style.opacity = smooth(.12, .38, entry) * (1 - smooth(.07, .33, p));
    gallery.classList.toggle('flat', p >= .782);
    const wipe = smooth(.884, .974, p);
    const open = smooth(.964, .998, p);
    bio.classList.toggle('visible', open > 0);
    bio.style.setProperty('--open', open);
    // On tall screens the first résumé rows enter with the shorter bio.
    resume.style.setProperty('--open', open);
    show(introFooter, 1 - smooth(.01, .13, p));
    show(workFooter, smooth(.58, .77, p) * (1 - smooth(.875, .921, p)));

    const spin = p * 13.65 + pointer * (1 - smooth(.02, .18, p));
    const entering = 2.85 * Math.pow(1 - entry, 3) * (1 - smooth(0, .18, p));
    cards.forEach((card, i) => {
      const offset = positions[i] * pitch - .038;
      const angle = offset + spin - entering;
      const isExtra = i >= 6;
      const transition = (8.02 - offset) / 13.65;
      const inGrid = p >= transition;
      const hidden = inGrid && isExtra;
      card.style.visibility = hidden ? 'hidden' : '';
      card.inert = hidden || p > .895;
      if (hidden) return;
      if (inGrid) {
        deal(card, i, clamp((p - transition) / motion.deal));
      } else {
        orbit(card, angle);
      }
    });
    shutters.forEach((strip, i) => {
      const lag = (shutters.length - 1 - i) / shutters.length * .59;
      strip.style.transform = 'scaleY(' + smooth(lag, lag + .49, wipe) + ')';
    });
  }

  function target() {
    return travel > 0 ? clamp(scrollY / travel) : 0;
  }
  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    const y = window.scrollY;
    const goal = target();
    const dark = (y >= (animated ? travel * .966 : aboutStart) && y < aboutEnd) || y >= contactStart;
    bar.classList.toggle('dark', dark);
    bar.classList.toggle('silver', !dark && (y >= englishStart ||
      (!animated && y < aboutStart) || (animated && progress > .355 && progress < .72)));
    bar.classList.toggle('solid', !dark && y >= aboutEnd);
    if (!animated) return;
    if (y > travel && progress === 1) return;
    const dt = Math.min(60, now - (previous || now - 16));
    previous = now;
    if (start == null) start = now;
    const entry = clamp((now - start) / motion.entrance);
    const snap = y >= travel || Math.abs(goal - progress) > .37;
    progress = snap ? goal : mix(progress, goal, 1 - Math.exp(-dt / motion.follow));
    pointer = mix(pointer, pointerGoal, 1 - Math.exp(-dt / motion.pointer));
    if (Math.abs(goal - progress) < .00004) progress = goal;
    if (Math.abs(pointerGoal - pointer) < .0005) pointer = pointerGoal;
    draw(progress, entry);
    if (progress !== goal || pointerGoal !== pointer || entry < 1) requestFrame();
  }

  function configure() {
    animated = !reduce.matches && CSS.supports('height: 1svh');
    html.classList.toggle('scroll-scene', animated);
    gallery.classList.toggle('flat', !animated);
    if (animated) {
      heading.removeAttribute('id');
      marker.id = 'works';
      showcase.prepend(marker);
    } else {
      marker.remove();
      heading.id = 'works';
      [first, last, job, introFooter, workFooter, ...cards].forEach(element => {
        element.removeAttribute('style');
        element.inert = false;
      });
    }
    measure();
    if (location.hash || window.scrollY > 0 || !animated) start = -motion.entrance;
    if (observed) observed.disconnect();
    $$('.reveal').forEach(element => element.classList.remove('reveal', 'seen'));
    if (!animated || !('IntersectionObserver' in window)) return;
    observed = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('seen');
          observed.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -3% 0px' });
    $$('.lead, .profile, .figures > *, .sec-head, .job, .card, .row, .pub, .proj, .skills > div, .en .wrap, .foot-head')
      .forEach(element => {
        element.classList.add('reveal');
        observed.observe(element);
      });
  }
  // Tab through the flat grid, including covers that are off-screen on the helix.
  $$('.extra').forEach(card => { card.tabIndex = -1; });
  gallery.addEventListener('focusin', event => {
    if (!animated || progress >= .78 || !event.target.matches(':focus-visible')) return;
    window.scrollTo({ top: marker.offsetTop, behavior: 'instant' });
    progress = target();
    draw(progress, 1);
  });
  bio.addEventListener('focusin', event => {
    if (animated && progress < 1 && event.target.matches(':focus-visible')) {
      window.scrollTo({ top: bio.offsetTop, behavior: 'instant' });
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') html.classList.add('tabbing');
  });
  document.addEventListener('pointerdown', () => html.classList.remove('tabbing'));
  configure();
  reduce.addEventListener('change', configure);
  addEventListener('scroll', requestFrame, { passive: true });
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    [showcase, bio, resume, footer].forEach(node => observer.observe(node));
  }
  stage.addEventListener('pointermove', event => {
    if (!animated || event.pointerType !== 'mouse' || progress > .18) return;
    pointerGoal = (event.clientX / width - .5) * .17;
    requestFrame();
  });
  stage.addEventListener('pointerleave', () => {
    pointerGoal = 0;
    requestFrame();
  });
})();
