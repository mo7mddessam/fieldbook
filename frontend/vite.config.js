import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// الفرونت بينادي على /api/... والسيرفر مفيهوش البادئة دي،
// فالـ proxy بيشيلها ويحوّل الطلب للباك إند (بورت 3000 زي ملف .env)
const API = process.env.VITE_PROXY_TARGET || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: API, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
});
