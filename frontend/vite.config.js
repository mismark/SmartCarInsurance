import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  build: {
    // Split large vendor chunks to stay under Vercel's 500 KB warning
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'charts': ['recharts'],
          'forms': ['react-hook-form', 'react-select'],
          'ui': ['@heroicons/react', 'clsx', 'react-hot-toast'],
          'api': ['axios', 'zustand'],
          'dates': ['date-fns'],
        },
      },
    },
    // Raise the warning threshold slightly for any remaining large chunks
    chunkSizeWarningLimit: 600,
    sourcemap: false,
  },

  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
