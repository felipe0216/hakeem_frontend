import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    // The server-less demo build ships one stylesheet, so it can be inlined into a single page.
    cssCodeSplit: process.env.VITE_STATIC_DEMO !== 'true',
    // The 3D scene (three.js) is one large chunk, loaded after the page is usable.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        // Sign-in returns to this page; see src/auth/redirect.ts.
        redirect: fileURLToPath(new URL('redirect.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
  test: { environment: 'node', include: ['server/**/*.test.ts', 'src/**/*.test.{ts,tsx}'] },
});
