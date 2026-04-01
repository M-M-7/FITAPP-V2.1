import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // If deploying to GitHub Pages at https://USERNAME.github.io/REPO_NAME/
  // uncomment the line below and replace with your repo name:
  // base: '/REPO_NAME/',
})
