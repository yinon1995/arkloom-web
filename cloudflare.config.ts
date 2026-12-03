import { bindings, defineConfig } from 'cf/config';
import { productionConfig } from './src/production.mjs';

export default defineConfig(({ isPreview }) => {
  const production = !isPreview && productionConfig();
  return {
    worker: {
      name: 'arkloom-web',
      compatibilityDate: '2026-12-03',
      entrypoint: 'src/worker.js',
      workersDev: Boolean(production),
      previewUrls: false,
      assets: {
        htmlHandling: 'force-trailing-slash',
        notFoundHandling: '404-page',
        runWorkerFirst: production ? true : ['/api/events'],
      },
      observability: {
        enabled: true,
        redactQueryString: true,
        logs: { enabled: true, invocationLogs: false },
        traces: { enabled: false },
      },
      env: {
        ASSETS: bindings.assets(),
        PRODUCTION_ORIGIN: bindings.text(production ? production.origin : 'https://preview.invalid'),
        ARKLOOM_EVENTS: bindings.analyticsEngineDataset({
          name: production ? 'arkloom_web_events' : 'arkloom_web_preview',
        }),
        CLIENT_EVENT_LIMIT: bindings.rateLimit({
          namespace: '1002',
          simple: { limit: 30, period: 60 },
        }),
        EVENT_LIMIT: bindings.rateLimit({
          namespace: '1001',
          simple: { limit: 100, period: 60 },
        }),
      },
    },
  };
});
