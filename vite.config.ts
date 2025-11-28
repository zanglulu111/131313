import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Use path.resolve('.') as an alternative to process.cwd() to avoid TypeScript errors
  const env = loadEnv(mode, path.resolve('.'), '');
  return {
    plugins: [react()],
    resolve: {
      alias: {
        // Resolve ./src relative to current working directory using path.resolve
        '@': path.resolve('./src'),
      },
    },
    define: {
      // Expose the API key to the client-side code
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    }
  }
})