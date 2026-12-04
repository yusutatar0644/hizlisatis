import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

// Üç derleme: ana süreç, köprü (preload) ve ekran. Ekran `src/` kökündedir;
// iki sayfası vardır: ana pencere ve ikinci monitördeki müşteri ekranı.
export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: { '@': resolve('src') } },
    build: {
      outDir: 'out/ana',
      rollupOptions: { input: { index: resolve('electron/ana/index.ts') } },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: 'out/kopru',
      rollupOptions: {
        input: { index: resolve('electron/kopru/index.ts') },
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: 'src',
    resolve: { alias: { '@': resolve('src') } },
    plugins: [react(), tailwindcss()],
    build: {
      outDir: 'out/ekran',
      rollupOptions: {
        input: {
          index: resolve('src/index.html'),
          musteri: resolve('src/musteri.html'),
        },
      },
    },
  },
})
