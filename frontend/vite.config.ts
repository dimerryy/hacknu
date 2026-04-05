import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendHttp = process.env.BACKEND_URL ?? 'http://localhost:3001';
const backendWs   = backendHttp.replace(/^http/, 'ws');

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target: backendHttp, changeOrigin: true },
      '/ws':  { target: backendWs,  ws: true }
    }
  }
});
