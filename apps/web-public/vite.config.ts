import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Client build: island bundle + CSS + fonts (manifest read by the SSR renderer).
// SSR build (--ssr src/entry-server.tsx): renderDocument() used by the worker to write static HTML.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  base: '/',
  build: {
    emptyOutDir: true,
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: isSsrBuild
      ? { output: { format: 'es', entryFileNames: 'entry-server.js' } }
      : { input: 'src/client.tsx' },
  },
  ssr: { noExternal: ['@aube/blocks', '@aube/ui', '@aube/forms', '@aube/shared', 'lucide-react'] },
}));
