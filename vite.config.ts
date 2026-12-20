import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {afterPaint} from './scripts/after-paint.mjs';
import {serviceWorker} from './scripts/service-worker.mjs';

// Modules only the on-demand screens use. Everything else is the launch path and
// ships as one chunk: on the glasses every extra request costs a ~150 ms round trip.
const ON_DEMAND = /[\\/]src[\\/](pages|voice|components[\\/]game)[\\/]|[\\/]src[\\/](teamColor|useRemote|analysis)\.ts|[\\/]FormDots\.tsx/;

// VITE_BASE=/pota-live/ for the GitHub Pages build; "/" locally.
export default defineConfig({
  base: (globalThis as {process?: {env: Record<string, string | undefined>}}).process?.env.VITE_BASE ?? '/',
  plugins: [react(), afterPaint(), serviceWorker()],
  server: {host: 'localhost'},
  preview: {host: 'localhost'},
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{name: 'app', test: (id: string) => !ON_DEMAND.test(id)}],
        },
      },
    },
  },
});
