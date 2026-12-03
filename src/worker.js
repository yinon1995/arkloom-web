import { eventsPath, isEvent } from '../public/assets/js/analytics-schema.js';

const MAX_BODY_BYTES = 768;
const response = status => new Response(null, {
  status,
  headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

// Bound repeated log entries per isolate and status. No request or exception data enters the log.
const lastSecurityLog = new Map();
function securityResponse(status) {
  const now = Date.now();
  if (now - (lastSecurityLog.get(status) ?? 0) >= 60_000) {
    lastSecurityLog.set(status, now);
    console.warn({ event: 'analytics_request_rejected', status });
  }
  return response(status);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const canonical = new URL(env.PRODUCTION_ORIGIN);
    if (url.host !== canonical.host) return response(404);
    if (url.protocol === 'http:') {
      return Response.redirect(canonical.origin + url.pathname + url.search, 308);
    }
    if (url.origin !== canonical.origin) return response(404);
    if (url.pathname !== eventsPath) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return response(404);
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      const fingerprinted = /^\/assets\/v\/[\w./-]+-[A-Z0-9]{8}\.[a-z0-9]+$/.test(url.pathname);
      const immutable = fingerprinted && [200, 206, 304].includes(asset.status);
      const policy = immutable ? 'public, max-age=31536000, immutable' : 'no-cache';
      headers.set('Cache-Control', url.pathname === '/deployment.json' ? 'no-store' : policy);
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    if (url.search) return response(404);
    if (request.method !== 'POST') return response(405);
    if (request.headers.get('Origin') !== url.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
      return securityResponse(403);
    }
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return response(415);
    if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) return response(413);
    if (!env.CLIENT_EVENT_LIMIT || !env.EVENT_LIMIT || !env.ARKLOOM_EVENTS) return securityResponse(503);
    try {
      // Cloudflare supplies this header at ingress. The key stays in the edge limiter.
      const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!(await env.CLIENT_EVENT_LIMIT.limit({ key: clientKey })).success) return securityResponse(429);
      if (!(await env.EVENT_LIMIT.limit({ key: 'arkloom-events' })).success) return securityResponse(429);
    } catch {
      return securityResponse(503);
    }
    let events;
    const reader = request.body.getReader();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      reader.cancel().catch(() => {});
    }, 3_000);
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let size = 0;
      let json = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
          await reader.cancel();
          return response(413);
        }
        json += decoder.decode(value, { stream: true });
      }
      if (timedOut) return response(408);
      events = JSON.parse(json + decoder.decode());
    } catch {
      return response(400);
    } finally {
      clearTimeout(timeout);
    }
    if (!Array.isArray(events) || events.length < 1 || events.length > 2 || !events.every(isEvent)) return response(400);
    try {
      for (const { type, source, destination, placement } of events) {
        env.ARKLOOM_EVENTS.writeDataPoint({ indexes: [type], blobs: [type, source, destination, placement] });
      }
    } catch {
      return securityResponse(503);
    }
    return response(204);
  },
};
