<a href="https://erikimanaliev.github.io/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/name-dark.svg"><img src="assets/readme/name.svg" width="100%" alt="Эрик Иманалиев"></picture></a>

<br>

Это мой личный сайт. Меня зовут Эрик Иманалиев, я учусь на экономиста в РУДН, строю финансовые модели и считаю внешнюю торговлю. На сайте собраны проекты, исследования и дипломы, а здесь лежит его код.

<a href="https://erikimanaliev.github.io/"><img src="assets/readme/link-site.svg" height="46" alt="Открыть сайт"></a>&emsp;&ensp;<a href="https://erikimanaliev.github.io/docs/erik-imanaliev-cv.pdf"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/link-cv-dark.svg"><img src="assets/readme/link-cv.svg" height="46" alt="Резюме в PDF"></picture></a>&emsp;&ensp;<a href="https://t.me/erikimanaliev"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/link-telegram-dark.svg"><img src="assets/readme/link-telegram.svg" height="46" alt="Написать в Telegram"></picture></a>

<br>

<a href="https://erikimanaliev.github.io/assets/promo.mp4"><img src="assets/readme/cover.webp" width="100%" alt="Ролик о сайте, 31 секунда со звуком"></a>

<br>

## Имя

Буквы в начале страницы нарисованы формулами, шрифта под ними нет. Ширина строки всегда одна и та же, поэтому когда одна буква раздвигается, остальные уступают ей место. На сайте их двигает курсор, а на телефоне палец.

## График

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/chart-dark.svg"><img src="assets/readme/chart.svg" width="100%" alt="Добыча нефти и импорт оружия в Судане и Южном Судане"></picture>

Он сделан по [моей статье](https://erikimanaliev.github.io/docs/imanaliev-sbornik-mirovoe-hozyajstvo-2026.pdf) о Судане и Южном Судане. Линия идёт за добычей нефти, а толщина оранжевой ленты показывает импорт оружия. В Судане они падали вместе, в Южном Судане связь перевернулась.

## Проекты

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/line-dark.svg"><img src="assets/readme/line.svg" width="100%" alt="Одна линия рисует пять проектов"></picture>

Пять проектов нарисованы одной непрерывной линией. Пока листаешь страницу, документ превращается в карту Кении, карта в самолёт, самолёт в дерево агентов, а оно в реплику с графиком.

## Дипломы

Пятнадцать документов стоят гармошкой. Тот, на который навёл, раскрывается за счёт соседей, а по клику вырастает почти на весь экран.

## Что где лежит

```
index.html           вся страница
assets/css           оформление
assets/js/main.js    прокрутка, пружины, дипломы, меню
assets/js/glyphs.js  буквы имени
assets/js/chart.js   данные и лента графика
assets/js/lines.js   рисунки проектов
assets/js/lenis.js   мягкая прокрутка колесом
docs                 дипломы, статьи и работы в PDF
assets/promo.mp4     ролик
```

Это обычные HTML, CSS и JavaScript, без фреймворков и сборки. Чтобы запустить сайт у себя, достаточно любого локального сервера.

```bash
git clone https://github.com/erikimanaliev/erikimanaliev.github.io.git
cd erikimanaliev.github.io
python -m http.server
```

После этого сайт откроется по адресу http://localhost:8000

## Права и лицензии

© 2026 Эрик Иманалиев. Код, тексты, документы и ролик можно смотреть, а копировать и использовать только с моего разрешения.

Шрифт [Golos Text](https://github.com/googlefonts/golos-text) распространяется по лицензии OFL, библиотека прокрутки [Lenis](https://github.com/darkroomengineering/lenis) по лицензии MIT. Контур Кении взят из открытых данных [Natural Earth](https://www.naturalearthdata.com/).

---

Personal website of Erik Imanaliev, an economics student at RUDN University in Moscow. Plain HTML, CSS and JavaScript.
