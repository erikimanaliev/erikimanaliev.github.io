/* Анимации при прокрутке. Чтобы отключить, удали из index.html две строки с motion.css и motion.js */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('m-on');

  document.addEventListener('DOMContentLoaded', function () {
    // Строки внутри блоков получают порядковый номер для задержки
    var groups = document.querySelectorAll('.jobs, .list, .pubs, .projects, .skills');
    groups.forEach(function (g) {
      Array.prototype.forEach.call(g.children, function (el, i) {
        el.classList.add('m-item');
        el.style.setProperty('--i', Math.min(i, 8));
      });
    });
    document.querySelectorAll('.featured .card, .figures div').forEach(function (el) {
      el.style.setProperty('--i', Array.prototype.indexOf.call(el.parentNode.children, el));
    });

    // 2. Отсчёт цифр
    function countUp(b) {
      var txt = b.textContent.trim();
      var target = parseFloat(txt.replace(',', '.'));
      if (isNaN(target)) return;
      var decimals = (txt.split('.')[1] || '').length;
      var start = null, dur = 1200;
      function step(t) {
        if (!start) start = t;
        var p = Math.min((t - start) / dur, 1);
        var e = 1 - Math.pow(1 - p, 3);
        b.textContent = (target * e).toFixed(decimals);
        if (p < 1) requestAnimationFrame(step); else b.textContent = txt;
      }
      b.textContent = (0).toFixed(decimals);
      requestAnimationFrame(step);
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('m-in');
        if (el.classList.contains('figures')) {
          el.querySelectorAll('b').forEach(countUp);
        }
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

    document.querySelectorAll('.sec-head, .jobs, .list, .pubs, .projects, .skills, .featured, .figures')
      .forEach(function (el) { io.observe(el); });

    // 4. Параллакс имени
    var name = document.querySelector('.hero .name');
    if (name) {
      var ticking = false;
      function update() {
        var y = window.scrollY;
        if (y < 900) {
          name.style.transform = 'translateY(' + (y * 0.18).toFixed(1) + 'px)';
          name.style.opacity = Math.max(0, 1 - y / 600).toFixed(3);
        }
        ticking = false;
      }
      window.addEventListener('scroll', function () {
        if (!ticking) { requestAnimationFrame(update); ticking = true; }
      }, { passive: true });
      update();
    }
  });
})();
