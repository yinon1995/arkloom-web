// Studio hero: an Archimedean drafting spiral drawn on Canvas 2D, with the
// Cabinet tiles riding outward along it as composited 3D DOM layers.
// Motion = elapsed time + a reversible scroll term. Pointer proximity slows
// the field and lifts the nearest tile; clicking a tile opens its product.

import { productIds } from './analytics-schema.js';

const productLinks = new Map(productIds.map(id => [id, './apps/' + id + '/']));
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function initHero({ reduced, onProduct }) {
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;
  const canvas = hero.querySelector('.hero__canvas');
  const field = hero.querySelector('.hero__field');
  const pauseButton = hero.querySelector('[data-hero-pause]');
  const ctx = canvas.getContext('2d');
  const data = JSON.parse(document.getElementById('hero-data').textContent).filter(tile => productLinks.has(tile.slug));
  if (!data.length) return;

  const COUNT = 12;
  const tiles = Array.from({ length: COUNT }, (_, i) => {
    const d = data[i % data.length];
    const el = document.createElement('a');
    el.className = 'htile';
    el.href = productLinks.get(d.slug);
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--tile', d.color);
    const image = new Image(256, 256);
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.src = d.src;
    el.append(image);
    field.append(el);
    return { el, d, u: i / COUNT, hover: 0, x: 0, y: 0, s: 1, theta: 0, alpha: 0, seed: i * 1.7 };
  });

  let w = 0, h = 0, cx = 0, cy = 0, b = 20, rMin = 40, rMax = 800, base = 96, dpr = 1;
  let ink = '20,19,15';
  const readInk = () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    const m = c.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); ink = `${n >> 16},${(n >> 8) & 255},${n & 255}`; }
  };
  readInk();
  window.addEventListener('arkloom:theme', () => { readInk(); if (!running) draw(); });

  const resize = () => {
    const r = hero.getBoundingClientRect();
    w = r.width; h = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    cx = w * 0.5; cy = h * 0.5;
    const spacing = Math.max(84, Math.min(150, Math.min(w, h) * 0.15));
    b = spacing / TAU;
    rMax = Math.hypot(w, h) * 0.5 + 90;
    rMin = 30;
    base = w < 640 ? 64 : w < 1024 ? 84 : 100;
    tiles.forEach((t) => { t.el.style.width = t.el.style.height = base + 'px'; t.el.style.margin = `${-base / 2}px 0 0 ${-base / 2}px`; });
  };

  // Field state.
  let time = 0, speed = 1, targetSpeed = 1, phi = 0, drift = 0;
  let pointer = { x: -1e4, y: -1e4, inside: false };
  let parallax = { x: 0, y: 0 };
  let hovered = null;
  const OMEGA = 0.085;         // spiral rotation, rad/s
  const DRIFT = 1 / 150;       // full outward journey in ~150 s

  const spiralPoint = (r, phase = 0) => {
    const th = r / b + phi + phase;
    return [cx + parallax.x + r * Math.cos(th), cy + parallax.y + r * Math.sin(th), th];
  };

  function place(t) {
    const scroll = window.scrollY;
    let u = (t.u + drift + scroll * 0.00022) % 1;
    if (u < 0) u += 1;
    const r = rMin + u * (rMax - rMin);
    const [x, y, th] = spiralPoint(r);
    t.x = x; t.y = y; t.theta = th; t.r = r;
    const grow = 0.7 + 0.5 * smooth(0, 0.8, u);
    const fadeIn = smooth(120, 240, r);
    // Keep the wordmark and copy clear: fade tiles inside an elliptical zone.
    const textWidth = Math.min(w * (w < 640 ? 0.54 : 0.33), 520);
    const ex = (x - cx) / textWidth, ey = (y - cy) / (h * 0.36);
    const keep = smooth(0.82, 1.08, Math.hypot(ex, ey));
    const fadeOut = 1 - smooth(rMax - 120, rMax - 10, r);
    t.alpha = fadeIn * fadeOut * keep;
    t.hover += ((hovered === t ? 1 : 0) - t.hover) * 0.14;
    t.s = grow * (1 + t.hover * 0.12);
    const nx = (x - cx) / w, ny = (y - cy) / h;
    const rx = (-ny * 26).toFixed(2), ry = (nx * 30).toFixed(2);
    const rz = (Math.sin(th * 0.5 + t.seed) * 7).toFixed(2);
    t.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${(t.hover * 60).toFixed(1)}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${t.s.toFixed(3)})`;
    t.el.style.opacity = t.alpha.toFixed(3);
    t.el.style.zIndex = String(Math.round(t.s * 100));
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Faint radial guides from the drafting centre.
    ctx.strokeStyle = `rgba(${ink},0.045)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU + phi * 0.25;
      const r0 = rMax * 0.42;
      ctx.moveTo(cx + parallax.x + r0 * Math.cos(a), cy + parallax.y + r0 * Math.sin(a));
      ctx.lineTo(cx + parallax.x + rMax * Math.cos(a), cy + parallax.y + rMax * Math.sin(a));
    }
    ctx.stroke();

    // Main and secondary spiral arms.
    const arm = (phase, alpha, dash) => {
      ctx.strokeStyle = `rgba(${ink},${alpha})`;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let r = 8; r <= rMax; r += Math.min(b * 0.035, 1.5 + r * 0.004)) {
        const [x, y] = spiralPoint(r, phase);
        r === 8 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    arm(0, 0.16, []);
    arm(Math.PI, 0.075, [2, 7]);

    // Drafting ticks along the main arm.
    ctx.strokeStyle = `rgba(${ink},0.14)`;
    ctx.beginPath();
    let k = 0;
    for (let r = 60; r <= rMax; k++) {
      const [x, y, th] = spiralPoint(r);
      const nx = Math.cos(th), ny = Math.sin(th);
      const len = k % 6 === 0 ? 9 : 4;
      ctx.moveTo(x - nx * len, y - ny * len);
      ctx.lineTo(x + nx * len, y + ny * len);
      r += (28 * b) / Math.max(r, 1);   // ~28px of arc length per tick
    }
    ctx.stroke();

    // Ink trails behind each tile, fading toward the centre.
    ctx.lineCap = 'round';
    for (const t of tiles) {
      if (t.alpha < 0.02) continue;
      // Trail length is an angle behind the tile (~100°), drawn as fading bands.
      const sweep = 1.75 + t.hover * 0.9;
      const bands = 14;
      for (let i = 0; i < bands; i++) {
        const a0 = sweep * (1 - i / bands), a1 = sweep * (1 - (i + 1) / bands) - 0.004;
        const f = (i + 1) / bands;
        ctx.strokeStyle = `rgba(${ink},${(0.6 * t.alpha * Math.pow(f, 1.5)).toFixed(3)})`;
        ctx.lineWidth = 0.9 + 1.3 * f;
        ctx.beginPath();
        for (let a = a0; a >= a1; a -= 0.02) {
          const r = t.r - a * b;
          if (r < rMin) continue;
          const [x, y] = spiralPoint(r);
          a === a0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  }

  function pickHover() {
    if (!pointer.inside) return null;
    let best = null, bestD = Infinity;
    for (const t of tiles) {
      if (t.alpha < 0.35) continue;
      const d = Math.hypot(t.x - pointer.x, t.y - pointer.y);
      if (d < base * t.s * 0.62 && d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  let running = false, visible = true, paused = false, last = 0, raf = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    speed += (targetSpeed - speed) * (1 - Math.exp(-dt * 6));
    time += dt * speed;
    phi = time * OMEGA + window.scrollY * 0.0014;
    drift = time * DRIFT;
    const px = pointer.inside ? (pointer.x / w - 0.5) : 0;
    const py = pointer.inside ? (pointer.y / h - 0.5) : 0;
    parallax.x += (-px * 18 - parallax.x) * 0.06;
    parallax.y += (-py * 12 - parallax.y) * 0.06;
    tiles.forEach(place);
    hovered = pickHover();
    targetSpeed = hovered ? 0.12 : 1;
    hero.classList.toggle('is-hovering', !!hovered);
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!running && visible && !paused && !document.hidden) { running = true; last = 0; raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };

  resize();
  if (reduced) {
    // Stationary composition: tiles rest on the spiral, nothing animates.
    time = 14;
    phi = time * OMEGA;
    drift = time * DRIFT;
    tiles.forEach(place);
    draw();
    new ResizeObserver(() => { resize(); tiles.forEach(place); draw(); }).observe(hero);
    return;
  }

  new ResizeObserver(() => { resize(); if (!running) { tiles.forEach(place); draw(); } }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { rootMargin: '200px' }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top, inside: !e.target.closest('.hero__content a, .hero__content button, .hero__pause') };
  });
  hero.addEventListener('pointerleave', () => { pointer.inside = false; });
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a, button')?.closest('.hero__content, .hero__pause')) return;
    const t = hovered || pickHover();
    if (t) {
      e.preventDefault();
      if (e.isTrusted) onProduct?.(t.d.slug);
      location.assign(productLinks.get(t.d.slug));
    }
  });

  pauseButton?.addEventListener('click', () => {
    paused = !paused;
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.textContent = paused ? 'חידוש האנימציה' : 'השהיית האנימציה';
    paused ? stop() : start();
  });

  // Scroll moves the field even when time is frozen (reversible).
  window.addEventListener('scroll', () => {
    if (!running && visible) { phi = time * OMEGA + window.scrollY * 0.0014; tiles.forEach(place); draw(); }
  }, { passive: true });

  start();
}
