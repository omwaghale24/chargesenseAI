import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Serve the same API handlers in both Vite development and production preview.
function installApiMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(async (req: any, res: any, next: any) => {
    if (!req.url?.startsWith('/api/')) {
      return next()
    }

    const urlPath = req.url.split('?')[0].replace(/\/$/, '')
    
    try {
      // Parse request body for POST/PUT requests
      let body = {}
      if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
        const buffers = []
        for await (const chunk of req) {
          buffers.push(chunk)
        }
        const dataStr = Buffer.concat(buffers).toString()
        try {
          body = dataStr ? JSON.parse(dataStr) : {}
        } catch {
          body = dataStr
        }
      }

      // Mock Vercel req/res helpers
      const queryParams: Record<string, string> = {}
      if (req.url.includes('?')) {
        const qs = req.url.split('?')[1]
        new URLSearchParams(qs).forEach((v, k) => {
          queryParams[k] = v
        })
      }

      const extendedReq = Object.assign(req, {
        body,
        query: queryParams,
        cookies: {}
      })

      const extendedRes = Object.assign(res, {
        status(code: number) {
          res.statusCode = code
          return extendedRes
        },
        json(data: any) {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
          return extendedRes
        },
        send(data: any) {
          res.end(data)
          return extendedRes
        }
      })

      const { dispatchApi } = await import('./server/router')
      await dispatchApi(urlPath, extendedReq, extendedRes)
      return
    } catch (err: any) {
      console.error('API Dev Middleware Error:', err)
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ message: 'The server could not process this request. Please try again.' }))
      return
    }

  })
}

function apiDevPlugin() {
  return {
    name: 'vite-plugin-chargesense-api',
    configureServer: installApiMiddleware,
    configurePreviewServer: installApiMiddleware,
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load server-side env vars (including MONGODB_URI from .env.local) into Node process.env only
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['MONGODB_URI', 'MONGODB_DB', 'JWT_SECRET', 'CLERK_SECRET_KEY', 'CLERK_ISSUER', 'VITE_CLERK_PUBLISHABLE_KEY', 'MANAGER_USERNAME', 'MANAGER_PASSWORD']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [react(), apiDevPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  };
})
