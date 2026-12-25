import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'fs';

// `npm run preview` serves the build with the same security headers as Vercel, so a
// policy mistake shows up here first. Only the local API is added.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const previewHeaders = Object.fromEntries(
  vercel.headers[0].headers
    .filter((h: { key: string }) => h.key !== 'Strict-Transport-Security')
    .map((h: { key: string; value: string }) => [
      h.key,
      h.value
        .replace("connect-src 'self'", "connect-src 'self' http://localhost:5185 ws://localhost:5185")
        .replace('; upgrade-insecure-requests', '')
    ])
);

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Shown at the bottom of the Profile tab.
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  preview: { headers: previewHeaders },
  server: {
    port: 5180,
    strictPort: true,
    host: true
  }
});
