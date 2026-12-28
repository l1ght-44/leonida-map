import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { leonidaServerPlugin } from './server/leonidaServerPlugin';

const proxyConfig = {
  '/cdn-data': {
    target: 'https://6i6.lol',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/cdn-data/, ''),
  },
  '/cdn-tiles': {
    target: 'https://map-tiles.b-cdn.net',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/cdn-tiles/, '/assets/gtavi'),
  },
};

export default defineConfig({
  base: './',
  plugins: [leonidaServerPlugin(), react()],
  server: {
    host: true,
    port: 5173,
    proxy: proxyConfig,
  },
  preview: {
    host: true,
    port: 4173,
    proxy: proxyConfig,
  },
});
