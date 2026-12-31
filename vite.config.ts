import { readFileSync } from "node:fs"
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  build: { license: { fileName: 'third-party.txt' } },
  plugins: [
    inspectAttr(),
    react(),
    {
      name: 'dafft-licences',
      generateBundle() {
        // CSS assets and notices embedded in READMEs escape Vite's package scan.
        const notices = [
          'docs/notices/shadcn.txt',
          'docs/notices/react-remove-scroll-bar.txt',
          'node_modules/@radix-ui/primitive/LICENSE',
          'node_modules/tailwindcss/LICENSE',
          ...['host-grotesk', 'inter', 'jetbrains-mono'].map(font => `node_modules/@fontsource/${font}/LICENSE`),
        ].map(file => `${file}\n\n${readFileSync(file, 'utf8')}`)
        const fft = readFileSync('node_modules/fft.js/README.md', 'utf8').split('#### LICENSE')[1]
        if (!fft) throw new Error('Review the fft.js licence notice')
        notices.push('fft.js\n' + fft)
        this.emitFile({ type: 'asset', fileName: 'additional-notices.txt', source: notices.join('\n\n') })
        this.emitFile({ type: 'asset', fileName: 'LICENSE.txt', source: readFileSync('LICENSE') })
      },
    },
  ],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
