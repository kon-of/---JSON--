import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' — чтобы сборка работала на GitHub Pages в любой подпапке
export default defineConfig({
  plugins: [react()],
  base: './',
});
