import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { obsidianCookbookPlugin } from './server/obsidianPlugin';

export default defineConfig({
  plugins: [react(), obsidianCookbookPlugin()],
  server: {
    port: 4848,
    strictPort: true,
    host: 'localhost',
    allowedHosts: true,
  },
  preview: {
    port: Number(process.env.PORT) || 4848,
    strictPort: true,
    host: true,
    allowedHosts: true,
  },
});
