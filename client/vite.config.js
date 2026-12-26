import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const verification = String(env.VITE_GOOGLE_SITE_VERIFICATION || '').replace(/["&<>]/g, '');
  return {
    plugins: [
      react(),
      {
        name: 'google-search-console-verification',
        transformIndexHtml(html) {
          if (!verification) return html;
          return html.replace('</head>', `    <meta name="google-site-verification" content="${verification}" />\n  </head>`);
        }
      }
    ],
    server: { host: '0.0.0.0' }
  };
});
