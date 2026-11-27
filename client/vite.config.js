import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Requests from the React app to /api/... are forwarded to the Node server,
    // so the frontend and backend behave as if they were on the same address.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
