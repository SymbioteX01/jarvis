# Web & PWA Deployment Guide

1. Export static production bundle:
   ```bash
   npm run export:web
   ```
2. Deploy the `dist/` directory to Vercel, Netlify, or Cloudflare Pages over HTTPS.
3. `public/manifest.json` and `public/sw.js` provide PWA installability and offline app shell caching.
