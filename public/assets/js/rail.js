// Section rail (mirrored for RTL, so it lives on the left edge):
//  - a 60px ruler whose ticks are fixed to the document (1 tick per 1%),
//    with a thumb at the current position; hover, click, drag and keys scroll;
//  - a stack of section labels built from individual letters. Past sections
//    are small at the top, the current one large beneath them, upcoming ones
//    small at the bottom. When the next section enters the viewport its
//    letters leave the stack and stand vertically on the ruler at the
//    section's edge, then fly up into place as the section takes over.

const BIG = 34;            // px, current label
const SMALL = 0.47;        // scale of inactive labels (16px)
const VERT = 0.5;          // scale of vertical labels on the ruler
const LINE = 20;           // small label line height
const X0 = 78;             // inline-end offset of the label block from the viewport edge

export function initRail({ reduced, scrollTo }) {
  const sections = [...document.querySelectorAll('[data-rail]')];
  if (sections.length < 2) return;
  const mq = matchMedia('(min-width: 1024px) and (hover: hover)');

  const rail = document.createElement('div');
  rail.className = 'rail';
  rail.innerHTML = `
    <div class="rail__scrim" aria-hidden="true"><i></i><i></i></div>
    <div class="rail__ruler" role="scrollbar" tabindex="0" aria-controls="main" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="מיקום הגלילה בעמוד">
      <div class="rail__blur"></div>
      <div class="rail__track"></div>
      <div class="rail__thumb"><span>000%</span></div>
      <div class="rail__hover"><span></span></div>
    </div>
    <nav class="rail__labels" aria-label="ניווט בעמוד"></nav>`;
  document.body.append(rail);

  const ruler = rail.querySelector('.rail__ruler');
  const track = rail.querySelector('.rail__track');
  const thumb = rail.querySelector('.rail__thumb');
  const thumbLabel = thumb.querySelector('span');
  const hoverLine = rail.querySelector('.rail__hover');
  const hoverLabel = hoverLine.querySelector('span');
  const labelsNav = rail.querySelector('.rail__labels');
  const scrim = rail.querySelector('.rail__scrim');

  // Ruler ticks.
  const ticks = Array.from({ length: 101 }, (_, i) => {
    const el = document.createElement('i');
    el.className = 'rail__tick' + (i % 5 === 0 ? ' rail__tick--major' : '');
    if (i % 5 === 0) {
      const value = document.createElement('span');
      value.textContent = String(i);
      el.append(value);
    }
    track.append(el);
    return el;
  });

  // Labels made of letters.
  const measure = document.createElement('canvas').getContext('2d');
  const labels = sections.map((section, index) => {
    const text = section.dataset.rail;
    const latin = /^[\x00-\x7f]+$/.test(text);
    const hit = document.createElement('a');
    hit.className = 'rail__hit';
    hit.href = '#' + section.id;
    const labelText = document.createElement('span');
    labelText.textContent = text;
    hit.append(labelText);
    hit.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); history.pushState(null, '', '#' + section.id); scrollTo(section); });
    labelsNav.append(hit);
    const letters = [...(latin ? text.toUpperCase() : text)].map((ch) => {
      const el = document.createElement('span');
      el.className = 'rail__letter' + (latin ? ' is-latin' : '');
      el.setAttribute('aria-hidden', 'true');
      el.textContent = ch;
      labelsNav.append(el);
      return { el, ch, w: 0, cum: 0, x: 0, y: 0, r: 0, s: SMALL, e: 0, tgt: null, prev: null, applyAt: 0, mode: '', color: '' };
    });
    return { section, index, text, latin, hit, letters, width: 0, mode: '', hitKey: '' };
  });

  const measureAll = () => {
    for (const label of labels) {
      measure.font = label.latin ? `760 ${BIG}px Archivo` : `800 ${BIG}px Rubik`;
      if ('fontStretch' in measure) measure.fontStretch = label.latin ? 'ultra-expanded' : 'normal';
      let cum = 0;
      for (const l of label.letters) { l.w = measure.measureText(l.ch).width; l.cum = cum; cum += l.w; }
      label.width = cum;
      label.hitKey = '';
    }
  };

  let vw = innerWidth, vh = innerHeight, docH = 1, maxScroll = 1, navH = 48;
  const layout = () => {
    vw = innerWidth; vh = innerHeight;
    docH = document.documentElement.scrollHeight;
    maxScroll = Math.max(1, docH - vh);
    navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 48;
    track.style.height = docH + 'px';
    ticks.forEach((t, i) => { t.style.top = (i / 100) * docH + 'px'; });
  };

  const TOP = () => navH + 26;

  // Target for a letter given the label's mode.
  function target(label, l, mode, current) {
    const n = labels.length;
    if (mode === 'vertical') {
      const rect = label.section.getBoundingClientRect();
      const len = label.width * VERT;
      // Rotated 90°: the first letter sits lowest, reading upward like the mirrored original.
      const y = rect.top + 22 + (len - (l.cum + l.w / 2) * VERT);
      return { x: 30, y, r: 90, s: VERT, e: 0.15 };
    }
    let s = SMALL, y, e = 0;
    if (mode === 'past') y = TOP() + label.index * LINE;
    else if (mode === 'current') { s = 1; e = 1; y = TOP() + current * LINE + BIG * 0.5 - LINE * 0.25; }
    else y = vh - 34 - (n - 1 - label.index) * LINE;
    const width = label.width * s;
    // Letters are laid out right-to-left, with the block's left edge at X0.
    const x = label.latin ? X0 + (l.cum + l.w / 2) * s : X0 + width - (l.cum + l.w / 2) * s;
    return { x, y, r: 0, s, e };
  }

  let current = 0;
  let lastFrame = 0;
  let raf = 0;
  let active = false;
  let lastValue = -1;
  let scrimKey = '';
  const scheduleFrame = () => {
    if (active && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  };

  function computeCurrent() {
    const threshold = vh * 0.42;
    let c = 0;
    for (let i = 0; i < labels.length; i++) {
      if (labels[i].section.getBoundingClientRect().top <= threshold) c = i;
    }
    // At the very end of the page the last section counts as current.
    if (scrollY >= maxScroll - 2) c = labels.length - 1;
    return c;
  }

  function frame(now) {
    raf = 0;
    if (!active || document.hidden) return;
    const dt = Math.min(0.06, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    const y = scrollY;
    const progress = Math.min(1, Math.max(0, y / maxScroll));

    track.style.transform = `translate3d(0,${-y}px,0)`;
    thumb.style.transform = `translate3d(0,${(progress * (vh - 1)).toFixed(1)}px,0)`;
    const pct = Math.round(progress * 100);
    if (pct !== lastValue) { lastValue = pct; thumbLabel.textContent = String(pct).padStart(3, '0') + '%'; ruler.setAttribute('aria-valuenow', String(pct)); }

    current = computeCurrent();
    const k = reduced ? 1 : 1 - Math.exp(-dt * 11);
    let moving = false;

    for (const label of labels) {
      let mode = label.index < current ? 'past' : label.index === current ? 'current' : 'future';
      if (label.index === current + 1) {
        const top = label.section.getBoundingClientRect().top;
        if (top < vh - 40 && top > vh * 0.42) mode = 'vertical';
      }
      const changed = mode !== label.mode;
      label.mode = mode;
      label.letters.forEach((l, i) => {
        const tgt = target(label, l, mode, current);
        if (changed) {
          if (!l.mode) Object.assign(l, { x: tgt.x, y: tgt.y, r: tgt.r, s: tgt.s, e: tgt.e });
          l.prevMode = l.mode || mode;
          l.mode = mode;
          // Stagger the flight from the reading start of the label.
          l.applyAt = now + (reduced ? 0 : i * 16);
        }
        const use = now >= l.applyAt ? tgt : target(label, l, l.prevMode, current);
        l.x += (use.x - l.x) * k; l.y += (use.y - l.y) * k;
        l.r += (use.r - l.r) * k; l.s += (use.s - l.s) * k; l.e += (use.e - l.e) * k;
        if (now < l.applyAt || Math.abs(use.y - l.y) > 0.3 || Math.abs(use.x - l.x) > 0.3
          || Math.abs(use.r - l.r) > 0.1 || Math.abs(use.s - l.s) > 0.002 || Math.abs(use.e - l.e) > 0.005) moving = true;
        l.el.style.transform = `translate3d(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px,0) translate(-50%,-50%) rotate(${l.r.toFixed(2)}deg) scale(${l.s.toFixed(4)})`;
        const color = `color-mix(in srgb, var(--ink-strong) ${(62 + 38 * l.e).toFixed(0)}%, var(--bg))`;
        if (color !== l.color) { l.color = color; l.el.style.color = color; }
      });
      // Hit target over the horizontal label.
      const key = mode + current + vh;
      if (key !== label.hitKey) {
        label.hitKey = key;
        if (mode === 'vertical') { label.hit.style.display = 'none'; }
        else {
          const t0 = target(label, label.letters[0], mode, current);
          const s = t0.s;
          label.hit.style.display = 'block';
          label.hit.style.left = X0 - 4 + 'px';
          label.hit.style.top = t0.y - (BIG * s) / 2 - 3 + 'px';
          label.hit.style.width = label.width * s + 8 + 'px';
          label.hit.style.height = BIG * s + 6 + 'px';
          label.hit.toggleAttribute('aria-current', mode === 'current');
          if (mode === 'current') label.hit.setAttribute('aria-current', 'location');
        }
      }
    }

    const maxW = Math.max(...labels.map((l) => l.width)) * 1 + X0 + 140;
    const sk = `${current}|${vh}`;
    if (sk !== scrimKey) {
      scrimKey = sk;
      scrim.style.setProperty('--scrim-w', Math.min(vw * 0.42, maxW) + 'px');
      scrim.style.setProperty('--scrim-top', (TOP() + current * LINE + BIG + 70) + 'px');
      scrim.style.setProperty('--scrim-bottom', ((labels.length - 1 - current) * LINE + 90) + 'px');
    }

    if (moving) scheduleFrame();
  }

  const activate = () => {
    active = mq.matches;
    if (active) { layout(); measureAll(); scheduleFrame(); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  mq.addEventListener('change', activate);
  const updateGeometry = () => { if (active) { layout(); scheduleFrame(); } };
  addEventListener('resize', updateGeometry);
  addEventListener('scroll', scheduleFrame, { passive: true });
  document.addEventListener('visibilitychange', scheduleFrame);
  new ResizeObserver(updateGeometry).observe(document.body);
  document.fonts?.ready.then(() => { measureAll(); scheduleFrame(); });
  activate();

  // Ruler interaction: hover readout, click/drag to scroll, keyboard.
  const fromPointer = (e) => Math.min(1, Math.max(0, e.clientY / vh));
  let dragging = false;
  ruler.addEventListener('pointermove', (e) => {
    const p = fromPointer(e);
    hoverLine.style.transform = `translate3d(0,${e.clientY}px,0)`;
    hoverLabel.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
    if (dragging) scrollTo(p * maxScroll, { immediate: true });
  });
  ruler.addEventListener('pointerdown', (e) => {
    dragging = true;
    ruler.setPointerCapture(e.pointerId);
    scrollTo(fromPointer(e) * maxScroll, { duration: 0.9 });
  });
  const endDrag = () => { dragging = false; };
  ruler.addEventListener('pointerup', endDrag);
  ruler.addEventListener('pointercancel', endDrag);
  ruler.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 0.05, ArrowUp: -0.05, PageDown: 0.2, PageUp: -0.2 }[e.key];
    let to = null;
    if (step !== undefined) to = scrollY + step * maxScroll;
    if (e.key === 'Home') to = 0;
    if (e.key === 'End') to = maxScroll;
    if (to === null) return;
    e.preventDefault();
    scrollTo(Math.min(maxScroll, Math.max(0, to)), { duration: 0.6 });
  });
}
