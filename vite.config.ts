import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build relocatable inside the Cybodude platform folder structure.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, host: true },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
} as any);
