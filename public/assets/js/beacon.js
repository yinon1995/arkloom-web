// A production artifact can also be inspected locally. Only its canonical host reports traffic.
(() => {
  const loader = document.currentScript;
  const token = loader?.dataset.rumToken;
  if (location.origin !== 'https://arkloom-web.arkloom.workers.dev' ||
      location.origin !== document.documentElement.dataset.analyticsOrigin ||
      !/^[a-f0-9]{32}$/i.test(token ?? '')) return;
  const src = 'https://static.cloudflareinsights.com/beacon.min.js';
  if (Array.from(document.scripts).some(script => script.src === src)) return;
  const beacon = document.createElement('script');
  beacon.src = src;
  beacon.dataset.cfBeacon = JSON.stringify({ token });
  document.head.append(beacon);
})();
