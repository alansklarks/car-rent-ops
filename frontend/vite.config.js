import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Production build target stays conservative (es2015 / Safari 15) so the bundle
// runs in the JavaFX WebView WebKit engine. The production output is copied into
// backend/src/main/resources/static and served by Spring Boot (see scripts/build-frontend.sh).
export default defineConfig({
    plugins: [react()],
    // Dev: `npm run dev` serves on 5173 and proxies API calls to the backend on 18080.
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: process.env.VITE_BACKEND_URL || 'http://127.0.0.1:18080',
                changeOrigin: true,
            },
        },
    },
    build: {
        target: ['es2015', 'safari15'],
        cssTarget: 'safari15',
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false,
    },
    test: {
        environment: 'jsdom',
        globals: true,
    },
});
