import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'local-korean-fonts',
      enforce: 'pre',
      transform(css, id) {
        if (!id.endsWith('/pretendardvariable-dynamic-subset.css')) return
        // Precache the vendor's common Korean + Latin subsets. Rare characters use system fallback.
        return css.replace(
          /@font-face\s*\{[^}]*subset\.(\d+)\.woff2[^}]*\}/g,
          (face: string, part: string) => (Number(part) >= 73 ? face : ''),
        )
      },
    },
  ],
  build: {
    target: ['es2022', 'ios16', 'safari16', 'chrome108'],
    rollupOptions: {
      output: {
        manualChunks: {
          framework: ['react', 'react-dom'],
          storage: ['dexie'],
          schema: ['zod'],
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
})
