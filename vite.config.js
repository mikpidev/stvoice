import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        landing: fileURLToPath(new URL('./index.html', import.meta.url)),
        portal: fileURLToPath(new URL('./portal.html', import.meta.url)),
      },
    },
  },
  server: {
    host: '0.0.0.0', port: 5173, strictPort: true,
    // Windows bind mounts may not forward filesystem events into Docker/WSL2.
    watch: { usePolling: process.env.STVOICE_USE_POLLING === '1', interval: 300 },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
