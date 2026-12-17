import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'vocabulary', test: /words\.json/ }] } },
    },
  },
})
