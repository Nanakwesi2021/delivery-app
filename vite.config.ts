import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Shown at the bottom of the Account tab.
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  server: {
    port: 5180,
    strictPort: true,
    host: true
  }
});
