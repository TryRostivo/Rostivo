import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: { '@': decodeURIComponent(new URL('./src/nocturne', import.meta.url).pathname) },
    dedupe: ['three', 'react', 'react-dom'],
  },
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/libs/meshopt_decoder.module.js',
    ],
  },
  plugins: [react(), tailwindcss()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
