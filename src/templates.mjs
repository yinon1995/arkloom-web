import { platformNames, platformStates, principles, products, stageOrder, stages } from './catalogue.mjs';
import { sketch } from './sketches.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => entities[c]);
// Isolate Latin terms inside Hebrew copy so the bidi algorithm keeps punctuation in place.
const copy = (value) => esc(value).replace(/\b(?:ArkLoom|LaTeX|PDF|A4|Windows|macOS|Excel|CSV|KTIVA|TEVUNA|ASUFA|MEIDA|AMIRA|TAMLIL)\b/g, (term) => `<bdi lang="en">${term}</bdi>`);

const SITE = 'ArkLoom';
const contributionUrl = 'https://buymeacoffee.com/yinoncoscas';
const contactEndpoint = 'https://formspree.io/f/xbgyrgka';
const contactTopics = [
  'הצעות, משוב ורעיונות לפיתוח',
  'שיתופי פעולה מקצועיים ופיתוח משותף',
  'תמיכה כספית, חסויות ומימון משמעותי',
  'הצעות לפרסום או לשילוב מוצר עצמאי',
];
const siteDescription = 'ArkLoom היא יוזמה עצמאית לפיתוח יישומי מחשב חינמיים בעברית ובקוד פתוח, עם עבודה על קבצים מקומיים.';

/* ------------------------------------------------------------------ icons */
const svg = (body, { size = 16, cls = 'ico', view = 24 } = {}) =>
  `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 ${view} ${view}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true">${body}</svg>`;
const icon = {
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="4" width="6.5" height="6.5"/><rect x="4" y="13.5" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/>'),
  arrow: svg('<path d="M17 17 7 7M7 15V7h8"/>', { size: 12 }), // points to the inline end in RTL
  arrowDown: svg('<path d="M12 4v15M6 13l6 6 6-6"/>', { size: 14 }),
  chevron: svg('<path d="m6 9 6 6 6-6"/>', { size: 12 }),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>', { size: 18 }),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>', { size: 18 }),
  lock: svg('<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', { size: 14 }),
  desktop: svg('<rect x="3" y="4" width="18" height="12"/><path d="M8 20h8M12 16v4"/>', { size: 22 }),
  mail: svg('<rect x="3" y="5" width="18" height="14"/><path d="m3 6 9 7 9-7"/>'),
  laptop: svg('<path d="M5 6h14v10H5zM2.5 19h19"/>', { size: 22 }),
  doc: svg('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>', { size: 14 }),
};
const principleIcon = {
  he: svg('<path d="M6 6h9a3 3 0 0 1 3 3v9"/><path d="M6 18h12M6 12h6"/>', { size: 18 }),
  folder: svg('<path d="M3 6h7l2 2h9v11H3z"/>', { size: 18 }),
  offline: svg('<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r=".8"/><path d="m3 3 18 18"/>', { size: 18 }),
  free: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>', { size: 18 }),
  code: svg('<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>', { size: 18 }),
  calm: svg('<path d="M3 12h4l2-4 3 8 2-4h7"/>', { size: 18 }),
};

/* ------------------------------------------------------------------ paths */
const pathsFrom = (root, assetName = file => file) => ({
  root,
  home: root || './',
  apps: root + 'apps/',
  about: root + 'about/',
  support: root + 'support/',
  product: (p) => root + 'apps/' + p.slug + '/',
  asset: (file) => root + 'assets/' + assetName(file),
});

/* ------------------------------------------------------------------ media */
function picture(media, paths, { sizes = '(min-width: 1024px) 50vw, 100vw', eager = false, cls = '' } = {}) {
  const [w, h] = media.ratio;
  const load = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  if (media.single || media.ext === 'jpg') {
    return `<img class="${cls}" src="${paths.asset(`products/${media.file}.jpg`)}" srcset="${paths.asset(`products/${media.file}-small.jpg`)} 720w, ${paths.asset(`products/${media.file}.jpg`)} 1440w" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(media.alt)}" decoding="async" ${load}>`;
  }
  const largest = media.sizes[0];
  const srcset = media.sizes.map((s) => `${paths.asset(`products/${media.file}-${s}.webp`)} ${s}w`).join(', ');
  return `<img class="${cls}" src="${paths.asset(`products/${media.file}-${largest}.webp`)}" srcset="${srcset}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(media.alt)}" decoding="async" ${load}>`;
}

function tileFile(p, width) {
  const variant = p.iconVariant ? p.iconVariant + '-' : '';
  return `products/${p.slug}-icon-${variant}${width}.webp`;
}

function tileImg(p, paths, size, { eager = false, alt = '', sizes, thumbnail = false } = {}) {
  const file = (width) => paths.asset(tileFile(p, width));
  const responsive = sizes
    ? ` srcset="${thumbnail ? `${file(132)} 132w, ` : ''}${file(256)} 256w, ${file(512)} 512w" sizes="${sizes}"`
    : '';
  const resolution = thumbnail ? 132 : !sizes && size > 128 ? 512 : 256;
  return `<img class="tile" src="${file(resolution)}"${responsive} width="${size}" height="${size}" alt="${esc(alt)}" decoding="async"${eager ? '' : ' loading="lazy"'} style="--tile:${p.color}">`;
}

const stageTag = (p) => `<span class="tag tag--stage" data-stage="${p.stage}"><i aria-hidden="true"></i>${stages[p.stage].label}</span>`;
const platformTags = (p) => Object.entries(p.platforms).map(([key, v]) => `<span class="tag" data-state="${v.state}" title="${esc(platformStates[v.state])}"><bdi lang="en">${platformNames[key]}</bdi> · ${platformStates[v.state]}</span>`).join('');

/* ------------------------------------------------------------------ shell */
function header(paths, page, current) {
  const link = (key, label, href) => `<a class="nav__link" href="${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a>`;
  const appMenu = products.map((p) => `
            <a class="appmenu__item" href="${paths.product(p)}"${current === p.slug ? ' aria-current="page"' : ''}>
              ${tileImg(p, paths, 44, { thumbnail: page !== 'home' })}
              <span><strong>${p.name}</strong> <bdi lang="en" class="latin">${p.alias}</bdi><small>${p.category} · ${stages[p.stage].label}</small></span>
            </a>`).join('');
  return `<header class="nav" data-nav>
  <a class="nav__brand" href="${paths.home}" aria-label="${SITE}, דף הבית"><span class="brand-mark" aria-hidden="true"></span><span class="wordmark" lang="en" aria-hidden="true">ARKLOOM</span></a>
  <nav class="nav__main" id="site-menu" aria-label="ניווט ראשי">
    ${link('home', 'בית', paths.home)}
    <div class="nav__group" data-dropdown>
      <button class="nav__link nav__trigger" type="button" aria-expanded="false" aria-controls="app-menu"${current === 'apps' || products.some((p) => p.slug === current) ? ' data-current' : ''}>יישומים ${icon.chevron}</button>
      <div class="appmenu" id="app-menu">
        <div class="appmenu__list">${appMenu}
        </div>
        <a class="appmenu__all" href="${paths.apps}">לכל היישומים ${icon.arrow}</a>
      </div>
    </div>
    ${link('about', 'אודות', paths.about)}
    ${link('support', 'תמיכה בפרויקט', paths.support)}
  </nav>
  <div class="nav__tools">
    <button class="nav__cell nav__theme" type="button" data-theme-toggle aria-label="שינוי ערכת הצבעים">${icon.moon}${icon.sun}</button>
    <button class="nav__cell nav__menu" type="button" data-menu-toggle aria-expanded="false" aria-controls="site-menu" aria-label="פתיחת התפריט">${icon.menu}${icon.close}</button>
    <a class="nav__cta" href="${paths.apps}">${icon.grid}<span>לכל היישומים</span></a>
  </div>
</header>`;
}

function footer(paths) {
  return `<footer class="footer">
  <div class="frame footer__grid">
    <div class="footer__brand">
      <a href="${paths.home}" class="wordmark wordmark--footer" lang="en" aria-label="${SITE}"><span class="brand-mark" aria-hidden="true"></span><span>ARKLOOM</span></a>
      <p>יוזמה עצמאית לפיתוח תוכנות חינמיות בעברית ובקוד פתוח.</p>
      <p class="footer__note">הקבצים נשארים במחשב שלכם.</p>
    </div>
    <nav class="footer__col" aria-label="יישומים">
      <h2 class="footer__title">יישומים</h2>
      <a href="${paths.apps}">כל היישומים</a>
      ${products.map((p) => `<a href="${paths.product(p)}">${p.name} <span class="footer__stage">${stages[p.stage].label}</span></a>`).join('\n      ')}
    </nav>
    <nav class="footer__col" aria-label="הסטודיו">
      <h2 class="footer__title">הסטודיו</h2>
      <a href="${paths.about}">אודות</a>
      <a href="${paths.about}#principles">עקרונות</a>
      <a href="${paths.about}#stages">שלבי הפיתוח</a>
      <a href="${paths.support}">תמיכה בפרויקט</a>
      <a href="${paths.root}privacy/">פרטיות</a>
    </nav>
    <div class="footer__col">
      <h2 class="footer__title">מצב ההורדות</h2>
      <p>עדיין אין גרסאות להורדה. בעמוד של כל יישום אפשר לעקוב אחר מצב הפיתוח.</p>
    </div>
  </div>
  <div class="frame footer__legal">
    <span>© <bdi lang="en">2026 ARKLOOM</bdi></span>
    <span>חינם · קוד פתוח · עבודה מקומית</span>
  </div>
</footer>`;
}

export const themeBootstrap = "(function(){var d=document.documentElement;d.classList.add('js');try{var t=localStorage.getItem('arkloom-theme');if(t==='light'||t==='dark')d.dataset.theme=t;}catch(e){}if(matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced');})();";

function page({ assetName, title, description = siteDescription, depth, rootPrefix, current, body, bodyClass = '' }) {
  const root = rootPrefix ?? '../'.repeat(depth);
  const paths = pathsFrom(root, assetName);
  const fullTitle = title ? `${title} · ${SITE}` : `${SITE} · כלים מתקדמים בעברית ובקוד פתוח`;
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f3f1ea" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111113" media="(prefers-color-scheme: dark)">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:locale" content="he_IL">
<link rel="icon" href="${paths.asset('favicon.svg')}" type="image/svg+xml">
<link rel="preload" href="${paths.asset('fonts/rubik-hebrew.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${paths.asset('fonts/archivo-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<script>${themeBootstrap}</script>
<link rel="stylesheet" href="${paths.asset('site.css')}">
<script type="module" src="${paths.asset('js/app.js')}"></script>
</head>
<body class="${bodyClass}" data-page="${current}">
<a class="skip" href="#main">דילוג לתוכן</a>
${header(paths, current, current)}
<main id="main">
${body(paths)}
</main>
${footer(paths)}
</body>
</html>
`;
}

/* --------------------------------------------------------------- sections */
const caption = (num, label, meta = '') => `
  <div class="caption">
    <span class="caption__label"><bdi class="num" lang="en">${num} /</bdi> ${label}</span>
    ${meta ? `<span class="caption__meta">${meta}</span>` : ''}
  </div>`;

const heading = (parts, { level = 2, cls = 'display' } = {}) => {
  // parts: [before, accent, after]
  const [a, b = '', c = ''] = parts;
  return `<h${level} class="${cls}" data-reveal>${copy(a)}${b ? ` <em>${copy(b)}</em>` : ''}${copy(c)}</h${level}>`;
};

function hero(paths) {
  const tiles = products.map((p) => ({ slug: p.slug, href: paths.product(p), src: paths.asset(tileFile(p, 256)), color: p.color, name: p.name }));
  return `
<section class="hero" id="studio" data-rail="ArkLoom" data-hero>
  <canvas class="hero__canvas" aria-hidden="true"></canvas>
  <div class="hero__field" aria-hidden="true"></div>
  <div class="hero__scrim" aria-hidden="true"></div>
  <script type="application/json" id="hero-data">${JSON.stringify(tiles)}</script>
  <div class="hero__content">
    <p class="hero__wordmark" data-enter style="--d:.05s"><span class="wordmark" lang="en">ARKLOOM</span></p>
    <h1 class="hero__title" data-enter style="--d:.55s">כלים מקצועיים בעברית.</h1>
    <p class="hero__lead" data-enter style="--d:.68s">יישומי מחשב חינמיים בקוד פתוח לעבודה בעברית. מהכנת מסמך ומעיבוד נתונים ועד להכתבה ותמלול, הקבצים נשארים אצלכם.</p>
    <div class="actions actions--center" data-enter style="--d:.8s">
      <a class="btn btn--primary" href="${paths.apps}">${icon.grid}<span>לכל היישומים</span></a>
      <a class="btn" href="${paths.about}"><span>על הפרויקט</span></a>
    </div>
    <p class="hero__meta" data-enter style="--d:.92s"><span>חינם לתמיד</span><span>בלי חשבון ובלי מנוי</span><span><bdi lang="en">Windows · macOS</bdi></span></p>
    <p class="hero__note" data-enter style="--d:1s">עדיין אין גרסאות לציבור. <a href="#lineup">למצב הפיתוח</a></p>
  </div>
  <button class="hero__pause" type="button" data-hero-pause aria-pressed="false">השהיית האנימציה</button>
</section>`;
}

function collection(paths, { level = 2, num = '01' } = {}) {
  return `
<section class="section" id="collection" data-rail="אוסף היישומים">
  <div class="frame">
    ${caption(num, 'אוסף היישומים', '<span>שישה יישומים</span><span>עברית</span><span>עבודה מקומית</span>')}
    <div class="collection">
      <div class="collection__copy">
        ${heading(['שישה יישומים.', 'לכל אחד משימה', '.'], { level })}
        <p class="lead" data-reveal>כל יישום נועד לעזור במשימה אחת: לכתוב מסמך, להכין מבחן, לנהל תקציב ביתי, לעבד נתונים, להכתיב טקסט או לתמלל הקלטה.</p>
        <div class="actions" data-reveal>
          <a class="btn btn--primary" href="#lineup">${icon.arrowDown}<span>להכיר את היישומים</span></a>
          <a class="btn" href="${paths.about}#stages"><span>מה כולל כל שלב</span></a>
        </div>
        <p class="fine" data-reveal>גרסאות לציבור עדיין לא פורסמו. בעמוד של כל יישום מפורטים מצב הפיתוח והזמינות.</p>
      </div>
      <ul class="shelf" role="list">
        ${products.map((p, i) => `
        <li data-reveal style="--i:${i}">
          <a class="shelf__item" href="${paths.product(p)}">
            ${tileImg(p, paths, 132, { sizes: '(max-width: 767px) 88px, (max-width: 1466px) 9vw, 132px' })}
            <span class="shelf__name">${p.name}</span>
            <span class="shelf__meta"><bdi lang="en">${p.alias}</bdi><span>${stages[p.stage].label}</span></span>
          </a>
        </li>`).join('')}
      </ul>
    </div>
  </div>
</section>`;
}

function cardMedia(p, paths) {
  if (p.hero) return `<div class="card__media">${picture(p.hero, paths, { sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw', cls: 'card__img' })}</div>`;
  if (p.mediaKind === 'icon') return `<div class="card__media card__media--icon">${tileImg(p, paths, 120, { sizes: '120px' })}</div>`;
  return `<div class="card__media card__media--sketch" style="--tile:${p.color}">${sketch(p.story[0].sketch, p.color)}<span class="media-label">סקיצה רעיונית</span></div>`;
}

function productCard(p, paths, { compact = false } = {}) {
  return `
    <article class="card${compact ? ' card--compact' : ''}${p.mediaKind === 'icon' ? ' card--icon' : ''}" style="--tile:${p.color}${p.iconVariant ? ';--card-alias:color-mix(in srgb,var(--tile) 48%,var(--ink));--chip-bg:color-mix(in srgb,var(--tile) 52%,#15140f)' : ''}" data-reveal>
      <a class="card__link" href="${paths.product(p)}" aria-label="${p.name}, ${p.category}: לעמוד היישום"></a>
      <div class="card__strip"><span class="chip"><bdi lang="en">${p.index}</bdi></span><span>${p.category}</span></div>
      ${cardMedia(p, paths)}
      <div class="card__body">
        ${p.mediaKind === 'icon' ? '' : tileImg(p, paths, 72)}
        <h3 class="card__name">${p.name} <bdi lang="en" class="latin">${p.alias}</bdi></h3>
        <div class="tags">${stageTag(p)}</div>
        <p class="card__text">${copy(p.card)}</p>
        <div class="tags tags--quiet">${platformTags(p)}</div>
        <span class="card__more">לעמוד היישום ${icon.arrow}</span>
      </div>
    </article>`;
}

function lineup(paths, { num = '02' } = {}) {
  return `
<section class="section" id="lineup" data-rail="היישומים">
  <div class="frame">
    ${caption(num, 'הכירו את היישומים', '<span>סקירה וזמינות</span>')}
    <div class="cards">
      ${products.map((p) => productCard(p, paths)).join('')}
    </div>
    <div class="nextup">
      <div class="nextup__aside" data-reveal>
        <p class="kicker">מהרעיון לגרסה ראשונה</p>
        <div class="tags">${stageOrder.map((s) => `<span class="tag tag--stage" data-stage="${s}"><i aria-hidden="true"></i>${stages[s].label}</span>`).join('')}</div>
      </div>
      <div class="nextup__main" data-reveal>
        <h3 class="display display--sm">מוסיפים יישומים <em>בהדרגה</em>.</h3>
        <p>כתיבה כבר בפיתוח, ואמירה בעדיפות גבוהה להמשך. שאר היישומים נמצאים בשלבי תכנון או מחקר.</p>
      </div>
      <a class="btn" href="${paths.about}#stages" data-reveal><span>על שלבי הפיתוח</span></a>
    </div>
  </div>
</section>`;
}

function principlesSection(paths, { num = '03', id = 'principles', withHead = true } = {}) {
  return `
<section class="section" id="${id}" data-rail="עקרונות">
  <div class="frame">
    ${caption(num, 'העקרונות', '<span>משותפים לכל יישום</span>')}
    ${withHead ? `<div class="intro">
      ${heading(['איך בונים', 'כלי עבודה', ' טובים?'])}
      <p class="lead" data-reveal>היישומים חולקים עקרונות עבודה: עברית טובה, קבצים בשליטת המשתמשים ותוכנה פתוחה לכולם.</p>
    </div>` : ''}
    <div class="cells cells--3">
      ${principles.map((pr, i) => `
      <div class="cell" data-reveal style="--i:${i % 3}">
        <div class="cell__top"><span class="cell__icon">${principleIcon[pr.icon]}</span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <h3 class="cell__title">${pr.title}</h3>
        <p>${copy(pr.text)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>`;
}

function studioSection(paths, { num = '04' } = {}) {
  return `
<section class="section" id="workshop" data-rail="הסטודיו">
  <div class="frame">
    ${caption(num, 'הסטודיו', '<span>עצמאי · ישראל</span>')}
    <div class="studio">
      <div class="studio__art" aria-hidden="true">
        ${products.map((p, i) => `<span class="studio__tile" style="--tilt:${i % 3 - 1}">${tileImg(p, paths, 120)}</span>`).join('')}
      </div>
      <div class="studio__copy">
        <h2 class="display" data-reveal>כל יישום, <em class="serif">משימה משלו</em>.</h2>
        <p class="lead" data-reveal>כל יישום מתחיל במשימה יומיומית ובשאלה מה יעזור להשלים אותה. קובצי המקור והתוצרים נשארים במחשב שלכם.</p>
        <div class="actions" data-reveal>
          <a class="btn btn--primary" href="${paths.about}"><span>על הפרויקט</span></a>
          <a class="btn" href="${paths.support}">${icon.heart}<span>תמיכה בפרויקט</span></a>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

function aboutContact() {
  return `
      <form class="contact-form" action="${contactEndpoint}" method="post" aria-label="טופס יצירת קשר" aria-describedby="contact-help" data-contact-form data-reveal>
        <input type="hidden" name="subject" value="ArkLoom Web — פנייה מהאתר">
        <input type="hidden" name="_language" value="he">
        <input type="text" name="_gotcha" hidden tabindex="-1" autocomplete="off">
        <label>
          <span>נושא הפנייה</span>
          <select name="topic" required>
            <option value="" disabled selected>בחרו נושא</option>
            ${contactTopics.map((topic) => `<option>${topic}</option>`).join('')}
          </select>
        </label>
        <label>
          <span>כתובת מייל לתשובה</span>
          <input type="email" name="email" maxlength="254" autocomplete="email" dir="ltr" required>
        </label>
        <label>
          <span>ההודעה שלכם</span>
          <textarea name="message" rows="5" maxlength="4000" dir="auto" required></textarea>
        </label>
        <p class="fine contact-form__help" id="contact-help">הפנייה מועברת דרך <bdi lang="en">Formspree</bdi>. ייתכן שתופיע בדיקת אבטחה. אם השליחה נכשלת, אפשר לחזור לטופס ולנסות שוב.</p>
        <button class="btn btn--primary" type="submit">${icon.mail}<span>שליחת פנייה</span></button>
        <p class="fine contact-form__help" role="status"></p>
      </form>`;
}

function closing(paths, { num = '05', showContact = false } = {}) {
  return `
<section class="section" id="join" data-rail="להצטרף">
  <div class="frame">
    ${caption(num, 'שותפים לפרויקט', '<span>חינם · קוד פתוח</span>')}
    <div class="closing">
      <p class="kicker" data-reveal>קוד פתוח ופיתוח משותף</p>
      ${heading(['מפתחים', 'ביחד', '.'])}
      ${showContact ? `<p class="lead" data-reveal>כתבו ישירות לינון קוסקס, מייסד <bdi lang="en">ArkLoom</bdi>.</p>
      ${aboutContact()}` : '<p class="lead" data-reveal>אפשר להכיר את היישומים ולעזור לפיתוח שלהם בתרומה מרצון. השימוש בתוכנה יישאר חינם לכולם.</p>'}
      <div class="actions actions--center" data-reveal>
        <a class="btn${showContact ? '' : ' btn--primary'}" href="${paths.support}">${icon.heart}<span>תמיכה בפרויקט</span></a>
        <a class="btn" href="${paths.apps}">${icon.grid}<span>לכל היישומים</span></a>
      </div>
    </div>
  </div>
</section>`;
}

/* ------------------------------------------------------------------ pages */
export const homePage = (assetName) => page({
  assetName,
  description: 'סטודיו עצמאי המפתח כלים מקצועיים לעבודה, ללמידה וליצירה, שנבנו עבור השפה העברית מהיסוד — ולא כתרגום של כלים באנגלית. המטרה שלנו היא להנגיש פתרונות איכותיים, בחינם, ללא מנויים ובשליטה מלאה על הקבצים שלכם.',
  depth: 0,
  current: 'home',
  bodyClass: 'has-rail',
  body: (paths) => [hero(paths), collection(paths), lineup(paths), principlesSection(paths), studioSection(paths), closing(paths)].join('\n'),
});

export const appsPage = (assetName) => page({
  assetName,
  title: 'היישומים',
  description: 'כל יישומי ArkLoom במקום אחד, עם מצב הפיתוח וזמינות ההורדות ל־Windows ול־macOS.',
  depth: 1,
  current: 'apps',
  bodyClass: 'has-rail',
  body: (paths) => [
    collection(paths, { level: 1, num: '01' }).replace('class="section"', 'class="section section--first"'),
    lineup(paths, { num: '02' }),
    principlesSection(paths, { num: '03' }),
  ].join('\n'),
});

/* ------------------------------------------------------------ product page */
function storyMedia(step, p, paths, i) {
  if (step.media) {
    const isPage = step.media.single;
    return `<figure class="smedia${isPage ? ' smedia--page' : ''}" data-step-media="${i}" style="--ar:${step.media.ratio[0]} / ${step.media.ratio[1]};--arn:${(step.media.ratio[0] / step.media.ratio[1]).toFixed(4)}">
        <div class="smedia__frame">${picture(step.media, paths, { sizes: '(min-width: 1024px) 52vw, 100vw' })}</div>
        <figcaption><span class="media-label media-label--real">${isPage ? 'מסמך לדוגמה · הופק בכתיבה' : 'צילום מסך · גרסת פיתוח'}</span>${step.media.document ? `<a href="${paths.asset(`products/${step.media.document}`)}">${icon.doc}<span>פתיחת מסמך הדוגמה (<bdi lang="en">PDF</bdi>)</span></a>` : ''}</figcaption>
      </figure>`;
  }
  return `<figure class="smedia smedia--sketch" data-step-media="${i}" style="--tile:${p.color};--ar:16 / 10;--arn:1.6">
      <div class="smedia__frame">${sketch(step.sketch, p.color, `סקיצה רעיונית: ${step.title}`)}</div>
      <figcaption><span class="media-label">סקיצה רעיונית · ${stages[p.stage].label}</span></figcaption>
    </figure>`;
}

function productHero(p, paths) {
  const [a, b, c] = p.title;
  const media = p.hero
    ? `<figure class="phero__media" data-reveal>${picture(p.hero, paths, { sizes: '(min-width: 1280px) 1200px, 100vw', eager: true })}<figcaption><span class="media-label media-label--real">צילום מסך · גרסת פיתוח</span></figcaption></figure>`
    : p.mediaKind === 'sketch'
      ? `<figure class="phero__media phero__media--sketch" data-reveal style="--tile:${p.color}">${sketch(p.story[0].sketch, p.color, `סקיצה רעיונית של ${p.name}`)}<figcaption><span class="media-label">סקיצה רעיונית · ${stages[p.stage].label}</span></figcaption></figure>`
      : '';
  return `
<section class="section section--first" id="intro" data-rail="${p.name}">
  <div class="frame">
    ${caption(p.index, p.name, `<span>${p.category}</span><span>${stages[p.stage].label}</span>`)}
    <div class="phero"${p.iconVariant ? ` style="--tile:${p.color};--accent:color-mix(in srgb,var(--tile) 48%,var(--ink));--chip-bg:color-mix(in srgb,var(--tile) 52%,#15140f)"` : ''}>
      <div class="phero__icon" data-enter style="--d:.05s">${tileImg(p, paths, 112, { eager: true, alt: `סמל היישום ${p.name}` })}</div>
      <p class="phero__id" data-enter style="--d:.2s"><span class="chip" style="--tile:${p.color}"><bdi lang="en">${p.index}</bdi></span>${p.name} <bdi lang="en" class="latin">${p.alias}</bdi></p>
      <h1 class="display display--xl" data-enter style="--d:.3s">${copy(a)} <em>${copy(b)}</em>${copy(c)}</h1>
      <p class="lead" data-enter style="--d:.42s">${copy(p.lead)}</p>
      <div class="actions actions--center" data-enter style="--d:.54s">
        <a class="btn btn--primary" href="#download">${icon.arrowDown}<span>${p.platforms.windows.state === 'available' ? 'להורדה' : 'בדיקת זמינות'}</span></a>
        <a class="btn" href="#story"><span>לתהליך העבודה</span></a>
      </div>
      <p class="hero__meta" data-enter style="--d:.64s">${stageTag(p)}${Object.entries(p.platforms).map(([k, v]) => `<span><bdi lang="en">${platformNames[k]}</bdi> · ${platformStates[v.state]}</span>`).join('')}</p>
    </div>
    ${media}
  </div>
</section>`;
}

function audienceSection(p) {
  const items = [['למי היישום מיועד', p.audience.who], ['הצורך', p.audience.problem], ['התוצאה', p.audience.outcome]];
  return `
<section class="section" id="purpose" data-rail="למי זה מיועד">
  <div class="frame">
    ${caption('02', 'למי זה מיועד', `<span>${p.category}</span>`)}
    <div class="cells cells--3">
      ${items.map(([k, v], i) => `
      <div class="cell cell--tall" data-reveal style="--i:${i}">
        <div class="cell__top"><span class="kicker">${k}</span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <p class="cell__big">${copy(v)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>`;
}

function plannedStory(p) {
  return `
<section class="section" id="story" data-rail="תהליך העבודה">
  <div class="frame">
    ${caption('03', 'תהליך העבודה', '<span>יכולות מתוכננות</span>')}
    <div class="intro">
      ${heading(['תהליך העבודה', 'המתוכנן', '.'])}
    </div>
    <div class="cells cells--3">
      ${p.story.map(({ title, text }, i) => `
      <article class="cell" data-reveal style="--i:${i}">
        <div class="cell__top"><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <h3 class="cell__title">${copy(title)}</h3>
        <p>${copy(text)}</p>
      </article>`).join('')}
    </div>
  </div>
</section>`;
}

function storySection(p, paths) {
  if (p.mediaKind === 'icon') return plannedStory(p);
  const real = p.mediaKind === 'screenshot';
  return `
<section class="section" id="story" data-rail="תהליך העבודה">
  <div class="frame">
    ${caption('03', 'תהליך העבודה', `<span>${real ? 'צילומי מסך מגרסת פיתוח' : 'תהליך עבודה מתוכנן · סקיצות רעיוניות'}</span>`)}
    <div class="story" data-story style="--tile:${p.color}">
      <div class="story__steps">
        <div class="story__intro">
          ${heading(real ? ['מהטיוטה', 'לקובץ PDF', '.'] : ['תהליך העבודה', 'המתוכנן', '.'])}
          <p class="lead" data-reveal>${real ? 'כך נראה תהליך העבודה בגרסת הפיתוח של כתיבה.' : `${p.name} ${p.stage === 'research' ? 'נמצאת במחקר. הסקיצות מציגות את תהליך העבודה שנבחן.' : 'נמצאת בתכנון. הסקיצות מציגות את תהליך העבודה המוצע.'}`}</p>
        </div>
        ${p.story.map((s, i) => `
        <article class="step" data-step="${i}">
          <bdi class="step__num" lang="en">${String(i + 1).padStart(2, '0')}<small>/${String(p.story.length).padStart(2, '0')}</small></bdi>
          <h3 class="step__title">${copy(s.title)}</h3>
          <p>${copy(s.text)}</p>
          <div class="step__media">${storyMedia(s, p, paths, i)}</div>
        </article>`).join('')}
      </div>
      <div class="story__stage">
        <div class="story__sticky">
          <div class="story__progress">${p.story.map((_, i) => `<i data-progress="${i}"></i>`).join('')}</div>
          <div class="story__frames">${p.story.map((s, i) => storyMedia(s, p, paths, i).replace('data-step-media', 'data-stage-media')).join('')}</div>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

function downloadSection(p, paths) {
  const st = stages[p.stage];
  const timeline = stageOrder.map((s) => {
    const n = stages[s].step;
    const state = n < st.step ? 'done' : n === st.step ? 'current' : 'next';
    return `<li data-state="${state}"><i aria-hidden="true"></i><span>${stages[s].label}</span>${state === 'current' ? '<small>השלב הנוכחי</small>' : ''}</li>`;
  }).join('');
  const card = (key, i) => {
    const v = p.platforms[key];
    const files = ['available', 'preview'].includes(v.state) ? (v.files || []) : [];
    const [primary, ...alternates] = files;
    const fileFacts = (file) => [
      ['גרסה', `${file.version} · ${file.channel}`],
      ['ארכיטקטורה', file.architecture],
      ['קובץ', `${file.format} · ${file.filename}`],
      ['גודל', `${new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(file.sizeBytes / 1_000_000)} MB`],
      ...(file.minimumOS ? [['מערכת נדרשת', file.minimumOS]] : []),
      ...(file.releasedOn ? [['תאריך פרסום', file.releasedOn]] : []),
      ...(file.signing ? [['חתימה ואימות', file.signing]] : []),
    ];
    const facts = primary ? fileFacts(primary) : v.details;
    const factRow = ([k, d]) => `<div><dt>${k}</dt><dd>${/^[\x00-\x7f]+$/.test(d) ? `<bdi lang="en">${esc(d)}</bdi>` : copy(d)}</dd></div>`;
    const action = primary
      ? `<a class="btn btn--primary btn--block installer-link" href="${esc(primary.url)}" data-installer>${icon.arrowDown}<span>הורדה ל־<bdi lang="en">${platformNames[key]}</bdi></span></a>`
      : `<span class="btn btn--block btn--disabled" aria-disabled="true">${icon.lock}<span>עדיין אין גרסה להורדה</span></span>`;
    const integrity = (file) => `<p class="platform__integrity"><span>SHA-256</span> <code dir="ltr">${esc(file.checksum)}</code> <a href="${esc(file.notes)}">הערות גרסה</a></p>`;
    const more = alternates.length
      ? `<details class="release-options"><summary>קבצים נוספים ל־<bdi lang="en">${platformNames[key]}</bdi></summary><ul>${alternates.map((f) => `<li><a href="${esc(f.url)}" data-installer><bdi lang="en">${esc(f.filename)}</bdi></a><dl class="platform__facts">${fileFacts(f).map(factRow).join('')}</dl>${integrity(f)}</li>`).join('')}</ul></details>` : '';
    return `
      <article class="platform" data-platform="${key}" data-state="${v.state}" data-reveal style="--i:${i}">
        <div class="platform__top"><span class="platform__you">המחשב שלכם</span><span class="platform__label">פלטפורמה</span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <div class="platform__name">${key === 'windows' ? icon.desktop : icon.laptop}<bdi lang="en">${platformNames[key]}</bdi></div>
        <p class="platform__state"><span class="dot" aria-hidden="true"></span>${platformStates[v.state]}</p>
        <p class="platform__note">${copy(v.note)}</p>
        <dl class="platform__facts">${facts.map(factRow).join('')}</dl>
        ${action}${primary ? integrity(primary) : ''}${more}
      </article>`;
  };
  return `
<section class="section" id="download" data-rail="הורדה">
  <div class="frame">
    ${caption('04', `הורדת ${p.name}`, `<span><bdi lang="en">Windows · macOS</bdi></span>`)}
    <div class="getit">
      <div class="getit__main">
        <p class="kicker kicker--accent">מצב נוכחי · ${st.label}</p>
        ${Object.values(p.platforms).some((v) => (v.files || []).length) ? heading([`להוריד את ${p.name}`, 'למחשב', ' שלכם.']) : heading([`${p.name} עדיין`, 'לא זמינה', ' להורדה.'])}
        <p class="lead" data-reveal>${copy(p.roadmapNote ?? st.text)}</p>
        <ol class="timeline" data-reveal aria-label="שלבי הפיתוח">${timeline}</ol>
      </div>
      <aside class="getit__aside" data-reveal>
        <p class="kicker">התקנה עצמאית</p>
        <p>${p.mediaKind === 'icon' ? 'היישום מתוכנן להיות חינמי ובקוד פתוח, ולעבוד בעברית במחשב שלכם בלי חשבון, מנוי או שירות ענן חובה.' : 'כל יישום יותקן בנפרד ויפעל בלי חשבון משתמש.'}</p>
        <a class="link" href="${paths.about}#stages">מה כולל כל שלב ${icon.arrow}</a>
      </aside>
    </div>
    <div class="platforms">
      ${card('windows', 0)}
      ${card('macos', 1)}
    </div>
    <p class="platforms__foot" data-reveal>כשתתפרסם גרסה, כאן יופיעו קובצי ההתקנה ודרישות המערכת.</p>
  </div>
</section>`;
}

function familySection(p, paths) {
  const others = products.filter((o) => o.slug !== p.slug);
  return `
<section class="section" id="family" data-rail="יישומים נוספים">
  <div class="frame">
    ${caption('05', 'יישומים נוספים', `<a class="caption__link" href="${paths.apps}">לכל היישומים</a>`)}
    <div class="cards cards--2">
      ${others.map((o) => productCard(o, paths, { compact: true })).join('')}
    </div>
  </div>
</section>`;
}

export const productPage = (p, assetName) => page({
  assetName,
  title: `${p.name} · ${p.category}`,
  description: `${p.name} (${p.alias}) מבית ArkLoom: ${p.card} מצב נוכחי: ${stages[p.stage].label}.`,
  depth: 2,
  current: p.slug,
  bodyClass: `has-rail product product--${p.slug}`,
  body: (paths) => [productHero(p, paths), audienceSection(p), storySection(p, paths), downloadSection(p, paths), familySection(p, paths)].join('\n'),
});

/* ------------------------------------------------------------------ about */
export const aboutPage = (assetName) => page({
  assetName,
  title: 'אודות',
  description: 'על ArkLoom, יוזמה עצמאית של ינון קוסקס לפיתוח כלי מחשב מקצועיים, חינמיים ונגישים בעברית.',
  depth: 1,
  current: 'about',
  bodyClass: 'has-rail',
  body: (paths) => `
<section class="section section--first" id="about" data-rail="אודות">
  <div class="frame">
    ${caption('01', 'אודות', '<span>יוזמה עצמאית · ישראל</span>')}
    <div class="pagehead">
      <p class="kicker" data-enter style="--d:.05s">על <bdi lang="en">ArkLoom</bdi></p>
      <h1 class="display display--xl" data-enter style="--d:.15s">תוכנה מקצועית <em>לכולם</em>.</h1>
      <p class="lead" data-enter style="--d:.3s"><bdi lang="en">ArkLoom</bdi> היא יוזמה עצמאית שהקים ומוביל ינון קוסקס. המטרה היא להעמיד לרשות כולם תוכנות שימושיות, נגישות ומעוצבות היטב, בלי שמחיר או ידע טכני יהיו מחסום.</p>
    </div>
    <div class="cells cells--3 about-tiles">
      ${products.map((p, i) => `<a class="cell cell--tile" href="${paths.product(p)}" data-reveal style="--i:${i};--tile:${p.color}">${tileImg(p, paths, 96, { thumbnail: true, sizes: '96px' })}<span class="cell__title">${p.name}</span><span class="fine">${p.category} · ${stages[p.stage].label}</span></a>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="why" data-rail="מה מניע את הפרויקט">
  <div class="frame">
    ${caption('02', 'מה מניע את הפרויקט', '')}
    <div class="split">
      <div>${heading(['מה רציתי', 'לשנות', '.'])}</div>
      <div class="prose" data-reveal>
        <p>הקמתי את <bdi lang="en">ArkLoom</bdi> כי רציתי להקל על משימות יומיומיות במחשב, כמו כתיבת מסמך עם נוסחאות או הכנת מבחן. בעיניי, תוכנה מקצועית צריכה להיות קלה לשימוש גם בלי רקע טכני, וזמינה גם למי שאין להם תקציב למנוי.</p>
        <p>חשוב לי שהתוכנות יהיו חינמיות, שהקוד יהיה פתוח, ושאנשים יוכלו לעבוד בעברית במחשב שלהם ולשמור את הקבצים אצלם.</p>
        <p>אשמח להכיר את מי שרוצים לעזור בפיתוח, בעיצוב, בבדיקות, בתרגום או בשיפור השימוש בתוכנות. <strong>ינון קוסקס, מייסד <bdi lang="en">ArkLoom</bdi></strong></p>
      </div>
    </div>
  </div>
</section>

<section class="section" id="name" data-rail="השם ArkLoom">
  <div class="frame">
    ${caption('03', 'השם והסמלים', '')}
    <div class="split">
      <div><h2 class="display" data-reveal>למה <bdi lang="en">ArkLoom</bdi>?</h2></div>
      <div class="prose" data-reveal>
        <p><bdi lang="en">Ark</bdi> מזכיר תיבה ששומרים בה כלים וידע יקרי ערך. <bdi lang="en">Loom</bdi> הוא נול, שבו חוטים נפרדים הופכים לאריג אחד.</p>
        <p>כך נבנה גם האוסף שלנו. כל יישום נבחר למלאכה מסוימת, מעוצב בקפידה ונועד להיות נגיש לכולם. לכן לכל יישום יש סמל של כלי עתיק בתחריט, מקסת הדיו ועד לפטיפון. לכל כלי יש מלאכה משלו ומקום באותו ארון.</p>
      </div>
    </div>
  </div>
</section>

<section class="section" id="principles" data-rail="עקרונות">
  <div class="frame">
    ${caption('04', 'במה אנחנו מאמינים', '<span>משותף לכל יישום</span>')}
    <div class="cells cells--3">
      ${[
        ['מהחומר הגולמי לתוצאה', 'כל יישום נועד להשלים משימה ברורה ולהפיק תוצאה שאפשר להשתמש בה, להגיש או להדפיס.'],
        ['קבצים שאפשר לפתוח גם מחוץ ליישום', 'מסמכים וקובצי מקור נשמרים בפורמטים שאפשר לפתוח גם בתוכנות אחרות.'],
        ['רואים את התוצאה', 'כשמכינים מסמך, אפשר לבדוק את התוצאה לפני הייצוא ולשמור גם את המקור.'],
        ['ממשק ממוקד', 'הכלים הדרושים מופיעים בזמן העבודה, והסברים זמינים כשצריך אותם.'],
        ['שמירה שאפשר לסמוך עליה', 'שמירה אוטומטית ושחזור הם עקרונות פיתוח, כדי שתקלה לא תחייב להתחיל מחדש.'],
        ['הודעות ברורות', 'כשמשהו משתבש, ההודעה צריכה להסביר בעברית מה קרה ומה אפשר לעשות.'],
      ].map(([t, d], i) => `
      <div class="cell" data-reveal style="--i:${i % 3}">
        <div class="cell__top"><span></span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <h3 class="cell__title">${t}</h3>
        <p>${copy(d)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="free" data-rail="חינם וקוד פתוח">
  <div class="frame">
    ${caption('05', 'חינם וקוד פתוח', '')}
    <div class="split">
      <div>${heading(['תוכנה חינמית', 'בקוד פתוח', '.'])}</div>
      <div class="prose" data-reveal>
        <p>כל יכולות היישומים, כולל ייצוא, יהיו זמינות בחינם. ההתחייבות הזו חלה גם על עבודה מקצועית.</p>
        <p>קוד פתוח מאפשר לבדוק איך התוכנה מטפלת בקבצים, להציע תיקונים ולהמשיך לפתח אותה גם בעתיד.</p>
        <p class="fine">קוד המקור יפורסם לצד גרסאות היישומים, עם פרטי הרישיון.</p>
      </div>
    </div>
  </div>
</section>

<section class="section" id="hebrew" data-rail="עברית">
  <div class="frame">
    ${caption('06', 'עברית וקבצים אישיים', '')}
    <div class="cells cells--2">
      <div class="cell cell--tall" data-reveal>
        <div class="cell__top"><span class="kicker">עברית תחילה</span><bdi class="num" lang="en">01</bdi></div>
        <p class="cell__big">עברית משפיעה על תכנון הממשק מההתחלה: כיוון הכתיבה, שילוב מספרים ואנגלית, ושמות קבצים ותיקיות. המטרה היא שגם במסמך המיוצא יהיה אפשר לחפש ולהעתיק את הטקסט העברי.</p>
      </div>
      <div class="cell cell--tall" data-reveal style="--i:1">
        <div class="cell__top"><span class="kicker">הקבצים בשליטתכם</span><bdi class="num" lang="en">02</bdi></div>
        <p class="cell__big">היישומים מיועדים לעבודה על קבצים מקומיים. אתם בוחרים היכן לשמור אותם, איך לגבות אותם ובאילו תוכנות לפתוח אותם.</p>
      </div>
    </div>
  </div>
</section>

<section class="section" id="not" data-rail="אופן העבודה">
  <div class="frame">
    ${caption('07', 'איך עובדים עם הכלים', '')}
    <div class="cells cells--4">
      ${[
        ['התקנה עצמאית', 'מתקינים כל יישום בנפרד ומשתמשים בו בלי חשבון.'],
        ['עבודה במחשב', 'העבודה מתבצעת במחשב ויכולה להימשך גם בלי חיבור לרשת.'],
        ['בלי מנוי לשירותי בינה מלאכותית', 'גם ביישומים שמתוכננים לזהות דיבור ולעבד הקלטות, המטרה היא שהעיבוד ייעשה במחשב שלכם.'],
        ['גישה מלאה', 'כל אפשרויות העבודה והייצוא יהיו פתוחות לכולם בחינם.'],
      ].map(([t, d], i) => `
      <div class="cell" data-reveal style="--i:${i}">
        <h3 class="cell__title">${t}</h3>
        <p>${copy(d)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="stages" data-rail="שלבי פיתוח">
  <div class="frame">
    ${caption('08', 'שלבי הפיתוח', '<span>מצב היישומים</span>')}
    <div class="intro">
      ${heading(['מה קיים', 'ומה בתכנון', '?'])}
      <p class="lead" data-reveal>בכל עמוד מופיעים שלב הפיתוח והגרסאות הזמינות להורדה, אם פורסמו.</p>
    </div>
    <div class="cells cells--5">
      ${stageOrder.map((s, i) => `
      <div class="cell" data-reveal style="--i:${i}">
        <div class="cell__top"><span class="tag tag--stage" data-stage="${s}"><i aria-hidden="true"></i>${stages[s].label}</span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <p>${copy(stages[s].text)}</p>
        <p class="fine">${products.filter((p) => p.stage === s).map((p) => `<a href="${paths.product(p)}">${p.name}</a>`).join(' · ') || '&nbsp;'}</p>
      </div>`).join('')}
    </div>
  </div>
</section>
${closing(paths, { num: '09', showContact: true })}`,
});

/* ---------------------------------------------------------------- support */
export const supportPage = (assetName) => page({
  assetName,
  title: 'תמיכה בפרויקט',
  description: 'תמיכה מרצון בפיתוח ובתחזוקה של יישומי ArkLoom דרך עמוד התמיכה של ינון קוסקס.',
  depth: 1,
  current: 'support',
  bodyClass: 'has-rail',
  body: (paths) => `
<section class="section section--first" id="support" data-rail="תמיכה">
  <div class="frame">
    ${caption('01', 'תמיכה בפרויקט', '<span>תרומה מרצון</span>')}
    <div class="pagehead">
      <p class="kicker" data-enter style="--d:.05s">לתמוך בפרויקט</p>
      <h1 class="display display--xl" data-enter style="--d:.15s">תמיכה <em>בפרויקט</em></h1>
      <p class="lead" data-enter style="--d:.3s">אם הרעיון של <bdi lang="en">ArkLoom</bdi> מדבר אליכם, אפשר לתמוך בפיתוח, בבדיקות ובתחזוקה. התוכנות יישארו חינמיות לכולם, עם תרומה או בלעדיה.</p>
    </div>
    <div class="notice" data-reveal>
      <div class="notice__icon" aria-hidden="true">${icon.heart}</div>
      <div>
        <h2 class="notice__title">תרומה לפרויקט</h2>
        <p>אפשר לתמוך מרצון דרך עמוד התרומות של ינון קוסקס, מייסד <bdi lang="en">ArkLoom</bdi>.</p>
        <div class="actions"><a class="btn btn--primary" href="${contributionUrl}" target="_blank" rel="noopener noreferrer">${icon.heart}<span>לתמיכה ב־<bdi lang="en">Buy Me a Coffee</bdi></span></a></div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="where" data-rail="מה התמיכה מאפשרת">
  <div class="frame">
    ${caption('02', 'מה התמיכה מאפשרת', '')}
    <div class="intro">
      ${heading(['התמיכה עוזרת', 'להמשיך', ' לפתח.'])}
      <p class="lead" data-reveal>התמיכה מסייעת להקדיש זמן לפיתוח ולבדיקות, להכין מתקינים ולתחזק את היישומים.</p>
    </div>
    <div class="cells cells--4">
      ${[
        ['זמן פיתוח', 'פיתוח יכולות חדשות ובדיקת העבודה בעברית, מהממשק ועד הקובץ המיוצא.'],
        ['הכנת גרסאות', 'הכנת מתקינים ובדיקת התקנה ועדכון במערכות ההפעלה הנתמכות.'],
        ['חתימת קוד', 'טיפול בדרישות החתימה של מערכות ההפעלה ובהוצאות ההפצה הכרוכות בכך.'],
        ['תחזוקה לאורך זמן', 'תיקוני תקלות ואבטחה והתאמה לגרסאות חדשות של מערכות ההפעלה.'],
      ].map(([t, d], i) => `
      <div class="cell" data-reveal style="--i:${i}">
        <div class="cell__top"><span></span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <h3 class="cell__title">${t}</h3>
        <p>${copy(d)}</p>
      </div>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="promise" data-rail="חינם לכולם">
  <div class="frame">
    ${caption('03', 'התוכנות נשארות בחינם', '<span>התחייבות</span>')}
    <div class="split">
      <div>${heading(['תמיכה היא', 'בחירה', '.'])}</div>
      <ul class="checklist" data-reveal>
        <li>כל היכולות יהיו זמינות לכולם, גם בלי תרומה.</li>
        <li>השימוש יהיה חופשי לאורך זמן, ללא מנוי או תקופת ניסיון.</li>
        <li>התמיכה נפרדת מהיישומים ומתהליך העבודה בהם.</li>
        <li>כל המשתמשים מקבלים את אותן גרסאות ואת אותה גישה.</li>
      </ul>
    </div>
  </div>
</section>

<section class="section" id="other" data-rail="עוד דרכים">
  <div class="frame">
    ${caption('04', 'עוד דרכים לעזור', '')}
    <div class="cells cells--3">
      ${[
        ['לספר לאחרים', 'אפשר לשתף את האוסף עם מי שמחפשים כלים לעבודה בעברית. אם אחד היישומים הזכיר לכם צורך של חברים או עמיתים, שלחו להם קישור לעמוד שלו.'],
        ['לנסות גרסאות ראשונות', 'כשתתפרסם גרסה, אפשר לנסות אותה במשימה אמיתית ולספר מה עבד ומה עדיין דורש שיפור.'],
        ['לעקוב אחר הפיתוח', 'בעמוד של כל יישום מופיעים שלב הפיתוח והגרסאות הזמינות.'],
      ].map(([t, d], i) => `
      <div class="cell" data-reveal style="--i:${i}">
        <div class="cell__top"><span></span><bdi class="num" lang="en">0${i + 1}</bdi></div>
        <h3 class="cell__title">${t}</h3>
        <p>${copy(d)}</p>
      </div>`).join('')}
    </div>
    <div class="actions actions--end">
      <a class="btn btn--primary" href="${paths.apps}">${icon.grid}<span>לכל היישומים</span></a>
      <a class="btn" href="${paths.about}"><span>על הפרויקט</span></a>
    </div>
  </div>
</section>`,
});

export const privacyPage = (assetName) => page({
  assetName,
  title: 'פרטיות',
  depth: 1,
  current: 'privacy',
  description: 'מדיניות הפרטיות של אתר ArkLoom, מדידת שימוש, טופס יצירת קשר וקישור לתמיכה.',
  body: paths => `<section class="section section--first" id="privacy" data-rail="פרטיות">
    <div class="frame">
      ${caption('01', 'פרטיות', '')}
      <div class="pagehead">
        <h1 class="display display--xl">פרטיות באתר.</h1>
        <p class="lead">האתר מציג את יישומי <bdi lang="en">ArkLoom</bdi>. הנה מה שעובר לשירותים החיצוניים שבהם האתר נעזר.</p>
      </div>
      <div class="cells cells--3">
        <article class="cell">
          <h2 class="cell__title">מדידת שימוש</h2>
          <p>באתר הציבורי <bdi lang="en">Cloudflare</bdi> מודדת ביקורים, צפיות וביצועים ומקבלת נתונים מצטברים על לחיצות. מדידת הלחיצות כוללת את העמוד, היעד וסוג הפעולה. אין עוגיות מדידה, מזהה מבקר קבוע או תוכן מתוך הטופס. כדי להגביל הצפה של בקשות מדידה, שירות האחסון משתמש זמנית בכתובת הרשת. הכתובת אינה נכללת בנתוני הלחיצות. בחירת ערכת הצבעים נשמרת בדפדפן.</p>
        </article>
        <article class="cell">
          <h2 class="cell__title">טופס יצירת קשר</h2>
          <p>אם תשלחו פנייה, <bdi lang="en">Formspree</bdi> תקבל את הנושא, ההודעה וכתובת המייל למענה. ייתכן שהשירות יבקש להשלים בדיקת אבטחה. הפנייה משמשת לטיפול בהודעה ולמענה עליה.</p>
          <a class="link" href="${paths.about}#join">ליצירת קשר</a>
        </article>
        <article class="cell">
          <h2 class="cell__title">תמיכה בפרויקט</h2>
          <p>לחיצה על קישור התמיכה פותחת את <bdi lang="en">Buy Me a Coffee</bdi> בכרטיסייה חדשה. התרומה ופרטי התשלום מטופלים בשירות החיצוני.</p>
        </article>
      </div>
    </div>
  </section>`,
});

export const notFoundPage = (assetName) => page({
  assetName,
  title: 'העמוד לא נמצא',
  depth: 0,
  rootPrefix: '/',
  current: 'not-found',
  body: () => `<section class="section section--first">
    <div class="frame"><div class="pagehead">
      <h1 class="display display--xl">העמוד לא נמצא.</h1>
      <p class="lead">אפשר לחזור לדף הבית או לעבור לאוסף היישומים.</p>
      <div class="actions actions--center"><a class="btn btn--primary" href="/">לדף הבית</a><a class="btn" href="/apps/">לכל היישומים</a></div>
    </div></div>
  </section>`,
});
