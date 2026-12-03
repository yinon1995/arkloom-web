// Scroll-driven product story: the step crossing the viewport centre drives
// the sticky media frame and the segmented progress bar.
export function initStory() {
  document.querySelectorAll('[data-story]').forEach((story) => {
    const steps = [...story.querySelectorAll('[data-step]')];
    const frames = [...story.querySelectorAll('[data-stage-media]')];
    const bars = [...story.querySelectorAll('[data-progress]')];
    if (!steps.length) return;
    story.classList.add('is-live');
    let active = -1;

    const setActive = (index) => {
      if (index === active) return;
      active = index;
      steps.forEach((s, i) => s.classList.toggle('is-active', i === index));
      frames.forEach((f, i) => f.classList.toggle('is-active', i === index));
    };

    let queued = false;
    const update = () => {
      queued = false;
      const mid = window.innerHeight * 0.5;
      let index = 0;
      steps.forEach((step, i) => {
        const r = step.getBoundingClientRect();
        if (r.top <= mid) index = i;
        const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
        bars[i]?.style.setProperty('--p', p.toFixed(3));
      });
      setActive(index);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  });
}
