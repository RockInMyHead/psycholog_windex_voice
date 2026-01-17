import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from 'vite-plugin-pwa';
import path from "path";

export default defineConfig(({ mode }) => ({
  build: {
    // Оптимизации для production
    minify: 'esbuild',
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\./,
            handler: 'NetworkOnly',
            options: {
              cacheName: 'api-cache',
            },
          },
          {
            urlPattern: /\/api\/quotes$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'quotes-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24, // 24 hours
              },
            },
          },
          {
            urlPattern: /\/api\/meditations$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'meditations-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24, // 24 hours
              },
            },
          },
        ],
      },
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'Windexs-Психолог - ИИ-психолог Марк',
        short_name: 'Windexs-Психолог',
        description: 'Профессиональная психологическая поддержка через искусственный интеллект',
        theme_color: '#7c3aed',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    host: true, // Разрешить доступ из сети
    allowedHosts: ['.ngrok-free.dev', '.ngrok.app'], // Разрешить ngrok хосты
    https: process.env.USE_HTTPS === 'true' ? {
      key: './server/key.pem',
      cert: './server/cert.pem',
    } : false,
    // Настраиваем proxy - для разработки используем продакшен сервер через nginx
    proxy: {
      '/api': {
        // В режиме разработки шлем все /api-запросы на локальный backend,
        // продакшен по‑прежнему указывает на боевой домен
        target: process.env.NODE_ENV === 'production'
          ? 'https://psycholog.windexs.ru'
          : 'http://localhost:1033',
        changeOrigin: true,
        secure: false, // false для локальной разработки
        ws: true, // поддержка WebSocket
      },
      '/health': {
        target: process.env.NODE_ENV === 'production'
          ? 'https://psycholog.windexs.ru'
          : 'http://localhost:1033',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  define: mode === 'production' ? {
    // Полностью отключаем development режим для production
    __HMR_PORT__: undefined,
    'import.meta.env.VITE_DISABLE_HMR': 'true',
  } : {},
}));
