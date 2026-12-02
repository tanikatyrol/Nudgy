import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import authHandler from './api/auth.js';
import workspaceHandler from './api/workspace.js';

function nudgyApiDevPlugin() {
  return {
    name: 'nudgy-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (pathname === '/api/auth') {
          return authHandler(req, res);
        }
        if (pathname === '/api/workspace') {
          return workspaceHandler(req, res);
        }
        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), nudgyApiDevPlugin()],
  define: {
    __NUDGY_GOOGLE_CLIENT_ID__: JSON.stringify(
      process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || ''
    ),
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
