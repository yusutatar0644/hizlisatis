import { defineConfig } from '@playwright/test'

// Electron uçtan uca testleri. Derlenmiş program (`out/`) açılır; her test
// ayrı geçici veri dizini kullanır.
export default defineConfig({
  testDir: 'test/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
})
