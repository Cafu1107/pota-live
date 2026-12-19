import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// VITE_BASE=/pota-live/ for the GitHub Pages build; "/" locally.
export default defineConfig({
  base: (globalThis as {process?: {env: Record<string, string | undefined>}}).process?.env.VITE_BASE ?? '/',
  plugins: [react()],
  server: {host: 'localhost'},
  preview: {host: 'localhost'},
});
