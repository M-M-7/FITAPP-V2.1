# NutriTrack

A React nutrition tracking app built with Vite.

## Local development

```bash
npm install
npm run dev
```

## Deploy to Netlify (easiest)

1. Push this whole folder to a GitHub repo
2. Go to [netlify.com](https://netlify.com) → "Add new site" → "Import from GitHub"
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Click Deploy ✅

## Deploy to GitHub Pages

1. Push this whole folder to a GitHub repo
2. **Important:** Edit `vite.config.js` and uncomment the `base` line, replacing `REPO_NAME` with your actual repo name
3. Go to your repo → Settings → Pages → Source: **GitHub Actions**
4. Push any commit — the workflow in `.github/workflows/deploy.yml` will build and deploy automatically ✅
